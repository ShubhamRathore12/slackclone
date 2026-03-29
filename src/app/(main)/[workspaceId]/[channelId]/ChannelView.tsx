'use client';
import { useEffect } from 'react';
import { useAppStore } from '@/lib/store/app-store';
import { useRealtimeChannel } from '@/hooks/useRealtimeChannel';
import { MessageList } from '@/components/chat/MessageList';
import { MessageInput } from '@/components/chat/MessageInput';
import { ThreadPanel } from '@/components/chat/ThreadPanel';
import { Hash, Lock, Info, Users, Bell } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { Channel, Message } from '@/types';

type Props = {
  channelId: string;
  channel: Channel | null;
  initialMessages: Message[];
};

export function ChannelView({ channelId, channel, initialMessages }: Props) {
  const { setMessages, setCurrentChannel, threadMessage } = useAppStore();

  useEffect(() => {
    setMessages(channelId, initialMessages);
    if (channel) setCurrentChannel(channel);
  }, [channelId]);

  useRealtimeChannel(channelId);

  return (
    <div className="flex flex-1 overflow-hidden">
      {/* Main channel area */}
      <div className="flex flex-col flex-1 overflow-hidden">
        {/* Channel header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-white/10 shrink-0">
          <div className="flex items-center gap-2">
            {channel?.is_private ? (
              <Lock className="w-4 h-4 text-white/60" />
            ) : (
              <Hash className="w-4 h-4 text-white/60" />
            )}
            <h1 className="font-bold text-white">{channel?.name}</h1>
            {channel?.description && (
              <>
                <span className="text-white/20">|</span>
                <span className="text-sm text-white/50 truncate max-w-xs">{channel.description}</span>
              </>
            )}
          </div>
          <div className="flex items-center gap-1">
            <Button size="icon" variant="ghost" className="h-8 w-8">
              <Bell className="w-4 h-4" />
            </Button>
            <Button size="icon" variant="ghost" className="h-8 w-8">
              <Users className="w-4 h-4" />
            </Button>
            <Button size="icon" variant="ghost" className="h-8 w-8">
              <Info className="w-4 h-4" />
            </Button>
          </div>
        </div>

        {/* Messages */}
        <MessageList channelKey={channelId} />

        {/* Message input */}
        <MessageInput
          channelId={channelId}
          placeholder={`Message #${channel?.name || '...'}`}
        />
      </div>

      {/* Thread panel */}
      {threadMessage && <ThreadPanel />}
    </div>
  );
}
