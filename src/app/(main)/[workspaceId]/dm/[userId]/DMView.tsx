'use client';
import { useEffect } from 'react';
import { useAppStore } from '@/lib/store/app-store';
import { createClient } from '@/lib/supabase/client';
import { MessageList } from '@/components/chat/MessageList';
import { MessageInput } from '@/components/chat/MessageInput';
import { ThreadPanel } from '@/components/chat/ThreadPanel';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { getInitials } from '@/lib/utils';
import { Phone, Video, Info, Circle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { User, Message } from '@/types';

type Props = {
  targetUser: User | null;
  dmChannelId: string | null;
  initialMessages: Message[];
};

const statusColor: Record<string, string> = {
  online: 'bg-green-400',
  away: 'bg-yellow-400',
  dnd: 'bg-red-400',
  offline: 'bg-white/30',
};

export function DMView({ targetUser, dmChannelId, initialMessages }: Props) {
  const { setMessages, threadMessage, addMessage, updateMessage, deleteMessage } = useAppStore();
  const supabase = createClient();
  const channelKey = dmChannelId || 'dm-empty';

  useEffect(() => {
    setMessages(channelKey, initialMessages);
  }, [dmChannelId]);

  useEffect(() => {
    if (!dmChannelId) return;
    const channel = supabase
      .channel(`dm-${dmChannelId}`)
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'messages',
        filter: `dm_channel_id=eq.${dmChannelId}`,
      }, async (payload) => {
        const { data } = await supabase
          .from('messages')
          .select('*, user:users(*), reactions(*)')
          .eq('id', payload.new.id)
          .single();
        if (data) addMessage(channelKey, data as Message);
      })
      .on('postgres_changes', {
        event: 'UPDATE',
        schema: 'public',
        table: 'messages',
        filter: `dm_channel_id=eq.${dmChannelId}`,
      }, async (payload) => {
        const { data } = await supabase
          .from('messages')
          .select('*, user:users(*), reactions(*)')
          .eq('id', payload.new.id)
          .single();
        if (data) updateMessage(channelKey, data as Message);
      })
      .on('postgres_changes', {
        event: 'DELETE',
        schema: 'public',
        table: 'messages',
      }, (payload) => {
        deleteMessage(channelKey, payload.old.id);
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [dmChannelId]);

  const displayName = targetUser?.full_name || targetUser?.email || 'Unknown';

  return (
    <div className="flex flex-1 overflow-hidden">
      <div className="flex flex-col flex-1 overflow-hidden">
        {/* DM Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-white/10 shrink-0">
          <div className="flex items-center gap-3">
            <div className="relative">
              <Avatar className="w-8 h-8">
                <AvatarImage src={targetUser?.avatar_url ?? undefined} />
                <AvatarFallback>{getInitials(displayName)}</AvatarFallback>
              </Avatar>
              <Circle
                className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border border-[#1a1d21] ${statusColor[targetUser?.status || 'offline']}`}
                fill="currentColor"
              />
            </div>
            <div>
              <h1 className="font-bold text-white text-sm">{displayName}</h1>
              <p className="text-xs text-white/40 capitalize">{targetUser?.status || 'offline'}</p>
            </div>
          </div>
          <div className="flex items-center gap-1">
            <Button size="icon" variant="ghost" className="h-8 w-8">
              <Phone className="w-4 h-4" />
            </Button>
            <Button size="icon" variant="ghost" className="h-8 w-8">
              <Video className="w-4 h-4" />
            </Button>
            <Button size="icon" variant="ghost" className="h-8 w-8">
              <Info className="w-4 h-4" />
            </Button>
          </div>
        </div>

        {/* DM intro banner */}
        <div className="px-4 py-6 border-b border-white/5">
          <div className="relative inline-block">
            <Avatar className="w-16 h-16">
              <AvatarImage src={targetUser?.avatar_url ?? undefined} />
              <AvatarFallback className="text-2xl">{getInitials(displayName)}</AvatarFallback>
            </Avatar>
            <Circle
              className={`absolute bottom-0.5 right-0.5 w-4 h-4 rounded-full border-2 border-[#1a1d21] ${statusColor[targetUser?.status || 'offline']}`}
              fill="currentColor"
            />
          </div>
          <h2 className="text-xl font-bold text-white mt-3">{displayName}</h2>
          <p className="text-sm text-white/50 mt-1">
            This is the beginning of your direct message history with <strong>{displayName}</strong>.
          </p>
        </div>

        {/* Messages */}
        <MessageList channelKey={channelKey} />

        {/* Input */}
        {dmChannelId && (
          <MessageInput
            dmChannelId={dmChannelId}
            placeholder={`Message ${displayName}`}
          />
        )}
      </div>

      {/* Thread panel */}
      {threadMessage && <ThreadPanel />}
    </div>
  );
}
