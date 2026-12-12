-- LearnyMol community cloud (posts, likes, comments, follows, study groups, group chat).
-- Run once in the Supabase SQL editor. Ids are client-generated text so offline-created rows sync cleanly.
-- Reads are open to everyone (public content); writes require a signed-in user and own-row checks.

create table if not exists public.cloud_posts (
  id text primary key,
  author_id uuid not null,
  author_name text not null default '',
  author_username text not null default '',
  author_avatar text not null default '',
  author_bg text not null default '',
  subject_tag text,
  content text not null,
  image_uri text,
  group_id text,
  created_at timestamptz not null default now()
);

create table if not exists public.cloud_post_likes (
  post_id text not null,
  user_id uuid not null,
  primary key (post_id, user_id)
);

create table if not exists public.cloud_post_comments (
  id text primary key,
  post_id text not null,
  author_id uuid not null,
  author_name text not null default '',
  author_username text not null default '',
  author_avatar text not null default '',
  content text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.cloud_follows (
  follower_id uuid not null,
  followee_id text not null,
  primary key (follower_id, followee_id)
);

create table if not exists public.cloud_groups (
  id text primary key,
  owner_id uuid not null,
  name text not null,
  subject text not null default 'General',
  description text not null default '',
  is_private boolean not null default true,
  invite_code text,
  meta jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.cloud_group_members (
  group_id text not null,
  user_id uuid not null,
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id)
);

create table if not exists public.cloud_group_messages (
  id text primary key,
  group_id text not null,
  sender_id uuid not null,
  sender_name text not null default '',
  sender_avatar text not null default '',
  body text not null,
  created_at timestamptz not null default now()
);
create index if not exists cloud_group_messages_group_idx on public.cloud_group_messages (group_id, created_at);

-- Public quizzes / AI teachers / other shareable items (kind = 'quiz' | 'teacher' | ...)
create table if not exists public.cloud_public_items (
  id text primary key,
  kind text not null,
  owner_id uuid not null,
  title text not null default '',
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

alter table public.cloud_posts enable row level security;
alter table public.cloud_post_likes enable row level security;
alter table public.cloud_post_comments enable row level security;
alter table public.cloud_follows enable row level security;
alter table public.cloud_groups enable row level security;
alter table public.cloud_group_members enable row level security;
alter table public.cloud_group_messages enable row level security;
alter table public.cloud_public_items enable row level security;

-- Everyone can read community content. (Private group rooms are only discoverable by invite code in the app;
-- tighten later with membership-based policies if needed.)
do $$
declare t text;
begin
  foreach t in array array['cloud_posts','cloud_post_likes','cloud_post_comments','cloud_follows','cloud_groups','cloud_group_members','cloud_group_messages','cloud_public_items'] loop
    execute format('drop policy if exists "%s_read" on public.%I', t, t);
    execute format('create policy "%s_read" on public.%I for select using (true)', t, t);
  end loop;
end $$;

-- Writes: only as yourself.
drop policy if exists cloud_posts_write on public.cloud_posts;
create policy cloud_posts_write on public.cloud_posts for all using (auth.uid() = author_id) with check (auth.uid() = author_id);
drop policy if exists cloud_likes_write on public.cloud_post_likes;
create policy cloud_likes_write on public.cloud_post_likes for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists cloud_comments_write on public.cloud_post_comments;
create policy cloud_comments_write on public.cloud_post_comments for all using (auth.uid() = author_id) with check (auth.uid() = author_id);
drop policy if exists cloud_follows_write on public.cloud_follows;
create policy cloud_follows_write on public.cloud_follows for all using (auth.uid() = follower_id) with check (auth.uid() = follower_id);
drop policy if exists cloud_groups_write on public.cloud_groups;
create policy cloud_groups_write on public.cloud_groups for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);
drop policy if exists cloud_members_write on public.cloud_group_members;
create policy cloud_members_write on public.cloud_group_members for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists cloud_messages_write on public.cloud_group_messages;
create policy cloud_messages_write on public.cloud_group_messages for all using (auth.uid() = sender_id) with check (auth.uid() = sender_id);
drop policy if exists cloud_items_write on public.cloud_public_items;
create policy cloud_items_write on public.cloud_public_items for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);

-- Realtime for group chat + posts
do $$ begin
  begin alter publication supabase_realtime add table public.cloud_group_messages; exception when others then null; end;
  begin alter publication supabase_realtime add table public.cloud_posts; exception when others then null; end;
end $$;
