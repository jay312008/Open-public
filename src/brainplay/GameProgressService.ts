import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  BrainPlayGameId,
  BrainPlayStats,
  GameDifficulty,
  GameProgressRecord,
  GameSessionResult,
} from './types';

const STORAGE_PREFIX = 'learnymol_brainplay_progress_v1_';

function dateKey(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function yesterdayKey(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return dateKey(d);
}

export interface AchievementDef {
  id: string;
  title: string;
  subtitle: string;
  icon: 'trophy-outline' | 'flame-outline' | 'ribbon-outline' | 'sparkles-outline' | 'star-outline';
}

export const BRAINPLAY_ACHIEVEMENTS: AchievementDef[] = [
  { id: 'first_win', title: 'First Victory', subtitle: 'Complete your first BrainPlay game', icon: 'trophy-outline' },
  { id: 'five_games', title: 'Curious Explorer', subtitle: 'Complete 5 BrainPlay sessions', icon: 'sparkles-outline' },
  { id: 'multi_subject', title: 'All-Rounder', subtitle: 'Play 3 different BrainPlay games', icon: 'ribbon-outline' },
  { id: 'sharp_mind', title: 'Sharp Accuracy', subtitle: 'Score 90%+ accuracy in any game', icon: 'star-outline' },
  { id: 'streak_3', title: '3-Day Play Streak', subtitle: 'Play BrainPlay 3 days in a row', icon: 'flame-outline' },
];

export function createEmptyStats(userId: string): BrainPlayStats {
  return {
    userId: userId || 'guest',
    records: {},
    totalCompleted: 0,
    currentStreakDays: 0,
    lastActiveDate: '',
    skillsPractised: [],
    unlockedAchievements: [],
  };
}

export async function loadBrainPlayStats(userId: string): Promise<BrainPlayStats> {
  const key = `${STORAGE_PREFIX}${userId || 'guest'}`;
  try {
    const raw = await AsyncStorage.getItem(key);
    if (!raw) return createEmptyStats(userId);
    const parsed = JSON.parse(raw) as BrainPlayStats;
    return {
      ...createEmptyStats(userId),
      ...parsed,
      records: parsed.records ?? {},
      skillsPractised: parsed.skillsPractised ?? [],
      unlockedAchievements: parsed.unlockedAchievements ?? [],
    };
  } catch {
    return createEmptyStats(userId);
  }
}

async function persistStats(stats: BrainPlayStats): Promise<void> {
  try {
    await AsyncStorage.setItem(`${STORAGE_PREFIX}${stats.userId || 'guest'}`, JSON.stringify(stats));
  } catch {
    // non-fatal
  }
}

export async function saveInProgressGameState(
  userId: string,
  gameId: BrainPlayGameId,
  difficulty: GameDifficulty,
  savedState: Record<string, unknown> | null
): Promise<void> {
  const stats = await loadBrainPlayStats(userId);
  const existing: GameProgressRecord = stats.records[gameId] ?? {
    gameId,
    highestLevel: 1,
    completedLevels: [],
    bestScore: 0,
    bestAccuracy: 0,
    gamesPlayed: 0,
    gamesCompleted: 0,
    lastPlayedAt: Date.now(),
    preferredDifficulty: difficulty,
    savedState: null,
  };
  stats.records[gameId] = {
    ...existing,
    preferredDifficulty: difficulty,
    lastPlayedAt: Date.now(),
    savedState,
  };
  await persistStats(stats);
}

const completedSessionTokens = new Set<string>();

export async function recordCompletedSession(
  userId: string,
  sessionToken: string,
  result: GameSessionResult,
  skills: string[]
): Promise<{ stats: BrainPlayStats; newlyUnlocked: string[]; isNewBest: boolean }> {
  // Prevent duplicate submission / accidental score inflation for the same session
  if (completedSessionTokens.has(sessionToken)) {
    const existingStats = await loadBrainPlayStats(userId);
    return { stats: existingStats, newlyUnlocked: [], isNewBest: false };
  }
  completedSessionTokens.add(sessionToken);

  const stats = await loadBrainPlayStats(userId);
  const accuracy =
    result.totalCount > 0 ? Math.round((result.correctCount / result.totalCount) * 100) : 0;
  const levelNum = result.difficulty === 'easy' ? 1 : result.difficulty === 'medium' ? 2 : 3;

  const prev: GameProgressRecord = stats.records[result.gameId] ?? {
    gameId: result.gameId,
    highestLevel: 1,
    completedLevels: [],
    bestScore: 0,
    bestAccuracy: 0,
    gamesPlayed: 0,
    gamesCompleted: 0,
    lastPlayedAt: Date.now(),
    preferredDifficulty: result.difficulty,
    savedState: null,
  };

  const isNewBest = result.score > prev.bestScore;
  const nextCompletedLevels = result.completed
    ? Array.from(new Set([...prev.completedLevels, levelNum])).sort((a, b) => a - b)
    : prev.completedLevels;

  stats.records[result.gameId] = {
    ...prev,
    highestLevel: Math.max(prev.highestLevel, levelNum),
    completedLevels: nextCompletedLevels,
    bestScore: Math.max(prev.bestScore, result.score),
    bestAccuracy: Math.max(prev.bestAccuracy, accuracy),
    gamesPlayed: prev.gamesPlayed + 1,
    gamesCompleted: prev.gamesCompleted + (result.completed ? 1 : 0),
    lastPlayedAt: Date.now(),
    preferredDifficulty: result.difficulty,
    savedState: null, // Clear resumable state after completion
  };

  if (result.completed) {
    stats.totalCompleted += 1;
  }

  const today = dateKey();
  if (stats.lastActiveDate !== today) {
    stats.currentStreakDays =
      stats.lastActiveDate === yesterdayKey() ? stats.currentStreakDays + 1 : 1;
    stats.lastActiveDate = today;
  }

  const skillSet = new Set([...stats.skillsPractised, ...skills]);
  stats.skillsPractised = Array.from(skillSet).slice(0, 24);

  const unlocked = new Set(stats.unlockedAchievements);
  const newlyUnlocked: string[] = [];
  const check = (id: string, condition: boolean) => {
    if (condition && !unlocked.has(id)) {
      unlocked.add(id);
      newlyUnlocked.push(id);
    }
  };

  const uniqueGamesPlayed = Object.keys(stats.records).length;
  check('first_win', stats.totalCompleted >= 1);
  check('five_games', stats.totalCompleted >= 5);
  check('multi_subject', uniqueGamesPlayed >= 3);
  check('sharp_mind', accuracy >= 90 && result.totalCount >= 3);
  check('streak_3', stats.currentStreakDays >= 3);

  stats.unlockedAchievements = Array.from(unlocked);
  await persistStats(stats);

  return { stats, newlyUnlocked, isNewBest };
}
