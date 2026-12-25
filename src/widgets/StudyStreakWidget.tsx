'use no memo';
/**
 * Widget 5 — Study Streak
 * ------------------------------------------------------------
 * Clean, warm, restrained academic design where the multi-state
 * vector flame (`WidgetFlameSvg`) is the recognizable visual element.
 * Reflects strictly real qualifying study activity across Small,
 * Medium, Large, and Expanded layouts.
 */
import React from 'react';
import { FlexWidget, TextWidget } from 'react-native-android-widget';
import { StreakWidgetData } from './widgetDataService';
import {
  getWidgetPalette,
  resolveWidgetDimensions,
  WidgetThemeMode,
  WIDGET_RADII,
  WIDGET_TYPE,
} from './widgetTheme';
import {
  WidgetFlameSvg,
  WidgetLinearProgress,
  WidgetOfflineCaption,
  WidgetShell,
  WidgetVectorIcon,
} from './WidgetPrimitives';

export interface StudyStreakWidgetProps {
  data: StreakWidgetData;
  mode?: WidgetThemeMode;
  width?: number;
  height?: number;
  isOffline?: boolean;
  lastUpdatedLabel?: string;
}

export function StudyStreakWidget({
  data,
  mode = 'light',
  width,
  height,
  isOffline = false,
  lastUpdatedLabel = '',
}: StudyStreakWidgetProps) {
  const palette = getWidgetPalette(mode);
  const { w, sizeClass } = resolveWidgetDimensions(width, height, 320, 165);
  const streakUri = 'learnymol://leaderboard';

  // 1. SMALL LAYOUT (~2x2): Flame + Current Streak + Compact Today Status
  if (sizeClass === 'small') {
    return (
      <WidgetShell
        palette={palette}
        sizePad="small"
        clickUri={streakUri}
        accessibilityLabel={`Study Streak: ${data.currentStreak} days`}
      >
        <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', width: 'match_parent' }}>
          <WidgetFlameSvg variant={data.flameVariant} size={42} />
          <FlexWidget
            style={{
              backgroundColor: data.maintainedToday ? palette.surfaceSage : palette.surfaceNeutral,
              borderRadius: WIDGET_RADII.pill,
              paddingHorizontal: 6,
              paddingVertical: 2,
            }}
          >
            <TextWidget
              text={data.maintainedToday ? 'Done' : `${data.daysStudiedThisWeek}/7`}
              style={{
                fontSize: 9.5,
                fontWeight: '700',
                color: data.maintainedToday ? palette.sage : palette.textSecondary,
              }}
            />
          </FlexWidget>
        </FlexWidget>

        <FlexWidget style={{ flexDirection: 'column' }}>
          <TextWidget
            text={String(data.currentStreak)}
            style={{ fontSize: WIDGET_TYPE.statSmallHero, fontWeight: '700', color: palette.text }}
          />
          <TextWidget
            text={data.currentStreak === 1 ? 'day streak' : 'day streak'}
            style={{ fontSize: 11, fontWeight: '600', color: palette.textSecondary }}
          />
        </FlexWidget>
      </WidgetShell>
    );
  }

  // Shared 7-Day Weekly Activity Strip (Completed, Today Pending, Missed, Upcoming)
  const renderWeekStrip = (circleSize: number) => (
    <FlexWidget
      style={{
        flexDirection: 'row',
        justifyContent: 'space-between',
        width: 'match_parent',
        backgroundColor: palette.surface,
        borderRadius: WIDGET_RADII.row,
        borderWidth: 1,
        borderColor: palette.border,
        paddingHorizontal: 10,
        paddingVertical: 8,
      }}
    >
      {data.weekCells.map((cell) => {
        const isDone = cell.status === 'completed';
        const isToday = cell.status === 'today_pending';
        const isMissed = cell.status === 'missed';

        return (
          <FlexWidget key={cell.dateKey} style={{ flexDirection: 'column', alignItems: 'center' }}>
            <TextWidget
              text={cell.letter}
              style={{
                fontSize: 9.5,
                fontWeight: isToday || isDone ? '700' : '600',
                color: isToday ? palette.coral : palette.textSecondary,
                marginBottom: 4,
              }}
            />
            {isDone ? (
              <WidgetVectorIcon name="checkDone" size={circleSize} color={palette.coral} />
            ) : (
              <FlexWidget
                style={{
                  width: circleSize,
                  height: circleSize,
                  borderRadius: circleSize / 2,
                  backgroundColor: isMissed ? palette.surfaceNeutral : undefined,
                  borderWidth: isToday ? 1.8 : 1.2,
                  borderColor: isToday ? palette.coral : palette.border,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {isToday ? (
                  <FlexWidget
                    style={{
                      width: 5,
                      height: 5,
                      borderRadius: 2.5,
                      backgroundColor: palette.coral,
                    }}
                  />
                ) : null}
              </FlexWidget>
            )}
          </FlexWidget>
        );
      })}
    </FlexWidget>
  );

  // 2. MEDIUM LAYOUT (~4x2): Current streak + weekly activity strip
  if (sizeClass === 'medium') {
    return (
      <WidgetShell
        palette={palette}
        clickUri={streakUri}
        accessibilityLabel={`Study Streak: ${data.currentStreak} days, ${data.daysStudiedThisWeek} days studied this week`}
      >
        <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', width: 'match_parent' }}>
          <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
            <WidgetFlameSvg variant={data.flameVariant} size={40} />
            <FlexWidget style={{ flexDirection: 'column', marginLeft: 9, flex: 1 }}>
              <TextWidget
                text={`${data.currentStreak} ${data.currentStreak === 1 ? 'day' : 'days'}`}
                style={{ fontSize: 20, fontWeight: '700', color: palette.text }}
              />
              <TextWidget
                text={data.motivationalMessage}
                maxLines={1}
                style={{ fontSize: 11, color: palette.textSecondary }}
              />
            </FlexWidget>
          </FlexWidget>

          <FlexWidget
            style={{
              backgroundColor: data.maintainedToday ? palette.surfaceSage : palette.surfaceNeutral,
              borderRadius: WIDGET_RADII.pill,
              paddingHorizontal: 8,
              paddingVertical: 3,
              marginLeft: 6,
            }}
          >
            <TextWidget
              text={`${data.daysStudiedThisWeek}/7 wk`}
              style={{
                fontSize: 10,
                fontWeight: '700',
                color: data.maintainedToday ? palette.sage : palette.textSecondary,
              }}
            />
          </FlexWidget>
        </FlexWidget>

        {renderWeekStrip(20)}
      </WidgetShell>
    );
  }

  // 3. LARGE (~4x3) & EXPANDED (~4x4+) LAYOUTS
  const milestonePct =
    data.nextMilestone > 0
      ? Math.min(100, Math.round((data.currentStreak / data.nextMilestone) * 100))
      : 0;
  const barW = Math.max(130, w - 56);

  return (
    <WidgetShell
      palette={palette}
      sizePad="large"
      justify="space-between"
      clickUri={streakUri}
      accessibilityLabel={`Your Study Streak: ${data.currentStreak} days`}
    >
      <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', width: 'match_parent' }}>
        <TextWidget
          text="YOUR STUDY STREAK"
          style={{
            fontSize: WIDGET_TYPE.eyebrow,
            fontWeight: '700',
            letterSpacing: 0.6,
            color: palette.textSecondary,
          }}
        />
        <TextWidget
          text={`${data.daysStudiedThisWeek} of 7 days this week`}
          style={{ fontSize: 10.5, fontWeight: '600', color: palette.textMuted }}
        />
      </FlexWidget>

      <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', width: 'match_parent' }}>
        <FlexWidget style={{ flexDirection: 'column', flex: 1, marginRight: 10 }}>
          <TextWidget
            text={`${data.currentStreak} ${data.currentStreak === 1 ? 'day' : 'days'}`}
            style={{ fontSize: WIDGET_TYPE.statLarge, fontWeight: '700', color: palette.text }}
          />
          <TextWidget
            text={data.motivationalMessage}
            maxLines={2}
            style={{ fontSize: 12, color: palette.textSecondary, marginTop: 2 }}
          />
        </FlexWidget>
        <WidgetFlameSvg variant={data.flameVariant} size={52} />
      </FlexWidget>

      {renderWeekStrip(22)}

      {/* Next Milestone Progress */}
      <FlexWidget
        style={{
          flexDirection: 'column',
          backgroundColor: palette.surface,
          borderRadius: WIDGET_RADII.row,
          borderWidth: 1,
          borderColor: palette.border,
          paddingHorizontal: 12,
          paddingVertical: 9,
          width: 'match_parent',
        }}
      >
        <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', width: 'match_parent', marginBottom: 6 }}>
          <TextWidget
            text={data.isMilestoneDay ? 'Milestone reached!' : `Next milestone: ${data.nextMilestone} days`}
            style={{ fontSize: 11, fontWeight: '700', color: palette.text }}
          />
          <TextWidget
            text={`${data.currentStreak}/${data.nextMilestone}d`}
            style={{ fontSize: 11, fontWeight: '700', color: palette.coral }}
          />
        </FlexWidget>
        <WidgetLinearProgress
          percent={milestonePct}
          width={barW}
          height={6}
          trackColor={palette.track}
          fillColor={palette.coral}
        />
        {sizeClass === 'expanded' && (
          <TextWidget
            text="Streaks grow when you complete a lesson, quiz, or scheduled study session."
            maxLines={1}
            style={{ fontSize: 10, color: palette.textMuted, marginTop: 6 }}
          />
        )}
      </FlexWidget>

      <WidgetOfflineCaption isOffline={isOffline} lastUpdatedLabel={lastUpdatedLabel} palette={palette} />
    </WidgetShell>
  );
}
