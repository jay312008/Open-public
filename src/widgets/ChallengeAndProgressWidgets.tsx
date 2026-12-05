/**
 * Native Android Widget — Daily Challenge & Learning Progress
 * ------------------------------------------------------------
 * Two illustrated academic widgets:
 *  - DailyChallengeWidget: pearl-white background with 3D archery target on right,
 *    3D glossy trophy icon, and purple Start Challenge pill.
 *  - LearningProgressWidget: soft lavender-white background with 3D textbook stack
 *    on right, bold overall completion %, and green progress bar.
 */
import React from 'react';
import { FlexWidget, ImageWidget, OverlapWidget, TextWidget } from 'react-native-android-widget';
import { WIDGET_BACKGROUNDS, WIDGET_ICONS } from './widgetTheme';

export function DailyChallengeWidget({
  subjectName,
  topicName,
  quizzesToday,
}: {
  subjectName: string;
  topicName: string;
  quizzesToday: number;
}) {
  const doneToday = quizzesToday > 0;
  return (
    <OverlapWidget
      clickAction="OPEN_URI"
      clickActionData={{ uri: 'learnymol://tools/quiz-generator' }}
      style={{
        height: 'match_parent',
        width: 'match_parent',
        borderRadius: 24,
      }}
    >
      <ImageWidget image={WIDGET_BACKGROUNDS.challenge} imageWidth={360} imageHeight={200} radius={24} />
      <FlexWidget
        style={{
          height: 'match_parent',
          width: 'match_parent',
          padding: 15,
          flexDirection: 'column',
          justifyContent: 'space-between',
        }}
      >
        <FlexWidget style={{ flexDirection: 'column', width: 205 }}>
          <FlexWidget style={{ flexDirection: 'row', alignItems: 'center' }}>
            <ImageWidget image={WIDGET_ICONS.trophy} imageWidth={20} imageHeight={20} />
            <TextWidget text="DAILY CHALLENGE" style={{ fontSize: 10.5, fontWeight: 'bold', color: '#6D28D9', marginLeft: 5 }} />
          </FlexWidget>
          <TextWidget text={subjectName} maxLines={1} style={{ fontSize: 16, fontWeight: 'bold', color: '#1E1B4B', marginTop: 3 }} />
          <TextWidget
            text={`Test your mastery of ${topicName}.`}
            maxLines={2}
            style={{ fontSize: 11.5, color: '#475569', marginTop: 2 }}
          />
        </FlexWidget>

        <FlexWidget
          style={{
            backgroundColor: '#6D28D9',
            borderRadius: 14,
            paddingVertical: 7,
            paddingHorizontal: 14,
            alignItems: 'center',
            width: 185,
          }}
        >
          <TextWidget
            text={doneToday ? `${quizzesToday}/5 Done · Play Again` : 'Start Challenge ->'}
            style={{ fontSize: 11.5, fontWeight: 'bold', color: '#FFFFFF' }}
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

export function LearningProgressWidget({ rows }: { rows: SubjectProgressRow[] }) {
  const totalTopics = rows.reduce((sum, r) => sum + (r.total || 0), 0);
  const completedTopics = rows.reduce((sum, r) => sum + (r.completed || 0), 0);
  const overallPct = totalTopics > 0 ? Math.min(100, Math.round((completedTopics / totalTopics) * 100)) : 0;
  const topSubject = rows[0];

  return (
    <OverlapWidget
      clickAction="OPEN_URI"
      clickActionData={{ uri: 'learnymol://(tabs)/subjects' }}
      style={{
        height: 'match_parent',
        width: 'match_parent',
        borderRadius: 24,
      }}
    >
      <ImageWidget image={WIDGET_BACKGROUNDS.progress} imageWidth={360} imageHeight={200} radius={24} />
      <FlexWidget
        style={{
          height: 'match_parent',
          width: 'match_parent',
          padding: 15,
          flexDirection: 'column',
          justifyContent: 'space-between',
        }}
      >
        <FlexWidget style={{ flexDirection: 'column', width: 205 }}>
          <TextWidget text="LEARNING PROGRESS" style={{ fontSize: 10.5, fontWeight: 'bold', color: '#6D28D9' }} />
          <TextWidget text={`${overallPct}%`} style={{ fontSize: 28, fontWeight: 'bold', color: '#1E1B4B', marginTop: 1 }} />
          <TextWidget
            text={
              topSubject
                ? `${completedTopics}/${totalTopics} topics · Top: ${topSubject.name}`
                : 'Tap to start tracking your subjects'
            }
            maxLines={2}
            style={{ fontSize: 11, color: '#475569', marginTop: 2 }}
          />
        </FlexWidget>

        {/* Bottom Green Progress Bar */}
        <FlexWidget style={{ flexDirection: 'column', width: 205 }}>
          <FlexWidget style={{ height: 8, width: 205, backgroundColor: '#E2E8F0', borderRadius: 4, flexDirection: 'row' }}>
            <FlexWidget
              style={{
                height: 8,
                width: Math.max(12, Math.round((overallPct / 100) * 205)),
                backgroundColor: '#22C55E',
                borderRadius: 4,
              }}
            />
          </FlexWidget>
          <TextWidget text="Tap to continue your subjects" style={{ fontSize: 10, fontWeight: 'bold', color: '#6D28D9', marginTop: 5 }} />
        </FlexWidget>
      </FlexWidget>
    </OverlapWidget>
  );
}
