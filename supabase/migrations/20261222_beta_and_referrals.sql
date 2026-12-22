-- Selected-Student Private Beta (48h Trial) & Authorized Referral Portal
CREATE TABLE IF NOT EXISTS public.beta_access (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  authorized_by uuid REFERENCES auth.users(id),
  trial_hours integer NOT NULL DEFAULT 48,
  activated_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '48 hours'),
  feedback text,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'expired', 'revoked')),
  UNIQUE (user_id)
);

CREATE TABLE IF NOT EXISTS public.referral_accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  referral_code text NOT NULL UNIQUE,
  is_authorized boolean NOT NULL DEFAULT false,
  reward_credits_per_referral integer NOT NULL DEFAULT 10,
  commission_rate_pct numeric(5,2) NOT NULL DEFAULT 0.00,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id)
);

CREATE TABLE IF NOT EXISTS public.referral_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  referrer_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  referred_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  verified boolean NOT NULL DEFAULT false,
  subscribed_plan text,
  commission_amount numeric(10,2) NOT NULL DEFAULT 0.00,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'paid', 'rejected')),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (referred_user_id)
);

CREATE TABLE IF NOT EXISTS public.referral_payouts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  referrer_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  amount numeric(10,2) NOT NULL,
  reference text,
  paid_by uuid REFERENCES auth.users(id),
  paid_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.beta_access ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.referral_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.referral_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.referral_payouts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users read own beta access"
  ON public.beta_access FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users read own referral account"
  ON public.referral_accounts FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Referrers read own anonymized referral events"
  ON public.referral_events FOR SELECT
  USING (auth.uid() = referrer_user_id);

CREATE POLICY "Referrers read own payouts"
  ON public.referral_payouts FOR SELECT
  USING (auth.uid() = referrer_user_id);
