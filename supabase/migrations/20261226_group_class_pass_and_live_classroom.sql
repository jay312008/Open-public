-- ============================================================================
-- Learnly: Group / Class Pass Subscription, Shared Wallet, Group Timetable
-- & Shared Live Classroom (Supabase Realtime)
-- ============================================================================

-- 1. Group / Class Pass Groups
create table if not exists public.group_pass_groups (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  owner_name text not null default 'Group Owner',
  owner_email text not null default '',
  name text not null,
  subject text not null default 'General',
  tier text not null default 'group_pass',
  price_xaf integer not null default 8500,
  max_seats integer not null default 15,
  subscription_status text not null default 'active'
    check (subscription_status in ('active', 'cancelled_pending_expiry', 'expired', 'past_due')),
  cancel_at_period_end boolean not null default false,
  is_test_mode boolean not null default false,
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Group Members (Owner + up to 14 invited members = 15 max seats)
create table if not exists public.group_pass_members (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.group_pass_groups(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  email text not null,
  display_name text not null,
  role text not null default 'member' check (role in ('owner', 'member')),
  status text not null default 'active' check (status in ('active', 'removed', 'left')),
  joined_at timestamptz not null default now(),
  unique (group_id, user_id)
);

create index if not exists idx_gpm_user_active
  on public.group_pass_members (user_id) where status = 'active';

-- 3. Group Invitations (Email-bound, expiring, secure code)
create table if not exists public.group_pass_invitations (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.group_pass_groups(id) on delete cascade,
  invited_email text not null,
  invited_by uuid not null references auth.users(id) on delete cascade,
  invite_code text not null unique,
  status text not null default 'pending'
    check (status in ('pending', 'accepted', 'declined', 'cancelled', 'expired')),
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_gpi_email_pending
  on public.group_pass_invitations (lower(invited_email)) where status = 'pending';

-- 4. Shared Group Coin Wallet (ONE wallet per group: 1,200 base + 400 bonus = 1,600/mo)
create table if not exists public.group_pass_wallets (
  group_id uuid primary key references public.group_pass_groups(id) on delete cascade,
  balance integer not null default 1600 check (balance >= 0),
  monthly_base integer not null default 1200,
  monthly_bonus integer not null default 400,
  monthly_total integer not null default 1600,
  period_start timestamptz not null default now(),
  period_end timestamptz not null,
  updated_at timestamptz not null default now()
);

-- 5. Shared Wallet Transactions Ledger (Auditable & Idempotent)
create table if not exists public.group_pass_wallet_transactions (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.group_pass_groups(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  user_name text not null default 'System',
  amount integer not null, -- negative for spend, positive for allocation/renewal
  balance_after integer not null check (balance_after >= 0),
  tx_type text not null check (tx_type in ('allocation', 'bonus', 'spend', 'renewal')),
  description text not null,
  idempotency_key text unique,
  created_at timestamptz not null default now()
);

create index if not exists idx_gpwt_group_created
  on public.group_pass_wallet_transactions (group_id, created_at desc);

-- 6. Group Study Timetable (Scheduled group sessions with Molly reminders)
create table if not exists public.group_study_timetable (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.group_pass_groups(id) on delete cascade,
  created_by uuid references auth.users(id) on delete set null,
  created_by_name text not null default 'Member',
  title text not null,
  subject text not null,
  topic text not null,
  scheduled_at timestamptz not null,
  reminder_sent boolean not null default false,
  created_at timestamptz not null default now()
);

-- 7. Shared Live Classroom Sessions (One AI teacher -> broadcast to whole group)
create table if not exists public.group_live_lessons (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.group_pass_groups(id) on delete cascade,
  started_by uuid references auth.users(id) on delete set null,
  teacher_name text not null default 'Molly · AI Teacher',
  topic text not null,
  teaching_mode text not null default 'interactive' check (teaching_mode in ('interactive', 'continuous')),
  status text not null default 'live' check (status in ('live', 'ended')),
  created_at timestamptz not null default now(),
  ended_at timestamptz
);

create table if not exists public.group_live_lesson_messages (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid not null references public.group_live_lessons(id) on delete cascade,
  group_id uuid not null references public.group_pass_groups(id) on delete cascade,
  sender_id uuid references auth.users(id) on delete set null,
  sender_name text not null,
  role text not null check (role in ('teacher', 'student', 'quiz')),
  content text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.group_live_raised_hands (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid not null references public.group_live_lessons(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  user_name text not null,
  question text not null,
  status text not null default 'waiting' check (status in ('waiting', 'answered', 'dismissed')),
  created_at timestamptz not null default now()
);

-- ============================================================================
-- Atomic & Idempotent Shared Wallet Functions
-- ============================================================================

create or replace function public.spend_group_pass_coins(
  p_group_id uuid,
  p_user_id uuid,
  p_user_name text,
  p_amount integer,
  p_description text,
  p_idempotency_key text
) returns table (ok boolean, remaining_balance integer, message text)
language plpgsql
security definer
as $$
declare
  v_balance integer;
  v_status text;
  v_expires timestamptz;
  v_is_member boolean;
begin
  if p_amount <= 0 then
    return query select false, 0, 'Amount must be positive';
    return;
  end if;

  -- Idempotency check
  if exists (select 1 from public.group_pass_wallet_transactions where idempotency_key = p_idempotency_key) then
    select balance into v_balance from public.group_pass_wallets where group_id = p_group_id;
    return query select true, coalesce(v_balance, 0), 'Already processed';
    return;
  end if;

  -- Verify active membership
  select exists (
    select 1 from public.group_pass_members
    where group_id = p_group_id and user_id = p_user_id and status = 'active'
  ) into v_is_member;

  if not v_is_member then
    return query select false, 0, 'Not an active member of this Group / Class Pass';
    return;
  end if;

  -- Verify active subscription
  select subscription_status, expires_at into v_status, v_expires
  from public.group_pass_groups where id = p_group_id;

  if v_status = 'expired' or v_expires < now() then
    return query select false, 0, 'Group / Class Pass subscription has expired';
    return;
  end if;

  -- Lock wallet row atomically to prevent concurrent overdrafts
  select balance into v_balance
  from public.group_pass_wallets
  where group_id = p_group_id
  for update;

  if v_balance is null or v_balance < p_amount then
    return query select false, coalesce(v_balance, 0), 'Insufficient shared group coins';
    return;
  end if;

  update public.group_pass_wallets
  set balance = balance - p_amount, updated_at = now()
  where group_id = p_group_id
  returning balance into v_balance;

  insert into public.group_pass_wallet_transactions
    (group_id, user_id, user_name, amount, balance_after, tx_type, description, idempotency_key)
  values
    (p_group_id, p_user_id, p_user_name, -p_amount, v_balance, 'spend', p_description, p_idempotency_key);

  return query select true, v_balance, 'Deducted successfully';
end;
$$;

create or replace function public.renew_group_pass_wallet(
  p_group_id uuid,
  p_new_expires_at timestamptz,
  p_idempotency_key text
) returns boolean
language plpgsql
security definer
as $$
begin
  if exists (select 1 from public.group_pass_wallet_transactions where idempotency_key = p_idempotency_key) then
    return true;
  end if;

  update public.group_pass_groups
  set subscription_status = 'active',
      cancel_at_period_end = false,
      expires_at = p_new_expires_at,
      updated_at = now()
  where id = p_group_id;

  update public.group_pass_wallets
  set balance = 1600,
      monthly_base = 1200,
      monthly_bonus = 400,
      monthly_total = 1600,
      period_start = now(),
      period_end = p_new_expires_at,
      updated_at = now()
  where group_id = p_group_id;

  insert into public.group_pass_wallet_transactions
    (group_id, user_name, amount, balance_after, tx_type, description, idempotency_key)
  values
    (p_group_id, 'System', 1600, 1600, 'renewal', 'Monthly Group/Class Pass renewal (1,200 base + 400 group bonus)', p_idempotency_key);

  return true;
end;
$$;

-- ============================================================================
-- Row Level Security (RLS)
-- ============================================================================
alter table public.group_pass_groups enable row level security;
alter table public.group_pass_members enable row level security;
alter table public.group_pass_invitations enable row level security;
alter table public.group_pass_wallets enable row level security;
alter table public.group_pass_wallet_transactions enable row level security;
alter table public.group_study_timetable enable row level security;
alter table public.group_live_lessons enable row level security;
alter table public.group_live_lesson_messages enable row level security;
alter table public.group_live_raised_hands enable row level security;

-- Active members can read their own group, wallet, transactions, timetable, and live classroom
create policy "Members read own group" on public.group_pass_groups
  for select using (
    owner_id = auth.uid() or exists (
      select 1 from public.group_pass_members m
      where m.group_id = id and m.user_id = auth.uid() and m.status = 'active'
    )
  );

create policy "Owner updates own group" on public.group_pass_groups
  for update using (owner_id = auth.uid());

create policy "Members read group members" on public.group_pass_members
  for select using (
    exists (
      select 1 from public.group_pass_members m
      where m.group_id = group_id and m.user_id = auth.uid() and m.status = 'active'
    )
  );

create policy "Owner manages invitations" on public.group_pass_invitations
  for all using (
    exists (
      select 1 from public.group_pass_groups g
      where g.id = group_id and g.owner_id = auth.uid()
    )
  );

create policy "Members read group wallet" on public.group_pass_wallets
  for select using (
    exists (
      select 1 from public.group_pass_members m
      where m.group_id = group_id and m.user_id = auth.uid() and m.status = 'active'
    )
  );

create policy "Members read wallet transactions" on public.group_pass_wallet_transactions
  for select using (
    exists (
      select 1 from public.group_pass_members m
      where m.group_id = group_id and m.user_id = auth.uid() and m.status = 'active'
    )
  );

create policy "Members read and create timetable" on public.group_study_timetable
  for all using (
    exists (
      select 1 from public.group_pass_members m
      where m.group_id = group_id and m.user_id = auth.uid() and m.status = 'active'
    )
  );

create policy "Members access live classroom" on public.group_live_lessons
  for all using (
    exists (
      select 1 from public.group_pass_members m
      where m.group_id = group_id and m.user_id = auth.uid() and m.status = 'active'
    )
  );

create policy "Members access live classroom messages" on public.group_live_lesson_messages
  for all using (
    exists (
      select 1 from public.group_pass_members m
      where m.group_id = group_id and m.user_id = auth.uid() and m.status = 'active'
    )
  );

create policy "Members access live raised hands" on public.group_live_raised_hands
  for all using (
    exists (
      select 1 from public.group_pass_members m
      where exists (
        select 1 from public.group_live_lessons l
        where l.id = lesson_id and l.group_id = m.group_id
      ) and m.user_id = auth.uid() and m.status = 'active'
    )
  );
