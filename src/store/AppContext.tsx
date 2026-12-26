import React, { createContext, useContext, useEffect, useRef, useState, useCallback, useMemo } from 'react';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from '@/lib/supabase';
import { claimCloudDailyCoins, creditCloudPurchase, fetchCloudWallet, spendCloudCoins } from '@/lib/walletCloud';
import { CompanionId } from '@/constants/assets';
import { pullProfileFromCloud, syncProfileToCloud } from '@/lib/cloudSync';
import {
  checkAndAnnounceNewFeatures,
  NotificationChannelId,
  sendInstantNotification,
  syncScheduledNotifications,
} from '@/services/notifications/NotificationService';
import { updateDailyActivity } from '@/services/challenge/OfficialChallengeService';
import {
  DEFAULT_BADGES,
  INITIAL_COMMUNITY_POSTS,
  INITIAL_PUBLIC_STUDENTS,
  INITIAL_STUDY_GROUPS,
  SUBJECT_CATALOG,
} from '@/data/catalog';
import {
  BadgeItem,
  CommunityPost,
  CreditTransactionItem,
  ExamType,
  JourneyLevelNode,
  JourneyPlan,
  KnowledgeLevel,
  LearningMemorySettings,
  LearningPace,
  NotificationItem,
  NotificationPreferences,
  PublicStudent,
  QuizAttemptRecord,
  SavedConversation,
  StudentProfile,
  StudyGroup,
  SubjectItem,
  TimetableSlot,
  XPEvent,
} from '@/types/models';

import {
  DEFAULT_TEACHER_CONFIG,
  TeacherConfig,
} from '@/services/teaching/TeacherPersonalityConfig';
import { applyQualifyingStudyActivityToProfile } from '@/widgets/widgetDataService';

const STORAGE_KEY = 'learnymol_app_state_v1';

interface PersistedState {
  profile: StudentProfile;
  teacherConfig: TeacherConfig;
  subjects: SubjectItem[];
  journeyPlan: JourneyPlan | null;
  xpEvents: XPEvent[];
  badges: BadgeItem[];
  posts: CommunityPost[];
  groups: StudyGroup[];
  conversations: SavedConversation[];
  notifications: NotificationItem[];
  notificationPrefs: NotificationPreferences;
  completedLessonIds: string[];
  quizzesCompleted: number;
  learningMemory: LearningMemorySettings;
  timetableSlots: TimetableSlot[];
  quizHistory: QuizAttemptRecord[];
  creditTransactions: CreditTransactionItem[];
  activityLog: string[];
}

const DEFAULT_CREDITS = Number(process.env.EXPO_PUBLIC_DEFAULT_TEST_CREDITS ?? 30);

const INITIAL_PROFILE: StudentProfile = {
  id: 'user-me',
  displayName: 'Alex Johnson',
  username: 'alexj',
  email: 'alex@learnymol.app',
  bio: 'Focused student preparing for upcoming exams with Molly.',
  educationLevel: 'Secondary / O-Level',
  avatarEmoji: 'avatar_scholar',
  avatarBg: '#FFD7CF',
  companionId: 'molly',
  xp: 0,
  level: 1,
  levelTitle: 'Curious Explorer',
  streakDays: 0,
  credits: Number.isFinite(DEFAULT_CREDITS) ? DEFAULT_CREDITS : 30,
  planTier: 'free',
  followers: ['stu-amaka', 'stu-kevin'],
  following: ['stu-amaka'],
  selectedSubjects: ['Mathematics', 'Physics', 'Chemistry', 'Biology'],
  onboardingComplete: false,
};

function computeLevel(xp: number): { level: number; levelTitle: string } {
  const level = Math.max(1, Math.floor(xp / 250) + 1);
  const titles = [
    'Curious Explorer',
    'Focused Learner',
    'Rising Scholar',
    'Knowledge Seeker',
    'Concept Builder',
    'Star Learner',
    'Master Student',
  ];
  return { level, levelTitle: titles[Math.min(level - 1, titles.length - 1)] };
}

const INITIAL_TIMETABLE: TimetableSlot[] = [
  {
    id: 'tt-1',
    day: 'Mon',
    timeRange: '16:00 – 17:00',
    subjectName: 'Mathematics',
    topic: 'Quadratic Equations & Factoring',
    reminderEnabled: true,
    completed: false,
  },
  {
    id: 'tt-2',
    day: 'Wed',
    timeRange: '17:00 – 18:00',
    subjectName: 'Physics',
    topic: 'Waves, Frequency & Wavelength',
    reminderEnabled: true,
    completed: false,
  },
  {
    id: 'tt-3',
    day: 'Fri',
    timeRange: '16:30 – 17:30',
    subjectName: 'Chemistry',
    topic: 'Stoichiometry & Mole Calculations',
    reminderEnabled: false,
    completed: false,
  },
];

const INITIAL_STATE: PersistedState = {
  profile: INITIAL_PROFILE,
  teacherConfig: DEFAULT_TEACHER_CONFIG,
  subjects: SUBJECT_CATALOG,
  journeyPlan: null, // First-time users MUST see the introductory unfinished road, NOT fake progress!
  xpEvents: [],
  badges: DEFAULT_BADGES,
  posts: INITIAL_COMMUNITY_POSTS,
  groups: INITIAL_STUDY_GROUPS,
  conversations: [],
  notifications: [
    {
      id: 'notif-welcome',
      title: 'Welcome to LearnyMol!',
      body: 'Create your personalized Learning Journey or ask Molly a question to begin.',
      category: 'app',
      read: false,
      createdAt: 'Just now',
    },
  ],
  notificationPrefs: {
    studyReminders: true,
    examAlerts: true,
    achievements: true,
    communityUpdates: true,
    appUpdates: false,
  },
  completedLessonIds: [],
  quizzesCompleted: 0,
  learningMemory: {
    shareContextWithAI: true,
    weakTopics: [],
  },
  timetableSlots: INITIAL_TIMETABLE,
  quizHistory: [],
  creditTransactions: [
    {
      id: 'ct-welcome',
      delta: Number.isFinite(DEFAULT_CREDITS) ? DEFAULT_CREDITS : 30,
      reason: 'Welcome Learnly Coins bonus',
      category: 'test-topup',
      createdAt: 'Initial balance',
    },
  ],
  activityLog: [],
};

