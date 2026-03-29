'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAppStore } from '@/lib/store/app-store';
import { createClient } from '@/lib/supabase/client';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { getInitials } from '@/lib/utils';
import {
  Hash,
  Lock,
  Plus,
  ChevronDown,
  MessageSquare,
  Settings,
  LogOut,
  Circle,
  Search,
} from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { AddChannelModal } from '@/components/modals/AddChannelModal';
import type { Channel, User } from '@/types';

type Props = {
  workspaceMembers: User[];
};

export function Sidebar({ workspaceMembers }: Props) {
  const router = useRouter();
  const {
    currentWorkspace,
    channels,
    currentChannel,
    dmChannels,
    currentDMChannel,
    currentUser,
    setCurrentChannel,
    setCurrentDMChannel,
  } = useAppStore();

  const [channelsOpen, setChannelsOpen] = useState(true);
  const [dmsOpen, setDmsOpen] = useState(true);
  const [addChannelOpen, setAddChannelOpen] = useState(false);

  const supabase = createClient();

  async function handleSignOut() {
    await supabase.auth.signOut();
    router.push('/login');
  }

  function handleChannelClick(channel: Channel) {
    setCurrentChannel(channel);
    setCurrentDMChannel(null);
    router.push(`/${currentWorkspace?.id}/${channel.id}`);
  }

  async function handleDMClick(userId: string) {
    // Find existing DM or create new one
    const existing = dmChannels.find((dm) =>
      dm.members?.some((m) => m.id === userId)
    );
    if (existing) {
      setCurrentDMChannel(existing);
      setCurrentChannel(null);
      router.push(`/${currentWorkspace?.id}/dm/${userId}`);
    } else {
      // Create new DM channel
      const { data: dmChannel } = await supabase
        .from('dm_channels')
        .insert({ workspace_id: currentWorkspace?.id })
        .select()
        .single();
      if (dmChannel) {
        await supabase.from('dm_channel_members').insert([
          { dm_channel_id: dmChannel.id, user_id: currentUser?.id },
          { dm_channel_id: dmChannel.id, user_id: userId },
        ]);
        router.push(`/${currentWorkspace?.id}/dm/${userId}`);
      }
    }
  }

  const statusColor: Record<string, string> = {
    online: 'bg-green-400',
    away: 'bg-yellow-400',
    dnd: 'bg-red-400',
    offline: 'bg-white/30',
  };

  return (
    <div className="flex flex-col h-full bg-[#3f0e40] text-white w-60">
      {/* Workspace header */}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button className="flex items-center gap-2 px-4 py-3 hover:bg-white/10 transition-colors border-b border-white/10">
            <span className="font-bold text-base truncate flex-1 text-left">
              {currentWorkspace?.name}
            </span>
            <ChevronDown className="w-4 h-4 shrink-0 opacity-70" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-56">
          <DropdownMenuItem>
            <Settings className="w-4 h-4" /> Workspace settings
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={handleSignOut} className="text-red-400 focus:text-red-400">
            <LogOut className="w-4 h-4" /> Sign out
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      {/* Search */}
      <button className="mx-3 my-2 flex items-center gap-2 px-3 py-1.5 rounded-md bg-white/10 hover:bg-white/20 transition-colors text-sm text-white/70">
        <Search className="w-3.5 h-3.5" />
        <span>Search</span>
      </button>

      <div className="flex-1 overflow-y-auto scrollbar-thin scrollbar-track-transparent scrollbar-thumb-white/20 px-1">
        {/* Channels section */}
        <div className="mb-2">
          <button
            onClick={() => setChannelsOpen(!channelsOpen)}
            className="w-full flex items-center gap-1 px-3 py-1 text-xs font-semibold text-white/70 hover:text-white uppercase tracking-wide"
          >
            <ChevronDown className={`w-3 h-3 transition-transform ${channelsOpen ? '' : '-rotate-90'}`} />
            Channels
          </button>
          {channelsOpen && (
            <div className="mt-0.5">
              {channels.map((channel) => (
                <button
                  key={channel.id}
                  onClick={() => handleChannelClick(channel)}
                  className={`w-full flex items-center gap-2 px-3 py-1 rounded-md text-sm transition-colors
                    ${currentChannel?.id === channel.id
                      ? 'bg-white/20 text-white font-medium'
                      : 'text-white/70 hover:bg-white/10 hover:text-white'
                    }`}
                >
                  {channel.is_private ? (
                    <Lock className="w-3.5 h-3.5 shrink-0" />
                  ) : (
                    <Hash className="w-3.5 h-3.5 shrink-0" />
                  )}
                  <span className="truncate">{channel.name}</span>
                  {channel.unread_count ? (
                    <span className="ml-auto bg-red-500 text-white text-xs rounded-full w-4 h-4 flex items-center justify-center shrink-0">
                      {channel.unread_count}
                    </span>
                  ) : null}
                </button>
              ))}
              <button
                onClick={() => setAddChannelOpen(true)}
                className="w-full flex items-center gap-2 px-3 py-1 rounded-md text-sm text-white/50 hover:text-white hover:bg-white/10 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                Add channel
              </button>
            </div>
          )}
        </div>

        {/* Direct Messages section */}
        <div className="mb-2">
          <button
            onClick={() => setDmsOpen(!dmsOpen)}
            className="w-full flex items-center gap-1 px-3 py-1 text-xs font-semibold text-white/70 hover:text-white uppercase tracking-wide"
          >
            <ChevronDown className={`w-3 h-3 transition-transform ${dmsOpen ? '' : '-rotate-90'}`} />
            Direct Messages
          </button>
          {dmsOpen && (
            <div className="mt-0.5">
              {workspaceMembers
                .filter((m) => m.id !== currentUser?.id)
                .map((member) => (
                  <button
                    key={member.id}
                    onClick={() => handleDMClick(member.id)}
                    className="w-full flex items-center gap-2 px-3 py-1 rounded-md text-sm text-white/70 hover:bg-white/10 hover:text-white transition-colors"
                  >
                    <div className="relative shrink-0">
                      <Avatar className="w-5 h-5">
                        <AvatarImage src={member.avatar_url ?? undefined} />
                        <AvatarFallback className="text-[9px]">
                          {getInitials(member.full_name || member.email)}
                        </AvatarFallback>
                      </Avatar>
                      <Circle
                        className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border border-[#3f0e40] ${statusColor[member.status]}`}
                        fill="currentColor"
                      />
                    </div>
                    <span className="truncate">
                      {member.full_name || member.email}
                    </span>
                  </button>
                ))}
            </div>
          )}
        </div>
      </div>

      {/* Current user footer */}
      {currentUser && (
        <div className="flex items-center gap-2 px-3 py-3 border-t border-white/10">
          <div className="relative">
            <Avatar className="w-7 h-7">
              <AvatarImage src={currentUser.avatar_url ?? undefined} />
              <AvatarFallback className="text-xs">
                {getInitials(currentUser.full_name || currentUser.email)}
              </AvatarFallback>
            </Avatar>
            <Circle
              className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border border-[#3f0e40] ${statusColor[currentUser.status]}`}
              fill="currentColor"
            />
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-sm font-medium truncate">
              {currentUser.full_name || currentUser.email}
            </div>
            {currentUser.status_message && (
              <div className="text-xs text-white/50 truncate">{currentUser.status_message}</div>
            )}
          </div>
          <button className="text-white/50 hover:text-white transition-colors">
            <Settings className="w-4 h-4" />
          </button>
        </div>
      )}

      <AddChannelModal open={addChannelOpen} onClose={() => setAddChannelOpen(false)} />
    </div>
  );
}
