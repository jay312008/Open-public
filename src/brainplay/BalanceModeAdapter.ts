import AsyncStorage from '@react-native-async-storage/async-storage';
import { BalanceModeState } from './types';

const STORAGE_PREFIX = 'learnymol_balance_mode_v1_';
const DEFAULT_DAILY_ALLOWANCE_SECONDS = 30 * 60; // 30 min daily baseline
const BONUS_PER_LESSON_SECONDS = 5 * 60; // +5 min per completed lesson
const MAX_DAILY_ALLOWANCE_SECONDS = 60 * 60; // Cap at 60 min/day

function todayKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function formatRemainingTime(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

function buildState(
  dateKey: string,
  usedSeconds: number,
  completedLessonsCount: number,
  warned10Min: boolean,
  warned2Min: boolean
): BalanceModeState {
  const rawBonus = Math.min(
    MAX_DAILY_ALLOWANCE_SECONDS - DEFAULT_DAILY_ALLOWANCE_SECONDS,
    Math.max(0, completedLessonsCount) * BONUS_PER_LESSON_SECONDS
  );
  const totalAllowance = DEFAULT_DAILY_ALLOWANCE_SECONDS + rawBonus;
  const remaining = Math.max(0, totalAllowance - usedSeconds);
  return {
    dateKey,
    baseAllowanceSeconds: DEFAULT_DAILY_ALLOWANCE_SECONDS,
    earnedBonusSeconds: rawBonus,
    usedSeconds,
    remainingSeconds: remaining,
    warned10Min,
    warned2Min,
    isExpired: remaining <= 0,
  };
}

export async function loadBalanceModeState(
  userId: string,
  completedLessonsCount: number
): Promise<BalanceModeState> {
  const key = `${STORAGE_PREFIX}${userId || 'guest'}`;
  const today = todayKey();
  try {
    const raw = await AsyncStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<BalanceModeState>;
      if (parsed.dateKey === today) {
        return buildState(
          today,
          Math.max(0, Number(parsed.usedSeconds ?? 0)),
          completedLessonsCount,
          Boolean(parsed.warned10Min),
          Boolean(parsed.warned2Min)
        );
      }
    }
  } catch {
    // fall through to fresh daily state
  }
  return buildState(today, 0, completedLessonsCount, false, false);
}

export async function recordBalancePlaySeconds(
  userId: string,
  deltaSeconds: number,
  completedLessonsCount: number
): Promise<{
  state: BalanceModeState;
  justCrossed10Min: boolean;
  justCrossed2Min: boolean;
  justExpired: boolean;
}> {
  const prev = await loadBalanceModeState(userId, completedLessonsCount);
  const nextUsed = prev.usedSeconds + Math.max(0, Math.round(deltaSeconds));
  const preliminary = buildState(
    prev.dateKey,
    nextUsed,
    completedLessonsCount,
    prev.warned10Min,
    prev.warned2Min
  );

  const justCrossed10Min =
    !prev.warned10Min && preliminary.remainingSeconds <= 600 && preliminary.remainingSeconds > 120;
  const justCrossed2Min =
    !prev.warned2Min && preliminary.remainingSeconds <= 120 && preliminary.remainingSeconds > 0;
  const justExpired = !prev.isExpired && preliminary.isExpired;

  const finalState: BalanceModeState = {
    ...preliminary,
    warned10Min: prev.warned10Min || justCrossed10Min || preliminary.remainingSeconds <= 600,
    warned2Min: prev.warned2Min || justCrossed2Min || preliminary.remainingSeconds <= 120,
  };

  try {
    await AsyncStorage.setItem(`${STORAGE_PREFIX}${userId || 'guest'}`, JSON.stringify(finalState));
  } catch {
    // non-fatal
  }

  return { state: finalState, justCrossed10Min, justCrossed2Min, justExpired };
}
