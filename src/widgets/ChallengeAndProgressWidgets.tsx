/**
 * Native Android Widget — Daily Challenge & Learning Progress
 * ------------------------------------------------------------
 * - DailyChallengeWidget: seamless pearl-white background with 3D archery target,
 *   3D trophy icon, purple Start Challenge > pill, and Small 2x2 trophy card.
 * - LearningProgressWidget: lavender-white background with 3D book stack,
 *   3D green bar-chart icon, bold Overall Progress %, green bar, golden star
 *   "Keep going!", and Small 2x2 progress card.
 */
import React from 'react';
import { FlexWidget, ImageWidget, OverlapWidget, TextWidget } from 'react-native-android-widget';
import { getSizeBucket, safeWidgetDims, WIDGET_BACKGROUNDS, WIDGET_ICONS } from './widgetTheme';

export function DailyChallengeWidget({
  subjectName,
  topicName,
  quizzesToday,
  width,
  height,
}: {
  subjectName: string;
  topicName: string;
  quizzesToday: number;
  width?: number;
  height?: number;
}) {
  const { w, h } = safeWidgetDims(width, height, 340, 185);
  const size = getSizeBucket(w, h);
  const doneToday = quizzesToday > 0;

  // SMALL (2x2) LAYOUT — matches Daily Challenge Small in reference
  if (size === 'compact') {
    return (
      <OverlapWidget
        clickAction="OPEN_URI"
        clickActionData={{ uri: 'learnymol://tools/quiz-generator' }}
        style={{ height: 'match_parent', width: 'match_parent', borderRadius: 24, backgroundColor: '#FFFBEB' }}
      >
        <ImageWidget
          image={WIDGET_BACKGROUNDS.smallChallenge}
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
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <ImageWidget image={WIDGET_ICONS.trophy} imageWidth={60} imageHeight={60} />
          <FlexWidget
            style={{
              backgroundColor: '#EDE9FE',
              borderRadius: 14,
              paddingHorizontal: 14,
              paddingVertical: 5,
              flexDirection: 'row',
              alignItems: 'center',
            }}
          >
            <TextWidget text="Today  →" style={{ fontSize: 12, fontWeight: 'bold', color: '#4C1D95' }} />
          </FlexWidget>
        </FlexWidget>
      </OverlapWidget>
    );
  }

  return (
    <OverlapWidget
      clickAction="OPEN_URI"
      clickActionData={{ uri: 'learnymol://tools/quiz-generator' }}
      style={{ height: 'match_parent', width: 'match_parent', borderRadius: 24, backgroundColor: '#FEF3C7' }}
    >
      <ImageWidget
        image={WIDGET_BACKGROUNDS.challenge}
        imageWidth={w}
        imageHeight={h}
        radius={24}
        style={{ width: 'match_parent', height: 'match_parent' }}
      />
      <FlexWidget
        style={{
          height: 'match_parent',
          width: 'match_parent',
          padding: 15,
          flexDirection: 'column',
          justifyContent: 'space-between',
        }}
      >
        <FlexWidget style={{ flexDirection: 'column', width: Math.round(w * 0.62) }}>
          <FlexWidget style={{ flexDirection: 'row', alignItems: 'center' }}>
            <ImageWidget image={WIDGET_ICONS.trophy} imageWidth={26} imageHeight={26} />
            <TextWidget text="Daily Challenge" style={{ fontSize: 15, fontWeight: 'bold', color: '#1E1B4B', marginLeft: 7 }} />
          </FlexWidget>
          <TextWidget text={subjectName} maxLines={1} style={{ fontSize: 16.5, fontWeight: 'bold', color: '#1E1B4B', marginTop: 6 }} />
          <TextWidget
            text={topicName ? 'Test your knowledge!' : 'Test your knowledge!'}
            maxLines={1}
            style={{ fontSize: 12, color: '#475569', marginTop: 2 }}
          />
        </FlexWidget>

        <FlexWidget
          style={{
            backgroundColor: '#6D28D9',
            borderRadius: 16,
            paddingVertical: 9,
            paddingHorizontal: 16,
            alignItems: 'center',
            width: 190,
          }}
        >
          <TextWidget
            text={doneToday ? `${quizzesToday}/5 Done  →` : 'Start Challenge  →'}
            style={{ fontSize: 12.5, fontWeight: 'bold', color: '#FFFFFF' }}
          />
        </FlexWidget>
      </FlexWidget>
    </OverlapWidget>
  );
}

export interface SubjectProgressRow {
  name: string;
  completed: number;
  total: number;
  needsRevision?: boolean;
}

