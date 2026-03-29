-- =====================
-- RESET: drop everything and start clean
-- Run this first if you hit errors, then run schema.sql
-- =====================
drop table if exists public.reactions cascade;
drop table if exists public.messages cascade;
drop table if exists public.channel_members cascade;
drop table if exists public.channels cascade;
drop table if exists public.dm_channel_members cascade;
drop table if exists public.dm_channels cascade;
drop table if exists public.workspace_members cascade;
drop table if exists public.workspaces cascade;
drop table if exists public.users cascade;
drop function if exists public.handle_new_user cascade;
drop trigger if exists on_auth_user_created on auth.users;
