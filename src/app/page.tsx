import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';

export default async function RootPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) redirect('/login');

  // Get first workspace
  const { data: wm } = await supabase
    .from('workspace_members')
    .select('workspace_id')
    .eq('user_id', user.id)
    .limit(1)
    .single();

  if (!wm) redirect('/onboarding');

  // Get first channel
  const { data: channel } = await supabase
    .from('channels')
    .select('id')
    .eq('workspace_id', wm.workspace_id)
    .order('name')
    .limit(1)
    .single();

  if (channel) redirect(`/${wm.workspace_id}/${channel.id}`);

  redirect(`/${wm.workspace_id}`);
}
