import { createClient } from '@/lib/supabase/server';
import { DMView } from './DMView';

type Props = {
  params: Promise<{ workspaceId: string; userId: string }>;
};

export default async function DMPage({ params }: Props) {
  const { workspaceId, userId } = await params;
  const supabase = await createClient();

  const { data: { user: authUser } } = await supabase.auth.getUser();

  // Find or get DM channel between current user and target user
  const { data: targetUser } = await supabase
    .from('users')
    .select('*')
    .eq('id', userId)
    .single();

  // Find existing DM channel
  const { data: myDMs } = await supabase
    .from('dm_channel_members')
    .select('dm_channel_id')
    .eq('user_id', authUser?.id);

  let dmChannelId: string | null = null;

  if (myDMs && myDMs.length > 0) {
    const myDMIds = myDMs.map((d: any) => d.dm_channel_id);
    const { data: shared } = await supabase
      .from('dm_channel_members')
      .select('dm_channel_id')
      .eq('user_id', userId)
      .in('dm_channel_id', myDMIds);
    if (shared && shared.length > 0) {
      dmChannelId = shared[0].dm_channel_id;
    }
  }

  // If no DM channel, create one
  if (!dmChannelId) {
    const { data: newDM } = await supabase
      .from('dm_channels')
      .insert({ workspace_id: workspaceId })
      .select()
      .single();
    if (newDM) {
      await supabase.from('dm_channel_members').insert([
        { dm_channel_id: newDM.id, user_id: authUser?.id },
        { dm_channel_id: newDM.id, user_id: userId },
      ]);
      dmChannelId = newDM.id;
    }
  }

  // Fetch initial messages
  const { data: messages } = dmChannelId
    ? await supabase
        .from('messages')
        .select('*, user:users(*), reactions(*)')
        .eq('dm_channel_id', dmChannelId)
        .is('thread_id', null)
        .order('created_at', { ascending: true })
        .limit(50)
    : { data: [] };

  return (
    <DMView
      targetUser={targetUser}
      dmChannelId={dmChannelId}
      initialMessages={messages || []}
    />
  );
}
