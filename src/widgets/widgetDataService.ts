/**
 * Learnly Widget Shared Data & State Architecture
 * ------------------------------------------------------------
 * Single source-of-truth data layer connecting all 6 native Android
 * Home-Screen widgets and the in-app Widget Preview Gallery to real
 * student data stored in AsyncStorage (`learnymol_app_state_v1`,
 * `@learnymol_daily_activity_v1`, `@learnymol_daily_challenge_v1`).
 *
 * Strictly zero fake statistics, zero invented exam dates, and transparent,
 * deterministic calculations for streaks, exam readiness, and progress.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SUBJECT_CATALOG } from '@/data/catalog';
import { loadDailyActivity } from '@/services/challenge/OfficialChallengeService';
import type {
  JourneyPlan,
  QuizAttemptRecord,
  SavedConversation,
  StudentProfile,
  SubjectItem,
  TimetableSlot,
} from '@/types/models';

export const APP_STATE_STORAGE_KEY = 'learnymol_app_state_v1';
export const THEME_MODE_STORAGE_KEY = 'learnymol_theme_mode_v1';
export const DAILY_CHALLENGE_STORAGE_KEY = '@learnymol_daily_challenge_v1';
export const WIDGET_UI_STATE_KEY = '@learnymol_widget_ui_state_v1';
export const SAVED_QUIZZES_STORAGE_KEY = 'learnymol_saved_quizzes_v1';

export type DayShort = 'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri' | 'Sat' | 'Sun';

export const ORDERED_DAYS: readonly DayShort[] = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const JS_DAY_TO_SHORT: readonly DayShort[] = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const FULL_DAY_NAMES: Record<DayShort, string> = {
  Mon: 'Monday',
  Tue: 'Tuesday',
  Wed: 'Wednesday',
  Thu: 'Thursday',
  Fri: 'Friday',
  Sat: 'Saturday',
  Sun: 'Sunday',
};

const STREAK_MILESTONES = [3, 7, 14, 30, 60, 100] as const;

/** Local timezone YYYY-MM-DD key — prevents UTC midnight boundary bugs. */
export function toLocalDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDays(base: Date, deltaDays: number): Date {
  const copy = new Date(base.getFullYear(), base.getMonth(), base.getDate() + deltaDays, 12, 0, 0);
  return copy;
}

/**
 * Updates `profile.streakDays`, `profile.studiedDates`, and `profile.lastStudiedDate`
 * ONLY when a real qualifying study activity occurs (lesson completed, quiz completed,
 * timetable study session completed, or daily study milestone earned).
 */
export function applyQualifyingStudyActivityToProfile(
  profile: StudentProfile,
  now: Date = new Date()
): StudentProfile {
  const todayKey = toLocalDateKey(now);
  const yesterdayKey = toLocalDateKey(addDays(now, -1));
  const prevDates = Array.isArray(profile.studiedDates) ? profile.studiedDates : [];
  const hasToday = prevDates.includes(todayKey) || profile.lastStudiedDate === todayKey;

  const mergedDates = Array.from(new Set([todayKey, ...prevDates])).sort().slice(-90);

  if (hasToday && (profile.streakDays ?? 0) >= 1) {
    return {
      ...profile,
      studiedDates: mergedDates,
      lastStudiedDate: todayKey,
    };
  }

  // Determine whether yesterday was studied (or migrate legacy non-zero streak seamlessly)
  const hadYesterday =
    prevDates.includes(yesterdayKey) ||
    profile.lastStudiedDate === yesterdayKey ||
    (!profile.lastStudiedDate && prevDates.length === 0 && (profile.streakDays ?? 0) > 0);

  const nextStreak = hadYesterday ? Math.max(1, (profile.streakDays ?? 0) + (profile.lastStudiedDate ? 1 : 0)) : 1;

  return {
    ...profile,
    streakDays: nextStreak,
    studiedDates: mergedDates,
    lastStudiedDate: todayKey,
  };
}

export interface StreakDayCell {
  letter: string;
  dayShort: DayShort;
  dateKey: string;
  status: 'completed' | 'today_pending' | 'missed' | 'upcoming';
}

export interface StreakWidgetData {
  currentStreak: number;
  maintainedToday: boolean;
  atRiskToday: boolean;
  daysStudiedThisWeek: number;
  weekCells: StreakDayCell[];
  nextMilestone: number;
  isMilestoneDay: boolean;
  motivationalMessage: string;
  flameVariant: 'dormant' | 'active_a' | 'active_b' | 'maintained' | 'milestone';
}

