'use no memo';
/**
 * Widget 6 — Your Progress
 * ------------------------------------------------------------
 * Information-focused academic overview across Small, Medium,
 * Large, and Expanded layouts.
 * Strict guarantee: numerical percentages and visual progress
 * indicators ALWAYS agree (0% = zero fill). Metrics are never mixed.
 */
import React from 'react';
import { FlexWidget, TextWidget } from 'react-native-android-widget';
import { ProgressWidgetData } from './widgetDataService';
import {
  getSubjectAccent,
  getWidgetPalette,
  resolveWidgetDimensions,
  WidgetThemeMode,
  WIDGET_RADII,
  WIDGET_TYPE,
} from './widgetTheme';
import {
  WidgetCircularRing,
  WidgetHeaderRow,
  WidgetLinearProgress,
  WidgetOfflineCaption,
  WidgetShell,
} from './WidgetPrimitives';

export interface LearningProgressWidgetProps {
  data: ProgressWidgetData;
  mode?: WidgetThemeMode;
  width?: number;
  height?: number;
  isOffline?: boolean;
  lastUpdatedLabel?: string;
}

export function LearningProgressWidget({
  data,
  mode = 'light',
  width,
  height,
  isOffline = false,
  lastUpdatedLabel = '',
}: LearningProgressWidgetProps) {
  const palette = getWidgetPalette(mode);
  const { w, sizeClass } = resolveWidgetDimensions(width, height, 320, 165);
  const pct = data.overallLessonPct;
  const analyticsUri = 'learnymol://(tabs)/journey?tab=progress';

  // 1. SMALL LAYOUT (~2x2): Overall lesson progress % + compact exact ring indicator
  if (sizeClass === 'small') {
    return (
      <WidgetShell
        palette={palette}
        sizePad="small"
        clickUri={analyticsUri}
        accessibilityLabel={`Your Progress: ${pct}% lesson completion`}
      >
        <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', width: 'match_parent' }}>
          <TextWidget
            text="PROGRESS"
            style={{ fontSize: 9.5, fontWeight: '700', letterSpacing: 0.5, color: palette.textSecondary }}
          />
          <WidgetCircularRing
            percent={pct}
            size={28}
            strokeWidth={3.5}
            trackColor={palette.track}
            fillColor={palette.sage}
          />
        </FlexWidget>

        <FlexWidget style={{ flexDirection: 'column' }}>
          <TextWidget
            text={`${pct}%`}
            style={{ fontSize: WIDGET_TYPE.statSmallHero, fontWeight: '700', color: palette.text }}
          />
          <TextWidget
            text={
              data.hasAnyActivity
                ? `${data.completedLessonsCount} lessons done`
                : 'Start learning →'
            }
            maxLines={1}
            style={{ fontSize: 10.5, fontWeight: '600', color: palette.textSecondary }}
          />
        </FlexWidget>
      </WidgetShell>
    );
  }

  // 2. MEDIUM LAYOUT (~4x2): Overall progress, completed lessons, one secondary stat, exact bar
  if (sizeClass === 'medium') {
    const barW = Math.max(120, w - 28);
    return (
      <WidgetShell
        palette={palette}
        clickUri={analyticsUri}
        accessibilityLabel={`Your Progress: ${pct}% lessons completed`}
      >
        <WidgetHeaderRow
          icon="progress"
          label="Your Progress"
          rightText={`${data.activeSubjectsCount}/${data.totalSubjectsCount} active subjects`}
          palette={palette}
          accentColor={palette.sage}
        />

        <FlexWidget style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', width: 'match_parent' }}>
          <FlexWidget style={{ flexDirection: 'column' }}>
            <TextWidget
              text={`${pct}%`}
              style={{ fontSize: 24, fontWeight: '700', color: palette.text }}
            />
            <TextWidget
              text={
                data.hasAnyActivity
                  ? 'Enrolled lesson completion'
                  : 'Your learning journey starts here.'
              }
              maxLines={1}
              style={{ fontSize: 11, color: palette.textSecondary }}
            />
          </FlexWidget>

          <FlexWidget style={{ flexDirection: 'row', alignItems: 'center' }}>
            <FlexWidget
              style={{
                backgroundColor: palette.surface,
                borderRadius: 9,
                borderWidth: 1,
                borderColor: palette.border,
                paddingHorizontal: 9,
                paddingVertical: 5,
                marginRight: 6,
                alignItems: 'center',
              }}
            >
              <TextWidget
                text={String(data.completedLessonsCount)}
                style={{ fontSize: 13, fontWeight: '700', color: palette.text }}
              />
              <TextWidget text="Lessons" style={{ fontSize: 9.5, color: palette.textSecondary }} />
            </FlexWidget>

            <FlexWidget
              style={{
                backgroundColor: palette.surface,
                borderRadius: 9,
                borderWidth: 1,
                borderColor: palette.border,
                paddingHorizontal: 9,
                paddingVertical: 5,
                alignItems: 'center',
              }}
            >
              <TextWidget
                text={String(data.completedQuizzesCount)}
                style={{ fontSize: 13, fontWeight: '700', color: palette.text }}
              />
              <TextWidget text="Quizzes" style={{ fontSize: 9.5, color: palette.textSecondary }} />
            </FlexWidget>
          </FlexWidget>
        </FlexWidget>

        <WidgetLinearProgress
          percent={pct}
          width={barW}
          height={8}
          trackColor={palette.track}
          fillColor={palette.sage}
        />
      </WidgetShell>
    );
  }

  // 3. LARGE (~4x3) & EXPANDED (~4x4+) LAYOUTS
  const barW = Math.max(130, w - 56);
  const subjectRows = data.subjectBreakdown.slice(0, sizeClass === 'expanded' ? 4 : 3);

  return (
    <WidgetShell
      palette={palette}
      sizePad="large"
      justify="space-between"
      clickUri={analyticsUri}
      accessibilityLabel="Your Academic Progress Overview"
    >
      <WidgetHeaderRow
        icon="progress"
        label="Your Progress"
        rightText={data.hasAnyActivity ? 'Course analytics' : 'Getting started'}
        palette={palette}
        accentColor={palette.sage}
      />

      {/* Top Overall Progress & Separated Metrics Card */}
      <FlexWidget
        style={{
          flexDirection: 'column',
          backgroundColor: palette.surface,
          borderRadius: WIDGET_RADII.row,
          borderWidth: 1,
          borderColor: palette.border,
          padding: 12,
          width: 'match_parent',
        }}
      >
        <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', width: 'match_parent', marginBottom: 8 }}>
          <FlexWidget style={{ flexDirection: 'column' }}>
            <TextWidget
              text={`${pct}%`}
              style={{ fontSize: 24, fontWeight: '700', color: palette.text }}
            />
            <TextWidget
              text="Overall lesson completion"
              style={{ fontSize: 10.5, color: palette.textSecondary }}
            />
          </FlexWidget>

          <FlexWidget style={{ flexDirection: 'row', alignItems: 'center' }}>
            <FlexWidget style={{ alignItems: 'flex-end', marginRight: 12 }}>
              <TextWidget
                text={`${data.completedLessonsCount}`}
                style={{ fontSize: 14, fontWeight: '700', color: palette.text }}
              />
              <TextWidget text="Lessons" style={{ fontSize: 9.5, color: palette.textSecondary }} />
            </FlexWidget>
            <FlexWidget style={{ alignItems: 'flex-end', marginRight: 12 }}>
              <TextWidget
                text={`${data.completedQuizzesCount}`}
                style={{ fontSize: 14, fontWeight: '700', color: palette.text }}
              />
              <TextWidget text="Quizzes" style={{ fontSize: 9.5, color: palette.textSecondary }} />
            </FlexWidget>
            <FlexWidget style={{ alignItems: 'flex-end' }}>
              <TextWidget
                text={`${data.activeSubjectsCount}/${data.totalSubjectsCount}`}
                style={{ fontSize: 14, fontWeight: '700', color: palette.sage }}
              />
              <TextWidget text="Subjects" style={{ fontSize: 9.5, color: palette.textSecondary }} />
            </FlexWidget>
          </FlexWidget>
        </FlexWidget>

        <WidgetLinearProgress
          percent={pct}
          width={barW}
          height={7}
          trackColor={palette.track}
          fillColor={palette.sage}
        />
      </FlexWidget>

      {/* Per-Subject Lesson Progress Breakdown */}
      <FlexWidget style={{ flexDirection: 'column', width: 'match_parent' }}>
        {subjectRows.map((sub) => {
          const chip = getSubjectAccent(sub.name, mode);
          return (
            <FlexWidget
              key={sub.subjectId}
              clickAction="OPEN_URI"
              clickActionData={{
                uri: `learnymol://(tabs)/subjects?subject=${encodeURIComponent(sub.subjectId)}`,
              }}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                backgroundColor: palette.surface,
                borderRadius: 10,
                borderWidth: 1,
                borderColor: palette.border,
                paddingHorizontal: 10,
                paddingVertical: 6,
                marginBottom: 5,
                width: 'match_parent',
              }}
            >
              <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
                <FlexWidget
                  style={{
                    backgroundColor: chip.bg,
                    borderRadius: 6,
                    paddingHorizontal: 6,
                    paddingVertical: 2,
                    marginRight: 8,
                  }}
                >
                  <TextWidget text={chip.code} style={{ fontSize: 9.5, fontWeight: '700', color: chip.fg }} />
                </FlexWidget>
                <TextWidget text={sub.name} maxLines={1} style={{ fontSize: 12, fontWeight: '600', color: palette.text }} />
              </FlexWidget>

              <TextWidget
                text={`${sub.completedLessons}/${sub.totalLessons} · ${sub.lessonPct}%`}
                style={{
                  fontSize: 11,
                  fontWeight: '700',
                  color: sub.lessonPct > 0 ? palette.sage : palette.textMuted,
                }}
              />
            </FlexWidget>
          );
        })}
      </FlexWidget>

      {/* Footer: Recent Learning Activity or Meaningful Motivational Prompt */}
      <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', width: 'match_parent' }}>
        <FlexWidget style={{ flex: 1, marginRight: 8 }}>
          <TextWidget
            text={
              sizeClass === 'expanded' && data.recentActivityLabel
                ? `Recent: ${data.recentActivityLabel}`
                : data.motivationalSummary
            }
            maxLines={1}
            style={{ fontSize: 10.5, color: palette.textSecondary }}
          />
        </FlexWidget>
        <TextWidget text="Details →" style={{ fontSize: 11, fontWeight: '700', color: palette.coral }} />
      </FlexWidget>

      <WidgetOfflineCaption isOffline={isOffline} lastUpdatedLabel={lastUpdatedLabel} palette={palette} />
    </WidgetShell>
  );
}
