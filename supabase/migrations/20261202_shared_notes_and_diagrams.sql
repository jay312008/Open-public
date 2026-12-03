-- Shared topic notes & educational diagrams cache for LearnyMol
-- Allows the first student to generate/fetch a topic's notes or diagram once,
-- and every future student to load it in ~0.2s for $0.

create table if not exists public.shared_topic_notes (
  cache_key text primary key,
  subject text not null,
  level text not null,
  topic text not null,
  payload jsonb not null,
  created_at timestamptz not null default now()
);

create table if not exists public.shared_diagrams (
  topic_key text primary key,
  title text not null,
  image_url text not null,
  source text not null,
  attribution text,
  created_at timestamptz not null default now()
);

alter table public.shared_topic_notes enable row level security;
alter table public.shared_diagrams enable row level security;

-- Public read/insert/update policies for shared open educational notes & diagrams
do $$
begin
  if not exists (
    select 1 from pg_policies where tablename = 'shared_topic_notes' and policyname = 'Allow public read shared_topic_notes'
  ) then
    create policy "Allow public read shared_topic_notes"
      on public.shared_topic_notes for select using (true);
  end if;

  if not exists (
    select 1 from pg_policies where tablename = 'shared_topic_notes' and policyname = 'Allow public write shared_topic_notes'
  ) then
    create policy "Allow public write shared_topic_notes"
      on public.shared_topic_notes for insert with check (true);
  end if;

  if not exists (
    select 1 from pg_policies where tablename = 'shared_diagrams' and policyname = 'Allow public read shared_diagrams'
  ) then
    create policy "Allow public read shared_diagrams"
      on public.shared_diagrams for select using (true);
  end if;

  if not exists (
    select 1 from pg_policies where tablename = 'shared_diagrams' and policyname = 'Allow public write shared_diagrams'
  ) then
    create policy "Allow public write shared_diagrams"
      on public.shared_diagrams for insert with check (true);
  end if;
end $$;
