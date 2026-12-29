/**
 * LearnyMol Notification Service
 * ------------------------------------------------------------
 * Real OS-level local notifications powered by `expo-notifications`,
 * synced automatically with the student's Study Timetable, streaks,
 * weak topics (Molly AI Coach), exams, study groups, achievements,
 * and new app feature announcements.
 *
 * Gracefully no-ops on Web while still supporting the in-app inbox.
 */
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import type { NotificationPreferences, TimetableSlot } from '@/types/models';

export type NotificationChannelId =
  | 'study-timetable'
  | 'ai-tutor'
  | 'community-groups'
  | 'achievements-streak'
  | 'app-updates';

const FEATURE_NOTICE_KEY = '@learnymol_feature_notice_v1';
export const CURRENT_FEATURE_NOTICE_ID = 'v1.0.27-notifications-3d-molly';

let initialized = false;

/** Configure foreground display & Android channels once at startup. */
export async function initNotifications(): Promise<void> {
  if (initialized || Platform.OS === 'web') return;
  initialized = true;

  try {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: true,
      }),
    });

    if (Platform.OS === 'android') {
      await Promise.all([
        Notifications.setNotificationChannelAsync('study-timetable', {
          name: 'Study Timetable Reminders',
          importance: Notifications.AndroidImportance.HIGH,
          sound: 'default',
          vibrationPattern: [0, 200, 120, 200],
          lightColor: '#F16B51',
        }),
        Notifications.setNotificationChannelAsync('ai-tutor', {
          name: 'Molly AI & Study Tips',
          importance: Notifications.AndroidImportance.DEFAULT,
          sound: 'default',
          lightColor: '#16A34A',
        }),
        Notifications.setNotificationChannelAsync('community-groups', {
          name: 'Study Groups & Community',
          importance: Notifications.AndroidImportance.DEFAULT,
          sound: 'default',
          lightColor: '#7C3AED',
        }),
        Notifications.setNotificationChannelAsync('achievements-streak', {
          name: 'Streaks, Ranks & Achievements',
          importance: Notifications.AndroidImportance.DEFAULT,
          sound: 'default',
          lightColor: '#F59E0B',
        }),
        Notifications.setNotificationChannelAsync('app-updates', {
          name: 'New Features & Updates',
          importance: Notifications.AndroidImportance.LOW,
          lightColor: '#0284C7',
        }),
      ]);
    }
  } catch {
    // Non-fatal on unsupported simulators/environments
  }
}

export async function getNotificationPermissionStatus(): Promise<'granted' | 'denied' | 'undetermined'> {
  if (Platform.OS === 'web') return 'undetermined';
  try {
    const res = await Notifications.getPermissionsAsync();
    if (res.granted) return 'granted';
    return res.canAskAgain ? 'undetermined' : 'denied';
  } catch {
    return 'undetermined';
  }
}

export async function requestNotificationPermissions(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  await initNotifications();
  try {
    const existing = await Notifications.getPermissionsAsync();
    if (existing.granted) return true;
    const req = await Notifications.requestPermissionsAsync();
    return req.granted;
  } catch {
    return false;
  }
}

const DAY_TO_WEEKDAY: Record<TimetableSlot['day'], number> = {
  Sun: 1,
  Mon: 2,
  Tue: 3,
  Wed: 4,
  Thu: 5,
  Fri: 6,
  Sat: 7,
};