export interface CreatePlanInput {
  goalName: string;
  examType: ExamType;
  examDate: string;
  selectedSubjectIds: string[];
  selectedTopicIds: string[];
  knowledgeLevel: KnowledgeLevel;
  availableDays: string[];
  dailyStudyMinutes: number;
  difficultAreas: string;
  pace: LearningPace;
}

export interface CreateStudyGroupInput {
  name: string;
  subject: string;
  description: string;
  isPrivate: boolean;
  aiTeacherIds?: string[];
  billingMode?: 'personal' | 'group_pool' | 'sponsored';
}

interface AppContextValue {
  hydrated: boolean;
  profile: StudentProfile;
  teacherConfig: TeacherConfig;
  subjects: SubjectItem[];
  journeyPlan: JourneyPlan | null;
  xpEvents: XPEvent[];
  badges: BadgeItem[];
  posts: CommunityPost[];
  groups: StudyGroup[];
  publicStudents: PublicStudent[];
  conversations: SavedConversation[];
  notifications: NotificationItem[];
  notificationPrefs: NotificationPreferences;
  completedLessonIds: string[];
  quizzesCompleted: number;
  learningMemory: LearningMemorySettings;
  timetableSlots: TimetableSlot[];
  quizHistory: QuizAttemptRecord[];
  creditTransactions: CreditTransactionItem[];
  activityLog: string[];

  // Profile & Settings
  updateProfile: (patch: Partial<StudentProfile>) => void;
  updateTeacherConfig: (patch: Partial<TeacherConfig>) => void;
  setCompanion: (companionId: CompanionId) => void;
  updateNotificationPrefs: (patch: Partial<NotificationPreferences>) => void;
  markAllNotificationsRead: () => void;
  pushNotification: (input: {
    title: string;
    body: string;
    category: NotificationItem['category'];
    route?: string;
    sendOS?: boolean;
  }) => void;
  awardActivityXp: (amount: number, reason: string) => void;
  consumeCredits: (
    amount: number,
    reason?: string,
    category?: CreditTransactionItem['category']
  ) => boolean;
  grantTestCredits: (amount: number, reason?: string) => void;
  claimDailyCoins: () => { ok: boolean; message: string };
  applyPurchase: (coins: number, reason: string, newTier?: 'free' | 'scholar' | 'pro' | 'group_pass', txId?: string) => void;
  updateLearningMemory: (patch: Partial<LearningMemorySettings>) => void;
  logStudyActivity: (entry: string) => void;

  // Subjects & Custom Topics
  addCustomTopic: (subjectId: string, title: string, description: string) => void;

  // Timetable
  addTimetableSlot: (slot: Omit<TimetableSlot, 'id' | 'completed'>) => void;
  replaceTimetableSlots: (slots: TimetableSlot[]) => void;
  toggleTimetableSlot: (slotId: string) => void;
  deleteTimetableSlot: (slotId: string) => void;

  // Learning Journey
  generateJourneyPlan: (input: CreatePlanInput) => JourneyPlan;
  completeJourneyLesson: (lessonId: string) => { awardedXp: number; alreadyCompleted: boolean };
  toggleDailyTask: (taskId: string) => void;
  recordQuizCompletion: (quizKey: string, scorePercent: number, title?: string) => void;

  // Community & Social
  createPost: (content: string, subjectTag?: string, imageUri?: string, groupId?: string) => void;
  mergeCloudCommunity: (snap: { posts: CommunityPost[]; groups: StudyGroup[]; following: string[] }, pendingLocalOnly?: { postIds: Set<string>; groupIds: Set<string> }) => void;
  toggleLikePost: (postId: string) => void;
  toggleBookmarkPost: (postId: string) => void;
  addCommentToPost: (postId: string, content: string) => void;
  deletePost: (postId: string) => void;
  toggleFollowUser: (userId: string) => void;
  toggleJoinGroup: (groupId: string) => void;
  sendGroupMessage: (groupId: string, text: string) => void;
  createStudyGroup: (input: CreateStudyGroupInput) => StudyGroup;

