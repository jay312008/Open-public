/**
 * OfficialChallengeService
 * ------------------------------------------------------------
 * Manages:
 *  1. Admin-set Weekly Official Challenge Quiz (timed, anti-cheat,
 *     AI-generated unique MCQ + Essay per student's level & subjects,
 *     results held for 48h or until Admin releases them).
 *  2. Weekly Official Quiz Leaderboard & Top-20 tiered free credit rewards.
 *  3. Activity-Based Daily XP Tracker (active app time, 10m Molly chat,
 *     5 quizzes/day, 2 topics read/day).
 *  4. Admin authorization (strictly restricted to wisebrain2008@gmail.com + passcode 2008).
 */
import AsyncStorage from '@react-native-async-storage/async-storage';

export const ADMIN_EMAIL = 'wisebrain2008@gmail.com';
export const ADMIN_PASSCODE = '2008';

export function isAdminAccount(email?: string | null): boolean {
  return String(email || '').trim().toLowerCase() === ADMIN_EMAIL;
}

const CFG_KEY = '@learnymol_official_quiz_cfg_v1';
const SUBS_KEY = '@learnymol_official_submissions_v1';
const ACTIVITY_KEY = '@learnymol_daily_activity_v1';

export interface OfficialQuizConfig {
  id: string;
  weekLabel: string;
  title: string;
  durationMinutes: number;
  mcqCount: number;
  essayCount: number;
  releaseDelayHours: number; // default 48 (2 days)
  resultsReleased: boolean;
  createdAt: number;
  expiresAt: number; // 7 days from creation (weekly)
}

export interface OfficialQuizAnswerReview {
  prompt: string;
  type: 'MCQ' | 'Essay';
  userAnswer: string;
  correctAnswer: string;
  explanation: string;
  scorePct: number;
}

export interface OfficialQuizSubmission {
  id: string;
  quizId: string;
  userId: string;
  displayName: string;
  username: string;
  email: string;
  avatarBg: string;
  level: 'O-Level' | 'A-Level' | 'University';
  subjects: string[];
  status: 'pending' | 'released' | 'disqualified';
  scorePct: number;
  mcqCorrect: number;
  mcqTotal: number;
  essayAvg: number;
  reviews: OfficialQuizAnswerReview[];
  submittedAt: number;
  releaseAt: number;
  creditsAwarded: number;
}

export interface DailyActivityState {
  dateKey: string;
  activeMinutes: number;
  mollyMinutes: number;
  quizzesToday: number;
  topicsReadToday: number;
  claimedMilestones: string[];
}

export function getTodayKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Tiered free credit rewards for Top 20 finishers on the Official Quiz Leaderboard. */
export function getCreditRewardForRank(rank: number): number {
  if (rank === 1) return 500;
  if (rank === 2) return 350;
  if (rank === 3) return 250;
  if (rank >= 4 && rank <= 10) return 150;
  if (rank >= 11 && rank <= 20) return 75;
  return 0;
}

export function getDefaultOfficialQuiz(): OfficialQuizConfig {
  const now = Date.now();
  const weekNum = Math.ceil(
    ((now - new Date(new Date().getFullYear(), 0, 1).getTime()) / 86400000 + 1) / 7
  );
  return {
    id: `official-week-${weekNum}`,
    weekLabel: `Week ${weekNum}`,
    title: 'Weekly GCE & University Official Challenge',
    durationMinutes: 15,
    mcqCount: 6,
    essayCount: 2,
    releaseDelayHours: 48,
    resultsReleased: false,
    createdAt: now,
    expiresAt: now + 7 * 24 * 60 * 60 * 1000,
  };
}

export async function loadOfficialQuizConfig(): Promise<OfficialQuizConfig> {
  try {
    const raw = await AsyncStorage.getItem(CFG_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as OfficialQuizConfig;
      if (parsed?.id) return parsed;
    }
  } catch {}
  const def = getDefaultOfficialQuiz();
  await AsyncStorage.setItem(CFG_KEY, JSON.stringify(def)).catch(() => {});
  return def;
}

export async function saveOfficialQuizConfig(cfg: OfficialQuizConfig): Promise<void> {
  await AsyncStorage.setItem(CFG_KEY, JSON.stringify(cfg)).catch(() => {});
}

export async function loadOfficialSubmissions(): Promise<OfficialQuizSubmission[]> {
  try {
    const raw = await AsyncStorage.getItem(SUBS_KEY);
    if (raw) {
      const list = JSON.parse(raw) as OfficialQuizSubmission[];
      if (Array.isArray(list)) {
        const now = Date.now();
        // Auto-release any pending submission whose 2-day timer has elapsed
        let changed = false;
        const updated = list.map((s) => {
          if (s.status === 'pending' && now >= s.releaseAt) {
            changed = true;
            return { ...s, status: 'released' as const };
          }
          return s;
        });
        if (changed) {
          await AsyncStorage.setItem(SUBS_KEY, JSON.stringify(updated)).catch(() => {});
        }
        return updated;
      }
    }
  } catch {}
  return [];
}

export async function saveOfficialSubmission(sub: OfficialQuizSubmission): Promise<OfficialQuizSubmission[]> {
  const all = await loadOfficialSubmissions();
  const filtered = all.filter((s) => !(s.quizId === sub.quizId && s.userId === sub.userId));
  const next = [sub, ...filtered];
  await AsyncStorage.setItem(SUBS_KEY, JSON.stringify(next)).catch(() => {});
  return next;
}

