/**
 * Android Home Screen Widget Task Handler
 * ------------------------------------------------------------
 * Reads the student's live timetable, streak, and XP from AsyncStorage
 * and renders the requested Android Home Screen Widget.
 */
import React from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { WidgetTaskHandlerProps } from 'react-native-android-widget';
import { StudyTimetableWidget, WidgetTimetableSlot } from './StudyTimetableWidget';
import { MollyReminderWidget } from './MollyReminderWidget';

const STORAGE_KEY = 'learnymol_app_state_v1';
const DAY_MAP = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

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

async function loadWidgetData() {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        slots: (parsed?.timetableSlots ?? []) as WidgetTimetableSlot[],
        streakDays: Number(parsed?.profile?.streakDays ?? 0),
        xp: Number(parsed?.profile?.xp ?? 0),
      };
    }
  } catch {}
  return { slots: [] as WidgetTimetableSlot[], streakDays: 0, xp: 0 };
}

export async function widgetTaskHandler(props: WidgetTaskHandlerProps) {
  const widgetInfo = props.widgetInfo;
  const data = await loadWidgetData();

  if (widgetInfo.widgetName === 'MollyReminder') {
    props.renderWidget(<MollyReminderWidget streakDays={data.streakDays} xp={data.xp} />);
    return;
  }

  // Default: StudyTimetable widget
  const now = new Date();
  const dayLabel = DAY_MAP[now.getDay()] ?? 'Mon';
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const todaySlots = data.slots.filter((s) => s.day === dayLabel);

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
      slots={todaySlots}
      activeSlotId={activeSlotId}
    />
  );
}
