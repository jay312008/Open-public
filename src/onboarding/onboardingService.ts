import AsyncStorage from '@react-native-async-storage/async-storage';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { StudentProfile, SubjectItem } from '@/types/models';

export type OnboardingStepId =
  | 'welcome'
  | 'personal'
  | 'level'
  | 'category'
  | 'subjects'
  | 'summary'
  | 'account'
  | 'celebration';

export type AcademicLevelId = 'O-Level' | 'A-Level' | 'University';
export type CourseCategoryId = 'Science' | 'Arts' | 'Commercial' | 'Hybrid';

export interface OnboardingDraftState {
  step: OnboardingStepId;
  displayName: string;
  username: string;
  educationLevel: AcademicLevelId;
  courseCategory: CourseCategoryId;
  selectedSubjectIds: string[];
  likesNovels?: boolean;
  authMethod: 'google' | 'email' | 'guest' | null;
  updatedAt: string;
}

export const ONBOARDING_DRAFT_KEY = '@learnymol_onboarding_draft_v2';

export const ACADEMIC_LEVELS: {
  id: AcademicLevelId;
  title: string;
  subtitle: string;
  badge: string;
  icon: 'school-outline' | 'ribbon-outline' | 'library-outline';
}[] = [
  {
    id: 'O-Level',
    title: 'O-Level',
    subtitle: 'Secondary school foundation, GCE O-Level & WAEC preparation',
    badge: 'Secondary',
    icon: 'school-outline',
  },
  {
    id: 'A-Level',
    title: 'A-Level',
    subtitle: 'Sixth Form, GCE A-Level, IB & advanced pre-university study',
    badge: 'High School',
    icon: 'ribbon-outline',
  },
  {
    id: 'University',
    title: 'University',
    subtitle: 'Undergraduate degree modules, engineering, computing & science',
    badge: 'Higher Ed',
    icon: 'library-outline',
  },
];

export interface CourseCategoryOption {
  id: CourseCategoryId;
  title: string;
  subtitle: string;
  icon: 'flask-outline' | 'book-outline' | 'stats-chart-outline' | 'layers-outline';
  subjectCount: number;
}

const ALL_CATEGORIES: Omit<CourseCategoryOption, 'subjectCount'>[] = [
  {
    id: 'Science',
    title: 'Science',
    subtitle: 'Mathematics, Physics, Chemistry, Biology & Computing',
    icon: 'flask-outline',
  },
  {
    id: 'Arts',
    title: 'Arts',
    subtitle: 'Literature, History, Geography, Languages & Humanities',
    icon: 'book-outline',
  },
  {
    id: 'Commercial',
    title: 'Commercial',
    subtitle: 'Accounting, Economics, Commerce & Applied Mathematics',
    icon: 'stats-chart-outline',
  },
  {
    id: 'Hybrid',
    title: 'Hybrid',
    subtitle: 'Combine subjects across Science, Arts and Commercial tracks',
    icon: 'layers-outline',
  },
];

export function matchesCourseCategory(subjectName: string, category: CourseCategoryId): boolean {
  if (category === 'Hybrid') return true;
  const n = subjectName.toLowerCase();
  if (category === 'Science') {
    return /math|phys|chem|bio|comp|ict|information|communication|tech|geol|food|human|stat|calc|data|logic|further|algorithm|organic|english/.test(n);
  }
  if (category === 'Commercial') {
    return /econ|account|commerce|business|math|english|ict|information|communication|tech|comp|stat|citizen/.test(n);
  }
  // Arts
  return /hist|lit|geo|french|english|relig|phil|civ|citizen|art|music|lang|logic|ict|information|communication|math/.test(n);
}

export function getSubjectsForLevel(subjects: SubjectItem[], level: AcademicLevelId): SubjectItem[] {
  const key = level.toLowerCase();
  return subjects.filter((s) => s.level.toLowerCase().includes(key));
}

