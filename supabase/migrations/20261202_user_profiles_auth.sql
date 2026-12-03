-- LearnyMol User Cloud Profiles (for Google & Email/Password Auth Sync)
create table if not exists public.user_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  display_name text,
  education_level text default 'O-Level',
  academic_stream text default 'General',
  selected_subject_ids jsonb default '[]'::jsonb,
  selected_subjects jsonb default '[]'::jsonb,
  teacher_preferences jsonb,
  xp integer default 0,
  streak_days integer default 1,
  updated_at timestamptz not null default now()
);

alter table public.user_profiles enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies where tablename = 'user_profiles' and policyname = 'Users can read own profile'
  ) then
    create policy "Users can read own profile"
      on public.user_profiles for select using (auth.uid() = id);
  end if;

  if not exists (
    select 1 from pg_policies where tablename = 'user_profiles' and policyname = 'Users can upsert own profile'
  ) then
    create policy "Users can upsert own profile"
      on public.user_profiles for insert with check (auth.uid() = id);
  end if;

  if not exists (
    select 1 from pg_policies where tablename = 'user_profiles' and policyname = 'Users can update own profile'
  ) then
    create policy "Users can update own profile"
      on public.user_profiles for update using (auth.uid() = id);
  end if;
end $$;