export function computeStreakWidgetData(
  profile: StudentProfile | undefined,
  now: Date = new Date(),
  flickerTick = 0
): StreakWidgetData {
  const todayKey = toLocalDateKey(now);
  const yesterdayKey = toLocalDateKey(addDays(now, -1));
  const rawStreak = Math.max(0, Number(profile?.streakDays ?? 0));
  const studiedSet = new Set<string>(Array.isArray(profile?.studiedDates) ? profile!.studiedDates! : []);
  const lastDate = profile?.lastStudiedDate;
  if (lastDate) studiedSet.add(lastDate);

  // Delayed refresh safety: streak remains valid if studied today OR yesterday;
  // it resets to 0 ONLY if lastStudiedDate exists and is strictly older than yesterday.
  let currentStreak = rawStreak;
  if (lastDate) {
    if (lastDate !== todayKey && lastDate !== yesterdayKey) {
      currentStreak = 0;
    }
  }

  const maintainedToday = studiedSet.has(todayKey);
  const atRiskToday = !maintainedToday && currentStreak > 0 && lastDate === yesterdayKey;

  // Build Monday..Sunday of the current local week
  const jsDay = now.getDay(); // 0=Sun..6=Sat
  const offsetToMon = jsDay === 0 ? -6 : 1 - jsDay;
  const letters = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
  const weekCells: StreakDayCell[] = [];
  let daysStudiedThisWeek = 0;

  for (let i = 0; i < 7; i++) {
    const cellDate = addDays(now, offsetToMon + i);
    const key = toLocalDateKey(cellDate);
    let completed = studiedSet.has(key);

    // Legacy fallback ONLY when user has an existing streak from before `studiedDates` migration
    if (!completed && !lastDate && studiedSet.size === 0 && currentStreak > 0) {
      const todayMonIdx = jsDay === 0 ? 6 : jsDay - 1;
      if (i === todayMonIdx) completed = true;
    }

    let status: StreakDayCell['status'];
    if (completed) {
      status = 'completed';
      daysStudiedThisWeek += 1;
    } else if (key === todayKey) {
      status = 'today_pending';
    } else if (key < todayKey) {
      status = 'missed';
    } else {
      status = 'upcoming';
    }

    weekCells.push({
      letter: letters[i],
      dayShort: ORDERED_DAYS[i],
      dateKey: key,
      status,
    });
  }

  const nextMilestone = STREAK_MILESTONES.find((m) => m > currentStreak) ?? Math.ceil((currentStreak + 1) / 50) * 50;
  const isMilestoneDay = currentStreak > 0 && (STREAK_MILESTONES as readonly number[]).includes(currentStreak);

  let motivationalMessage: string;
  if (currentStreak === 0) {
    motivationalMessage = 'Complete one lesson or quiz to start your streak.';
  } else if (isMilestoneDay && maintainedToday) {
    motivationalMessage = `${currentStreak}-day milestone achieved! Outstanding consistency.`;
  } else if (atRiskToday) {
    motivationalMessage = 'Complete 1 study activity today to keep your streak.';
  } else if (daysStudiedThisWeek >= 5) {
    motivationalMessage = "You've been showing up consistently this week.";
  } else if (maintainedToday) {
    motivationalMessage = `Today's activity recorded · ${nextMilestone - currentStreak}d to ${nextMilestone}-day goal.`;
  } else {
    motivationalMessage = `${nextMilestone - currentStreak} more ${nextMilestone - currentStreak === 1 ? 'day' : 'days'} to reach your ${nextMilestone}-day milestone.`;
  }

  let flameVariant: StreakWidgetData['flameVariant'];
  if (currentStreak <= 0) {
    flameVariant = 'dormant';
  } else if (isMilestoneDay) {
    flameVariant = 'milestone';
  } else if (maintainedToday) {
    flameVariant = 'maintained';
  } else {
    flameVariant = flickerTick % 2 === 0 ? 'active_a' : 'active_b';
  }

  return {
    currentStreak,
    maintainedToday,
    atRiskToday,
    daysStudiedThisWeek,
    weekCells,
    nextMilestone,
    isMilestoneDay,
    motivationalMessage,
    flameVariant,
  };
}

export interface TimetableSessionItem {
  id: string;
  day: DayShort;
  timeRange: string;
  startMinutes: number;
  endMinutes: number;
  subjectName: string;
  subjectCode: string;
  subjectId?: string;
  lessonId?: string;
  topic: string;
  completed: boolean;
  isNow: boolean;
  isNext: boolean;
}

export interface StudyPlanWidgetData {
  todayShort: DayShort;
  selectedDay: DayShort;
  dateHeader: string; // e.g. "Sun, 6 Dec"
  fullDayName: string; // e.g. "Sunday"
  sessions: TimetableSessionItem[];
  totalToday: number;
  completedToday: number;
  nextSession: TimetableSessionItem | null;
  weekHasAnySessions: Record<DayShort, boolean>;
}

