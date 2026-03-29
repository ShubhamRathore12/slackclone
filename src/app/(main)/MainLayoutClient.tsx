'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAppStore } from '@/lib/store/app-store';
import { createClient } from '@/lib/supabase/client';
import { WorkspaceSwitcher } from '@/components/layout/WorkspaceSwitcher';
import { Sidebar } from '@/components/layout/Sidebar';
import { TooltipProvider } from '@/components/ui/tooltip';
import type { User, Workspace } from '@/types';

type Props = {
  currentUser: User;
  workspaces: Workspace[];
  children: React.ReactNode;
};

export function MainLayoutClient({ currentUser, workspaces, children }: Props) {
  const router = useRouter();
  const {
    setCurrentUser,
    setWorkspaces,
    setCurrentWorkspace,
    currentWorkspace,
    setChannels,
    setDMChannels,
  } = useAppStore();
  const supabase = createClient();

  useEffect(() => {
    setCurrentUser(currentUser);
    setWorkspaces(workspaces);
    if (workspaces.length > 0 && !currentWorkspace) {
      setCurrentWorkspace(workspaces[0]);
    }
  }, []);

  useEffect(() => {
    if (!currentWorkspace) return;
    loadWorkspaceData();
    // Update user presence
    supabase.from('users').update({ status: 'online' }).eq('id', currentUser.id);
    return () => {
      supabase.from('users').update({ status: 'offline' }).eq('id', currentUser.id);
    };
  }, [currentWorkspace?.id]);

  async function loadWorkspaceData() {
    if (!currentWorkspace) return;

    // Fetch channels
    const { data: channels } = await supabase
      .from('channels')
      .select('*')
      .eq('workspace_id', currentWorkspace.id)
      .order('name');
    if (channels) setChannels(channels);

    // Fetch DM channels
    const { data: dmMembers } = await supabase
      .from('dm_channel_members')
      .select('dm_channel:dm_channels(*, members:dm_channel_members(user:users(*)))')
      .eq('user_id', currentUser.id);
    if (dmMembers) {
      const dms = dmMembers.map((dm: any) => dm.dm_channel).filter(Boolean);
      setDMChannels(dms);
    }

    // Redirect to first channel if on root
    if (channels && channels.length > 0 && window.location.pathname === '/') {
      router.push(`/${currentWorkspace.id}/${channels[0].id}`);
    }
  }

  // Fetch workspace members for DM list
  const [members, setMembers] = useState<User[]>([]);
  useEffect(() => {
    if (!currentWorkspace) return;
    supabase
      .from('workspace_members')
      .select('user:users(*)')
      .eq('workspace_id', currentWorkspace.id)
      .then(({ data }) => {
        if (data) setMembers(data.map((m: any) => m.user).filter(Boolean));
      });
  }, [currentWorkspace?.id]);

  return (
    <TooltipProvider delayDuration={300}>
      <div className="flex h-screen bg-[#1a1d21] overflow-hidden">
        <WorkspaceSwitcher />
        <Sidebar workspaceMembers={members} />
        <main className="flex-1 flex overflow-hidden">
          {children}
        </main>
      </div>
    </TooltipProvider>
  );
}