/** Parses start hour/minute from strings like "18:00 – 19:30" or "7:30 PM - 8:30 PM". */
function parseStartTime(timeRange: string): { hour: number; minute: number } {
  const m = String(timeRange || '').match(/(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/i);
  if (!m) return { hour: 18, minute: 0 };
  let hour = Math.max(0, Math.min(23, Number(m[1]) || 18));
  const minute = Math.max(0, Math.min(59, Number(m[2]) || 0));
  const mer = (m[3] || '').toLowerCase();
  if (mer === 'pm' && hour < 12) hour += 12;
  if (mer === 'am' && hour === 12) hour = 0;
  return { hour, minute };
}

/** Shifts a weekday/hour/minute back by `leadMinutes` (e.g. 10 min before session). */
function subtractLeadMinutes(weekday: number, hour: number, minute: number, leadMinutes: number) {
  let totalMin = hour * 60 + minute - leadMinutes;
  let wd = weekday;
  if (totalMin < 0) {
    totalMin += 24 * 60;
    wd = wd === 1 ? 7 : wd - 1;
  }
  return { weekday: wd, hour: Math.floor(totalMin / 60), minute: totalMin % 60 };
}

export interface SyncNotificationsParams {
  prefs: NotificationPreferences;
  timetableSlots: TimetableSlot[];
  streakDays: number;
  weakTopics: string[];
  examDate?: string;
}

/**
 * Cancels old repeating schedules and re-schedules fresh OS notifications
 * matching the student's current timetable, streak, weak topics, and preferences.
 * Returns the total number of active scheduled notifications.
 */
export async function syncScheduledNotifications(params: SyncNotificationsParams): Promise<number> {
  if (Platform.OS === 'web') return 0;
  await initNotifications();

  try {
    const perm = await Notifications.getPermissionsAsync();
    if (!perm.granted) return 0;

    await Notifications.cancelAllScheduledNotificationsAsync();
    const { prefs, timetableSlots, streakDays, weakTopics, examDate } = params;
    let scheduled = 0;

    // 1. Timetable Session Reminders (10 min before every scheduled slot, weekly)
    if (prefs.studyReminders) {
      const activeSlots = timetableSlots
        .filter((s) => !s.completed && s.reminderEnabled !== false)
        .slice(0, 21);
      if (activeSlots.length > 0) {
        for (const slot of activeSlots) {
          const baseWd = DAY_TO_WEEKDAY[slot.day] ?? 2;
          const { hour, minute } = parseStartTime(slot.timeRange);
          const adj = subtractLeadMinutes(baseWd, hour, minute, 10);
          await Notifications.scheduleNotificationAsync({
            content: {
              title: `Time for ${slot.subjectName}!`,
              body: `Your timetable session "${slot.topic}" starts in 10 minutes (${slot.timeRange}). Molly has your notes ready.`,
              data: { route: '/timetable', slotId: slot.id },
              sound: 'default',
            },
            trigger: {
              type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
              weekday: adj.weekday,
              hour: adj.hour,
              minute: adj.minute,
              channelId: 'study-timetable',
            } as any,
          });
          scheduled += 1;
        }
      } else {
        // Fallback gentle daily study reminder if no timetable created yet
        await Notifications.scheduleNotificationAsync({
          content: {
            title: 'Time to read with Molly!',
            body: 'Spend 15 minutes reviewing a topic or building your AI Study Timetable today.',
            data: { route: '/timetable' },
            sound: 'default',
          },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.DAILY,
            hour: 18,
            minute: 0,
            channelId: 'study-timetable',
          } as any,
        });
        scheduled += 1;
      }

      // 2. Daily Evening Streak Saver (20:30)
      await Notifications.scheduleNotificationAsync({
        content: {
          title: streakDays > 1 ? `Protect your ${streakDays}-day streak!` : 'Keep your study momentum going!',
          body: 'Knock out a quick 5-question quiz or review one lesson before bed.',
          data: { route: '/tools/quiz-generator' },
          sound: 'default',
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DAILY,
          hour: 20,
          minute: 30,
          channelId: 'achievements-streak',
        } as any,
      });
      scheduled += 1;

      // 3. Molly AI Weak-Topic Coaching Nudge (next day at 16:30)
      if (weakTopics.length > 0) {
        const focusTopic = weakTopics[0];
        await Notifications.scheduleNotificationAsync({
          content: {
            title: 'Molly has a quick tip for you',
            body: `Let's turn "${focusTopic}" into a strength with a 3-minute Live Board walkthrough!`,
            data: { route: '/tools/live-teacher' },
            sound: 'default',
          },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.DAILY,
            hour: 16,
            minute: 30,
            channelId: 'ai-tutor',
          } as any,
        });
        scheduled += 1;
      }
    }

    // 4. Exam Countdown Alerts
    if (prefs.examAlerts) {
      let scheduledExam = false;
      if (examDate) {
        const parsed = new Date(examDate);
        if (!Number.isNaN(parsed.getTime()) && parsed.getTime() > Date.now()) {
          for (const daysBefore of [7, 3, 1]) {
            const fireAt = new Date(parsed.getTime() - daysBefore * 24 * 60 * 60 * 1000);
            fireAt.setHours(9, 0, 0, 0);
            if (fireAt.getTime() > Date.now() + 60_000) {
              await Notifications.scheduleNotificationAsync({
                content: {
                  title:
                    daysBefore === 1
                      ? 'Exam tomorrow — you got this!'
                      : `${daysBefore} days left until your exam`,
                  body: 'Tap to run a quick Exam Predictor practice or review your weak topics with Molly.',
                  data: { route: '/tools/exam-predictor' },
                  sound: 'default',
                },
                trigger: {
                  type: Notifications.SchedulableTriggerInputTypes.DATE,
                  date: fireAt,
                  channelId: 'study-timetable',
                } as any,
              });
              scheduled += 1;
              scheduledExam = true;
            }
          }
        }
      }
      if (!scheduledExam) {
        // Weekly Sunday exam-readiness check-in
        await Notifications.scheduleNotificationAsync({
          content: {
            title: 'Weekly Exam Readiness Check',
            body: 'Review your timetable progress and try an exam-style quiz for the week ahead.',
            data: { route: '/timetable' },
            sound: 'default',
          },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
            weekday: 1, // Sunday
            hour: 17,
            minute: 0,
            channelId: 'study-timetable',
          } as any,
        });
        scheduled += 1;
      }
    }

    // 5. Study Group & Community Check-In
    if (prefs.communityUpdates) {
      await Notifications.scheduleNotificationAsync({
        content: {
          title: 'Study Group Check-In',
          body: 'Drop into your study groups to share notes, ask questions, or challenge friends on the leaderboard!',
          data: { route: '/groups' },
          sound: 'default',
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
          weekday: 7, // Saturday
          hour: 11,
          minute: 0,
          channelId: 'community-groups',
        } as any,
      });
      scheduled += 1;
    }

    return scheduled;
  } catch {
    return 0;
  }
}