export function parseTimeWindowMinutes(range: string): [number, number] {
  const matches = [...String(range || '').matchAll(/(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/gi)];
  if (matches.length === 0) return [9 * 60, 10 * 60];
  const toMin = (m: RegExpMatchArray) => {
    let h = Number(m[1]) || 0;
    const min = Number(m[2]) || 0;
    const mer = (m[3] || '').toLowerCase();
    if (mer === 'pm' && h < 12) h += 12;
    if (mer === 'am' && h === 12) h = 0;
    return h * 60 + min;
  };
  const start = toMin(matches[0]);
  const end = matches[1] ? toMin(matches[1]) : start + 60;
  return [start, Math.max(start + 15, end)];
}

export function getAcademicSubjectCode(name: string): string {
  const n = String(name || '').toLowerCase();
  if (n.includes('math') || n.includes('calc') || n.includes('alg') || n.includes('mech')) return 'MTH';
  if (n.includes('phys')) return 'PHY';
  if (n.includes('chem')) return 'CHM';
  if (n.includes('bio') || n.includes('human')) return 'BIO';
  if (n.includes('comp') || n.includes('ict') || n.includes('data')) return 'CSC';
  if (n.includes('econ')) return 'ECN';
  if (n.includes('acct') || n.includes('account')) return 'ACC';
  if (n.includes('eng') || n.includes('lit')) return 'ENG';
  if (n.includes('fren')) return 'FRE';
  if (n.includes('hist')) return 'HIS';
  if (n.includes('geog') || n.includes('geol')) return 'GEO';
  const cleaned = String(name || '').replace(/[^a-zA-Z]/g, '').slice(0, 3).toUpperCase();
  return cleaned || 'STD';
}

function matchSubjectAndLesson(
  subjectName: string,
  topicTitle: string,
  subjects: SubjectItem[]
): { subjectId?: string; lessonId?: string } {
  const sLower = String(subjectName || '').toLowerCase().trim();
  const tLower = String(topicTitle || '').toLowerCase().trim();
  const sub =
    subjects.find((s) => s.name.toLowerCase() === sLower) ??
    subjects.find((s) => s.name.toLowerCase().includes(sLower) || sLower.includes(s.name.toLowerCase()));
  if (!sub) return {};
  const matchedTopic =
    sub.topics.find((t) => t.title.toLowerCase() === tLower) ??
    sub.topics.find((t) => t.title.toLowerCase().includes(tLower) || (tLower.length > 3 && tLower.includes(t.title.toLowerCase()))) ??
    sub.topics[0];
  return {
    subjectId: sub.id,
    lessonId: matchedTopic?.lessons?.[0]?.id,
  };
}

export function computeStudyPlanWidgetData(
  slots: TimetableSlot[],
  subjects: SubjectItem[],
  now: Date = new Date(),
  overrideDay?: DayShort | null
): StudyPlanWidgetData {
  const todayShort = JS_DAY_TO_SHORT[now.getDay()] ?? 'Mon';
  const selectedDay = overrideDay && ORDERED_DAYS.includes(overrideDay) ? overrideDay : todayShort;
  const dateHeader = `${todayShort}, ${now.getDate()} ${MONTH_NAMES[now.getMonth()]}`;
  const nowMinutes = now.getHours() * 60 + now.getMinutes();

  const weekHasAnySessions: Record<DayShort, boolean> = {
    Mon: false,
    Tue: false,
    Wed: false,
    Thu: false,
    Fri: false,
    Sat: false,
    Sun: false,
  };
  for (const s of slots) {
    if (s.day && weekHasAnySessions[s.day] !== undefined) {
      weekHasAnySessions[s.day] = true;
    }
  }

  const daySlots = slots
    .filter((s) => s.day === selectedDay)
    .map((s) => {
      const [startMinutes, endMinutes] = parseTimeWindowMinutes(s.timeRange);
      const { subjectId, lessonId } = matchSubjectAndLesson(s.subjectName, s.topic, subjects);
      const isNow =
        selectedDay === todayShort &&
        !s.completed &&
        nowMinutes >= startMinutes - 10 &&
        nowMinutes <= endMinutes;
      return {
        id: s.id,
        day: s.day,
        timeRange: s.timeRange,
        startMinutes,
        endMinutes,
        subjectName: s.subjectName,
        subjectCode: getAcademicSubjectCode(s.subjectName),
        subjectId,
        lessonId,
        topic: s.topic,
        completed: Boolean(s.completed),
        isNow,
        isNext: false,
      };
    })
    .sort((a, b) => a.startMinutes - b.startMinutes);

  // Identify next upcoming unfinished session
  const nextCandidate =
    daySlots.find((s) => s.isNow) ??
    (selectedDay === todayShort
      ? daySlots.find((s) => !s.completed && s.endMinutes >= nowMinutes) ?? daySlots.find((s) => !s.completed)
      : daySlots.find((s) => !s.completed)) ??
    null;

  const sessions = daySlots.map((s) => ({
    ...s,
    isNext: nextCandidate ? s.id === nextCandidate.id : false,
  }));

  const completedToday = sessions.filter((s) => s.completed).length;

  return {
    todayShort,
    selectedDay,
    dateHeader,
    fullDayName: FULL_DAY_NAMES[selectedDay],
    sessions,
    totalToday: sessions.length,
    completedToday,
    nextSession: nextCandidate ? sessions.find((s) => s.id === nextCandidate.id) ?? null : null,
    weekHasAnySessions,
  };
}

export interface ExamSubjectReadiness {
  subjectId: string;
  name: string;
  code: string;
  completedLessons: number;
  totalLessons: number;
  percent: number;
  hasProgress: boolean;
}

export interface ExamPrepWidgetData {
  configured: boolean;
  examName: string;
  examType: string;
  examDateIso: string;
  examDateFormatted: string;
  daysRemaining: number | null;
  isExamDay: boolean;
  isPastExam: boolean;
  overallPreparationPct: number; // Strictly 0..100 from real JourneyPlan lessons
  completedPlanLessons: number;
  totalPlanLessons: number;
  preparedSubjectsCount: number;
  totalSubjectsCount: number;
  statusLabel: string;
  subjects: ExamSubjectReadiness[];
}

export function computeExamPrepWidgetData(
  journeyPlan: JourneyPlan | null | undefined,
  subjectsCatalog: SubjectItem[],
  completedLessonIds: string[],
  quizHistory: QuizAttemptRecord[],
  now: Date = new Date()
): ExamPrepWidgetData {
  if (!journeyPlan || !journeyPlan.examDate) {
    return {
      configured: false,
      examName: '',
      examType: '',
      examDateIso: '',
      examDateFormatted: '',
      daysRemaining: null,
      isExamDay: false,
      isPastExam: false,
      overallPreparationPct: 0,
      completedPlanLessons: 0,
      totalPlanLessons: 0,
      preparedSubjectsCount: 0,
      totalSubjectsCount: 0,
      statusLabel: 'Not configured',
      subjects: [],
    };
  }

  const target = new Date(`${journeyPlan.examDate}T09:00:00`);
  if (Number.isNaN(target.getTime())) {
    return {
      configured: false,
      examName: '',
      examType: '',
      examDateIso: '',
      examDateFormatted: '',
      daysRemaining: null,
      isExamDay: false,
      isPastExam: false,
      overallPreparationPct: 0,
      completedPlanLessons: 0,
      totalPlanLessons: 0,
      preparedSubjectsCount: 0,
      totalSubjectsCount: 0,
      statusLabel: 'Not configured',
      subjects: [],
    };
  }

  const todayNoon = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12, 0, 0);
  const examNoon = new Date(target.getFullYear(), target.getMonth(), target.getDate(), 12, 0, 0);
  const diffDays = Math.round((examNoon.getTime() - todayNoon.getTime()) / 86_400_000);
  const isExamDay = diffDays === 0;
  const isPastExam = diffDays < 0;

  const levels = Array.isArray(journeyPlan.levels) ? journeyPlan.levels : [];
  const totalPlanLessons = levels.reduce((acc, lvl) => acc + (lvl.lessons?.length ?? 0), 0);
  const completedSet = new Set(completedLessonIds);
  const completedPlanLessons = levels.reduce(
    (acc, lvl) =>
      acc +
      (lvl.lessons?.filter((l) => l.completed || completedSet.has(l.lessonId)).length ?? 0),
    0
  );

  // Transparent formula: exact percentage of scheduled exam-plan lessons completed (0% if 0 completed)
  const overallPreparationPct =
    totalPlanLessons > 0 ? Math.min(100, Math.round((completedPlanLessons / totalPlanLessons) * 100)) : 0;

  // Per-subject preparation summary across subjects included in the exam plan
  const subjectIds =
    Array.isArray(journeyPlan.selectedSubjectIds) && journeyPlan.selectedSubjectIds.length > 0
      ? journeyPlan.selectedSubjectIds
      : Array.from(new Set(levels.map((l) => l.subjectId)));

  const subjects: ExamSubjectReadiness[] = subjectIds.map((subId) => {
    const catSub = subjectsCatalog.find((s) => s.id === subId);
    const subLevels = levels.filter((l) => l.subjectId === subId);
    const subName = catSub?.name || subLevels[0]?.subjectName || subId;
    const subTotal = subLevels.reduce((a, l) => a + l.lessons.length, 0);
    const subDone = subLevels.reduce(
      (a, l) => a + l.lessons.filter((x) => x.completed || completedSet.has(x.lessonId)).length,
      0
    );
    const hasQuizInSub = quizHistory.some((q) =>
      q.title.toLowerCase().includes(subName.toLowerCase())
    );
    const pct = subTotal > 0 ? Math.round((subDone / subTotal) * 100) : 0;
    return {
      subjectId: subId,
      name: subName,
      code: getAcademicSubjectCode(subName),
      completedLessons: subDone,
      totalLessons: subTotal,
      percent: pct,
      hasProgress: subDone > 0 || hasQuizInSub,
    };
  });

  const preparedSubjectsCount = subjects.filter((s) => s.hasProgress).length;
  const examDateFormatted = `${target.getDate()} ${MONTH_NAMES[target.getMonth()]} ${target.getFullYear()}`;

  let statusLabel: string;
  if (isPastExam) {
    statusLabel = 'Examination date passed';
  } else if (isExamDay) {
    statusLabel = 'Examination day today';
  } else if (overallPreparationPct >= 75) {
    statusLabel = 'Strong readiness';
  } else if (overallPreparationPct >= 35) {
    statusLabel = 'Steady preparation';
  } else if (overallPreparationPct > 0) {
    statusLabel = 'Early preparation';
  } else {
    statusLabel = 'Ready to begin';
  }

  return {
    configured: true,
    examName: journeyPlan.goalName || journeyPlan.examType || 'Examination',
    examType: journeyPlan.examType || 'Exam Prep',
    examDateIso: journeyPlan.examDate,
    examDateFormatted,
    daysRemaining: Math.max(0, diffDays),
    isExamDay,
    isPastExam,
    overallPreparationPct,
    completedPlanLessons,
    totalPlanLessons,
    preparedSubjectsCount,
    totalSubjectsCount: subjects.length,
    statusLabel,
    subjects,
  };
}

