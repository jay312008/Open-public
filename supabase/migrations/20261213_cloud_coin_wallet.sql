-- ============================================================================
-- Learnly Cloud Coin Wallet (Anti-Cheat Server-Side Balances & Atomic RPCs)
-- Paste this entire file into Supabase Dashboard -> SQL Editor -> Run (once).
-- ============================================================================

create table if not exists public.cloud_wallets (
  user_id uuid primary key references auth.users(id) on delete cascade,
  balance integer not null default 30 check (balance >= 0),
  plan_tier text not null default 'free' check (plan_tier in ('free', 'scholar', 'pro', 'group_pass')),
  last_daily_claim_date text,
  updated_at timestamptz not null default now()
);

create table if not exists public.cloud_wallet_transactions (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  delta integer not null,
  reason text not null,
  category text not null default 'ai-chat',
  created_at timestamptz not null default now()
);

create index if not exists cloud_wallet_tx_user_idx
  on public.cloud_wallet_transactions (user_id, created_at desc);

alter table public.cloud_wallets enable row level security;
alter table public.cloud_wallet_transactions enable row level security;

-- Read-only RLS for users: users can READ their own wallet & history,
-- but CANNOT directly edit their balance from browser DevTools!
drop policy if exists cloud_wallets_read_own on public.cloud_wallets;
create policy cloud_wallets_read_own on public.cloud_wallets
  for select using (auth.uid() = user_id);

drop policy if exists cloud_wallet_tx_read_own on public.cloud_wallet_transactions;
create policy cloud_wallet_tx_read_own on public.cloud_wallet_transactions
  for select using (auth.uid() = user_id);

-- 1. Get or create wallet (30 Welcome Coins granted ONCE per account)
create or replace function public.wallet_get_or_create()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_row public.cloud_wallets%rowtype;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'not_authenticated');
  end if;

  insert into public.cloud_wallets (user_id, balance, plan_tier)
  values (v_uid, 30, 'free')
  on conflict (user_id) do nothing;

  insert into public.cloud_wallet_transactions (id, user_id, delta, reason, category)
  values ('welcome-' || v_uid::text, v_uid, 30, 'Welcome Learnly Coins bonus', 'test-topup')
  on conflict (id) do nothing;

  select * into v_row from public.cloud_wallets where user_id = v_uid;

  return jsonb_build_object(
    'ok', true,
    'balance', v_row.balance,
    'plan_tier', v_row.plan_tier,
    'last_daily_claim_date', v_row.last_daily_claim_date
  );
end;
$$;

-- 2. Atomically spend Coins (cannot go below 0)
create or replace function public.wallet_spend_coins(
  p_amount integer,
  p_reason text default 'AI usage',
  p_category text default 'ai-chat'
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_new_balance integer;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'not_authenticated');
  end if;
  if p_amount is null or p_amount <= 0 then
    return jsonb_build_object('ok', true);
  end if;

  perform public.wallet_get_or_create();

  update public.cloud_wallets
  set balance = balance - p_amount,
      updated_at = now()
  where user_id = v_uid and balance >= p_amount
  returning balance into v_new_balance;

  if not found then
    select balance into v_new_balance from public.cloud_wallets where user_id = v_uid;
    return jsonb_build_object('ok', false, 'error', 'insufficient_coins', 'balance', coalesce(v_new_balance, 0));
  end if;

  insert into public.cloud_wallet_transactions (id, user_id, delta, reason, category)
  values (
    'spend-' || extract(epoch from clock_timestamp())::bigint::text || '-' || substr(md5(random()::text), 1, 6),
    v_uid,
    -p_amount,
    coalesce(p_reason, 'AI usage'),
    coalesce(p_category, 'ai-chat')
  );

  return jsonb_build_object('ok', true, 'balance', v_new_balance);
end;
$$;

