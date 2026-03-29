'use client';
import { useState } from 'react';
import { useAppStore } from '@/lib/store/app-store';
import { createClient } from '@/lib/supabase/client';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { getInitials, formatTime } from '@/lib/utils';
import { SmilePlus, MessageSquare, Pencil, Trash2, MoreHorizontal } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import type { Message, Reaction } from '@/types';
import dynamic from 'next/dynamic';

const EmojiPicker = dynamic(
  () => import('@emoji-mart/react').then((m) => ({ default: m.default ?? m })),
  { ssr: false }
);

type Props = {
  message: Message;
  channelKey: string;
  isThread?: boolean;
};

export function MessageItem({ message, channelKey, isThread = false }: Props) {
  const { currentUser, setThreadMessage, updateMessage, deleteMessage } = useAppStore();
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editContent, setEditContent] = useState(message.content);
  const [showActions, setShowActions] = useState(false);
  const supabase = createClient();

  const isOwner = currentUser?.id === message.user_id;
  const reactions = message.reactions || [];

  // Group reactions by emoji
  const groupedReactions = reactions.reduce<Record<string, { emoji: string; users: string[]; count: number }>>((acc, r) => {
    if (!acc[r.emoji]) acc[r.emoji] = { emoji: r.emoji, users: [], count: 0 };
    acc[r.emoji].users.push(r.user_id);
    acc[r.emoji].count++;
    return acc;
  }, {});

  async function handleReaction(emoji: string) {
    setShowEmojiPicker(false);
    const existing = reactions.find((r) => r.user_id === currentUser?.id && r.emoji === emoji);
    if (existing) {
      await supabase.from('reactions').delete().eq('id', existing.id);
    } else {
      await supabase
        .from('reactions')
        .insert({ message_id: message.id, user_id: currentUser?.id, emoji });
    }
  }

  async function handleEdit() {
    if (editContent.trim() === message.content) {
      setIsEditing(false);
      return;
    }
    const { data } = await supabase
      .from('messages')
      .update({ content: editContent, edited_at: new Date().toISOString() })
      .eq('id', message.id)
      .select('*, user:users(*), reactions(*)')
      .single();
    if (data) updateMessage(channelKey, data as Message);
    setIsEditing(false);
  }

  async function handleDelete() {
    await supabase.from('messages').delete().eq('id', message.id);
    deleteMessage(channelKey, message.id);
  }

  const user = message.user;
  const displayName = user?.full_name || user?.email || 'Unknown';

  return (
    <div
      className="group flex gap-3 px-4 py-1 hover:bg-white/5 rounded-lg relative"
      onMouseEnter={() => setShowActions(true)}
      onMouseLeave={() => setShowActions(false)}
    >
      {/* Avatar */}
      <div className="shrink-0 mt-0.5">
        <Avatar className="w-9 h-9">
          <AvatarImage src={user?.avatar_url ?? undefined} />
          <AvatarFallback>{getInitials(displayName)}</AvatarFallback>
        </Avatar>
      </div>

      <div className="flex-1 min-w-0">
        {/* Name + time */}
        <div className="flex items-baseline gap-2 mb-0.5">
          <span className="font-bold text-sm text-white">{displayName}</span>
          <span className="text-xs text-white/40">{formatTime(message.created_at)}</span>
          {message.edited_at && (
            <span className="text-xs text-white/30">(edited)</span>
          )}
        </div>

        {/* Content */}
        {isEditing ? (
          <div className="space-y-2">
            <textarea
              className="w-full bg-[#1a1d21] border border-white/20 rounded-md p-2 text-sm text-white resize-none focus:outline-none focus:border-white/40"
              value={editContent}
              onChange={(e) => setEditContent(e.target.value)}
              rows={3}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleEdit(); }
                if (e.key === 'Escape') setIsEditing(false);
              }}
            />
            <div className="flex gap-2 text-xs">
              <Button size="sm" onClick={handleEdit}>Save</Button>
              <Button size="sm" variant="ghost" onClick={() => setIsEditing(false)}>Cancel</Button>
            </div>
          </div>
        ) : (
          <p className="text-sm text-white/90 break-words whitespace-pre-wrap">{message.content}</p>
        )}

        {/* Reactions */}
        {Object.values(groupedReactions).length > 0 && (
          <div className="flex flex-wrap gap-1 mt-1.5">
            {Object.values(groupedReactions).map((r) => (
              <button
                key={r.emoji}
                onClick={() => handleReaction(r.emoji)}
                className={`flex items-center gap-1 px-2 py-0.5 rounded-full text-xs border transition-colors
                  ${r.users.includes(currentUser?.id || '')
                    ? 'border-[#1d9bd1]/60 bg-[#1d9bd1]/20 text-[#1d9bd1]'
                    : 'border-white/20 bg-white/5 text-white/70 hover:border-white/40'
                  }`}
              >
                {r.emoji} <span>{r.count}</span>
              </button>
            ))}
            <button
              onClick={() => setShowEmojiPicker(!showEmojiPicker)}
              className="flex items-center gap-1 px-2 py-0.5 rounded-full text-xs border border-white/20 bg-white/5 text-white/50 hover:border-white/40 transition-colors"
            >
              <SmilePlus className="w-3 h-3" />
            </button>
          </div>
        )}

        {/* Thread reply count */}
        {!isThread && message.reply_count != null && message.reply_count > 0 && (
          <button
            onClick={() => setThreadMessage(message)}
            className="mt-1.5 text-xs text-[#1d9bd1] hover:underline flex items-center gap-1"
          >
            <MessageSquare className="w-3 h-3" />
            {message.reply_count} {message.reply_count === 1 ? 'reply' : 'replies'}
          </button>
        )}
      </div>

      {/* Hover actions */}
      {showActions && !isEditing && (
        <div className="absolute right-4 top-1 flex items-center gap-0.5 bg-[#1a1d21] border border-white/10 rounded-lg shadow-lg">
          <Button
            size="icon"
            variant="ghost"
            className="h-7 w-7"
            onClick={() => setShowEmojiPicker(!showEmojiPicker)}
          >
            <SmilePlus className="w-4 h-4" />
          </Button>
          {!isThread && (
            <Button
              size="icon"
              variant="ghost"
              className="h-7 w-7"
              onClick={() => setThreadMessage(message)}
            >
              <MessageSquare className="w-4 h-4" />
            </Button>
          )}
          {isOwner && (
            <>
              <Button
                size="icon"
                variant="ghost"
                className="h-7 w-7"
                onClick={() => { setIsEditing(true); setShowActions(false); }}
              >
                <Pencil className="w-4 h-4" />
              </Button>
              <Button
                size="icon"
                variant="ghost"
                className="h-7 w-7 text-red-400 hover:text-red-300"
                onClick={handleDelete}
              >
                <Trash2 className="w-4 h-4" />
              </Button>
            </>
          )}
        </div>
      )}

      {/* Emoji Picker */}
      {showEmojiPicker && (
        <div className="absolute right-4 top-10 z-50">
          <EmojiPicker
            theme="dark"
            onEmojiSelect={(e: any) => handleReaction(e.native)}
            onClickOutside={() => setShowEmojiPicker(false)}
          />
        </div>
      )}
    </div>
  );
}