export interface StoredDailyChallenge {
  dateKey: string;
  subjectName: string;
  subjectCode: string;
  topicName: string;
  academicLevel: 'O-Level' | 'A-Level' | 'University';
  difficulty: 'Easy' | 'Medium' | 'Hard';
  questionCount: number;
  estimatedMinutes: number;
  status: 'ready' | 'in_progress' | 'completed';
  scorePct?: number;
  completedAtLabel?: string;
  quizPackId?: string;
}

function normalizeAcademicLevel(raw?: string): 'O-Level' | 'A-Level' | 'University' {
  const s = String(raw || '').toLowerCase();
  if (s.includes('a-level') || s.includes('advanced')) return 'A-Level';
  if (s.includes('uni') || s.includes('degree')) return 'University';
  return 'O-Level';
}

/**
 * Retrieves or deterministically assigns ONE Daily Challenge per calendar day
 * without calling AI in the background or overwriting an already-assigned challenge.
 */
export async function getOrAssignDailyChallenge(params: {
  profile?: StudentProfile;
  timetableSlots?: TimetableSlot[];
  subjects?: SubjectItem[];
  weakTopics?: string[];
  now?: Date;
}): Promise<StoredDailyChallenge> {
  const todayKey = toLocalDateKey(params.now);
  try {
    const raw = await AsyncStorage.getItem(DAILY_CHALLENGE_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as StoredDailyChallenge;
      if (parsed?.dateKey === todayKey && parsed.subjectName) {
        return parsed;
      }
    }
  } catch {}

  const academicLevel = normalizeAcademicLevel(params.profile?.educationLevel);
  const slots = params.timetableSlots ?? [];
  const todayShort = JS_DAY_TO_SHORT[(params.now ?? new Date()).getDay()] ?? 'Mon';
  const todaySlot = slots.find((s) => s.day === todayShort && !s.completed) ?? slots.find((s) => !s.completed);

  const selectedNames = params.profile?.selectedSubjects ?? [];
  const catalog = params.subjects && params.subjects.length > 0 ? params.subjects : SUBJECT_CATALOG;

  // Deterministic rotation by day-of-year across student's selected subjects
  const dayOfYear = Math.floor(
    ((params.now ?? new Date()).getTime() - new Date((params.now ?? new Date()).getFullYear(), 0, 0).getTime()) /
      86_400_000
  );
  const fallbackSubjectName =
    selectedNames.length > 0
      ? selectedNames[dayOfYear % selectedNames.length]
      : catalog[0]?.name || 'Mathematics';

  const chosenSubjectName = todaySlot?.subjectName || fallbackSubjectName;
  const matchedSub =
    catalog.find((s) => s.name.toLowerCase() === chosenSubjectName.toLowerCase()) ??
    catalog.find((s) => s.name.toLowerCase().includes(chosenSubjectName.toLowerCase()));

  const chosenTopic =
    todaySlot?.topic ||
    params.weakTopics?.[0] ||
    matchedSub?.topics?.[dayOfYear % Math.max(1, matchedSub?.topics?.length ?? 1)]?.title ||
    'Core Principles & Practice';

  const assigned: StoredDailyChallenge = {
    dateKey: todayKey,
    subjectName: chosenSubjectName,
    subjectCode: getAcademicSubjectCode(chosenSubjectName),
    topicName: chosenTopic,
    academicLevel,
    difficulty: academicLevel === 'O-Level' ? 'Medium' : 'Hard',
    questionCount: 5,
    estimatedMinutes: 5,
    status: 'ready',
  };

  await AsyncStorage.setItem(DAILY_CHALLENGE_STORAGE_KEY, JSON.stringify(assigned)).catch(() => {});
  return assigned;
}

