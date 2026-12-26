import AsyncStorage from '@react-native-async-storage/async-storage';
import type { PlanTierId } from '@/constants/pricing';

export const GROUP_IMAGE_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

export interface GroupPlanPolicy {
  dailyImageLimit: number;
  maxCoverImageKb: number;
  planLabel: string;
}

export const GROUP_PLAN_POLICIES: Record<PlanTierId, GroupPlanPolicy> = {
  free: { dailyImageLimit: 5, maxCoverImageKb: 200, planLabel: 'Free Starter' },
  scholar: { dailyImageLimit: 15, maxCoverImageKb: 400, planLabel: 'Scholar' },
  pro: { dailyImageLimit: 30, maxCoverImageKb: 800, planLabel: 'Pro' },
  group_pass: { dailyImageLimit: 50, maxCoverImageKb: 1024, planLabel: 'Group Pass' },
};

export function getGroupPlanPolicy(plan?: string): GroupPlanPolicy {
  const key = (plan || 'free') as PlanTierId;
  return GROUP_PLAN_POLICIES[key] ?? GROUP_PLAN_POLICIES.free;
}

function todayKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

const DAILY_IMG_COUNT_PREFIX = 'learnymol_grp_img_count_v1_';

export async function getTodayGroupImageUploads(): Promise<number> {
  try {
    const raw = await AsyncStorage.getItem(`${DAILY_IMG_COUNT_PREFIX}${todayKey()}`);
    return raw ? Math.max(0, parseInt(raw, 10) || 0) : 0;
  } catch {
    return 0;
  }
}

export async function incrementTodayGroupImageUploads(): Promise<number> {
  const next = (await getTodayGroupImageUploads()) + 1;
  try {
    await AsyncStorage.setItem(`${DAILY_IMG_COUNT_PREFIX}${todayKey()}`, String(next));
  } catch {
    // non-fatal
  }
  return next;
}
