import AsyncStorage from '@react-native-async-storage/async-storage';
import type { MascotState } from '@/studio-animations/mollyCanvasEngine';

export type MomentTier = 1 | 2 | 3 | 4 | 5;

export type MomentCategory =
  | 'LEARNING'
  | 'STREAKS'
  | 'ACADEMIC'
  | 'BRAINPLAY'
  | 'IMPROVEMENT';

export type AnimationVariationId =
  | 'happy_jump'
  | 'victory_wave'
  | 'confetti_dance'
  | 'trophy_lift'
  | 'starburst_fly'
  | 'crown_ceremony'
  | 'comeback_hug';

export interface MollyAchievement {
  id: string;
  title: string;
  subtitle: string;
  category: MomentCategory;
  tier: MomentTier;
  unlockedAt?: string;
  icon: string;
}

export interface MollyMomentsState {
  currentStreak: number;
  longestStreak: number;
  totalLearningDays: number;
  lastQualifyingDate: string | null; // YYYY-MM-DD in local timezone
  qualifyingDates: string[]; // unique YYYY-MM-DD
  unlockedIds: Record<string, string>; // achievementId -> ISO date
  lastAnimationId: AnimationVariationId | null;
  monthlyLessons: Record<string, number>; // YYYY-MM -> count
  monthlyBrainPlay: Record<string, number>; // YYYY-MM -> count
}

const STORAGE_KEY = 'learnymol_molly_moments_v1';

export const STREAK_MILESTONES = [
  1, 3, 7, 14, 21, 30, 50, 75, 100, 150, 200, 250, 300, 365,
];

export const ACHIEVEMENT_CATALOG: MollyAchievement[] = [
  // LEARNING
  {
    id: 'learn-first-lesson',
    title: 'First Lesson Complete',
    subtitle: 'Completed your very first qualifying lesson on Learnly.',
    category: 'LEARNING',
    tier: 1,
    icon: 'book-outline',
  },
  {
    id: 'learn-10-lessons',
    title: 'Dedicated Scholar',
    subtitle: 'Completed 10 lessons across your curriculum.',
    category: 'LEARNING',
    tier: 2,
    icon: 'school-outline',
  },
  {
    id: 'learn-50-lessons',
    title: 'Knowledge Builder',
    subtitle: 'Completed 50 lessons with consistent focus.',
    category: 'LEARNING',
    tier: 4,
    icon: 'ribbon-outline',
  },
  {
    id: 'learn-100-lessons',
    title: 'Centurion Learner',
    subtitle: 'Completed 100 lessons — extraordinary dedication.',
    category: 'LEARNING',
    tier: 5,
    icon: 'trophy-outline',
  },
  // STREAKS
  {
    id: 'streak-1',
    title: 'Day 1 Spark',
    subtitle: 'Started your daily learning streak.',
    category: 'STREAKS',
    tier: 1,
    icon: 'flame-outline',
  },
  {
    id: 'streak-3',
    title: '3-Day Momentum',
    subtitle: '3 consecutive days of genuine learning.',
    category: 'STREAKS',
    tier: 1,
    icon: 'flame-outline',
  },
  {
    id: 'streak-7',
    title: '7-Day Champion',
    subtitle: 'One full week of consistent daily study.',
    category: 'STREAKS',
    tier: 2,
    icon: 'flame',
  },
  {
    id: 'streak-14',
    title: '14-Day Fortnight',
    subtitle: 'Two straight weeks of learning progress.',
    category: 'STREAKS',
    tier: 2,
    icon: 'flame',
  },
  {
    id: 'streak-30',
    title: '30-Day Master',
    subtitle: 'A full month of daily study consistency.',
    category: 'STREAKS',
    tier: 3,
    icon: 'medal-outline',
  },
  {
    id: 'streak-100',
    title: '100-Day Legend',
    subtitle: '100 consecutive days of learning excellence.',
    category: 'STREAKS',
    tier: 4,
    icon: 'star',
  },
  {
    id: 'streak-365',
    title: '365-Day Crown',
    subtitle: 'An entire year of daily learning — rare mastery!',
    category: 'STREAKS',
    tier: 5,
    icon: 'trophy',
  },
  // ACADEMIC
  {
    id: 'acad-topic-mastery',
    title: 'Topic Mastered',
    subtitle: 'Completed a full GCE topic with strong understanding.',
    category: 'ACADEMIC',
    tier: 2,
    icon: 'checkmark-done-circle-outline',
  },
  // BRAINPLAY
  {
    id: 'bp-first-win',
    title: 'BrainPlay Challenger',
    subtitle: 'Completed a qualifying BrainPlay educational game.',
    category: 'BRAINPLAY',
    tier: 1,
    icon: 'game-controller-outline',
  },
  {
    id: 'bp-high-score',
    title: 'BrainPlay Personal Best',
    subtitle: 'Achieved a high-accuracy score in BrainPlay.',
    category: 'BRAINPLAY',
    tier: 3,
    icon: 'flash-outline',
  },
  // PERSONAL IMPROVEMENT
  {
    id: 'imp-comeback',
    title: 'Welcome Back!',
    subtitle: 'Returned to learning after a break — Molly missed you!',
    category: 'IMPROVEMENT',
    tier: 2,
    icon: 'heart-outline',
  },
];

