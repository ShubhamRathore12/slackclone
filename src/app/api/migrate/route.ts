import { NextResponse } from 'next/server';

const RESET_SQL = `
drop table if exists public.reactions cascade;
drop table if exists public.messages cascade;
drop table if exists public.channel_members cascade;
drop table if exists public.channels cascade;
drop table if exists public.dm_channel_members cascade;
drop table if exists public.dm_channels cascade;
drop table if exists public.workspace_members cascade;
drop table if exists public.workspaces cascade;
drop table if exists public.users cascade;
drop function if exists public.get_my_workspace_ids cascade;
drop function if exists public.get_my_dm_channel_ids cascade;
drop function if exists public.handle_new_user cascade;
drop trigger if exists on_auth_user_created on auth.users;
`;

const SCHEMA_SQL = `
create extension if not exists "uuid-ossp";

create table public.users (
  id uuid references auth.users(id) on delete cascade primary key,
  email text not null,
  full_name text not null default '',
  avatar_url text,
  status text not null default 'offline' check (status in ('online','away','dnd','offline')),
  status_message text,
  created_at timestamptz not null default now()
);

create table public.workspaces (
  id uuid primary key default uuid_generate_v4(),
  name text not null,
  slug text not null unique,
  icon_url text,
  owner_id uuid references public.users(id) on delete cascade not null,
  created_at timestamptz not null default now()
);

create table public.workspace_members (
  id uuid primary key default uuid_generate_v4(),
  workspace_id uuid references public.workspaces(id) on delete cascade not null,
  user_id uuid references public.users(id) on delete cascade not null,
  role text not null default 'member' check (role in ('owner','admin','member')),
  created_at timestamptz not null default now(),
  unique(workspace_id, user_id)
);

create table public.channels (
  id uuid primary key default uuid_generate_v4(),
  workspace_id uuid references public.workspaces(id) on delete cascade not null,
  name text not null,
  description text,
  is_private boolean not null default false,
  created_by uuid references public.users(id) on delete set null,
  created_at timestamptz not null default now(),
  unique(workspace_id, name)
);

create table public.channel_members (
  id uuid primary key default uuid_generate_v4(),
  channel_id uuid references public.channels(id) on delete cascade not null,
  user_id uuid references public.users(id) on delete cascade not null,
  created_at timestamptz not null default now(),
  unique(channel_id, user_id)
);

create table public.messages (
  id uuid primary key default uuid_generate_v4(),
  channel_id uuid references public.channels(id) on delete cascade,
  dm_channel_id uuid,
  user_id uuid references public.users(id) on delete cascade not null,
  content text not null,
  edited_at timestamptz,
  thread_id uuid references public.messages(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table public.reactions (
  id uuid primary key default uuid_generate_v4(),
  message_id uuid references public.messages(id) on delete cascade not null,
  user_id uuid references public.users(id) on delete cascade not null,
  emoji text not null,
  created_at timestamptz not null default now(),
  unique(message_id, user_id, emoji)
);

create table public.dm_channels (
  id uuid primary key default uuid_generate_v4(),
  workspace_id uuid references public.workspaces(id) on delete cascade not null,
  created_at timestamptz not null default now()
);

create table public.dm_channel_members (
  id uuid primary key default uuid_generate_v4(),
  dm_channel_id uuid references public.dm_channels(id) on delete cascade not null,
  user_id uuid references public.users(id) on delete cascade not null,
  unique(dm_channel_id, user_id)
);

create or replace function public.get_my_workspace_ids()
returns setof uuid language sql security definer stable as $$
  select workspace_id from public.workspace_members where user_id = auth.uid();
$$;

create or replace function public.get_my_dm_channel_ids()
returns setof uuid language sql security definer stable as $$
  select dm_channel_id from public.dm_channel_members where user_id = auth.uid();
$$;

alter table public.users enable row level security;
alter table public.workspaces enable row level security;
alter table public.workspace_members enable row level security;
alter table public.channels enable row level security;
alter table public.channel_members enable row level security;
alter table public.messages enable row level security;
alter table public.reactions enable row level security;
alter table public.dm_channels enable row level security;
alter table public.dm_channel_members enable row level security;

create policy "Users can view all users" on public.users for select using (true);
create policy "Users can update own profile" on public.users for update using (auth.uid() = id);

create policy "Workspace members can view workspace" on public.workspaces for select
  using (id in (select public.get_my_workspace_ids()));
create policy "Authenticated users can create workspaces" on public.workspaces for insert
  with check (auth.uid() = owner_id);
create policy "Owner can update workspace" on public.workspaces for update using (auth.uid() = owner_id);

create policy "Members can view workspace members" on public.workspace_members for select
  using (workspace_id in (select public.get_my_workspace_ids()));
create policy "Users can join workspaces" on public.workspace_members for insert
  with check (auth.uid() = user_id);

create policy "Members can view public channels" on public.channels for select
  using (not is_private and workspace_id in (select public.get_my_workspace_ids()));
create policy "Channel members can view private channels" on public.channels for select
  using (is_private and exists (select 1 from public.channel_members where channel_id = id and user_id = auth.uid()));
create policy "Workspace members can create channels" on public.channels for insert
  with check (workspace_id in (select public.get_my_workspace_ids()));

create policy "Channel members can view members" on public.channel_members for select
  using (channel_id in (select cm.channel_id from public.channel_members cm where cm.user_id = auth.uid()));
create policy "Users can join channels" on public.channel_members for insert
  with check (auth.uid() = user_id);

create policy "Members can view channel messages" on public.messages for select
  using (
    (channel_id is not null and channel_id in (
      select c.id from public.channels c where c.workspace_id in (select public.get_my_workspace_ids())
    ))
    or
    (dm_channel_id is not null and dm_channel_id in (select public.get_my_dm_channel_ids()))
  );
create policy "Members can insert messages" on public.messages for insert with check (auth.uid() = user_id);
create policy "Users can update own messages" on public.messages for update using (auth.uid() = user_id);
create policy "Users can delete own messages" on public.messages for delete using (auth.uid() = user_id);

create policy "Anyone can view reactions" on public.reactions for select using (true);
create policy "Users can add reactions" on public.reactions for insert with check (auth.uid() = user_id);
create policy "Users can remove own reactions" on public.reactions for delete using (auth.uid() = user_id);

create policy "DM members can view DM channels" on public.dm_channels for select
  using (id in (select public.get_my_dm_channel_ids()));
create policy "Authenticated users can create DM channels" on public.dm_channels for insert
  with check (auth.uid() is not null);

create policy "DM members can view DM members" on public.dm_channel_members for select
  using (dm_channel_id in (select public.get_my_dm_channel_ids()));
create policy "Users can be added to DM channels" on public.dm_channel_members for insert
  with check (auth.uid() is not null);

create index idx_messages_channel_id_created_at on public.messages (channel_id, created_at desc) where channel_id is not null;
create index idx_messages_dm_channel_id_created_at on public.messages (dm_channel_id, created_at desc) where dm_channel_id is not null;
create index idx_messages_thread_id_created_at on public.messages (thread_id, created_at asc) where thread_id is not null;
create index idx_messages_user_id on public.messages (user_id);
create index idx_reactions_message_id on public.reactions (message_id);
create index idx_workspace_members_user_id on public.workspace_members (user_id);
create index idx_workspace_members_workspace_id on public.workspace_members (workspace_id);
create index idx_channel_members_user_id on public.channel_members (user_id);
create index idx_channel_members_channel_id on public.channel_members (channel_id);
create index idx_dm_channel_members_user_id on public.dm_channel_members (user_id);
create index idx_dm_channel_members_channel_id on public.dm_channel_members (dm_channel_id);
create index idx_channels_workspace_id on public.channels (workspace_id);

create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.users (id, email, full_name, avatar_url)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
    new.raw_user_meta_data->>'avatar_url'
  );
  return new;
end;
$$ language plpgsql security definer;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

alter publication supabase_realtime add table public.messages;
alter publication supabase_realtime add table public.reactions;
alter publication supabase_realtime add table public.users;
`;

