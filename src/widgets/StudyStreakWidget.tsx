/**
 * Native Android Widget — Study Streak
 * ------------------------------------------------------------
 * Warm energetic identity showing true streak days, 7-day weekly activity
 * indicators (M T W T F S S), and Molly celebrating/encouraging.
 */
import React from 'react';
import { FlexWidget, ImageWidget, TextWidget } from 'react-native-android-widget';
import { MOLLY_WIDGET_POSES, WIDGET_COLORS } from './widgetTheme';

interface Props {
  streakDays: number;
  todayIndex: number; // 0=Mon .. 6=Sun
}

const LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'] as const;

export function StudyStreakWidget({ streakDays, todayIndex }: Props) {
  const isMilestone = [7, 14, 30, 100].includes(streakDays);
  const msg =
    streakDays >= 7
      ? "You're building a great habit!"
      : streakDays >= 1
        ? 'Keep your study momentum alive!'
        : 'Start your streak with 1 session today!';

  return (
    <FlexWidget
      clickAction="OPEN_URI"
      clickActionData={{ uri: 'learnymol://leaderboard' }}
      style={{
        height: 'match_parent',
        width: 'match_parent',
        backgroundColor: WIDGET_COLORS.bgWarm,
        borderRadius: 24,
        padding: 14,
        flexDirection: 'column',
        justifyContent: 'space-between',
        borderWidth: 1,
        borderColor: '#FED7AA',
      }}
    >
      <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', width: 'match_parent' }}>
        <FlexWidget style={{ flexDirection: 'column' }}>
          <TextWidget text="STUDY STREAK" style={{ fontSize: 10, fontWeight: 'bold', color: WIDGET_COLORS.amber }} />
          <TextWidget
            text={`${streakDays} ${streakDays === 1 ? 'DAY' : 'DAYS'}`}
            style={{ fontSize: 22, fontWeight: 'bold', color: WIDGET_COLORS.text }}
          />
          <TextWidget text={msg} maxLines={1} style={{ fontSize: 11, color: WIDGET_COLORS.textSecondary }} />
        </FlexWidget>
        <ImageWidget
          image={isMilestone || streakDays >= 3 ? MOLLY_WIDGET_POSES.celebrating : MOLLY_WIDGET_POSES.happy}
          imageWidth={48}
          imageHeight={48}
        />
      </FlexWidget>

      {/* 7-Day Weekly Activity Row */}
      <FlexWidget style={{ flexDirection: 'row', justifyContent: 'space-between', width: 'match_parent', marginTop: 8 }}>
        {LETTERS.map((l, idx) => {
          const isToday = idx === todayIndex;
          const isCompleted = idx <= todayIndex && todayIndex - idx < streakDays;
          return (
            <FlexWidget
              key={`${l}-${idx}`}
              style={{
                width: 26,
                height: 26,
                borderRadius: 13,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: isCompleted
                  ? WIDGET_COLORS.coral
                  : isToday
                    ? WIDGET_COLORS.amberSoft
                    : WIDGET_COLORS.surface,
                borderWidth: isToday ? 1.5 : 1,
                borderColor: isToday ? WIDGET_COLORS.coral : WIDGET_COLORS.border,
              }}
            >
              <TextWidget
                text={l}
                style={{
                  fontSize: 10.5,
                  fontWeight: 'bold',
                  color: isCompleted ? '#FFFFFF' : WIDGET_COLORS.textSecondary,
                }}
              />
            </FlexWidget>
          );
        })}
      </FlexWidget>
    </FlexWidget>
  );
}
