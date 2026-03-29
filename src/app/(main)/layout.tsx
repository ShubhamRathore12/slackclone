import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { MainLayoutClient } from './MainLayoutClient';

export default async function MainLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  // Fetch user profile
  const { data: profile } = await supabase
    .from('users')
    .select('*')
    .eq('id', user.id)
    .single();

  // Fetch workspaces
  const { data: workspaceMembers } = await supabase
    .from('workspace_members')
    .select('workspace:workspaces(*)')
    .eq('user_id', user.id);

  const workspaces = workspaceMembers?.map((wm: any) => wm.workspace) || [];

  return (
    <MainLayoutClient
      currentUser={profile}
      workspaces={workspaces}
    >
      {children}
    </MainLayoutClient>
  );
}