const TIER_ANIMATIONS: Record<MomentTier, AnimationVariationId[]> = {
  1: ['happy_jump', 'victory_wave'],
  2: ['confetti_dance', 'victory_wave', 'happy_jump'],
  3: ['trophy_lift', 'confetti_dance', 'starburst_fly'],
  4: ['starburst_fly', 'trophy_lift', 'crown_ceremony'],
  5: ['crown_ceremony', 'starburst_fly'],
};

export function getAnimationMascotState(anim: AnimationVariationId): MascotState {
  switch (anim) {
    case 'starburst_fly':
      return 'fly';
    case 'victory_wave':
    case 'comeback_hug':
      return 'wave';
    case 'confetti_dance':
    case 'trophy_lift':
    case 'crown_ceremony':
    case 'happy_jump':
    default:
      return 'happy';
  }
}

export function getLocalDateKey(d = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getMonthKey(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function daysBetween(dateA: string, dateB: string): number {
  const a = new Date(`${dateA}T00:00:00`);
  const b = new Date(`${dateB}T00:00:00`);
  return Math.round((b.getTime() - a.getTime()) / (1000 * 60 * 60 * 24));
}

const DEFAULT_STATE: MollyMomentsState = {
  currentStreak: 0,
  longestStreak: 0,
  totalLearningDays: 0,
  lastQualifyingDate: null,
  qualifyingDates: [],
  unlockedIds: {},
  lastAnimationId: null,
  monthlyLessons: {},
  monthlyBrainPlay: {},
};

export async function loadMollyMoments(): Promise<MollyMomentsState> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_STATE;
    return { ...DEFAULT_STATE, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_STATE;
  }
}

async function saveMollyMoments(state: MollyMomentsState): Promise<void> {
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // non-fatal
  }
}

export function pickAnimationForTier(
  tier: MomentTier,
  lastId: AnimationVariationId | null
): AnimationVariationId {
  const pool = TIER_ANIMATIONS[tier] ?? ['happy_jump'];
  const candidates = pool.filter((id) => id !== lastId);
  const list = candidates.length > 0 ? candidates : pool;
  return list[Math.floor(Math.random() * list.length)];
}

export function getNextStreakMilestone(currentStreak: number): number {
  const found = STREAK_MILESTONES.find((m) => m > currentStreak);
  if (found) return found;
  // Annual milestones beyond 365
  const nextYear = Math.floor(currentStreak / 365) + 1;
  return nextYear * 365;
}

/**
 * Records a genuine qualifying learning activity (lesson, revision, BrainPlay, topic study).
 * Enforces max 1 streak day per local calendar day and never erases historical achievements.
 */