export function getSubjectsForLevelAndCategory(
  subjects: SubjectItem[],
  level: AcademicLevelId,
  category: CourseCategoryId
): SubjectItem[] {
  const levelSubs = getSubjectsForLevel(subjects, level);
  const filtered = levelSubs.filter((s) => matchesCourseCategory(s.name, category));
  return [...filtered].sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * Dynamically returns only the course categories that actually have subjects
 * in the Learnly catalogue for the chosen academic level.
 * (e.g. University currently has STEM courses only, so Arts/Commercial are omitted.)
 */
export function getCourseCategoriesForLevel(
  subjects: SubjectItem[],
  level: AcademicLevelId
): CourseCategoryOption[] {
  const levelSubs = getSubjectsForLevel(subjects, level);
  const nonHybrid = ALL_CATEGORIES.filter((c) => c.id !== 'Hybrid')
    .map((cat) => ({
      ...cat,
      subjectCount: levelSubs.filter((s) => matchesCourseCategory(s.name, cat.id)).length,
    }))
    .filter((cat) => cat.subjectCount > 0);

  // Only include Hybrid if more than 1 distinct track exists at this level
  if (nonHybrid.length > 1) {
    const hybridMeta = ALL_CATEGORIES.find((c) => c.id === 'Hybrid')!;
    return [
      ...nonHybrid,
      {
        ...hybridMeta,
        subjectCount: levelSubs.length,
      },
    ];
  }
  return nonHybrid;
}

/**
 * Revalidates subject IDs when the student changes their academic level or category
 * so incompatible subjects are never silently retained.
 */
export function revalidateSubjectIds(
  currentIds: string[],
  subjects: SubjectItem[],
  level: AcademicLevelId,
  category: CourseCategoryId
): string[] {
  const allowed = getSubjectsForLevelAndCategory(subjects, level, category);
  const allowedSet = new Set(allowed.map((s) => s.id));
  const kept = currentIds.filter((id) => allowedSet.has(id));
  if (kept.length > 0) return kept;
  // Pre-select up to 3 core subjects for convenience, still fully editable
  return allowed.slice(0, Math.min(3, allowed.length)).map((s) => s.id);
}

export function mapCategoryToAcademicStream(
  category: CourseCategoryId
): 'Science' | 'Arts' | 'Commercial' | 'General' {
  return category === 'Hybrid' ? 'General' : category;
}

export function suggestUsernameFromName(displayName: string): string {
  const base = displayName
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 14);
  if (base.length >= 3) return base;
  return `learner_${Math.floor(100 + Math.random() * 900)}`;
}

export function validateUsernameFormat(username: string): { valid: boolean; error?: string } {
  const clean = username.trim().replace(/^@/, '');
  if (!clean) return { valid: true }; // Optional during onboarding
  if (clean.length < 3) {
    return { valid: false, error: 'Username must be at least 3 characters.' };
  }
  if (clean.length > 20) {
    return { valid: false, error: 'Username must be 20 characters or fewer.' };
  }
  if (!/^[a-zA-Z0-9_]+$/.test(clean)) {
    return { valid: false, error: 'Use only letters, numbers, and underscores.' };
  }
  return { valid: true };
}

export async function checkUsernameAvailability(
  username: string
): Promise<{ available: boolean; checkedRemote: boolean; message?: string }> {
  const clean = username.trim().replace(/^@/, '').toLowerCase();
  const fmt = validateUsernameFormat(clean);
  if (!fmt.valid) {
    return { available: false, checkedRemote: false, message: fmt.error };
  }
  if (!clean) {
    return { available: true, checkedRemote: false };
  }
  if (!isSupabaseConfigured || !supabase) {
    return { available: true, checkedRemote: false };
  }
  try {
    const { data, error } = await supabase
      .from('profiles')
      .select('id')
      .ilike('username', clean)
      .limit(1);
    if (error) {
      return { available: true, checkedRemote: false };
    }
    if (Array.isArray(data) && data.length > 0) {
      return {
        available: false,
        checkedRemote: true,
        message: `@${clean} is already taken. Try adding a number or underscore.`,
      };
    }
    return { available: true, checkedRemote: true };
  } catch {
    return { available: true, checkedRemote: false };
  }
}