export function LearningProgressWidget({
  rows,
  width,
  height,
}: {
  rows: SubjectProgressRow[];
  width?: number;
  height?: number;
}) {
  const { w, h } = safeWidgetDims(width, height, 340, 185);
  const size = getSizeBucket(w, h);
  const totalTopics = rows.reduce((sum, r) => sum + (r.total || 0), 0);
  const completedTopics = rows.reduce((sum, r) => sum + (r.completed || 0), 0);
  const overallPct = totalTopics > 0 ? Math.min(100, Math.round((completedTopics / totalTopics) * 100)) : 0;
  const barTrackW = Math.max(120, Math.round(w * 0.54));

  // SMALL (2x2) LAYOUT
  if (size === 'compact') {
    return (
      <OverlapWidget
        clickAction="OPEN_URI"
        clickActionData={{ uri: 'learnymol://(tabs)/subjects' }}
        style={{ height: 'match_parent', width: 'match_parent', borderRadius: 24, backgroundColor: '#F5F3FF' }}
      >
        <ImageWidget
          image={WIDGET_BACKGROUNDS.smallTimetable}
          imageWidth={w}
          imageHeight={h}
          radius={24}
          style={{ width: 'match_parent', height: 'match_parent' }}
        />
        <FlexWidget
          style={{
            height: 'match_parent',
            width: 'match_parent',
            padding: 13,
            flexDirection: 'column',
            justifyContent: 'space-between',
          }}
        >
          <ImageWidget image={WIDGET_ICONS.barchart} imageWidth={28} imageHeight={28} />
          <FlexWidget style={{ flexDirection: 'column' }}>
            <TextWidget text={`${overallPct}%`} style={{ fontSize: 26, fontWeight: 'bold', color: '#1E1B4B' }} />
            <FlexWidget style={{ height: 7, width: 'match_parent', backgroundColor: '#E2E8F0', borderRadius: 4, flexDirection: 'row', marginTop: 4 }}>
              <FlexWidget
                style={{
                  height: 7,
                  width: Math.max(12, Math.round((overallPct / 100) * Math.max(80, w - 36))),
                  backgroundColor: '#22C55E',
                  borderRadius: 4,
                }}
              />
            </FlexWidget>
          </FlexWidget>
        </FlexWidget>
      </OverlapWidget>
    );
  }

  return (
    <OverlapWidget
      clickAction="OPEN_URI"
      clickActionData={{ uri: 'learnymol://(tabs)/subjects' }}
      style={{ height: 'match_parent', width: 'match_parent', borderRadius: 24, backgroundColor: '#F5F3FF' }}
    >
      <ImageWidget
        image={WIDGET_BACKGROUNDS.progress}
        imageWidth={w}
        imageHeight={h}
        radius={24}
        style={{ width: 'match_parent', height: 'match_parent' }}
      />
      <FlexWidget
        style={{
          height: 'match_parent',
          width: 'match_parent',
          padding: 15,
          flexDirection: 'column',
          justifyContent: 'space-between',
        }}
      >
        <FlexWidget style={{ flexDirection: 'column', width: Math.round(w * 0.6) }}>
          <FlexWidget style={{ flexDirection: 'row', alignItems: 'center' }}>
            <ImageWidget image={WIDGET_ICONS.barchart} imageWidth={24} imageHeight={24} />
            <TextWidget text="Your Progress" style={{ fontSize: 15, fontWeight: 'bold', color: '#1E1B4B', marginLeft: 7 }} />
          </FlexWidget>
          <TextWidget text="Overall Progress" style={{ fontSize: 11.5, color: '#475569', marginTop: 4 }} />
          <TextWidget text={`${overallPct}%`} style={{ fontSize: 28, fontWeight: 'bold', color: '#1E1B4B' }} />
        </FlexWidget>

        {/* Bottom Green Progress Bar + Star Keep going! */}
        <FlexWidget style={{ flexDirection: 'column', width: barTrackW }}>
          <FlexWidget style={{ height: 9, width: barTrackW, backgroundColor: '#E2E8F0', borderRadius: 5, flexDirection: 'row' }}>
            <FlexWidget
              style={{
                height: 9,
                width: Math.max(12, Math.round((overallPct / 100) * barTrackW)),
                backgroundColor: '#22C55E',
                borderRadius: 5,
              }}
            />
          </FlexWidget>
          <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', marginTop: 6 }}>
            <ImageWidget image={WIDGET_ICONS.star} imageWidth={16} imageHeight={16} />
            <TextWidget text="Keep going!" style={{ fontSize: 11.5, fontWeight: 'bold', color: '#1E1B4B', marginLeft: 5 }} />
          </FlexWidget>
        </FlexWidget>
      </FlexWidget>
    </OverlapWidget>
  );
}
