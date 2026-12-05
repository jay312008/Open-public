/**
 * Android Home Screen Widget Task Handler (All 6 Native Widgets)
 * ------------------------------------------------------------
 * Reads live student timetable, streak, exam date, quiz activity,
 * active companion (Molly/Leo/Pip/Zuri), and subject progress from
 * AsyncStorage and renders the requested widget in Large, Medium, or Small size.
 */
import React from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { WidgetTaskHandlerProps } from 'react-native-android-widget';
import { StudyTimetableWidget, WidgetTimetableSlot } from './StudyTimetableWidget';
import { MollyReminderWidget } from './MollyReminderWidget';
import { StudyStreakWidget } from './StudyStreakWidget';
import { ExamCountdownWidget } from './ExamCountdownWidget';
import { DailyChallengeWidget, LearningProgressWidget, SubjectProgressRow } from './ChallengeAndProgressWidgets';
import { loadDailyActivity } from '@/services/challenge/OfficialChallengeService';

const STORAGE_KEY = 'learnymol_app_state_v1';
const DAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const;

function parseTimeWindow(range: string): [number, number] | null {
  const matches = [...String(range || '').matchAll(/(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/gi)];
  if (matches.length === 0) return null;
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

function getWeekDayNumbers(now: Date): number[] {
  const jsDay = now.getDay(); // 0=Sun..6=Sat
  const offsetToMon = jsDay === 0 ? -6 : 1 - jsDay;
  const nums: number[] = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(now);
    d.setDate(now.getDate() + offsetToMon + i);
    nums.push(d.getDate());
  }
  return nums;
}

async function loadState() {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {}
  return {};
}

export async function widgetTaskHandler(props: WidgetTaskHandlerProps) {
  if (props.widgetAction === 'WIDGET_DELETED') return;

  const { widgetName, width, height } = props.widgetInfo;
  const safeW = width && width > 40 ? Math.ceil(width) : widgetName === 'StudyTimetable' ? 340 : 340;
  const safeH = height && height > 40 ? Math.ceil(height) : widgetName === 'StudyTimetable' ? 280 : 185;

  let state: any = {};
  let daily: any = { quizzesToday: 0 };
  try {
    [state, daily] = await Promise.all([
      loadState().catch(() => ({})),
      loadDailyActivity().catch(() => ({ quizzesToday: 0 })),
    ]);
  } catch {}

  const slots: WidgetTimetableSlot[] = Array.isArray(state?.timetableSlots) ? state.timetableSlots : [];
  const streakDays = Number(state?.profile?.streakDays ?? 0);
  const xp = Number(state?.profile?.xp ?? 0);
  const companionId: string = state?.profile?.companionId || 'molly';
  const completedIds: string[] = Array.isArray(state?.completedLessonIds) ? state.completedLessonIds : [];
  const weakTopics: string[] = Array.isArray(state?.learningMemory?.weakTopics) ? state.learningMemory.weakTopics : [];
  const selectedSubjects: string[] = Array.isArray(state?.profile?.selectedSubjects) ? state.profile.selectedSubjects : [];

  const now = new Date();
  const jsDay = now.getDay(); // 0=Sun..6=Sat
  const dayLabel = DAY_SHORT[jsDay] ?? 'Mon';
  const fullDateLabel = `${dayLabel}, ${now.getDate()} ${MONTH_SHORT[now.getMonth()]}`;
  const monBasedIdx = jsDay === 0 ? 6 : jsDay - 1;
  const weekDayNumbers = getWeekDayNumbers(now);

  if (widgetName === 'StudyStreak') {
    props.renderWidget(
      <StudyStreakWidget
        streakDays={streakDays}
        todayIndex={monBasedIdx}
        companionId={companionId}
        width={safeW}
        height={safeH}
      />
    );
    return;
  }

  if (widgetName === 'ExamCountdown') {
    const journey = state?.journeyPlan;
    const levels = Array.isArray(journey?.levels) ? journey.levels : [];
    const totalLessons = levels.reduce((a: number, l: any) => a + (l?.lessons?.length ?? 0), 0);
    const doneLessons = levels.reduce(
      (a: number, l: any) => a + (l?.lessons?.filter((x: any) => x?.completed).length ?? 0),
      0
    );
    props.renderWidget(
      <ExamCountdownWidget
        examName={journey?.goalName}
        examDateIso={journey?.examDate}
        completedLessons={doneLessons || completedIds.length}
        totalLessons={totalLessons}
        width={safeW}
        height={safeH}
      />
    );
    return;
  }

  if (widgetName === 'MollyReminder') {
    const nextUnfinished = slots.find((s) => !s.completed)?.topic;
    props.renderWidget(
      <MollyReminderWidget
        streakDays={streakDays}
        xp={xp}
        unfinishedTopic={nextUnfinished}
        companionId={companionId}
        width={safeW}
        height={safeH}
      />
    );
    return;
  }

  if (widgetName === 'DailyChallenge') {
    const firstSlot = slots.find((s) => !s.completed) ?? slots[0];
    props.renderWidget(
      <DailyChallengeWidget
        subjectName={firstSlot?.subjectName || selectedSubjects[0] || 'Physics'}
        topicName={firstSlot?.topic || weakTopics[0] || 'Core Exam Concepts'}
        quizzesToday={daily.quizzesToday}
        width={safeW}
        height={safeH}
      />
    );
    return;
  }

  if (widgetName === 'LearningProgress') {
    const subs = selectedSubjects.length > 0 ? selectedSubjects.slice(0, 3) : ['Mathematics', 'Physics', 'Chemistry'];
    const rows: SubjectProgressRow[] = subs.map((name) => {
      const subSlots = slots.filter((s) => s.subjectName.toLowerCase() === name.toLowerCase());
      const done = subSlots.filter((s) => s.completed).length;
      const needsRev = weakTopics.some((w) => w.toLowerCase().includes(name.toLowerCase()));
      return {
        name,
        completed: done,
        total: Math.max(subSlots.length, 5),
        needsRevision: needsRev,
      };
    });
    props.renderWidget(<LearningProgressWidget rows={rows} width={safeW} height={safeH} />);
    return;
  }

  // Primary Default: StudyTimetable
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const todaySlots = slots.filter((s) => s.day === dayLabel);
  let activeSlotId: string | null = null;
  for (const s of todaySlots) {
    if (s.completed) continue;
    const win = parseTimeWindow(s.timeRange);
    if (win && nowMin >= win[0] - 10 && nowMin <= win[1]) {
      activeSlotId = s.id;
      break;
    }
  }

  props.renderWidget(
    <StudyTimetableWidget
      dayLabel={dayLabel}
      fullDateLabel={fullDateLabel}
      weekDayNumbers={weekDayNumbers}
      slots={todaySlots}
      activeSlotId={activeSlotId}
      companionId={companionId}
      width={safeW}
      height={safeH}
    />
  );
}

export async function refreshAllAndroidWidgets(): Promise<void> {
  try {
    const { requestWidgetUpdate } = require('react-native-android-widget');
    const names = [
      'StudyTimetable',
      'StudyStreak',
      'ExamCountdown',
      'MollyReminder',
      'DailyChallenge',
      'LearningProgress',
    ];
    for (const widgetName of names) {
      await requestWidgetUpdate({
        widgetName,
        renderWidget: async (widgetInfo: any) => {
          let rendered: any = null;
          await widgetTaskHandler({
            widgetInfo,
            widgetAction: 'WIDGET_UPDATE',
            renderWidget: (el) => {
              rendered = el;
            },
          } as WidgetTaskHandlerProps);
          return rendered;
        },
        widgetNotFound: () => {},
      }).catch(() => {});
    }
  } catch {}
}