/** Releases all pending submissions for the current quiz and calculates Top-20 credit rewards. */
export async function releaseOfficialQuizResults(quizId: string): Promise<{
  submissions: OfficialQuizSubmission[];
  releasedCount: number;
}> {
  const cfg = await loadOfficialQuizConfig();
  if (cfg.id === quizId) {
    await saveOfficialQuizConfig({ ...cfg, resultsReleased: true });
  }
  const all = await loadOfficialSubmissions();
  let releasedCount = 0;
  const released = all.map((s) => {
    if (s.quizId === quizId && s.status === 'pending') {
      releasedCount += 1;
      return { ...s, status: 'released' as const, releaseAt: Date.now() };
    }
    return s;
  });

  // Rank eligible released submissions for this quiz to compute Top-20 credit rewards
  const ranked = released
    .filter((s) => s.quizId === quizId && s.status === 'released')
    .sort((a, b) => b.scorePct - a.scorePct || a.submittedAt - b.submittedAt);

  const rewardById = new Map<string, number>();
  ranked.forEach((s, idx) => {
    rewardById.set(s.id, getCreditRewardForRank(idx + 1));
  });

  const finalSubs = released.map((s) =>
    rewardById.has(s.id) ? { ...s, creditsAwarded: rewardById.get(s.id) ?? 0 } : s
  );

  await AsyncStorage.setItem(SUBS_KEY, JSON.stringify(finalSubs)).catch(() => {});
  return { submissions: finalSubs, releasedCount };
}

/** Returns ranked entries for the current weekly Official Quiz (only released & non-disqualified). */
export async function getWeeklyOfficialLeaderboard(): Promise<{
  config: OfficialQuizConfig;
  entries: (OfficialQuizSubmission & { rank: number; rewardCredits: number })[];
}> {
  const [config, subs] = await Promise.all([loadOfficialQuizConfig(), loadOfficialSubmissions()]);
  const now = Date.now();
  const eligible = subs
    .filter(
      (s) =>
        s.quizId === config.id &&
        s.status === 'released' &&
        now <= config.expiresAt
    )
    .sort((a, b) => b.scorePct - a.scorePct || a.submittedAt - b.submittedAt);

  return {
    config,
    entries: eligible.map((s, idx) => ({
      ...s,
      rank: idx + 1,
      rewardCredits: getCreditRewardForRank(idx + 1),
    })),
  };
}

export async function loadDailyActivity(): Promise<DailyActivityState> {
  const today = getTodayKey();
  try {
    const raw = await AsyncStorage.getItem(ACTIVITY_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as DailyActivityState;
      if (parsed?.dateKey === today) return parsed;
    }
  } catch {}
  const fresh: DailyActivityState = {
    dateKey: today,
    activeMinutes: 0,
    mollyMinutes: 0,
    quizzesToday: 0,
    topicsReadToday: 0,
    claimedMilestones: [],
  };
  await AsyncStorage.setItem(ACTIVITY_KEY, JSON.stringify(fresh)).catch(() => {});
  return fresh;
}

export async function updateDailyActivity(
  updater: (cur: DailyActivityState) => DailyActivityState
): Promise<{ next: DailyActivityState; newlyAwardedXp: number; newlyAwardedCoins: number; milestoneLabels: string[] }> {
  const cur = await loadDailyActivity();
  const next = updater({ ...cur, claimedMilestones: [...cur.claimedMilestones] });

  let newlyAwardedXp = 0;
  let newlyAwardedCoins = 0;
  const milestoneLabels: string[] = [];

  // 1. Active app time: +2 XP per active minute gained
  const gainedMin = Math.max(0, next.activeMinutes - cur.activeMinutes);
  if (gainedMin > 0) {
    newlyAwardedXp += gainedMin * 2;
  }

  // 1b. 1-Hour Daily App Milestone (60 active minutes) -> +50 XP & +2 free Coins
  if (next.activeMinutes >= 60 && !next.claimedMilestones.includes('active_60m')) {
    next.claimedMilestones.push('active_60m');
    newlyAwardedXp += 50;
    newlyAwardedCoins += 2;
    milestoneLabels.push('1 Hour in Learnly Today (+50 XP & +2 Free Coins)');
  }

  // 2. Talk to Molly for 10 minutes -> +60 XP
  if (next.mollyMinutes >= 10 && !next.claimedMilestones.includes('molly_10m')) {
    next.claimedMilestones.push('molly_10m');
    newlyAwardedXp += 60;
    milestoneLabels.push('Talked with Molly for 10 minutes (+60 XP)');
  }

  // 3. Complete 5 quizzes in a day -> +100 XP
  if (next.quizzesToday >= 5 && !next.claimedMilestones.includes('quizzes_5')) {
    next.claimedMilestones.push('quizzes_5');
    newlyAwardedXp += 100;
    milestoneLabels.push('Completed 5 daily quizzes (+100 XP)');
  }

  // 4. Read at least 2 topics in a day -> +80 XP
  if (next.topicsReadToday >= 2 && !next.claimedMilestones.includes('topics_2')) {
    next.claimedMilestones.push('topics_2');
    newlyAwardedXp += 80;
    milestoneLabels.push('Read 2 study topics today (+80 XP)');
  }

  await AsyncStorage.setItem(ACTIVITY_KEY, JSON.stringify(next)).catch(() => {});
  return { next, newlyAwardedXp, newlyAwardedCoins, milestoneLabels };
}