export async function updateDailyChallengeState(
  patch: Partial<StoredDailyChallenge>
): Promise<StoredDailyChallenge | null> {
  try {
    const raw = await AsyncStorage.getItem(DAILY_CHALLENGE_STORAGE_KEY);
    if (!raw) return null;
    const cur = JSON.parse(raw) as StoredDailyChallenge;
    if (cur.dateKey !== toLocalDateKey()) return cur;
    const next: StoredDailyChallenge = { ...cur, ...patch };
    await AsyncStorage.setItem(DAILY_CHALLENGE_STORAGE_KEY, JSON.stringify(next));
    return next;
  } catch {
    return null;
  }
}

export interface SubjectProgressMetric {
  subjectId: string;
  name: string;
  code: string;
  completedLessons: number;
  totalLessons: number;
  lessonPct: number; // Strictly 0..100
  hasActivity: boolean;
}

export interface ProgressWidgetData {
  overallLessonPct: number; // Strictly 0..100: completedEnrolledLessons / totalEnrolledLessons
  completedLessonsCount: number;
  totalEnrolledLessons: number;
  completedQuizzesCount: number;
  activeSubjectsCount: number;
  totalSubjectsCount: number;
  subjectBreakdown: SubjectProgressMetric[];
  recentActivityLabel: string | null;
  motivationalSummary: string;
  hasAnyActivity: boolean;
}

