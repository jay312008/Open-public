-- Remote Admin Announcements & Play Store Update Shield
create table if not exists public.app_announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  message text not null default '',
  slides jsonb not null default '[]'::jsonb,
  video_url text,
  cta_label text,
  cta_target text,
  is_store_update boolean not null default false,
  allow_skip boolean not null default true,
  active boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.app_announcements enable row level security;

create policy "Anyone can read active announcements"
  on public.app_announcements for select
  using (active = true);
