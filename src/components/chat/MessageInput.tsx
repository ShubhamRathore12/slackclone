'use client';
import { useState, useRef, useCallback } from 'react';
import { createClient } from '@/lib/supabase/client';
import { useAppStore } from '@/lib/store/app-store';
import { Button } from '@/components/ui/button';
import { Send, PaperclipIcon, SmilePlus, AtSign, Bold, Italic, Code } from 'lucide-react';
import dynamic from 'next/dynamic';

const EmojiPicker = dynamic(
  () => import('@emoji-mart/react').then((m) => ({ default: m.default ?? m })),
  { ssr: false }
);

// Simple client-side rate limiter: max 5 messages per 3 seconds
const rateLimiter = (() => {
  const timestamps: number[] = [];
  return () => {
    const now = Date.now();
    const window = now - 3000;
    while (timestamps.length && timestamps[0] < window) timestamps.shift();
    if (timestamps.length >= 5) return false;
    timestamps.push(now);
    return true;
  };
})();

type Props = {
  channelId?: string;
  dmChannelId?: string;
  threadId?: string;
  placeholder?: string;
};

export function MessageInput({ channelId, dmChannelId, threadId, placeholder }: Props) {
  const [content, setContent] = useState('');
  const [sending, setSending] = useState(false);
  const [showEmoji, setShowEmoji] = useState(false);
  const [rateLimited, setRateLimited] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const { currentUser, addMessage, deleteMessage } = useAppStore();
  const supabase = createClient();

  async function handleSend() {
    const trimmed = content.trim();
    if (!trimmed || !currentUser) return;

    // Client-side rate limiting
    if (!rateLimiter()) {
      setRateLimited(true);
      setTimeout(() => setRateLimited(false), 2000);
      return;
    }

    // Optimistic update — add to store immediately
    const optimisticId = `optimistic-${Date.now()}`;
    const channelKey = channelId || dmChannelId || '';
    const optimisticMsg = {
      id: optimisticId,
      channel_id: channelId || null,
      dm_channel_id: dmChannelId || null,
      user_id: currentUser.id,
      content: trimmed,
      edited_at: null,
      thread_id: threadId || null,
      created_at: new Date().toISOString(),
      user: currentUser,
      reactions: [],
    };
    addMessage(channelKey, optimisticMsg);
    setContent('');
    if (textareaRef.current) textareaRef.current.style.height = 'auto';

    setSending(true);
    try {
      const { error } = await supabase.from('messages').insert({
        channel_id: channelId || null,
        dm_channel_id: dmChannelId || null,
        user_id: currentUser.id,
        content: trimmed,
        thread_id: threadId || null,
      });
      if (error) {
        // Rollback optimistic update on failure
        deleteMessage(channelKey, optimisticId);
        setContent(trimmed); // Restore content
      }
      // On success: realtime subscription will replace optimistic msg with real one
    } finally {
      setSending(false);
    }
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  }

  function handleTextareaChange(e: React.ChangeEvent<HTMLTextAreaElement>) {
    setContent(e.target.value);
    e.target.style.height = 'auto';
    e.target.style.height = Math.min(e.target.scrollHeight, 200) + 'px';
  }

  function insertFormatting(prefix: string, suffix = prefix) {
    const textarea = textareaRef.current;
    if (!textarea) return;
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const selected = content.slice(start, end);
    const newContent = content.slice(0, start) + prefix + selected + suffix + content.slice(end);
    setContent(newContent);
    setTimeout(() => {
      textarea.selectionStart = start + prefix.length;
      textarea.selectionEnd = end + prefix.length;
      textarea.focus();
    }, 0);
  }

  const channelName = placeholder || 'Send a message';

  return (
    <div className="px-4 pb-4">
      <div className="rounded-xl border border-white/20 bg-[#1a1d21] overflow-hidden">
        {/* Formatting toolbar */}
        <div className="flex items-center gap-0.5 px-2 pt-2 border-b border-white/10">
          <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => insertFormatting('**')}>
            <Bold className="w-3.5 h-3.5" />
          </Button>
          <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => insertFormatting('_')}>
            <Italic className="w-3.5 h-3.5" />
          </Button>
          <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => insertFormatting('`')}>
            <Code className="w-3.5 h-3.5" />
          </Button>
        </div>

        {/* Textarea */}
        <textarea
          ref={textareaRef}
          value={content}
          onChange={handleTextareaChange}
          onKeyDown={handleKeyDown}
          placeholder={channelName}
          rows={1}
          className="w-full bg-transparent px-4 py-3 text-sm text-white placeholder:text-white/40 focus:outline-none resize-none"
          style={{ minHeight: '44px', maxHeight: '200px' }}
        />

        {/* Bottom toolbar */}
        <div className="flex items-center justify-between px-2 pb-2">
          <div className="flex items-center gap-0.5">
            <Button size="icon" variant="ghost" className="h-8 w-8">
              <PaperclipIcon className="w-4 h-4" />
            </Button>
            <div className="relative">
              <Button
                size="icon"
                variant="ghost"
                className="h-8 w-8"
                onClick={() => setShowEmoji(!showEmoji)}
              >
                <SmilePlus className="w-4 h-4" />
              </Button>
              {showEmoji && (
                <div className="absolute bottom-10 left-0 z-50">
                  <EmojiPicker
                    theme="dark"
                    onEmojiSelect={(e: any) => {
                      setContent((c) => c + e.native);
                      setShowEmoji(false);
                      textareaRef.current?.focus();
                    }}
                    onClickOutside={() => setShowEmoji(false)}
                  />
                </div>
              )}
            </div>
            <Button size="icon" variant="ghost" className="h-8 w-8">
              <AtSign className="w-4 h-4" />
            </Button>
          </div>
          <Button
            size="icon"
            variant={content.trim() ? 'default' : 'ghost'}
            className="h-8 w-8"
            onClick={handleSend}
            disabled={!content.trim() || sending}
          >
            <Send className="w-4 h-4" />
          </Button>
        </div>
      </div>
      {rateLimited ? (
        <p className="text-xs text-red-400 mt-1 px-1">Slow down — too many messages!</p>
      ) : (
        <p className="text-xs text-white/30 mt-1 px-1">
          <kbd className="text-white/40">Enter</kbd> to send · <kbd className="text-white/40">Shift+Enter</kbd> for new line
        </p>
      )}
    </div>
  );
}
