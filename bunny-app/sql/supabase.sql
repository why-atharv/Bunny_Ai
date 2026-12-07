-- BUNNY — Supabase schema
-- Run this once in the SQL editor of your Supabase project.

create extension if not exists "pgcrypto";

create table if not exists public.chat_sessions (
  id uuid primary key default gen_random_uuid(),
  user_label text,
  created_at timestamptz not null default now()
);

create table if not exists public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.chat_sessions(id) on delete cascade,
  role text not null check (role in ('user','assistant')),
  content text not null,
  language text default 'en',
  created_at timestamptz not null default now()
);

create index if not exists chat_messages_session_idx
  on public.chat_messages (session_id, created_at);

create index if not exists chat_sessions_created_idx
  on public.chat_sessions (created_at desc);

-- Per-user accounts: every row belongs to the signed-in user (Supabase Auth,
-- email one-time code). Safe to re-run on an existing database.
alter table public.chat_sessions
  add column if not exists user_id uuid default auth.uid() references auth.users(id) on delete cascade;
alter table public.chat_messages
  add column if not exists user_id uuid default auth.uid() references auth.users(id) on delete cascade;

create index if not exists chat_sessions_user_idx on public.chat_sessions (user_id);
create index if not exists chat_messages_user_idx on public.chat_messages (user_id);

-- Row Level Security: each user can only see, add and delete their own rows.
alter table public.chat_sessions enable row level security;
alter table public.chat_messages enable row level security;

-- Remove the old open policies from earlier versions of this file
drop policy if exists "anon_all_sessions" on public.chat_sessions;
drop policy if exists "anon_all_messages" on public.chat_messages;

drop policy if exists "own_sessions" on public.chat_sessions;
create policy "own_sessions"
  on public.chat_sessions
  for all
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop policy if exists "own_messages" on public.chat_messages;
create policy "own_messages"
  on public.chat_messages
  for all
  to authenticated
  using (user_id = auth.uid())
  with check (
    user_id = auth.uid()
    and exists (select 1 from public.chat_sessions s where s.id = session_id and s.user_id = auth.uid())
  );