export async function loadOnboardingDraft(): Promise<OnboardingDraftState | null> {
  try {
    const raw = await AsyncStorage.getItem(ONBOARDING_DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<OnboardingDraftState>;
    if (!parsed || typeof parsed !== 'object') return null;
    return {
      step: parsed.step ?? 'welcome',
      displayName: parsed.displayName ?? '',
      username: parsed.username ?? '',
      educationLevel: parsed.educationLevel ?? 'O-Level',
      courseCategory: parsed.courseCategory ?? 'Science',
      selectedSubjectIds: Array.isArray(parsed.selectedSubjectIds) ? parsed.selectedSubjectIds : [],
      authMethod: parsed.authMethod ?? null,
      updatedAt: parsed.updatedAt ?? new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export async function saveOnboardingDraft(draft: OnboardingDraftState): Promise<void> {
  try {
    await AsyncStorage.setItem(
      ONBOARDING_DRAFT_KEY,
      JSON.stringify({ ...draft, updatedAt: new Date().toISOString() })
    );
  } catch {
    // Non-fatal
  }
}

export async function clearOnboardingDraft(): Promise<void> {
  try {
    await AsyncStorage.removeItem(ONBOARDING_DRAFT_KEY);
  } catch {
    // Non-fatal
  }
}

/**
 * Safe guest-to-account merge helper:
 * Preserves local academic configuration & eligible progress without silently
 * overwriting an existing cloud account's higher stats or completed lessons.
 */
export function mergeGuestAndCloudProfile(
  localProfile: StudentProfile,
  cloudProfile: Partial<StudentProfile> | null
): Partial<StudentProfile> {
  if (!cloudProfile) {
    return {
      isSignedOut: false,
    };
  }

  const mergedStudiedDates = Array.from(
    new Set([
      ...(localProfile.studiedDates ?? []),
      ...(cloudProfile.studiedDates ?? []),
    ])
  ).sort();

  const cloudHasSubjects =
    Array.isArray(cloudProfile.selectedSubjectIds) && cloudProfile.selectedSubjectIds.length > 0;
  const localHasSubjects =
    Array.isArray(localProfile.selectedSubjectIds) && localProfile.selectedSubjectIds.length > 0;

  return {
    ...cloudProfile,
    displayName:
      localProfile.displayName && localProfile.displayName !== 'Alex Johnson'
        ? localProfile.displayName
        : cloudProfile.displayName || localProfile.displayName,
    educationLevel: localProfile.educationLevel || cloudProfile.educationLevel,
    academicStream: localProfile.academicStream || cloudProfile.academicStream,
    selectedSubjectIds: localHasSubjects
      ? localProfile.selectedSubjectIds
      : cloudHasSubjects
        ? cloudProfile.selectedSubjectIds
        : localProfile.selectedSubjectIds,
    selectedSubjects: localHasSubjects
      ? localProfile.selectedSubjects
      : cloudProfile.selectedSubjects,
    xp: Math.max(localProfile.xp ?? 0, cloudProfile.xp ?? 0),
    streakDays: Math.max(localProfile.streakDays ?? 0, cloudProfile.streakDays ?? 0),
    studiedDates: mergedStudiedDates,
    onboardingComplete: Boolean(cloudProfile.onboardingComplete || localProfile.onboardingComplete),
    isSignedOut: false,
  };
}

export function getMotivationalMessageForLevel(
  level: AcademicLevelId,
  category: CourseCategoryId
): { headline: string; body: string } {
  const pathLabel = category === 'Hybrid' ? level : `${level} ${category}`;
  if (level === 'University') {
    return {
      headline: `Your ${pathLabel} journey starts here.`,
      body: 'Your next academic breakthrough starts with the work you put in today. Build deep understanding, practise consistently and keep moving forward.',
    };
  }
  return {
    headline: `Your ${pathLabel} journey starts here.`,
    body: 'Build your understanding, practise consistently and approach your toughest questions with confidence. Every focused study session counts.',
  };
}
