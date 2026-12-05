/**
 * Native Android Widget — Study Streak
 * ------------------------------------------------------------
 * Large/Medium: Golden-amber glow, 3D flame, bold Days, large cheering
 * companion bust (Molly/Leo/Pip/Zuri), and 7-day M-S row with crisp WHITE ✓ TICKS!
 * Small (2x2): Vibrant purple gradient card with 3D flame + bold white Days.
 */
import React from 'react';
import { FlexWidget, ImageWidget, OverlapWidget, TextWidget } from 'react-native-android-widget';
import {
  getCompanionWidgetAssets,
  getSizeBucket,
  safeWidgetDims,
  WIDGET_BACKGROUNDS,
  WIDGET_ICONS,
} from './widgetTheme';

interface Props {
  streakDays: number;
  todayIndex: number; // 0=Mon .. 6=Sun
  companionId?: string;
  width?: number;
  height?: number;
}

const LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'] as const;

export function StudyStreakWidget({ streakDays, todayIndex, companionId, width, height }: Props) {
  const { w, h } = safeWidgetDims(width, height, 340, 185);
  const size = getSizeBucket(w, h);
  const companion = getCompanionWidgetAssets(companionId);
  const bustSize = Math.round(Math.min(h * 0.52, w * 0.28, 96));

  // SMALL (2x2) LAYOUT — matches Study Streak Small in reference
  if (size === 'compact') {
    return (
      <OverlapWidget
        clickAction="OPEN_URI"
        clickActionData={{ uri: 'learnymol://leaderboard' }}
        style={{ height: 'match_parent', width: 'match_parent', borderRadius: 24, backgroundColor: '#6D28D9' }}
      >
        <ImageWidget
          image={WIDGET_BACKGROUNDS.smallStreak}
          imageWidth={w}
          imageHeight={h}
          radius={24}
          style={{ width: 'match_parent', height: 'match_parent' }}
        />
        <FlexWidget
          style={{
            height: 'match_parent',
            width: 'match_parent',
            padding: 12,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <ImageWidget image={WIDGET_ICONS.flame} imageWidth={54} imageHeight={54} />
          <FlexWidget style={{ flexDirection: 'column', marginLeft: 8 }}>
            <TextWidget text={String(streakDays)} style={{ fontSize: 36, fontWeight: 'bold', color: '#FFFFFF' }} />
            <TextWidget
              text={streakDays === 1 ? 'Day' : 'Days'}
              style={{ fontSize: 16, fontWeight: 'bold', color: '#E9D5FF' }}
            />
          </FlexWidget>
        </FlexWidget>
      </OverlapWidget>
    );
  }

  return (
    <OverlapWidget
      clickAction="OPEN_URI"
      clickActionData={{ uri: 'learnymol://leaderboard' }}
      style={{ height: 'match_parent', width: 'match_parent', borderRadius: 24, backgroundColor: '#FDBA74' }}
    >
      <ImageWidget
        image={WIDGET_BACKGROUNDS.streak}
        imageWidth={w}
        imageHeight={h}
        radius={24}
        style={{ width: 'match_parent', height: 'match_parent' }}
      />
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
              <ImageWidget image={WIDGET_ICONS.flame} imageWidth={22} imageHeight={22} />
              <TextWidget text="Study Streak" style={{ fontSize: 13.5, fontWeight: 'bold', color: '#451A03', marginLeft: 6 }} />
            </FlexWidget>
            <TextWidget
              text={`${streakDays} ${streakDays === 1 ? 'Day' : 'Days'}`}
              style={{ fontSize: 28, fontWeight: 'bold', color: '#1E1B4B', marginTop: 2 }}
            />
            <TextWidget
              text={streakDays >= 1 ? 'Keep going!' : 'Start your streak today!'}
              maxLines={1}
              style={{ fontSize: 12, color: '#78350F', fontWeight: 'bold', marginTop: 1 }}
            />
          </FlexWidget>
          <ImageWidget image={companion.cheer} imageWidth={bustSize} imageHeight={bustSize} />
        </FlexWidget>

        {/* Thicker Frosted Cream Pill Bar with Bigger Circles & Crisp White ✓ Checkmarks */}
        <FlexWidget
          style={{
            flexDirection: 'row',
            justifyContent: 'space-between',
            width: 'match_parent',
            backgroundColor: '#FFFBEB',
            borderRadius: 20,
            paddingHorizontal: 10,
            paddingVertical: 9,
          }}
        >
          {LETTERS.map((l, idx) => {
            const isToday = idx === todayIndex;
            const isCompleted = idx <= todayIndex && todayIndex - idx < streakDays;
            return (
              <FlexWidget key={`${l}-${idx}`} style={{ flexDirection: 'column', alignItems: 'center' }}>
                <TextWidget text={l} style={{ fontSize: 10.5, fontWeight: 'bold', color: '#92400E', marginBottom: 4 }} />
                <FlexWidget
                  style={{
                    width: 26,
                    height: 26,
                    borderRadius: 13,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: isCompleted ? '#F59E0B' : '#E7E5E4',
                    borderWidth: isToday ? 2 : 0,
                    borderColor: isToday ? '#EA580C' : '#E7E5E4',
                  }}
                >
                  <TextWidget
                    text={isCompleted ? '✓' : ''}
                    style={{ fontSize: 14, fontWeight: 'bold', color: '#FFFFFF' }}
                  />
                </FlexWidget>
              </FlexWidget>
            );
          })}
        </FlexWidget>
      </FlexWidget>
    </OverlapWidget>
  );
}
