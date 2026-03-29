import { useEffect, useRef } from 'react';
import { createClient } from '@/lib/supabase/client';
import { useAppStore } from '@/lib/store/app-store';
import type { Message } from '@/types';

// User cache to avoid N+1 fetches on realtime events
const userCache = new Map<string, NonNullable<Message['user']>>();

export function useRealtimeChannel(channelId: string | undefined) {
  const { addMessage, updateMessage, deleteMessage, currentUser } = useAppStore();
  const supabase = createClient();
  const pendingReactionFetches = useRef(new Map<string, ReturnType<typeof setTimeout>>());

  // Seed cache with current user
  useEffect(() => {
    if (currentUser) userCache.set(currentUser.id, currentUser);
  }, [currentUser]);

  useEffect(() => {
    if (!channelId) return;

    async function enrichMessage(raw: Record<string, any>): Promise<Message> {
      let user = userCache.get(raw.user_id);
      if (!user) {
        const { data } = await supabase
          .from('users')
          .select('*')
          .eq('id', raw.user_id)
          .single();
        if (data) {
          userCache.set(data.id, data);
          user = data;
        }
      }
      return { ...raw, user, reactions: [] } as unknown as Message;
    }

    const channel = supabase
      .channel(`channel-${channelId}`)
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'messages',
        filter: `channel_id=eq.${channelId}`,
      }, async (payload) => {
        // Only fetch user if not cached — avoids N+1 in most cases
        const msg = await enrichMessage(payload.new as Record<string, any>);
        addMessage(channelId, msg);
      })
      .on('postgres_changes', {
        event: 'UPDATE',
        schema: 'public',
        table: 'messages',
        filter: `channel_id=eq.${channelId}`,
      }, async (payload) => {
        const msg = await enrichMessage(payload.new as Record<string, any>);
        updateMessage(channelId, msg);
      })
      .on('postgres_changes', {
        event: 'DELETE',
        schema: 'public',
        table: 'messages',
      }, (payload) => {
        deleteMessage(channelId, (payload.old as any).id);
      })
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'reactions',
      }, (payload) => {
        const messageId = (payload.new as any)?.message_id || (payload.old as any)?.message_id;
        if (!messageId) return;

        // Debounce: batch rapid reaction events for same message (e.g. emoji storm)
        const pending = pendingReactionFetches.current;
        if (pending.has(messageId)) clearTimeout(pending.get(messageId)!);
        pending.set(messageId, setTimeout(async () => {
          pending.delete(messageId);
          const { data } = await supabase
            .from('messages')
            .select('*, user:users(*), reactions(*)')
            .eq('id', messageId)
            .single();
          if (data) updateMessage(channelId, data as Message);
        }, 150)); // 150ms debounce — collapses burst reactions into 1 fetch
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
      // Clear pending debounced fetches on unmount
      pendingReactionFetches.current.forEach(clearTimeout);
      pendingReactionFetches.current.clear();
    };
  }, [channelId]);
}
