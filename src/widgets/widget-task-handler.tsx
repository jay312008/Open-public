'use no memo';
/**
 * Native Android Home-Screen Widget Task Handler
 * ------------------------------------------------------------
 * Orchestrates all 6 Learnly Android Home-Screen Widgets:
 *   1. StudyTimetable   (My Study Plan)
 *   2. ExamCountdown    (Exam Preparation)
 *   3. DailyChallenge   (Daily Challenge)
 *   4. MollyReminder    (Learn with Molly)
 *   5. StudyStreak      (Study Streak)
 *   6. LearningProgress (Your Progress)
 *
 * Supports:
 *   - Small (~2x2), Medium (~4x2), Large (~4x3), and Expanded (~4x4+) sizes
 *   - Automatic OS Light & Dark mode (`{ light, dark }` RemoteViews)
 *   - Interactive background actions (session completion toggle, day switching, reload)
 *   - Unavailable (signed-out / pre-onboarding), Error, Empty, Completed & Offline states
 */
import React from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { WidgetRepresentation, WidgetTaskHandlerProps } from 'react-native-android-widget';
import { StudyTimetableWidget } from './StudyTimetableWidget';
import { ExamCountdownWidget } from './ExamCountdownWidget';
import { DailyChallengeWidget } from './DailyChallengeWidget';
import { MollyReminderWidget } from './MollyReminderWidget';
import { StudyStreakWidget } from './StudyStreakWidget';
import { LearningProgressWidget } from './LearningProgressWidget';
import {
  DayShort,
  loadWidgetEcosystemSnapshot,
  saveWidgetUiRuntimeState,
  THEME_MODE_STORAGE_KEY,
  toggleTimetableSlotFromWidget,
  WidgetEcosystemSnapshot,
} from './widgetDataService';
import {
  getWidgetPalette,
  resolveWidgetDimensions,
  WidgetThemeMode,
} from './widgetTheme';
import { WidgetErrorCard, WidgetUnavailableCard } from './WidgetPrimitives';

export const ALL_WIDGET_NAMES = [
  'StudyTimetable',
  'StudyStreak',
  'ExamCountdown',
  'MollyReminder',
  'DailyChallenge',
  'LearningProgress',
] as const;

export type LearnlyWidgetName = (typeof ALL_WIDGET_NAMES)[number];

const WIDGET_LABELS: Record<string, string> = {
  StudyTimetable: 'My Study Plan',
  ExamCountdown: 'Exam Preparation',
  DailyChallenge: 'Daily Challenge',
  MollyReminder: 'Learn with Molly',
  StudyStreak: 'Study Streak',
  LearningProgress: 'Your Progress',
};

function renderSingleModeWidget(
  widgetName: string,
  snapshot: WidgetEcosystemSnapshot,
  mode: WidgetThemeMode,
  width?: number,
  height?: number
): React.JSX.Element {
  const palette = getWidgetPalette(mode);
  const defaultH = widgetName === 'StudyTimetable' ? 220 : 165;
  const { w, h, sizeClass } = resolveWidgetDimensions(width, height, 320, defaultH);
  const label = WIDGET_LABELS[widgetName] || 'Learnly';

  if (snapshot.lifecycleState === 'error') {
    return <WidgetErrorCard palette={palette} sizeClass={sizeClass} widgetLabel={label} />;
  }

  if (snapshot.lifecycleState === 'unavailable') {
    return (
      <WidgetUnavailableCard
        palette={palette}
        sizeClass={sizeClass}
        reason={snapshot.unavailableReason}
        widgetLabel={label}
      />
    );
  }

  switch (widgetName) {
    case 'ExamCountdown':
      return (
        <ExamCountdownWidget
          data={snapshot.examPrep}
          mode={mode}
          width={w}
          height={h}
          isOffline={snapshot.isOffline}
          lastUpdatedLabel={snapshot.lastUpdatedLabel}
        />
      );
    case 'DailyChallenge':
      return (
        <DailyChallengeWidget
          data={snapshot.dailyChallenge}
          mode={mode}
          width={w}
          height={h}
          isOffline={snapshot.isOffline}
          lastUpdatedLabel={snapshot.lastUpdatedLabel}
        />
      );
    case 'MollyReminder':
      return (
        <MollyReminderWidget
          data={snapshot.molly}
          mode={mode}
          width={w}
          height={h}
          isOffline={snapshot.isOffline}
          lastUpdatedLabel={snapshot.lastUpdatedLabel}
        />
      );
    case 'StudyStreak':
      return (
        <StudyStreakWidget
          data={snapshot.streak}
          mode={mode}
          width={w}
          height={h}
          isOffline={snapshot.isOffline}
          lastUpdatedLabel={snapshot.lastUpdatedLabel}
        />
      );
    case 'LearningProgress':
      return (
        <LearningProgressWidget
          data={snapshot.progress}
          mode={mode}
          width={w}
          height={h}
          isOffline={snapshot.isOffline}
          lastUpdatedLabel={snapshot.lastUpdatedLabel}
        />
      );
    case 'StudyTimetable':
    default:
      return (
        <StudyTimetableWidget
          data={snapshot.studyPlan}
          mode={mode}
          width={w}
          height={h}
          isOffline={snapshot.isOffline}
          lastUpdatedLabel={snapshot.lastUpdatedLabel}
        />
      );
  }
}

