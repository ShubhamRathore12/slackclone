export type User = {
  id: string;
  email: string;
  full_name: string;
  avatar_url: string | null;
  status: 'online' | 'away' | 'dnd' | 'offline';
  status_message: string | null;
  created_at: string;
};

export type Workspace = {
  id: string;
  name: string;
  slug: string;
  icon_url: string | null;
  owner_id: string;
  created_at: string;
};

export type WorkspaceMember = {
  id: string;
  workspace_id: string;
  user_id: string;
  role: 'owner' | 'admin' | 'member';
  user?: User;
};

export type Channel = {
  id: string;
  workspace_id: string;
  name: string;
  description: string | null;
  is_private: boolean;
  created_by: string;
  created_at: string;
  unread_count?: number;
};

export type Message = {
  id: string;
  channel_id: string | null;
  dm_channel_id: string | null;
  user_id: string;
  content: string;
  edited_at: string | null;
  thread_id: string | null;
  reply_count?: number;
  created_at: string;
  user?: User;
  reactions?: Reaction[];
};

export type Reaction = {
  id: string;
  message_id: string;
  user_id: string;
  emoji: string;
  created_at: string;
  user?: User;
};

export type DMChannel = {
  id: string;
  workspace_id: string;
  created_at: string;
  members?: User[];
  last_message?: Message;
  unread_count?: number;
};

export type DMChannelMember = {
  id: string;
  dm_channel_id: string;
  user_id: string;
};