export async function recordQualifyingLearningActivity(params: {
  kind: 'lesson' | 'brainplay' | 'revision' | 'topic';
  totalCompletedLessons?: number;
  highScore?: boolean;
}): Promise<{
  state: MollyMomentsState;
  triggeredMoment: {
    achievement: MollyAchievement;
    animationId: AnimationVariationId;
    isComeback?: boolean;
  } | null;
}> {
  const prev = await loadMollyMoments();
  const today = getLocalDateKey();
  const month = getMonthKey();

  let currentStreak = prev.currentStreak;
  let longestStreak = prev.longestStreak;
  let totalLearningDays = prev.totalLearningDays;
  const qualifyingDates = [...prev.qualifyingDates];
  let isComeback = false;

  if (prev.lastQualifyingDate !== today) {
    if (!prev.lastQualifyingDate) {
      currentStreak = 1;
    } else {
      const gap = daysBetween(prev.lastQualifyingDate, today);
      if (gap === 1) {
        currentStreak = prev.currentStreak + 1;
      } else if (gap > 1) {
        currentStreak = 1;
        if (gap >= 3) {
          isComeback = true;
        }
      }
    }
    if (!qualifyingDates.includes(today)) {
      qualifyingDates.push(today);
      totalLearningDays = qualifyingDates.length;
    }
    longestStreak = Math.max(longestStreak, currentStreak);
  }

  const monthlyLessons = { ...prev.monthlyLessons };
  const monthlyBrainPlay = { ...prev.monthlyBrainPlay };
  if (params.kind === 'lesson') {
    monthlyLessons[month] = (monthlyLessons[month] ?? 0) + 1;
  } else if (params.kind === 'brainplay') {
    monthlyBrainPlay[month] = (monthlyBrainPlay[month] ?? 0) + 1;
  }

  const unlockedIds = { ...prev.unlockedIds };
  const nowIso = new Date().toISOString();
  let newlyUnlocked: MollyAchievement | null = null;

  const tryUnlock = (id: string) => {
    if (!unlockedIds[id]) {
      unlockedIds[id] = nowIso;
      const found = ACHIEVEMENT_CATALOG.find((a) => a.id === id);
      if (found && (!newlyUnlocked || found.tier >= newlyUnlocked.tier)) {
        newlyUnlocked = { ...found, unlockedAt: nowIso };
      }
    }
  };

  if (currentStreak >= 1) tryUnlock('streak-1');
  if (currentStreak >= 3) tryUnlock('streak-3');
  if (currentStreak >= 7) tryUnlock('streak-7');
  if (currentStreak >= 14) tryUnlock('streak-14');
  if (currentStreak >= 30) tryUnlock('streak-30');
  if (currentStreak >= 100) tryUnlock('streak-100');
  if (currentStreak >= 365) tryUnlock('streak-365');

  const lessons = params.totalCompletedLessons ?? 0;
  if (lessons >= 1) tryUnlock('learn-first-lesson');
  if (lessons >= 10) tryUnlock('learn-10-lessons');
  if (lessons >= 50) tryUnlock('learn-50-lessons');
  if (lessons >= 100) tryUnlock('learn-100-lessons');

  if (params.kind === 'brainplay') {
    tryUnlock('bp-first-win');
    if (params.highScore) tryUnlock('bp-high-score');
  }
  if (isComeback) {
    tryUnlock('imp-comeback');
  }

  let animationId: AnimationVariationId | null = prev.lastAnimationId;
  let triggeredMoment: {
    achievement: MollyAchievement;
    animationId: AnimationVariationId;
    isComeback?: boolean;
  } | null = null;

  if (newlyUnlocked) {
    const ach = newlyUnlocked as MollyAchievement;
    animationId = isComeback ? 'comeback_hug' : pickAnimationForTier(ach.tier, prev.lastAnimationId);
    triggeredMoment = { achievement: ach, animationId, isComeback };
  }

  const nextState: MollyMomentsState = {
    currentStreak,
    longestStreak,
    totalLearningDays,
    lastQualifyingDate: today,
    qualifyingDates: qualifyingDates.slice(-400),
    unlockedIds,
    lastAnimationId: animationId,
    monthlyLessons,
    monthlyBrainPlay,
  };

  await saveMollyMoments(nextState);
  return { state: nextState, triggeredMoment };
}