export async function GET() {
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;

  if (!serviceRoleKey) {
    return NextResponse.json({ error: 'SUPABASE_SERVICE_ROLE_KEY not set in .env.local' }, { status: 400 });
  }

  const results: string[] = [];

  async function runSQL(label: string, sql: string) {
    const res = await fetch(`${supabaseUrl}/rest/v1/rpc/exec_sql`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${serviceRoleKey}`,
        'apikey': serviceRoleKey,
      },
      body: JSON.stringify({ sql }),
    });
    // Try the pg_meta endpoint instead
    const res2 = await fetch(`${supabaseUrl}/pg/query`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${serviceRoleKey}`,
        'apikey': serviceRoleKey,
      },
      body: JSON.stringify({ query: sql }),
    });
    const text = await res2.text();
    results.push(`${label}: ${res2.status} ${text.slice(0, 200)}`);
    return res2.ok;
  }

  // Use the Supabase Management API
  const mgmtRes = await fetch(
    `https://api.supabase.com/v1/projects/${process.env.SUPABASE_PROJECT_REF}/database/query`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${process.env.SUPABASE_ACCESS_TOKEN}`,
      },
      body: JSON.stringify({ query: RESET_SQL + SCHEMA_SQL }),
    }
  );

  if (!mgmtRes.ok) {
    // Fallback: run via SQL over REST using service role
    results.push('Management API failed, check SUPABASE_ACCESS_TOKEN');
  } else {
    const data = await mgmtRes.json();
    results.push('Migration complete: ' + JSON.stringify(data).slice(0, 300));
  }

  return NextResponse.json({ results });
}