export function computeProgressWidgetData(params: {
  profile?: StudentProfile;
  subjects: SubjectItem[];
  completedLessonIds: string[];
  quizzesCompleted: number;
  quizHistory: QuizAttemptRecord[];
  activityLog: string[];
}): ProgressWidgetData {
  const { profile, subjects, completedLessonIds, quizzesCompleted, quizHistory, activityLog } = params;
  const completedSet = new Set(completedLessonIds);

  // Determine enrolled subjects from selectedSubjectIds or selectedSubjects
  let enrolled = subjects.filter(
    (s) =>
      (profile?.selectedSubjectIds && profile.selectedSubjectIds.includes(s.id)) ||
      (profile?.selectedSubjects &&
        profile.selectedSubjects.some((name) => s.name.toLowerCase() === name.toLowerCase()))
  );
  if (enrolled.length === 0) {
    enrolled = subjects.slice(0, 4);
  }

  const subjectBreakdown: SubjectProgressMetric[] = enrolled.map((sub) => {
    const allLessons = sub.topics.flatMap((t) => t.lessons);
    const total = allLessons.length;
    const done = allLessons.filter((l) => completedSet.has(l.id)).length;
    const hasQuiz = quizHistory.some((q) => q.title.toLowerCase().includes(sub.name.toLowerCase()));
    const pct = total > 0 ? Math.min(100, Math.round((done / total) * 100)) : 0;
    return {
      subjectId: sub.id,
      name: sub.name,
      code: getAcademicSubjectCode(sub.name),
      completedLessons: done,
      totalLessons: total,
      lessonPct: pct,
      hasActivity: done > 0 || hasQuiz,
    };
  });

  const totalEnrolledLessons = subjectBreakdown.reduce((a, s) => a + s.totalLessons, 0);
  const completedEnrolledLessons = subjectBreakdown.reduce((a, s) => a + s.completedLessons, 0);

  // Strict agreement: 0 completed lessons ALWAYS yields 0%
  const overallLessonPct =
    completedEnrolledLessons === 0 || totalEnrolledLessons === 0
      ? 0
      : Math.min(100, Math.round((completedEnrolledLessons / totalEnrolledLessons) * 100));

  const completedLessonsCount = completedLessonIds.length;
  const completedQuizzesCount = Math.max(0, Number(quizzesCompleted || 0));
  const activeSubjectsCount = subjectBreakdown.filter((s) => s.hasActivity).length;
  const hasAnyActivity = completedLessonsCount > 0 || completedQuizzesCount > 0;

  const latestQuiz = quizHistory[0];
  const recentActivityLabel =
    activityLog[0] ||
    (latestQuiz ? `Quiz: ${latestQuiz.title} (${latestQuiz.scorePercent}%)` : null);

  let motivationalSummary: string;
  if (!hasAnyActivity) {
    motivationalSummary = 'Your learning journey starts here.';
  } else if (overallLessonPct >= 60) {
    motivationalSummary = 'Strong momentum across your enrolled subjects.';
  } else if (completedLessonsCount > 0 && completedQuizzesCount > 0) {
    motivationalSummary = `${activeSubjectsCount} of ${subjectBreakdown.length} subjects have recorded activity.`;
  } else if (completedLessonsCount > 0) {
    motivationalSummary = 'Try a short practice quiz to reinforce completed lessons.';
  } else {
    motivationalSummary = 'Complete a topic lesson to advance your course progress.';
  }

  return {
    overallLessonPct,
    completedLessonsCount,
    totalEnrolledLessons,
    completedQuizzesCount,
    activeSubjectsCount,
    totalSubjectsCount: subjectBreakdown.length,
    subjectBreakdown,
    recentActivityLabel,
    motivationalSummary,
    hasAnyActivity,
  };
}

export interface MollyWidgetData {
  topicTitle: string | null;
  subjectName: string | null;
  headline: string;
  supportingText: string;
  continuationLabel: string | null;
  initialQuestion: string;
  deepLinkUri: string;
}

export function computeMollyWidgetData(params: {
  studyPlan: StudyPlanWidgetData;
  weakTopics: string[];
  conversations: SavedConversation[];
  subjects: SubjectItem[];
  selectedSubjects: string[];
}): MollyWidgetData {
  const { studyPlan, weakTopics, conversations, subjects, selectedSubjects } = params;
  const recentMollyChat = conversations.find((c) => c.tool === 'ask-molly' && c.messages.length > 0);

  let topicTitle: string | null = null;
  let subjectName: string | null = null;
  let continuationLabel: string | null = null;

  if (studyPlan.nextSession) {
    topicTitle = studyPlan.nextSession.topic;
    subjectName = studyPlan.nextSession.subjectName;
    continuationLabel = `Scheduled today · ${studyPlan.nextSession.timeRange}`;
  } else if (weakTopics.length > 0) {
    topicTitle = weakTopics[0];
    continuationLabel = 'Recommended for revision';
  } else if (recentMollyChat) {
    topicTitle = recentMollyChat.title;
    subjectName = recentMollyChat.subject ?? null;
    continuationLabel = 'Recent study conversation';
  } else if (selectedSubjects.length > 0) {
    subjectName = selectedSubjects[0];
    const matched = subjects.find((s) => s.name.toLowerCase() === subjectName!.toLowerCase());
    topicTitle = matched?.topics?.[0]?.title ?? null;
  }

  const headline = topicTitle
    ? `Need help with ${topicTitle}?`
    : subjectName
      ? `Studying ${subjectName} today?`
      : 'Working through a tough concept?';

  const supportingText = topicTitle
    ? 'Molly is ready to explain it step by step.'
    : 'Ask for a clear breakdown, worked example, or diagram.';

  const initialQuestion = topicTitle
    ? `Please explain ${topicTitle}${subjectName ? ` in ${subjectName}` : ''} step by step with a clear worked example.`
    : subjectName
      ? `Help me revise key exam concepts in ${subjectName}.`
      : '';

  const deepLinkUri = initialQuestion
    ? `learnymol://tools/ask-molly?initialQuestion=${encodeURIComponent(initialQuestion)}`
    : 'learnymol://tools/ask-molly';

  return {
    topicTitle,
    subjectName,
    headline,
    supportingText,
    continuationLabel,
    initialQuestion,
    deepLinkUri,
  };
}