  // AI Conversations
  saveConversation: (conv: SavedConversation) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<PersistedState>(INITIAL_STATE);
  const creditsRef = useRef<number>(state.profile.credits);
  creditsRef.current = state.profile.credits;
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (raw) {
          const parsed = JSON.parse(raw) as Partial<PersistedState>;
          // Always merge the latest full 44-subject Cameroon GCE & University catalog
          // while preserving any custom topics the user previously added.
          const savedCustomTopicsBySubject = new Map<string, SubjectItem['topics']>();
          for (const oldSub of parsed.subjects ?? []) {
            const customs = (oldSub.topics ?? []).filter((t) => t.isCustom);
            if (customs.length > 0) savedCustomTopicsBySubject.set(oldSub.id, customs);
          }
          const mergedSubjects = SUBJECT_CATALOG.map((sub) => {
            const customs = savedCustomTopicsBySubject.get(sub.id);
            return customs ? { ...sub, topics: [...sub.topics, ...customs] } : sub;
          });

          setState((prev) => ({
            ...prev,
            ...parsed,
            subjects: mergedSubjects,
            profile: { ...prev.profile, ...(parsed.profile ?? {}) },
          }));
        }
      })
      .catch(() => {})
      .finally(() => {
        setHydrated(true);
        if (Platform.OS === 'android') {
          try {
            const { scheduleAndroidWidgetRefresh } = require('@/widgets/widget-task-handler');
            scheduleAndroidWidgetRefresh();
          } catch {}
        }
        pullProfileFromCloud().then((remote) => {
          if (!remote) return;
          setState((prev) => {
            const nextState: PersistedState = {
              ...prev,
              profile: {
                ...prev.profile,
                ...Object.fromEntries(Object.entries(remote).filter(([, v]) => v !== undefined)),
                isSignedOut: false,
                onboardingComplete: true,
              },
            };
            AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(nextState)).catch(() => {});
            if (Platform.OS === 'android') {
              try {
                const { scheduleAndroidWidgetRefresh } = require('@/widgets/widget-task-handler');
                scheduleAndroidWidgetRefresh();
              } catch {}
            }
            return nextState;
          });
        });
      });
  }, []);

  const persistTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const persist = useCallback((next: PersistedState) => {
    if (persistTimerRef.current) clearTimeout(persistTimerRef.current);
    persistTimerRef.current = setTimeout(() => {
      persistTimerRef.current = null;
      AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next)).catch(() => {});
      syncProfileToCloud(next.profile).catch(() => {});
      if (Platform.OS === 'android') {
        try {
          const { scheduleAndroidWidgetRefresh } = require('@/widgets/widget-task-handler');
          scheduleAndroidWidgetRefresh();
        } catch {}
      }
    }, 500);
  }, []);

  const updateState = useCallback(
    (updater: (prev: PersistedState) => PersistedState) => {
      setState((prev) => {
        const next = updater(prev);
        persist(next);
        return next;
      });
    },
    [persist]
  );

  const awardXPInState = (
    prev: PersistedState,
    idempotencyKey: string,
    amount: number,
    reason: string
  ): { next: PersistedState; awarded: number } => {
    if (prev.xpEvents.some((e) => e.idempotencyKey === idempotencyKey)) {
      return { next: prev, awarded: 0 };
    }
    const newXp = prev.profile.xp + amount;
    const { level, levelTitle } = computeLevel(newXp);
    const event: XPEvent = {
      id: `xp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      idempotencyKey,
      amount,
      reason,
      createdAt: new Date().toISOString(),
    };
    return {
      awarded: amount,
      next: {
        ...prev,
        profile: { ...prev.profile, xp: newXp, level, levelTitle },
        xpEvents: [event, ...prev.xpEvents],
      },
    };
  };

  const evaluateBadges = (s: PersistedState): PersistedState => {
    const completedLevelsCount = (s.journeyPlan?.levels ?? []).filter(
      (lvl) => lvl.lessons.length > 0 && lvl.lessons.every((l) => l.completed)
    ).length;

    const badges = s.badges.map((b) => {
      if (b.unlocked) return b;
      let shouldUnlock = false;
      if (b.id === 'first-step' && s.completedLessonIds.length >= 1) shouldUnlock = true;
      if (b.id === 'consistent-learner' && s.profile.streakDays >= 3) shouldUnlock = true;
      if (b.id === 'quiz-master' && s.quizzesCompleted >= 1) shouldUnlock = true;
      if (
        b.id === 'study-buddy' &&
        (s.posts.some((p) => p.authorId === s.profile.id) || s.groups.some((g) => g.joined))
      ) {
        shouldUnlock = true;
      }
      if (b.id === 'goal-crusher' && completedLevelsCount >= 1) shouldUnlock = true;
      return shouldUnlock ? { ...b, unlocked: true, unlockedAt: new Date().toISOString() } : b;
    });
    return { ...s, badges };
  };

  const updateProfile = useCallback(
    (patch: Partial<StudentProfile>) => {
      updateState((prev) => {
        const nextProfile = { ...prev.profile, ...patch };
        const nameChanged =
          (patch.displayName && patch.displayName !== prev.profile.displayName) ||
          (patch.username && patch.username !== prev.profile.username);
        if (!nameChanged) {
          return { ...prev, profile: nextProfile };
        }
        const myId = prev.profile.id;
        const oldName = prev.profile.displayName;
        const nextPosts = (prev.posts || []).map((p) =>
          p.authorName === oldName
            ? { ...p, authorName: nextProfile.displayName }
            : p
        );
        const nextGroups = (prev.groups || []).map((g) => ({
          ...g,
          messages: (g.messages || []).map((m) =>
            m.senderId === myId || m.senderName === oldName
              ? { ...m, senderName: nextProfile.displayName }
              : m
          ),
        }));
        return { ...prev, profile: nextProfile, posts: nextPosts, groups: nextGroups };
      });
    },
    [updateState]
  );

  const setCompanion = useCallback(
    (companionId: CompanionId) => {
      updateState((prev) => ({ ...prev, profile: { ...prev.profile, companionId } }));
      if (Platform.OS === 'android') {
        setTimeout(() => {
          try {
            const { refreshAllAndroidWidgets } = require('@/widgets/widget-task-handler');
            refreshAllAndroidWidgets().catch(() => {});
          } catch {}
        }, 400);
      }
    },
    [updateState]
  );

  const updateNotificationPrefs = useCallback(
    (patch: Partial<NotificationPreferences>) => {
      updateState((prev) => ({
        ...prev,
        notificationPrefs: { ...prev.notificationPrefs, ...patch },
      }));
    },
    [updateState]
  );

  const markAllNotificationsRead = useCallback(() => {
    updateState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => ({ ...n, read: true })),
    }));
  }, [updateState]);

  const pushNotification = useCallback(
    (input: {
      title: string;
      body: string;
      category: NotificationItem['category'];
      route?: string;
      sendOS?: boolean;
    }) => {
      updateState((prev) => {
        const nextItem: NotificationItem = {
          id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          title: input.title,
          body: input.body,
          category: input.category,
          read: false,
          createdAt: 'Just now',
          route: input.route,
        };
        if (input.sendOS !== false) {
          const prefs = prev.notificationPrefs;
          const allowed =
            (input.category === 'study' && prefs.studyReminders) ||
            (input.category === 'exam' && prefs.examAlerts) ||
            (input.category === 'achievement' && prefs.achievements) ||
            (input.category === 'community' && prefs.communityUpdates) ||
            (input.category === 'app' && prefs.appUpdates);
          if (allowed) {
            const channelMap: Record<NotificationItem['category'], NotificationChannelId> = {
              study: 'study-timetable',
              exam: 'study-timetable',
              achievement: 'achievements-streak',
              community: 'community-groups',
              app: 'app-updates',
            };
            void sendInstantNotification({
              title: input.title,
              body: input.body,
              channel: channelMap[input.category],
              route: input.route,
            });
          }
        }
        return {
          ...prev,
          notifications: [nextItem, ...prev.notifications].slice(0, 40),
        };
      });
    },
    [updateState]
  );

  // Sync OS-level timetable, streak, AI coach, exam & study group notifications whenever data changes
  useEffect(() => {
    if (!hydrated) return;
    const t = setTimeout(() => {
      void syncScheduledNotifications({
        prefs: state.notificationPrefs,
        timetableSlots: state.timetableSlots ?? [],
        streakDays: state.profile.streakDays ?? 0,
        weakTopics: state.learningMemory?.weakTopics ?? [],
        examDate: state.journeyPlan?.examDate,
      });
    }, 600);
    return () => clearTimeout(t);
  }, [
    hydrated,
    state.notificationPrefs,
    state.timetableSlots,
    state.profile.streakDays,
    state.learningMemory?.weakTopics,
    state.journeyPlan?.examDate,
  ]);

  // Announce new app features once per release version
  useEffect(() => {
    if (!hydrated) return;
    void checkAndAnnounceNewFeatures(state.notificationPrefs, ({ title, body }) => {
      pushNotification({
        title,
        body,
        category: 'app',
        route: '/tools/live-teacher',
        sendOS: false, // checkAndAnnounceNewFeatures already handles OS delivery
      });
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated]);

  // Sync authoritative Cloud Coin Wallet from Supabase on load & auth state changes
  useEffect(() => {
    if (!hydrated) return;
    let active = true;
    const syncWallet = async () => {
      const snap = await fetchCloudWallet();
      if (!active || !snap) return;
      creditsRef.current = snap.balance;
      updateState((prev) => ({
        ...prev,
        profile: {
          ...prev.profile,
          credits: snap.balance,
          planTier: snap.planTier,
          lastDailyCoinClaimDate: snap.lastDailyClaimDate ?? prev.profile.lastDailyCoinClaimDate,
        },
        creditTransactions: snap.transactions.length > 0 ? snap.transactions : prev.creditTransactions,
      }));
    };
    syncWallet();
    const sub = supabase?.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') {
        syncWallet();
      }
    });
    return () => {
      active = false;
      sub?.data?.subscription?.unsubscribe();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated]);

  const consumeCredits = useCallback(
    (
      amount: number,
      reason = 'AI session coin usage',
      category: CreditTransactionItem['category'] = 'ai-chat'
    ): boolean => {
      if (amount <= 0) return true;
      if (creditsRef.current < amount) return false;
      creditsRef.current = Math.max(0, creditsRef.current - amount);
      updateState((prev) => {
        if (prev.profile.credits < amount) return prev;
        const tx: CreditTransactionItem = {
          id: `ct-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          delta: -amount,
          reason,
          category,
          createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        };
        return {
          ...prev,
          profile: { ...prev.profile, credits: prev.profile.credits - amount },
          creditTransactions: [tx, ...(prev.creditTransactions ?? [])].slice(0, 60),
        };
      });
      // Mirror deduction to Supabase authoritative wallet (reconciles if server balance differs)
      spendCloudCoins(amount, reason, category).then((res) => {
        if (res && typeof res.balance === 'number') {
          creditsRef.current = res.balance;
          updateState((prev) =>
            prev.profile.credits === res.balance
              ? prev
              : { ...prev, profile: { ...prev.profile, credits: res.balance! } }
          );
        }
      });
      return true;
    },
    [updateState]
  );

  const claimDailyCoins = useCallback((): { ok: boolean; message: string } => {
    const today = new Date().toISOString().slice(0, 10);
    if (state.profile.lastDailyCoinClaimDate === today) {
      return { ok: false, message: 'You already claimed your +5 daily Coins today. Come back tomorrow!' };
    }
    const isFree = !state.profile.planTier || state.profile.planTier === 'free';
    if (isFree && creditsRef.current >= 30) {
      return { ok: false, message: 'Free daily balance is capped at 30 Coins. Use your Coins or top up anytime!' };
    }
    const bonus = isFree ? Math.min(5, 30 - creditsRef.current) : 5;
    creditsRef.current += bonus;
    updateState((prev) => {
      const tx: CreditTransactionItem = {
        id: `ct-daily-${Date.now()}`,
        delta: bonus,
        reason: 'Daily study check-in Coins',
        category: 'test-topup',
        createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      return {
        ...prev,
        profile: {
          ...prev.profile,
          credits: prev.profile.credits + bonus,
          lastDailyCoinClaimDate: today,
        },
        creditTransactions: [tx, ...(prev.creditTransactions ?? [])].slice(0, 60),
      };
    });
    claimCloudDailyCoins().then((res) => {
      if (res && typeof res.balance === 'number') {
        creditsRef.current = res.balance;
        updateState((prev) => ({
          ...prev,
          profile: {
            ...prev.profile,
            credits: res.balance!,
            lastDailyCoinClaimDate: res.lastDailyClaimDate ?? prev.profile.lastDailyCoinClaimDate,
          },
        }));
      }
    });
    return { ok: true, message: `+${bonus} Learnly Coins added to your wallet!` };
  }, [state.profile.lastDailyCoinClaimDate, state.profile.planTier, updateState]);

  const applyPurchase = useCallback(
    (coins: number, reason: string, newTier?: 'free' | 'scholar' | 'pro' | 'group_pass', txId?: string) => {
      creditsRef.current += coins;
      updateState((prev) => {
        const tx: CreditTransactionItem = {
          id: txId || `ct-pay-${Date.now()}`,
          delta: coins,
          reason,
          category: 'test-topup',
          createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        };
        return {
          ...prev,
          profile: {
            ...prev.profile,
            credits: prev.profile.credits + coins,
            planTier: newTier ?? prev.profile.planTier ?? 'free',
          },
          creditTransactions: [tx, ...(prev.creditTransactions ?? [])].slice(0, 60),
        };
      });
      creditCloudPurchase(coins, reason, newTier, txId).then((res) => {
        if (res && typeof res.balance === 'number') {
          creditsRef.current = res.balance;
          updateState((prev) => ({
            ...prev,
            profile: {
              ...prev.profile,
              credits: res.balance!,
              planTier: res.planTier ?? prev.profile.planTier,
            },
          }));
        }
      });
    },
    [updateState]
  );

  const grantTestCredits = useCallback(
    (amount: number, reason = 'Test credit top-up (sandbox)') => {
      updateState((prev) => {
        const tx: CreditTransactionItem = {
          id: `ct-${Date.now()}`,
          delta: amount,
          reason,
          category: 'test-topup',
          createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        };
        return {
          ...prev,
          profile: { ...prev.profile, credits: prev.profile.credits + amount },
          creditTransactions: [tx, ...(prev.creditTransactions ?? [])].slice(0, 60),
        };
      });
    },
    [updateState]
  );

  const updateLearningMemory = useCallback(
    (patch: Partial<LearningMemorySettings>) => {
      updateState((prev) => ({
        ...prev,
        learningMemory: {
          ...(prev.learningMemory ?? { shareContextWithAI: true, weakTopics: [] }),
          ...patch,
        },
      }));
    },
    [updateState]
  );

  const logStudyActivity = useCallback(
    (entry: string) => {
      const clean = entry.trim();
      if (!clean) return;
      updateState((prev) => ({
        ...prev,
        activityLog: [clean, ...(prev.activityLog ?? [])].slice(0, 120),
      }));
    },
    [updateState]
  );

  const addTimetableSlot = useCallback(
    (slot: Omit<TimetableSlot, 'id' | 'completed'>) => {
      updateState((prev) => ({
        ...prev,
        timetableSlots: [
          ...(prev.timetableSlots ?? []),
          { ...slot, id: `tt-${Date.now()}`, completed: false },
        ],
      }));
    },
    [updateState]
  );

  const replaceTimetableSlots = useCallback(
    (slots: TimetableSlot[]) => {
      updateState((prev) => ({
        ...prev,
        timetableSlots: slots,
      }));
    },
    [updateState]
  );

  const toggleTimetableSlot = useCallback(
    (slotId: string) => {
      updateState((prev) => {
        let markedDone = false;
        const timetableSlots = (prev.timetableSlots ?? []).map((s) => {
          if (s.id !== slotId) return s;
          const nextCompleted = !s.completed;
          if (nextCompleted) markedDone = true;
          return { ...s, completed: nextCompleted };
        });
        return {
          ...prev,
          profile: markedDone
            ? applyQualifyingStudyActivityToProfile(prev.profile)
            : prev.profile,
          timetableSlots,
        };
      });
    },
    [updateState]
  );

  const deleteTimetableSlot = useCallback(
    (slotId: string) => {
      updateState((prev) => ({
        ...prev,
        timetableSlots: (prev.timetableSlots ?? []).filter((s) => s.id !== slotId),
      }));
    },
    [updateState]
  );

  const addCustomTopic = useCallback(
    (subjectId: string, title: string, description: string) => {
      const cleanTitle = title.trim();
      if (!cleanTitle) return;
      updateState((prev) => {
        const topicId = `custom-${Date.now()}`;
        const subjects = prev.subjects.map((sub) => {
          if (sub.id !== subjectId) return sub;
          return {
            ...sub,
            topics: [
              ...sub.topics,
              {
                id: topicId,
                subjectId,
                title: cleanTitle,
                description: description.trim() || `Custom study topic for ${sub.name}`,
                estimatedMinutes: 45,
                difficulty: 'Medium' as const,
                isCustom: true,
                lessons: [
                  {
                    id: `${topicId}-l1`,
                    topicId,
                    subjectId,
                    title: `${cleanTitle} — Core Concepts`,
                    durationMinutes: 15,
                    summary: `Foundational overview of ${cleanTitle}.`,
                    keyPoints: ['Understand key definitions', 'Review core examples'],
                  },
                  {
                    id: `${topicId}-l2`,
                    topicId,
                    subjectId,
                    title: `${cleanTitle} — Worked Practice`,
                    durationMinutes: 15,
                    summary: `Step-by-step exercises for ${cleanTitle}.`,
                    keyPoints: ['Apply rules to exam-style problems'],
                  },
                  {
                    id: `${topicId}-l3`,
                    topicId,
                    subjectId,
                    title: `${cleanTitle} — Quick Review Quiz`,
                    durationMinutes: 15,
                    summary: `Check mastery of ${cleanTitle}.`,
                    keyPoints: ['Test recall under timed conditions'],
                  },
                ],
              },
            ],
          };
        });
        return { ...prev, subjects };
      });
    },
    [updateState]
  );

  const generateJourneyPlan = useCallback(
    (input: CreatePlanInput): JourneyPlan => {
      let createdPlan!: JourneyPlan;
      updateState((prev) => {
        const selectedSubjects = prev.subjects.filter((s) =>
          input.selectedSubjectIds.includes(s.id)
        );
        const allCandidateTopics = selectedSubjects.flatMap((sub) =>
          sub.topics
            .filter(
              (t) =>
                input.selectedTopicIds.length === 0 || input.selectedTopicIds.includes(t.id)
            )
            .map((t) => ({ sub, topic: t }))
        );

        const baseLevels: JourneyLevelNode[] = allCandidateTopics.slice(0, 20).map(({ sub, topic }, idx) => ({
          id: `lvl-${topic.id}`,
          levelNumber: idx + 1,
          subjectId: sub.id,
          subjectName: sub.name,
          topicId: topic.id,
          topicTitle: topic.title,
          estimatedMinutes: topic.estimatedMinutes,
          lessons: topic.lessons.map((lesson, lIdx) => {
            const alreadyDone = prev.completedLessonIds.includes(lesson.id);
            return {
              id: `jl-${lesson.id}`,
              levelId: `lvl-${topic.id}`,
              lessonId: lesson.id,
              title: lesson.title,
              durationMinutes: lesson.durationMinutes,
              completed: alreadyDone,
              completedAt: alreadyDone ? new Date().toISOString() : undefined,
              order: lIdx + 1,
            };
          }),
        }));

        // Expand short roadmaps (< 8 levels) with progressive Practice Drill & Exam Mastery stages
        const expandedLevels: JourneyLevelNode[] = [...baseLevels];
        const stageTemplates = [
          { suffix: 'drill', label: 'Guided Practice & Drills' },
          { suffix: 'checkpoint', label: 'Exam Checkpoint & Past Questions' },
          { suffix: 'mastery', label: 'Final Mastery & Speed Review' },
        ];
        let templateIdx = 0;
        while (expandedLevels.length < 8 && baseLevels.length > 0 && templateIdx < stageTemplates.length) {
          const tpl = stageTemplates[templateIdx];
          for (const base of baseLevels) {
            if (expandedLevels.length >= 10) break;
            const nextNum = expandedLevels.length + 1;
            const stageId = `lvl-${base.topicId}-${tpl.suffix}`;
            expandedLevels.push({
              id: stageId,
              levelNumber: nextNum,
              subjectId: base.subjectId,
              subjectName: base.subjectName,
              topicId: base.topicId,
              topicTitle: `${base.topicTitle}: ${tpl.label}`,
              estimatedMinutes: Math.max(30, Math.round(base.estimatedMinutes * 0.6)),
              lessons: base.lessons.slice(0, 3).map((l, i) => ({
                ...l,
                id: `jl-${stageId}-${i + 1}`,
                levelId: stageId,
                title: `${tpl.label.split(' ')[0]}: ${l.title}`,
                order: i + 1,
              })),
            });
          }
          templateIdx += 1;
        }

        const levels: JourneyLevelNode[] = expandedLevels.slice(0, 20).map((lvl, idx) => ({
          ...lvl,
          levelNumber: idx + 1,
        }));

        const totalMinutes = levels.reduce((acc, l) => acc + l.estimatedMinutes, 0);
        const daysUntilExam = Math.max(
          1,
          Math.ceil((new Date(input.examDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24))
        );
        const availableSessions = Math.max(
          1,
          Math.floor((daysUntilExam / 7) * Math.max(1, input.availableDays.length))
        );
        const capacityMinutes = availableSessions * input.dailyStudyMinutes;

        const scheduleWarning =
          totalMinutes > capacityMinutes
            ? `Your selected topics need ~${Math.round(totalMinutes / 60)}h, while your schedule provides ~${Math.round(capacityMinutes / 60)}h before the exam. Consider increasing daily study time or focusing on high-priority topics.`
            : undefined;

        const firstLessons = levels.flatMap((l) => l.lessons).filter((l) => !l.completed).slice(0, 3);
        const todayTasks = [
          ...firstLessons.map((l, i) => ({
            id: `task-${l.lessonId}`,
            title: `${i === 0 ? 'Read' : i === 1 ? 'Practice' : 'Review'}: ${l.title}`,
            type: (i === 0 ? 'read' : i === 1 ? 'practice' : 'watch') as 'read' | 'practice' | 'watch',
            lessonId: l.lessonId,
            completed: false,
            xpReward: 25,
          })),
          {
            id: 'task-daily-quiz',
            title: 'Take a short readiness quiz',
            type: 'quiz' as const,
            completed: false,
            xpReward: 30,
          },
        ];

        createdPlan = {
          id: prev.journeyPlan?.id ?? `plan-${Date.now()}`,
          ...input,
          scheduleWarning,
          levels,
          todayTasks,
          weeklyCompletedDays: prev.journeyPlan?.weeklyCompletedDays ?? 0,
          createdAt: prev.journeyPlan?.createdAt ?? new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };

        return {
          ...prev,
          journeyPlan: createdPlan,
          notifications: [
            {
              id: `notif-plan-${Date.now()}`,
              title: 'Study Journey Ready!',
              body: `Generated ${levels.length} levels for ${input.goalName}.`,
              category: 'study',
              read: false,
              createdAt: 'Just now',
            },
            ...prev.notifications,
          ],
        };
      });
      return createdPlan;
    },
    [updateState]
  );

  const completeJourneyLesson = useCallback(
    (lessonId: string): { awardedXp: number; alreadyCompleted: boolean } => {
      let result = { awardedXp: 0, alreadyCompleted: false };
      updateState((prev) => {
        const alreadyCompleted = prev.completedLessonIds.includes(lessonId);
        if (alreadyCompleted) {
          result = { awardedXp: 0, alreadyCompleted: true };
          return prev;
        }
        const completedLessonIds = [...prev.completedLessonIds, lessonId];
        const journeyPlan = prev.journeyPlan
          ? {
              ...prev.journeyPlan,
              weeklyCompletedDays: Math.min(7, prev.journeyPlan.weeklyCompletedDays + 1),
              levels: prev.journeyPlan.levels.map((lvl) => ({
                ...lvl,
                lessons: lvl.lessons.map((l) =>
                  l.lessonId === lessonId
                    ? { ...l, completed: true, completedAt: new Date().toISOString() }
                    : l
                ),
              })),
              todayTasks: prev.journeyPlan.todayTasks.map((t) =>
                t.lessonId === lessonId ? { ...t, completed: true } : t
              ),
              updatedAt: new Date().toISOString(),
            }
          : null;

        const withCompletion: PersistedState = {
          ...prev,
          profile: applyQualifyingStudyActivityToProfile(prev.profile),
          completedLessonIds,
          journeyPlan,
        };
        const { next: withXp, awarded } = awardXPInState(
          withCompletion,
          `lesson-complete:${lessonId}`,
          50,
          'Completed lesson'
        );
        result = { awardedXp: awarded, alreadyCompleted: false };
        return evaluateBadges(withXp);
      });
      return result;
    },
    [updateState]
  );

  const toggleDailyTask = useCallback(
    (taskId: string) => {
      updateState((prev) => {
        if (!prev.journeyPlan) return prev;
        const target = prev.journeyPlan.todayTasks.find((t) => t.id === taskId);
        if (!target) return prev;
        const nextCompleted = !target.completed;
        const nextPlan: JourneyPlan = {
          ...prev.journeyPlan,
          todayTasks: prev.journeyPlan.todayTasks.map((t) =>
            t.id === taskId ? { ...t, completed: nextCompleted } : t
          ),
        };
        let nextState: PersistedState = {
          ...prev,
          profile: nextCompleted
            ? applyQualifyingStudyActivityToProfile(prev.profile)
            : prev.profile,
          journeyPlan: nextPlan,
        };
        if (nextCompleted) {
          nextState = awardXPInState(
            nextState,
            `daily-task:${taskId}`,
            target.xpReward,
            `Completed task: ${target.title}`
          ).next;
        }
        return evaluateBadges(nextState);
      });
    },
    [updateState]
  );

  const awardActivityXp = useCallback(
    (amount: number, reason: string) => {
      if (amount <= 0) return;
      updateState((prev) => {
        const { next } = awardXPInState(prev, `activity:${Date.now()}`, amount, reason);
        return evaluateBadges(next);
      });
    },
    [updateState]
  );

  const recordQuizCompletion = useCallback(
    (quizKey: string, scorePercent: number, title?: string) => {
      updateState((prev) => {
        const recordTitle = title ?? quizKey.replace(/[-_]/g, ' ');
        const attempt: QuizAttemptRecord = {
          id: `qa-${Date.now()}`,
          quizKey,
          title: recordTitle,
          scorePercent,
          createdAt: new Date().toLocaleDateString(),
        };
        const currentMem = prev.learningMemory ?? { shareContextWithAI: true, weakTopics: [] };
        const nextWeak =
          scorePercent < 60 && !currentMem.weakTopics.includes(recordTitle)
            ? [recordTitle, ...currentMem.weakTopics].slice(0, 12)
            : currentMem.weakTopics;
        return evaluateBadges({
          ...prev,
          profile: applyQualifyingStudyActivityToProfile(prev.profile),
          quizzesCompleted: prev.quizzesCompleted + 1,
          quizHistory: [attempt, ...(prev.quizHistory ?? [])].slice(0, 40),
          learningMemory: { ...currentMem, weakTopics: nextWeak },
        });
      });

      // Track daily quiz count toward the 5-quizzes/day XP milestone
      void updateDailyActivity((cur) => ({ ...cur, quizzesToday: cur.quizzesToday + 1 })).then(
        ({ newlyAwardedXp, milestoneLabels }) => {
          if (newlyAwardedXp > 0) {
            awardActivityXp(newlyAwardedXp, milestoneLabels[0] || 'Daily 5-Quiz Milestone');
            pushNotification({
              title: `Milestone Unlocked (+${newlyAwardedXp} XP)!`,
              body: milestoneLabels.join(' · '),
              category: 'achievement',
              route: '/leaderboard',
            });
          }
        }
      );

      if (scorePercent >= 85) {
        const recordTitle = title ?? quizKey.replace(/[-_]/g, ' ');
        pushNotification({
          title: `Quiz Mastery: ${scorePercent}%!`,
          body: `Awesome work on "${recordTitle}" — keep going toward your 5 daily quizzes!`,
          category: 'achievement',
          route: '/leaderboard',
        });
      }
    },
    [updateState, pushNotification, awardActivityXp]
  );

  const createPost = useCallback(
    (content: string, subjectTag?: string, imageUri?: string, groupId?: string) => {
      const clean = content.trim();
      if (!clean) return;
      updateState((prev) => {
        const post: CommunityPost = {
          id: `post-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          authorId: prev.profile.id,
          authorName: prev.profile.displayName,
          authorUsername: prev.profile.username,
          authorAvatar: prev.profile.avatarEmoji,
          authorBg: prev.profile.avatarBg,
          subjectTag,
          content: clean,
          imageUri,
          likes: [],
          bookmarks: [],
          comments: [],
          groupId,
          createdAt: 'Just now',
        };
        return evaluateBadges({ ...prev, posts: [post, ...prev.posts] });
      });
    },
    [updateState]
  );

  const mergeCloudCommunity = useCallback(
    (
      snap: { posts: CommunityPost[]; groups: StudyGroup[]; following: string[] },
      pending?: { postIds: Set<string>; groupIds: Set<string> }
    ) => {
      setState((prev) => {
        const cloudPostIds = new Set(snap.posts.map((p) => p.id));
        const localKeep = prev.posts.filter(
          (p) => !cloudPostIds.has(p.id) && (p.authorId === prev.profile.id || !p.id.startsWith('post-'))
        );
        // Keep my bookmarks (local-only) when merging.
        const bm = new Map(prev.posts.map((p) => [p.id, p.bookmarks]));
        const mergedPosts = [
          ...snap.posts.map((p) => ({ ...p, bookmarks: bm.get(p.id) ?? [] })),
          ...localKeep,
        ];
        const cloudGroupIds = new Set(snap.groups.map((g) => g.id));
        const localGroups = prev.groups.filter((g) => !cloudGroupIds.has(g.id));
        const prevById = new Map(prev.groups.map((g) => [g.id, g]));
        const mergedGroups = [
          ...snap.groups.map((g) => {
            const old = prevById.get(g.id);
            // Keep optimistic local messages that haven't reached the cloud yet.
            const cloudMsgIds = new Set(g.messages.map((m) => m.id));
            const pendingMsgs = (old?.messages ?? []).filter((m) => !cloudMsgIds.has(m.id) && m.senderId === prev.profile.id);
            return {
              ...g,
              joined: g.joined || Boolean(old?.joined && pending?.groupIds.has(g.id)),
              messages: [...g.messages, ...pendingMsgs],
            };
          }),
          ...localGroups,
        ];
        const following = Array.from(new Set([...prev.profile.following, ...snap.following]));
        const next = {
          ...prev,
          posts: mergedPosts,
          groups: mergedGroups,
          profile: following.length === prev.profile.following.length ? prev.profile : { ...prev.profile, following },
        };
        if (
          JSON.stringify(next.posts) === JSON.stringify(prev.posts) &&
          JSON.stringify(next.groups) === JSON.stringify(prev.groups) &&
          next.profile === prev.profile
        ) {
          return prev; // nothing changed: avoid a sync feedback loop
        }
        persist(next);
        return next;
      });
    },
    [persist]
  );

  const toggleLikePost = useCallback(
    (postId: string) => {
      updateState((prev) => ({
        ...prev,
        posts: prev.posts.map((p) => {
          if (p.id !== postId) return p;
          const liked = p.likes.includes(prev.profile.id);
          return {
            ...p,
            likes: liked
              ? p.likes.filter((id) => id !== prev.profile.id)
              : [...p.likes, prev.profile.id],
          };
        }),
      }));
    },
    [updateState]
  );

  const toggleBookmarkPost = useCallback(
    (postId: string) => {
      updateState((prev) => ({
        ...prev,
        posts: prev.posts.map((p) => {
          if (p.id !== postId) return p;
          const saved = p.bookmarks.includes(prev.profile.id);
          return {
            ...p,
            bookmarks: saved
              ? p.bookmarks.filter((id) => id !== prev.profile.id)
              : [...p.bookmarks, prev.profile.id],
          };
        }),
      }));
    },
    [updateState]
  );

  const addCommentToPost = useCallback(
    (postId: string, content: string) => {
      const clean = content.trim();
      if (!clean) return;
      updateState((prev) => ({
        ...prev,
        posts: prev.posts.map((p) =>
          p.id !== postId
            ? p
            : {
                ...p,
                comments: [
                  ...p.comments,
                  {
                    id: `c-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
                    authorId: prev.profile.id,
                    authorName: prev.profile.displayName,
                    authorUsername: prev.profile.username,
                    authorAvatar: prev.profile.avatarEmoji,
                    content: clean,
                    createdAt: 'Just now',
                  },
                ],
              }
        ),
      }));
    },
    [updateState]
  );

  const deletePost = useCallback(
    (postId: string) => {
      updateState((prev) => ({
        ...prev,
        posts: prev.posts.filter((p) => !(p.id === postId && p.authorId === prev.profile.id)),
      }));
    },
    [updateState]
  );

  const toggleFollowUser = useCallback(
    (userId: string) => {
      if (userId === state.profile.id) return;
      updateState((prev) => {
        const isFollowing = prev.profile.following.includes(userId);
        return {
          ...prev,
          profile: {
            ...prev.profile,
            following: isFollowing
              ? prev.profile.following.filter((id) => id !== userId)
              : [...prev.profile.following, userId],
          },
        };
      });
    },
    [state.profile.id, updateState]
  );

  const toggleJoinGroup = useCallback(
    (groupId: string) => {
      updateState((prev) =>
        evaluateBadges({
          ...prev,
          groups: prev.groups.map((g) =>
            g.id !== groupId
              ? g
              : { ...g, joined: !g.joined, memberCount: g.joined ? g.memberCount - 1 : g.memberCount + 1 }
          ),
        })
      );
    },
    [updateState]
  );

  const sendGroupMessage = useCallback(
    (groupId: string, text: string) => {
      const clean = text.trim();
      if (!clean) return;
      updateState((prev) => ({
        ...prev,
        groups: prev.groups.map((g) =>
          g.id !== groupId
            ? g
            : {
                ...g,
                messages: [
                  ...g.messages,
                  {
                    id: `gm-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
                    senderId: prev.profile.id,
                    ts: Date.now(),
                    senderName: prev.profile.displayName,
                    senderAvatar: prev.profile.avatarEmoji,
                    text: clean,
                    createdAt: 'Just now',
                  },
                ],
              }
        ),
      }));
    },
    [updateState]
  );

  const createStudyGroup = useCallback(
    (input: CreateStudyGroupInput): StudyGroup => {
      const code = `LM-${Math.random().toString(36).substring(2, 7).toUpperCase()}`;
      const newGroup: StudyGroup = {
        id: `grp-${Date.now()}`,
        name: input.name.trim(),
        subject: input.subject.trim() || 'General',
        description: input.description.trim() || 'Focused study group on LearnyMol.',
        isPrivate: input.isPrivate,
        inviteCode: input.isPrivate ? code : undefined,
        // Per Master Blueprint: Public AI is disabled by default; Private groups can host up to 5 AI Teachers
        aiEnabled: input.isPrivate ? (input.aiTeacherIds?.length ?? 0) > 0 : false,
        aiTeacherIds: input.isPrivate ? (input.aiTeacherIds ?? []).slice(0, 5) : [],
        billingMode: input.billingMode ?? 'personal',
        dailyQuizPrompt: `Daily ${input.subject || 'GCE'} Quick Check`,
        memberCount: 1,
        joined: true,
        messages: [
          {
            id: `gm-welcome-${Date.now()}`,
            senderName: 'LearnyMol',
            senderAvatar: 'avatar_scholar',
            text: input.isPrivate
              ? `Private study group created! Share invite code ${code} with classmates. Up to 5 AI Teachers can assist this room.`
              : 'Public study group created! Peer-to-peer discussion is open (Public AI is disabled by default to protect credit pools).',
            createdAt: 'Just now',
          },
        ],
      };
      updateState((prev) => evaluateBadges({ ...prev, groups: [newGroup, ...prev.groups] }));
      return newGroup;
    },
    [updateState]
  );

  const saveConversation = useCallback(
    (conv: SavedConversation) => {
      updateState((prev) => {
        const exists = prev.conversations.some((c) => c.id === conv.id);
        return {
          ...prev,
          conversations: exists
            ? prev.conversations.map((c) => (c.id === conv.id ? conv : c))
            : [conv, ...prev.conversations],
        };
      });
    },
    [updateState]
  );

  const updateTeacherConfig = useCallback(
    (patch: Partial<TeacherConfig>) => {
      updateState((prev) => ({
        ...prev,
        teacherConfig: {
          ...(prev.teacherConfig ?? DEFAULT_TEACHER_CONFIG),
          ...patch,
        },
      }));
    },
    [updateState]
  );

  const value = useMemo<AppContextValue>(
    () => ({
      hydrated,
      profile: state.profile,
      teacherConfig: state.teacherConfig ?? DEFAULT_TEACHER_CONFIG,
      subjects: state.subjects,
      journeyPlan: state.journeyPlan,
      xpEvents: state.xpEvents,
      badges: state.badges,
      posts: state.posts,
      groups: state.groups,
      publicStudents: INITIAL_PUBLIC_STUDENTS,
      conversations: state.conversations,
      notifications: state.notifications,
      notificationPrefs: state.notificationPrefs,
      completedLessonIds: state.completedLessonIds,
      quizzesCompleted: state.quizzesCompleted,
      learningMemory: state.learningMemory ?? { shareContextWithAI: true, weakTopics: [] },
      timetableSlots: state.timetableSlots ?? INITIAL_TIMETABLE,
      quizHistory: state.quizHistory ?? [],
      creditTransactions: state.creditTransactions ?? [],
      activityLog: state.activityLog ?? [],
      updateProfile,
      updateTeacherConfig,
      setCompanion,
      updateNotificationPrefs,
      markAllNotificationsRead,
      pushNotification,
      awardActivityXp,
      consumeCredits,
      grantTestCredits,
      claimDailyCoins,
      applyPurchase,
      updateLearningMemory,
      logStudyActivity,
      addCustomTopic,
      addTimetableSlot,
      replaceTimetableSlots,
      toggleTimetableSlot,
      deleteTimetableSlot,
      generateJourneyPlan,
      completeJourneyLesson,
      toggleDailyTask,
      recordQuizCompletion,
      createPost,
      mergeCloudCommunity,
      toggleLikePost,
      toggleBookmarkPost,
      addCommentToPost,
      deletePost,
      toggleFollowUser,
      toggleJoinGroup,
      sendGroupMessage,
      createStudyGroup,
      saveConversation,
    }),
    [
      hydrated,
      state,
      updateProfile,
      updateTeacherConfig,
      setCompanion,
      updateNotificationPrefs,
      markAllNotificationsRead,
      pushNotification,
      awardActivityXp,
      consumeCredits,
      grantTestCredits,
      claimDailyCoins,
      applyPurchase,
      updateLearningMemory,
      logStudyActivity,
      addCustomTopic,
      addTimetableSlot,
      replaceTimetableSlots,
      toggleTimetableSlot,
      deleteTimetableSlot,
      generateJourneyPlan,
      completeJourneyLesson,
      toggleDailyTask,
      recordQuizCompletion,
      createPost,
      mergeCloudCommunity,
      toggleLikePost,
      toggleBookmarkPost,
      addCommentToPost,
      deletePost,
      toggleFollowUser,
      toggleJoinGroup,
      sendGroupMessage,
      createStudyGroup,
      saveConversation,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
