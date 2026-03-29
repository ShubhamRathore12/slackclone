import { createClient } from '@/lib/supabase/server';
import { ChannelView } from './ChannelView';

type Props = {
  params: Promise<{ workspaceId: string; channelId: string }>;
};

export default async function ChannelPage({ params }: Props) {
  const { workspaceId, channelId } = await params;
  const supabase = await createClient();

  // Fetch initial messages
  const { data: messages } = await supabase
    .from('messages')
    .select('*, user:users(*), reactions(*)')
    .eq('channel_id', channelId)
    .is('thread_id', null)
    .order('created_at', { ascending: true })
    .limit(50);

  // Fetch channel info
  const { data: channel } = await supabase
    .from('channels')
    .select('*')
    .eq('id', channelId)
    .single();

  return (
    <ChannelView
      channelId={channelId}
      channel={channel}
      initialMessages={messages || []}
    />
  );
}
