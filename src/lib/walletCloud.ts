import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import type { CreditTransactionItem } from '@/types/models';
import type { PlanTierId } from '@/constants/pricing';

export interface CloudWalletSnapshot {
  balance: number;
  planTier: PlanTierId;
  lastDailyClaimDate?: string;
  transactions: CreditTransactionItem[];
}

async function getSignedInUid(): Promise<string | null> {
  if (!isSupabaseConfigured || !supabase) return null;
  try {
    const { data } = await supabase.auth.getSession();
    return data.session?.user?.id ?? null;
  } catch {
    return null;
  }
}

/** Pulls the authoritative server-side Coin wallet & recent transactions for the signed-in user. */
export async function fetchCloudWallet(): Promise<CloudWalletSnapshot | null> {
  const uid = await getSignedInUid();
  if (!uid || !supabase) return null;
  try {
    const { data, error } = await supabase.rpc('wallet_get_or_create');
    if (error || !data?.ok) return null;

    const { data: txRows } = await supabase
      .from('cloud_wallet_transactions')
      .select('id, delta, reason, category, created_at')
      .eq('user_id', uid)
      .order('created_at', { ascending: false })
      .limit(50);

    const transactions: CreditTransactionItem[] = (txRows ?? []).map((r: any) => ({
      id: String(r.id),
      delta: Number(r.delta) || 0,
      reason: String(r.reason || 'Coin activity'),
      category: (r.category as CreditTransactionItem['category']) || 'ai-chat',
      createdAt: r.created_at
        ? new Date(r.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        : '',
    }));

    return {
      balance: Number(data.balance ?? 30),
      planTier: (data.plan_tier as PlanTierId) || 'free',
      lastDailyClaimDate: data.last_daily_claim_date ?? undefined,
      transactions,
    };
  } catch {
    return null;
  }
}

/** Atomically deducts Coins on Supabase and returns the authoritative balance. */
export async function spendCloudCoins(
  amount: number,
  reason: string,
  category: CreditTransactionItem['category']
): Promise<{ ok: boolean; balance?: number } | null> {
  const uid = await getSignedInUid();
  if (!uid || !supabase) return null;
  try {
    const { data, error } = await supabase.rpc('wallet_spend_coins', {
      p_amount: amount,
      p_reason: reason,
      p_category: category,
    });
    if (error || !data) return null;
    return {
      ok: Boolean(data.ok),
      balance: typeof data.balance === 'number' ? data.balance : undefined,
    };
  } catch {
    return null;
  }
}

/** Server-verified daily +5 Coin check-in (cannot be cheated by changing device clock). */
export async function claimCloudDailyCoins(): Promise<{
  ok: boolean;
  balance?: number;
  lastDailyClaimDate?: string;
  message: string;
} | null> {
  const uid = await getSignedInUid();
  if (!uid || !supabase) return null;
  try {
    const { data, error } = await supabase.rpc('wallet_claim_daily_coins');
    if (error || !data) return null;
    return {
      ok: Boolean(data.ok),
      balance: typeof data.balance === 'number' ? data.balance : undefined,
      lastDailyClaimDate: data.last_daily_claim_date ?? undefined,
      message: String(data.message || ''),
    };
  } catch {
    return null;
  }
}

/** Idempotently credits purchased Coins & plan tier on Supabase (duplicate transId is safely ignored). */
export async function creditCloudPurchase(
  coins: number,
  reason: string,
  planTier?: PlanTierId,
  txId?: string
): Promise<{ ok: boolean; balance?: number; planTier?: PlanTierId } | null> {
  const uid = await getSignedInUid();
  if (!uid || !supabase) return null;
  try {
    const { data, error } = await supabase.rpc('wallet_credit_purchase', {
      p_coins: coins,
      p_reason: reason,
      p_plan_tier: planTier ?? null,
      p_tx_id: txId ?? null,
    });
    if (error || !data) return null;
    return {
      ok: Boolean(data.ok),
      balance: typeof data.balance === 'number' ? data.balance : undefined,
      planTier: (data.plan_tier as PlanTierId) || undefined,
    };
  } catch {
    return null;
  }
}
