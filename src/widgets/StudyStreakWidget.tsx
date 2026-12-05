/**
 * Native Android Widget — Study Streak
 * ------------------------------------------------------------
 * Warm golden-amber illustrated background, 3D glossy flame icon,
 * 7-day weekly activity circles (M T W T F S S), and celebrating Molly.
 */
import React from 'react';
import { FlexWidget, ImageWidget, OverlapWidget, TextWidget } from 'react-native-android-widget';
import { MOLLY_WIDGET_POSES, WIDGET_BACKGROUNDS, WIDGET_ICONS } from './widgetTheme';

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
    <OverlapWidget
      clickAction="OPEN_URI"
      clickActionData={{ uri: 'learnymol://leaderboard' }}
      style={{
        height: 'match_parent',
        width: 'match_parent',
        borderRadius: 24,
      }}
    >
      <ImageWidget image={WIDGET_BACKGROUNDS.streak} imageWidth={360} imageHeight={200} radius={24} />
      <FlexWidget
        style={{
          height: 'match_parent',
          width: 'match_parent',
          padding: 14,
          flexDirection: 'column',
          justifyContent: 'space-between',
        }}
      >
        <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', width: 'match_parent' }}>
          <FlexWidget style={{ flexDirection: 'column', flex: 1 }}>
            <FlexWidget style={{ flexDirection: 'row', alignItems: 'center' }}>
              <ImageWidget image={WIDGET_ICONS.flame} imageWidth={24} imageHeight={24} />
              <TextWidget
                text={`${streakDays} ${streakDays === 1 ? 'DAY' : 'DAYS'} STREAK`}
                style={{ fontSize: 18, fontWeight: 'bold', color: '#451A03', marginLeft: 6 }}
              />
            </FlexWidget>
            <TextWidget text={msg} maxLines={1} style={{ fontSize: 11.5, color: '#78350F', marginTop: 3, fontWeight: 'bold' }} />
          </FlexWidget>
          <ImageWidget
            image={isMilestone || streakDays >= 3 ? MOLLY_WIDGET_POSES.celebrating : MOLLY_WIDGET_POSES.happy}
            imageWidth={50}
            imageHeight={50}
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
                  width: 28,
                  height: 28,
                  borderRadius: 14,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: isCompleted
                    ? '#EA580C'
                    : isToday
                      ? '#FEF3C7'
                      : '#FFFFFF',
                  borderWidth: isToday ? 2 : 1,
                  borderColor: isToday ? '#EA580C' : '#FDBA74',
                }}
              >
                <TextWidget
                  text={l}
                  style={{
                    fontSize: 11,
                    fontWeight: 'bold',
                    color: isCompleted ? '#FFFFFF' : '#78350F',
                  }}
                />
              </FlexWidget>
            );
          })}
        </FlexWidget>
      </FlexWidget>
    </OverlapWidget>
  );
}