-- 3. Server-enforced Daily Check-In (+5 Coins/day, capped at 30 on Free plan)
create or replace function public.wallet_claim_daily_coins()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_today text := to_char(now() at time zone 'UTC', 'YYYY-MM-DD');
  v_row public.cloud_wallets%rowtype;
  v_bonus integer;
  v_new_balance integer;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'message', 'Sign in to claim daily Coins.');
  end if;

  perform public.wallet_get_or_create();
  select * into v_row from public.cloud_wallets where user_id = v_uid for update;

  if v_row.last_daily_claim_date = v_today then
    return jsonb_build_object(
      'ok', false,
      'balance', v_row.balance,
      'message', 'You already claimed your +5 daily Coins today. Come back tomorrow!'
    );
  end if;

  if v_row.plan_tier = 'free' and v_row.balance >= 30 then
    return jsonb_build_object(
      'ok', false,
      'balance', v_row.balance,
      'message', 'Free daily balance is capped at 30 Coins. Use your Coins or upgrade anytime!'
    );
  end if;

  v_bonus := case when v_row.plan_tier = 'free' then least(5, 30 - v_row.balance) else 5 end;

  update public.cloud_wallets
  set balance = balance + v_bonus,
      last_daily_claim_date = v_today,
      updated_at = now()
  where user_id = v_uid
  returning balance into v_new_balance;

  insert into public.cloud_wallet_transactions (id, user_id, delta, reason, category)
  values ('daily-' || v_uid::text || '-' || v_today, v_uid, v_bonus, 'Daily study check-in Coins', 'test-topup')
  on conflict (id) do nothing;

  return jsonb_build_object(
    'ok', true,
    'added', v_bonus,
    'balance', v_new_balance,
    'last_daily_claim_date', v_today,
    'message', '+' || v_bonus::text || ' Learnly Coins added to your wallet!'
  );
end;
$$;

-- 4. Idempotent Purchase Credit (same payment transId can never be credited twice)
create or replace function public.wallet_credit_purchase(
  p_coins integer,
  p_reason text,
  p_plan_tier text default null,
  p_tx_id text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_tx text := coalesce(nullif(trim(p_tx_id), ''), 'pay-' || extract(epoch from clock_timestamp())::bigint::text || '-' || substr(md5(random()::text), 1, 6));
  v_new_balance integer;
  v_new_tier text;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'not_authenticated');
  end if;
  if p_coins is null or p_coins <= 0 or p_coins > 5000 then
    return jsonb_build_object('ok', false, 'error', 'invalid_amount');
  end if;

  perform public.wallet_get_or_create();

  -- Idempotency check: if this transaction id was already credited, return current balance safely
  if exists (select 1 from public.cloud_wallet_transactions where id = v_tx) then
    select balance, plan_tier into v_new_balance, v_new_tier from public.cloud_wallets where user_id = v_uid;
    return jsonb_build_object('ok', true, 'duplicate', true, 'balance', v_new_balance, 'plan_tier', v_new_tier);
  end if;

  insert into public.cloud_wallet_transactions (id, user_id, delta, reason, category)
  values (v_tx, v_uid, p_coins, coalesce(p_reason, 'Learnly Coins purchase'), 'test-topup');

  update public.cloud_wallets
  set balance = balance + p_coins,
      plan_tier = case
        when p_plan_tier in ('free', 'scholar', 'pro', 'group_pass') then p_plan_tier
        else plan_tier
      end,
      updated_at = now()
  where user_id = v_uid
  returning balance, plan_tier into v_new_balance, v_new_tier;

  return jsonb_build_object('ok', true, 'balance', v_new_balance, 'plan_tier', v_new_tier);
end;
$$;

grant execute on function public.wallet_get_or_create() to authenticated;
grant execute on function public.wallet_spend_coins(integer, text, text) to authenticated;
grant execute on function public.wallet_claim_daily_coins() to authenticated;
grant execute on function public.wallet_credit_purchase(integer, text, text, text) to authenticated;
