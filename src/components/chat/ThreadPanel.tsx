'use client';
import { useEffect } from 'react';
import { useAppStore } from '@/lib/store/app-store';
import { createClient } from '@/lib/supabase/client';
import { MessageItem } from './MessageItem';
import { MessageInput } from './MessageInput';
import { Button } from '@/components/ui/button';
import { X } from 'lucide-react';
import type { Message } from '@/types';

export function ThreadPanel() {
  const { threadMessage, setThreadMessage, messages, setMessages, addMessage } = useAppStore();
  const supabase = createClient();

  const threadKey = threadMessage ? `thread-${threadMessage.id}` : '';

  useEffect(() => {
    if (!threadMessage) return;
    loadThreadMessages();
    const channel = supabase
      .channel(`thread-${threadMessage.id}`)
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'messages',
        filter: `thread_id=eq.${threadMessage.id}`,
      }, async (payload) => {
        const { data } = await supabase
          .from('messages')
          .select('*, user:users(*), reactions(*)')
          .eq('id', payload.new.id)
          .single();
        if (data) addMessage(threadKey, data as Message);
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [threadMessage?.id]);

  async function loadThreadMessages() {
    if (!threadMessage) return;
    const { data } = await supabase
      .from('messages')
      .select('*, user:users(*), reactions(*)')
      .eq('thread_id', threadMessage.id)
      .order('created_at', { ascending: true });
    if (data) setMessages(threadKey, data as Message[]);
  }

  if (!threadMessage) return null;

  const threadMsgs = messages[threadKey] || [];

  return (
    <div className="flex flex-col h-full w-80 lg:w-96 bg-[#1a1d21] border-l border-white/10">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-white/10">
        <h2 className="font-semibold text-white">Thread</h2>
        <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => setThreadMessage(null)}>
          <X className="w-4 h-4" />
        </Button>
      </div>

      {/* Original message */}
      <div className="border-b border-white/10 pb-2 pt-2">
        <MessageItem message={threadMessage} channelKey={threadKey} isThread />
      </div>

      {/* Thread replies */}
      <div className="flex-1 overflow-y-auto py-2">
        {threadMsgs.length === 0 ? (
          <div className="text-center text-white/30 text-sm py-8">
            No replies yet
          </div>
        ) : (
          threadMsgs.map((msg) => (
            <MessageItem key={msg.id} message={msg} channelKey={threadKey} isThread />
          ))
        )}
      </div>

      {/* Thread input */}
      <MessageInput
        channelId={threadMessage.channel_id ?? undefined}
        threadId={threadMessage.id}
        placeholder="Reply in thread..."
      />
    </div>
  );
}