export interface WidgetUiRuntimeState {
  selectedTimetableDay?: DayShort;
  selectedDayDateKey?: string;
  flickerTick: number;
  lastSyncedAtMs: number;
  isOffline?: boolean;
}

export async function loadWidgetUiRuntimeState(): Promise<WidgetUiRuntimeState> {
  try {
    const raw = await AsyncStorage.getItem(WIDGET_UI_STATE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<WidgetUiRuntimeState>;
      const todayKey = toLocalDateKey();
      return {
        selectedTimetableDay:
          parsed.selectedDayDateKey === todayKey ? parsed.selectedTimetableDay : undefined,
        selectedDayDateKey: todayKey,
        flickerTick: Number(parsed.flickerTick ?? 0),
        lastSyncedAtMs: Number(parsed.lastSyncedAtMs ?? Date.now()),
        isOffline: Boolean(parsed.isOffline),
      };
    }
  } catch {}
  return {
    flickerTick: 0,
    lastSyncedAtMs: Date.now(),
  };
}

export async function saveWidgetUiRuntimeState(
  patch: Partial<WidgetUiRuntimeState>
): Promise<WidgetUiRuntimeState> {
  const cur = await loadWidgetUiRuntimeState();
  const next: WidgetUiRuntimeState = {
    ...cur,
    ...patch,
    selectedDayDateKey: toLocalDateKey(),
  };
  await AsyncStorage.setItem(WIDGET_UI_STATE_KEY, JSON.stringify(next)).catch(() => {});
  return next;
}

/**
 * Toggles a timetable session directly from the Home Screen widget,
 * persists it to the main app state, and records qualifying study streak activity!
 */
export async function toggleTimetableSlotFromWidget(slotId: string): Promise<void> {
  try {
    const raw = await AsyncStorage.getItem(APP_STATE_STORAGE_KEY);
    if (!raw) return;
    const state = JSON.parse(raw);
    if (!Array.isArray(state?.timetableSlots)) return;

    let markedCompleted = false;
    state.timetableSlots = state.timetableSlots.map((s: TimetableSlot) => {
      if (s.id !== slotId) return s;
      const nextDone = !s.completed;
      if (nextDone) markedCompleted = true;
      return { ...s, completed: nextDone };
    });

    if (markedCompleted && state.profile) {
      state.profile = applyQualifyingStudyActivityToProfile(state.profile);
    }

    await AsyncStorage.setItem(APP_STATE_STORAGE_KEY, JSON.stringify(state));
  } catch {}
}

export interface WidgetEcosystemSnapshot {
  lifecycleState: 'ready' | 'unavailable' | 'loading' | 'error';
  unavailableReason?: 'signed_out' | 'setup_incomplete';
  isOffline: boolean;
  lastUpdatedLabel: string;
  studyPlan: StudyPlanWidgetData;
  examPrep: ExamPrepWidgetData;
  dailyChallenge: StoredDailyChallenge;
  molly: MollyWidgetData;
  streak: StreakWidgetData;
  progress: ProgressWidgetData;
}