async function resolveSavedThemePreference(): Promise<'light' | 'dark' | 'system'> {
  try {
    const saved = await AsyncStorage.getItem(THEME_MODE_STORAGE_KEY);
    if (saved === 'light' || saved === 'dark' || saved === 'system') return saved;
  } catch {}
  return 'system';
}

function buildWidgetRepresentation(
  widgetName: string,
  snapshot: WidgetEcosystemSnapshot,
  themePref: 'light' | 'dark' | 'system',
  width?: number,
  height?: number
): WidgetRepresentation {
  if (themePref === 'light') {
    return renderSingleModeWidget(widgetName, snapshot, 'light', width, height);
  }
  if (themePref === 'dark') {
    return renderSingleModeWidget(widgetName, snapshot, 'dark', width, height);
  }
  return {
    light: renderSingleModeWidget(widgetName, snapshot, 'light', width, height),
    dark: renderSingleModeWidget(widgetName, snapshot, 'dark', width, height),
  };
}

export async function widgetTaskHandler(props: WidgetTaskHandlerProps): Promise<void> {
  if (props.widgetAction === 'WIDGET_DELETED') return;

  const { widgetName, width, height } = props.widgetInfo;

  // Handle interactive Home Screen clicks without opening the app
  if (props.widgetAction === 'WIDGET_CLICK') {
    const action = props.clickAction;
    const data = props.clickActionData ?? {};

    if (action === 'SELECT_TIMETABLE_DAY' && typeof data.day === 'string') {
      await saveWidgetUiRuntimeState({ selectedTimetableDay: data.day as DayShort });
    } else if (action === 'TOGGLE_TIMETABLE_SLOT' && typeof data.slotId === 'string') {
      await toggleTimetableSlotFromWidget(data.slotId);
      await saveWidgetUiRuntimeState({ lastSyncedAtMs: Date.now() });
      // Also update Streak & Progress widgets if placed on Home Screen
      setTimeout(() => {
        void refreshSpecificAndroidWidgets(['StudyStreak', 'LearningProgress']);
      }, 150);
    } else if (action === 'REFRESH_WIDGET') {
      await saveWidgetUiRuntimeState({ lastSyncedAtMs: Date.now() });
    }
  }

  try {
    const [snapshot, themePref] = await Promise.all([
      loadWidgetEcosystemSnapshot(),
      resolveSavedThemePreference(),
    ]);

    props.renderWidget(buildWidgetRepresentation(widgetName, snapshot, themePref, width, height));
  } catch {
    const { FlexWidget, TextWidget } = require('react-native-android-widget');
    props.renderWidget(
      <FlexWidget
        style={{
          height: 'match_parent',
          width: 'match_parent',
          backgroundColor: '#FFF9F5',
          borderRadius: 20,
          padding: 14,
          justifyContent: 'center',
          alignItems: 'center',
        }}
        clickAction="OPEN_APP"
      >
        <TextWidget
          text="LearnyMol"
          style={{ fontSize: 16, fontWeight: 'bold', color: '#1E293B' }}
        />
        <TextWidget
          text="Tap to open and sync your study data"
          style={{ fontSize: 12, color: '#64748B', marginTop: 4 }}
        />
      </FlexWidget>
    );
  }
}

export async function refreshSpecificAndroidWidgets(
  names: readonly LearnlyWidgetName[]
): Promise<void> {
  try {
    const { requestWidgetUpdate } = require('react-native-android-widget');
    const [snapshot, themePref] = await Promise.all([
      loadWidgetEcosystemSnapshot(),
      resolveSavedThemePreference(),
    ]);
    for (const widgetName of names) {
      await requestWidgetUpdate({
        widgetName,
        renderWidget: (widgetInfo: { width: number; height: number }) =>
          buildWidgetRepresentation(
            widgetName,
            snapshot,
            themePref,
            widgetInfo?.width,
            widgetInfo?.height
          ),
        widgetNotFound: () => {},
      }).catch(() => {});
    }
  } catch {}
}

let refreshTimer: ReturnType<typeof setTimeout> | null = null;

/**
 * Debounced push update to all active Android Home-Screen widgets whenever
 * timetable, streak, exam plan, quiz activity, theme, or auth state changes.
 */
export function scheduleAndroidWidgetRefresh(options?: { isOffline?: boolean }): void {
  if (refreshTimer) clearTimeout(refreshTimer);
  refreshTimer = setTimeout(() => {
    refreshTimer = null;
    void refreshAllAndroidWidgets(options);
  }, 450);
}

export async function refreshAllAndroidWidgets(options?: { isOffline?: boolean }): Promise<void> {
  try {
    await saveWidgetUiRuntimeState({
      lastSyncedAtMs: Date.now(),
      ...(options?.isOffline !== undefined ? { isOffline: options.isOffline } : {}),
    });
    await refreshSpecificAndroidWidgets(ALL_WIDGET_NAMES);
  } catch {}
}