export async function getScheduledNotificationCount(): Promise<number> {
  if (Platform.OS === 'web') return 0;
  try {
    const all = await Notifications.getAllScheduledNotificationsAsync();
    return all.length;
  } catch {
    return 0;
  }
}

/** Sends an immediate local OS notification (used for achievements, group/AI alerts, new features, or testing). */
export async function sendInstantNotification(opts: {
  title: string;
  body: string;
  channel?: NotificationChannelId;
  route?: string;
}): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  await initNotifications();
  try {
    const perm = await Notifications.getPermissionsAsync();
    if (!perm.granted) return false;
    await Notifications.scheduleNotificationAsync({
      content: {
        title: opts.title,
        body: opts.body,
        data: { route: opts.route || '/notifications' },
        sound: 'default',
      },
      trigger:
        Platform.OS === 'android'
          ? ({ channelId: opts.channel || 'ai-tutor' } as any)
          : null,
    });
    return true;
  } catch {
    return false;
  }
}

/**
 * Announces a new app update/feature once per release version.
 * Adds an entry to the in-app inbox AND triggers a real notification if `appUpdates` is enabled.
 */
export async function checkAndAnnounceNewFeatures(
  prefs: NotificationPreferences,
  addInboxItem: (item: { title: string; body: string; type: 'update' }) => void
): Promise<void> {
  try {
    const seen = await AsyncStorage.getItem(FEATURE_NOTICE_KEY);
    if (seen === CURRENT_FEATURE_NOTICE_ID) return;
    await AsyncStorage.setItem(FEATURE_NOTICE_KEY, CURRENT_FEATURE_NOTICE_ID);

    const title = 'New in LearnyMol: Live Board Arrows, 3D Molly & Smart Reminders!';
    const body =
      'Try animated matrix arrows & whiteboard drawing on Molly Live Board, personalized quiz reactions, and automatic timetable study alerts.';

    addInboxItem({ title, body, type: 'update' });
    if (prefs.appUpdates) {
      await sendInstantNotification({
        title,
        body,
        channel: 'app-updates',
        route: '/tools/live-teacher',
      });
    }
  } catch {
    // non-fatal
  }
}

/**
 * Schedules a repeating daily phone notification at 09:00 AM reminding the student
 * to open Learnly and claim their +5 free daily check-in Coins.
 */
export async function scheduleDailyFreeCoinsReminder(): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    const Notifications = await import('expo-notifications');
    const existing = await Notifications.getAllScheduledNotificationsAsync();
    const alreadySet = existing.some((n) => n.identifier === 'daily-free-coins-reminder');
    if (alreadySet) return;
    await Notifications.scheduleNotificationAsync({
      identifier: 'daily-free-coins-reminder',
      content: {
        title: 'Claim Your +5 Free Daily Coins',
        body: 'Open Learnly now to check in and claim your 5 free daily Coins for Molly AI & quizzes!',
        data: { route: '/wallet' },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour: 9,
        minute: 0,
      },
    });
  } catch {
    // non-fatal if notifications are disabled
  }
}

/**
 * Schedules MTN MoMo subscription expiry reminders at 14 days (2 weeks),
 * 7 days (1 week), and 1 day before the subscription end date.
 */
export async function scheduleSubscriptionExpiryReminders(params: {
  planName: string;
  expiresAtIso: string;
}): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    const Notifications = await import('expo-notifications');
    const expiryMs = new Date(params.expiresAtIso).getTime();
    if (!Number.isFinite(expiryMs)) return;

    const expiryLabel = new Date(expiryMs).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });

    const checkpoints = [
      { id: 'sub-expiry-14d', daysBefore: 14, label: '2 weeks' },
      { id: 'sub-expiry-7d', daysBefore: 7, label: '1 week' },
      { id: 'sub-expiry-1d', daysBefore: 1, label: '1 day' },
    ];

    for (const cp of checkpoints) {
      const triggerDate = new Date(expiryMs - cp.daysBefore * 24 * 60 * 60 * 1000);
      if (triggerDate.getTime() <= Date.now() + 60_000) continue;
      await Notifications.cancelScheduledNotificationAsync(cp.id).catch(() => {});
      await Notifications.scheduleNotificationAsync({
        identifier: cp.id,
        content: {
          title: `${params.planName} ends in ${cp.label}`,
          body: `Your subscription expires on ${expiryLabel}. Renew easily via MTN MoMo in the Coins Store to keep your VIP perks.`,
          data: { route: '/wallet' },
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: triggerDate,
        },
      });
    }
  } catch {
    // non-fatal if notifications are disabled
  }
}