export async function loadWidgetEcosystemSnapshot(): Promise<WidgetEcosystemSnapshot> {
  const now = new Date();
  try {
    const [rawState, uiState] = await Promise.all([
      AsyncStorage.getItem(APP_STATE_STORAGE_KEY),
      loadWidgetUiRuntimeState(),
      loadDailyActivity().catch(() => null),
    ]);

    const nextTick = (uiState.flickerTick + 1) % 1000;
    await saveWidgetUiRuntimeState({ flickerTick: nextTick }).catch(() => {});

    // Pre-onboarding / empty storage -> privacy-safe Unavailable state
    if (!rawState) {
      const emptyPlan = computeStudyPlanWidgetData([], SUBJECT_CATALOG, now);
      const emptyExam = computeExamPrepWidgetData(null, SUBJECT_CATALOG, [], [], now);
      const emptyChallenge = await getOrAssignDailyChallenge({ subjects: SUBJECT_CATALOG, now });
      const emptyProgress = computeProgressWidgetData({
        subjects: SUBJECT_CATALOG,
        completedLessonIds: [],
        quizzesCompleted: 0,
        quizHistory: [],
        activityLog: [],
      });
      const emptyMolly = computeMollyWidgetData({
        studyPlan: emptyPlan,
        weakTopics: [],
        conversations: [],
        subjects: SUBJECT_CATALOG,
        selectedSubjects: [],
      });
      return {
        lifecycleState: 'unavailable',
        unavailableReason: 'setup_incomplete',
        isOffline: false,
        lastUpdatedLabel: 'Not yet configured',
        studyPlan: emptyPlan,
        examPrep: emptyExam,
        dailyChallenge: emptyChallenge,
        molly: emptyMolly,
        streak: computeStreakWidgetData(undefined, now, nextTick),
        progress: emptyProgress,
      };
    }

    const state = JSON.parse(rawState);
    const profile: StudentProfile | undefined = state?.profile;
    const isSignedOut = profile?.isSignedOut === true;

    const subjects: SubjectItem[] = SUBJECT_CATALOG;
    const slots: TimetableSlot[] = Array.isArray(state?.timetableSlots) ? state.timetableSlots : [];
    const completedLessonIds: string[] = Array.isArray(state?.completedLessonIds)
      ? state.completedLessonIds
      : [];
    const quizzesCompleted = Number(state?.quizzesCompleted ?? 0);
    const quizHistory: QuizAttemptRecord[] = Array.isArray(state?.quizHistory) ? state.quizHistory : [];
    const activityLog: string[] = Array.isArray(state?.activityLog) ? state.activityLog : [];
    const weakTopics: string[] = Array.isArray(state?.learningMemory?.weakTopics)
      ? state.learningMemory.weakTopics
      : [];
    const conversations: SavedConversation[] = Array.isArray(state?.conversations)
      ? state.conversations
      : [];

    const hasAccountOrStudyData = Boolean(
      profile?.onboardingComplete ||
        (profile?.email && profile.email.trim().length > 0) ||
        (profile?.displayName && profile.displayName.trim().length > 0 && profile.displayName !== 'Student') ||
        (Array.isArray(profile?.selectedSubjects) && profile.selectedSubjects.length > 0) ||
        slots.length > 0 ||
        completedLessonIds.length > 0 ||
        Number(profile?.xp ?? 0) > 0
    );

    const studyPlan = computeStudyPlanWidgetData(
      slots,
      subjects,
      now,
      uiState.selectedTimetableDay
    );
    const examPrep = computeExamPrepWidgetData(
      state?.journeyPlan,
      subjects,
      completedLessonIds,
      quizHistory,
      now
    );
    const dailyChallenge = await getOrAssignDailyChallenge({
      profile,
      timetableSlots: slots,
      subjects,
      weakTopics,
      now,
    });
    const progress = computeProgressWidgetData({
      profile,
      subjects,
      completedLessonIds,
      quizzesCompleted,
      quizHistory,
      activityLog,
    });
    const molly = computeMollyWidgetData({
      studyPlan,
      weakTopics,
      conversations,
      subjects,
      selectedSubjects: profile?.selectedSubjects ?? [],
    });
    const streak = computeStreakWidgetData(profile, now, nextTick);

    const syncDate = new Date(uiState.lastSyncedAtMs || Date.now());
    const lastUpdatedLabel = `${String(syncDate.getHours()).padStart(2, '0')}:${String(
      syncDate.getMinutes()
    ).padStart(2, '0')}`;

    if (isSignedOut || !hasAccountOrStudyData) {
      return {
        lifecycleState: 'unavailable',
        unavailableReason: isSignedOut ? 'signed_out' : 'setup_incomplete',
        isOffline: Boolean(uiState.isOffline),
        lastUpdatedLabel,
        studyPlan,
        examPrep,
        dailyChallenge,
        molly,
        streak,
        progress,
      };
    }

    return {
      lifecycleState: 'ready',
      isOffline: Boolean(uiState.isOffline),
      lastUpdatedLabel,
      studyPlan,
      examPrep,
      dailyChallenge,
      molly,
      streak,
      progress,
    };
  } catch {
    const fallbackPlan = computeStudyPlanWidgetData([], SUBJECT_CATALOG, now);
    return {
      lifecycleState: 'error',
      isOffline: false,
      lastUpdatedLabel: '--:--',
      studyPlan: fallbackPlan,
      examPrep: computeExamPrepWidgetData(null, SUBJECT_CATALOG, [], [], now),
      dailyChallenge: {
        dateKey: toLocalDateKey(now),
        subjectName: 'Mathematics',
        subjectCode: 'MTH',
        topicName: 'Core Practice',
        academicLevel: 'O-Level',
        difficulty: 'Medium',
        questionCount: 5,
        estimatedMinutes: 5,
        status: 'ready',
      },
      molly: {
        topicTitle: null,
        subjectName: null,
        headline: 'Working through a tough concept?',
        supportingText: 'Molly is ready to explain it.',
        continuationLabel: null,
        initialQuestion: '',
        deepLinkUri: 'learnymol://tools/ask-molly',
      },
      streak: computeStreakWidgetData(undefined, now, 0),
      progress: computeProgressWidgetData({
        subjects: SUBJECT_CATALOG,
        completedLessonIds: [],
        quizzesCompleted: 0,
        quizHistory: [],
        activityLog: [],
      }),
    };
  }
}
