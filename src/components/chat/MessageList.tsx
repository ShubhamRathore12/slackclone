'use client';
import { useEffect, useRef, useMemo, useState, useCallback } from 'react';
import { useAppStore } from '@/lib/store/app-store';
import { createClient } from '@/lib/supabase/client';
import { MessageItem } from './MessageItem';
import { formatFullDate } from '@/lib/utils';
import type { Message } from '@/types';

const PAGE_SIZE = 50;
// Max messages kept in memory per channel — evict oldest when exceeded
const MAX_MESSAGES_IN_STORE = 200;

type Props = {
  channelKey: string;
  isThread?: boolean;
};

export function MessageList({ channelKey, isThread = false }: Props) {
  const { messages, setMessages } = useAppStore();
  const msgs = messages[channelKey] || [];
  const bottomRef = useRef<HTMLDivElement>(null);
  const topRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const prevLengthRef = useRef(msgs.length);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(msgs.length === PAGE_SIZE);
  const supabase = createClient();

  // Scroll to bottom on new messages (not when loading older ones)
  useEffect(() => {
    if (msgs.length > prevLengthRef.current) {
      const wasAtBottom = isNearBottom();
      if (wasAtBottom || prevLengthRef.current === 0) {
        bottomRef.current?.scrollIntoView({ behavior: prevLengthRef.current === 0 ? 'auto' : 'smooth' });
      }
    }
    prevLengthRef.current = msgs.length;
  }, [msgs.length]);

  function isNearBottom() {
    const el = scrollRef.current;
    if (!el) return true;
    return el.scrollHeight - el.scrollTop - el.clientHeight < 200;
  }

  // Intersection observer — load more when top sentinel is visible
  useEffect(() => {
    if (!hasMore || isThread) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && !loadingMore) {
          loadOlderMessages();
        }
      },
      { threshold: 0.1 }
    );
    if (topRef.current) observer.observe(topRef.current);
    return () => observer.disconnect();
  }, [hasMore, loadingMore, msgs.length]);

  // Evict oldest messages when store grows too large
  useEffect(() => {
    if (msgs.length > MAX_MESSAGES_IN_STORE) {
      setMessages(channelKey, msgs.slice(msgs.length - MAX_MESSAGES_IN_STORE));
    }
  }, [msgs.length]);

  async function loadOlderMessages() {
    if (msgs.length === 0 || loadingMore) return;
    setLoadingMore(true);

    const oldestMsg = msgs[0];
    const scrollEl = scrollRef.current;
    const prevScrollHeight = scrollEl?.scrollHeight ?? 0;

    // Determine which column to filter on
    const isChannelMsg = oldestMsg.channel_id != null;
    const isDMMsg = oldestMsg.dm_channel_id != null;
    let query = supabase
      .from('messages')
      .select('*, user:users(*), reactions(*)')
      .lt('created_at', oldestMsg.created_at)
      .is('thread_id', null)
      .order('created_at', { ascending: false })
      .limit(PAGE_SIZE);

    if (isChannelMsg) query = query.eq('channel_id', oldestMsg.channel_id!);
    else if (isDMMsg) query = query.eq('dm_channel_id', oldestMsg.dm_channel_id!);

    const { data } = await query;
    setLoadingMore(false);

    if (!data || data.length === 0) {
      setHasMore(false);
      return;
    }

    const older = [...data].reverse() as Message[];
    setMessages(channelKey, [...older, ...msgs]);

    // Restore scroll position so user doesn't jump
    requestAnimationFrame(() => {
      if (scrollEl) {
        scrollEl.scrollTop = scrollEl.scrollHeight - prevScrollHeight;
      }
    });

    if (data.length < PAGE_SIZE) setHasMore(false);
  }

  // Group messages by date
  const grouped = useMemo(() => {
    const groups: { date: string; messages: Message[] }[] = [];
    for (const msg of msgs) {
      const date = new Date(msg.created_at).toDateString();
      const last = groups[groups.length - 1];
      if (last?.date === date) {
        last.messages.push(msg);
      } else {
        groups.push({ date, messages: [msg] });
      }
    }
    return groups;
  }, [msgs]);

  if (msgs.length === 0) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center text-white/30 gap-2">
        <div className="text-4xl">💬</div>
        <p className="text-sm">No messages yet. Start the conversation!</p>
      </div>
    );
  }

  return (
    <div ref={scrollRef} className="flex-1 overflow-y-auto py-2">
      {/* Top sentinel — triggers load more */}
      <div ref={topRef} className="h-1" />

      {loadingMore && (
        <div className="flex justify-center py-3">
          <div className="w-5 h-5 border-2 border-white/20 border-t-white/60 rounded-full animate-spin" />
        </div>
      )}

      {!hasMore && msgs.length > 0 && (
        <div className="text-center text-xs text-white/20 py-4">
          Beginning of conversation
        </div>
      )}

      {grouped.map((group) => (
        <div key={group.date}>
          <div className="flex items-center gap-3 px-4 py-2">
            <div className="flex-1 h-px bg-white/10" />
            <span className="text-xs text-white/40 font-medium px-2">
              {formatFullDate(group.messages[0].created_at)}
            </span>
            <div className="flex-1 h-px bg-white/10" />
          </div>

          {group.messages.map((msg) => (
            <MessageItem
              key={msg.id}
              message={msg}
              channelKey={channelKey}
              isThread={isThread}
            />
          ))}
        </div>
      ))}
      <div ref={bottomRef} />
    </div>
  );
}
