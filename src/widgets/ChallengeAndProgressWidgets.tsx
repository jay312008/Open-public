/**
 * Native Android Widget — Daily Challenge & Learning Progress
 * ------------------------------------------------------------
 * Two focused academic widgets:
 *  - DailyChallengeWidget: invites student to attempt today's challenge
 *    (never reveals the answer before attempting).
 *  - LearningProgressWidget: displays actual subject topic completion
 *    and highlights areas needing revision.
 */
import React from 'react';
import { FlexWidget, ImageWidget, TextWidget } from 'react-native-android-widget';
import { getSubjectCode, MOLLY_WIDGET_POSES, WIDGET_COLORS } from './widgetTheme';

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
    <FlexWidget
      clickAction="OPEN_URI"
      clickActionData={{ uri: 'learnymol://tools/quiz-generator' }}
      style={{
        height: 'match_parent',
        width: 'match_parent',
        backgroundColor: WIDGET_COLORS.bgMint,
        borderRadius: 24,
        padding: 14,
        flexDirection: 'column',
        justifyContent: 'space-between',
        borderWidth: 1,
        borderColor: '#BBF7D0',
      }}
    >
      <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', width: 'match_parent' }}>
        <FlexWidget style={{ flex: 1, flexDirection: 'column' }}>
          <TextWidget text="TODAY'S CHALLENGE" style={{ fontSize: 10, fontWeight: 'bold', color: WIDGET_COLORS.mint }} />
          <TextWidget text={subjectName} maxLines={1} style={{ fontSize: 15, fontWeight: 'bold', color: WIDGET_COLORS.text }} />
          <TextWidget
            text={`Test your understanding of ${topicName}.`}
            maxLines={2}
            style={{ fontSize: 11.5, color: WIDGET_COLORS.textSecondary, marginTop: 2 }}
          />
        </FlexWidget>
        <ImageWidget
          image={doneToday ? MOLLY_WIDGET_POSES.celebrating : MOLLY_WIDGET_POSES.thinking}
          imageWidth={44}
          imageHeight={44}
        />
      </FlexWidget>

      <FlexWidget
        style={{
          backgroundColor: WIDGET_COLORS.mint,
          borderRadius: 14,
          paddingVertical: 7,
          alignItems: 'center',
          width: 'match_parent',
        }}
      >
        <TextWidget
          text={doneToday ? `${quizzesToday}/5 Quizzes Done Today · Go Again` : 'Start Challenge'}
          style={{ fontSize: 12, fontWeight: 'bold', color: '#FFFFFF' }}
        />
      </FlexWidget>
    </FlexWidget>
  );
}

export interface SubjectProgressRow {
  name: string;
  completed: number;
  total: number;
  needsRevision?: boolean;
}

export function LearningProgressWidget({ rows }: { rows: SubjectProgressRow[] }) {
  return (
    <FlexWidget
      clickAction="OPEN_URI"
      clickActionData={{ uri: 'learnymol://(tabs)/subjects' }}
      style={{
        height: 'match_parent',
        width: 'match_parent',
        backgroundColor: WIDGET_COLORS.surface,
        borderRadius: 24,
        padding: 14,
        flexDirection: 'column',
        justifyContent: 'space-between',
        borderWidth: 1,
        borderColor: WIDGET_COLORS.border,
      }}
    >
      <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', width: 'match_parent' }}>
        <TextWidget text="LEARNING PROGRESS" style={{ fontSize: 11, fontWeight: 'bold', color: WIDGET_COLORS.purple }} />
        <ImageWidget image={MOLLY_WIDGET_POSES.studying} imageWidth={24} imageHeight={24} />
      </FlexWidget>

      <FlexWidget style={{ flexDirection: 'column', width: 'match_parent', marginTop: 4 }}>
        {rows.slice(0, 3).map((r) => {
          const badge = getSubjectCode(r.name);
          return (
            <FlexWidget
              key={r.name}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                backgroundColor: WIDGET_COLORS.surfaceMuted,
                borderRadius: 10,
                paddingHorizontal: 9,
                paddingVertical: 6,
                marginBottom: 4,
                width: 'match_parent',
              }}
            >
              <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
                <FlexWidget style={{ backgroundColor: badge.bg, borderRadius: 6, paddingHorizontal: 5, paddingVertical: 2, marginRight: 7 }}>
                  <TextWidget text={badge.code} style={{ fontSize: 9, fontWeight: 'bold', color: badge.color }} />
                </FlexWidget>
                <TextWidget text={r.name} maxLines={1} style={{ fontSize: 12, fontWeight: 'bold', color: WIDGET_COLORS.text }} />
              </FlexWidget>
              <TextWidget
                text={r.needsRevision ? 'Needs revision' : `${r.completed}/${r.total} topics`}
                style={{
                  fontSize: 10.5,
                  fontWeight: 'bold',
                  color: r.needsRevision ? WIDGET_COLORS.coral : WIDGET_COLORS.mint,
                }}
              />
            </FlexWidget>
          );
        })}
      </FlexWidget>

      <TextWidget text="Tap to continue your subjects" style={{ fontSize: 10, color: WIDGET_COLORS.textMuted }} />
    </FlexWidget>
  );
}
