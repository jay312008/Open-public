'use no memo';
/**
 * Widget 3 — Daily Challenge
 * ------------------------------------------------------------
 * Encourages regular daily practice with Small, Medium, Large,
 * and Expanded layouts. Connects directly to the assigned daily
 * challenge (`learnymol://tools/quiz-generator?dailyChallenge=1`).
 */
import React from 'react';
import { FlexWidget, TextWidget } from 'react-native-android-widget';
import { StoredDailyChallenge } from './widgetDataService';
import {
  getSubjectAccent,
  getWidgetPalette,
  resolveWidgetDimensions,
  WidgetThemeMode,
  WIDGET_RADII,
  WIDGET_TYPE,
} from './widgetTheme';
import {
  WidgetHeaderRow,
  WidgetOfflineCaption,
  WidgetShell,
  WidgetVectorIcon,
} from './WidgetPrimitives';

export interface DailyChallengeWidgetProps {
  data: StoredDailyChallenge;
  mode?: WidgetThemeMode;
  width?: number;
  height?: number;
  isOffline?: boolean;
  lastUpdatedLabel?: string;
}

export function DailyChallengeWidget({
  data,
  mode = 'light',
  width,
  height,
  isOffline = false,
  lastUpdatedLabel = '',
}: DailyChallengeWidgetProps) {
  const palette = getWidgetPalette(mode);
  const { sizeClass } = resolveWidgetDimensions(width, height, 320, 165);
  const isDone = data.status === 'completed';
  const isInProgress = data.status === 'in_progress';
  const chip = getSubjectAccent(data.subjectName, mode);

  const actionUri = isDone
    ? `learnymol://tools/quiz-generator?dailyChallenge=1&review=1`
    : `learnymol://tools/quiz-generator?dailyChallenge=1`;

  // 1. SMALL LAYOUT (~2x2): Icon + Subject + Availability or Completion status
  if (sizeClass === 'small') {
    return (
      <WidgetShell
        palette={palette}
        sizePad="small"
        clickUri={actionUri}
        accessibilityLabel={`Daily Challenge: ${data.subjectName}`}
      >
        <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', width: 'match_parent' }}>
          <WidgetVectorIcon
            name={isDone ? 'checkDone' : 'challenge'}
            size={18}
            color={isDone ? palette.sage : palette.coral}
          />
          <FlexWidget style={{ backgroundColor: chip.bg, borderRadius: 6, paddingHorizontal: 5, paddingVertical: 2 }}>
            <TextWidget text={chip.code} style={{ fontSize: 9, fontWeight: '700', color: chip.fg }} />
          </FlexWidget>
        </FlexWidget>

        <FlexWidget style={{ flexDirection: 'column' }}>
          <TextWidget
            text={data.subjectName}
            maxLines={1}
            style={{ fontSize: 13.5, fontWeight: '700', color: palette.text }}
          />
          <TextWidget
            text={
              isDone
                ? `Done · ${data.scorePct ?? 0}%`
                : isInProgress
                  ? 'Resume →'
                  : 'Ready today →'
            }
            maxLines={1}
            style={{
              fontSize: 11,
              fontWeight: '700',
              color: isDone ? palette.sage : palette.coral,
              marginTop: 2,
            }}
          />
        </FlexWidget>
      </WidgetShell>
    );
  }

  // 2. MEDIUM LAYOUT (~4x2): Subject · Level, Question count & duration, Start/Resume/Completed
  if (sizeClass === 'medium') {
    return (
      <WidgetShell palette={palette} clickUri={actionUri} accessibilityLabel="Daily Challenge">
        <WidgetHeaderRow
          icon="challenge"
          label="Daily Challenge"
          rightText={`${data.questionCount} questions · ${data.estimatedMinutes} min`}
          palette={palette}
        />

        <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', width: 'match_parent' }}>
          <FlexWidget style={{ flex: 1, flexDirection: 'column', marginRight: 10 }}>
            <TextWidget
              text={`${data.subjectName} · ${data.academicLevel}`}
              maxLines={1}
              style={{ fontSize: 15, fontWeight: '700', color: palette.text }}
            />
            <TextWidget
              text={
                isDone
                  ? `Completed${data.completedAtLabel ? ` at ${data.completedAtLabel}` : ''} · Score: ${data.scorePct ?? 0}%`
                  : data.topicName
              }
              maxLines={1}
              style={{ fontSize: 11.5, color: palette.textSecondary, marginTop: 2 }}
            />
          </FlexWidget>

          <FlexWidget
            style={{
              backgroundColor: isDone ? palette.surfaceSage : palette.coral,
              borderRadius: WIDGET_RADII.pill,
              paddingHorizontal: 13,
              paddingVertical: 7,
              alignItems: 'center',
            }}
          >
            <TextWidget
              text={isDone ? 'Review →' : isInProgress ? 'Resume →' : 'Start →'}
              style={{
                fontSize: 11.5,
                fontWeight: '700',
                color: isDone ? palette.sage : palette.onAccent,
              }}
            />
          </FlexWidget>
        </FlexWidget>
      </WidgetShell>
    );
  }

  // 3. LARGE (~4x3) & EXPANDED (~4x4+) LAYOUTS
  return (
    <WidgetShell
      palette={palette}
      sizePad="large"
      justify="space-between"
      clickUri={actionUri}
      accessibilityLabel={`Daily Challenge in ${data.subjectName}`}
    >
      <WidgetHeaderRow
        icon="challenge"
        label="Daily Challenge"
        rightText={`${data.difficulty} · ${data.academicLevel}`}
        palette={palette}
      />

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
        <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', width: 'match_parent' }}>
          <FlexWidget style={{ backgroundColor: chip.bg, borderRadius: 6, paddingHorizontal: 7, paddingVertical: 3 }}>
            <TextWidget text={`${chip.code} · ${data.academicLevel}`} style={{ fontSize: 10, fontWeight: '700', color: chip.fg }} />
          </FlexWidget>
          <TextWidget
            text={`${data.questionCount} questions · ${data.estimatedMinutes} minutes`}
            style={{ fontSize: 10.5, fontWeight: '600', color: palette.textSecondary }}
          />
        </FlexWidget>

        <TextWidget
          text={data.subjectName}
          maxLines={1}
          style={{ fontSize: WIDGET_TYPE.title, fontWeight: '700', color: palette.text, marginTop: 8 }}
        />
        <TextWidget
          text={`Focus topic: ${data.topicName}`}
          maxLines={2}
          style={{ fontSize: 12, color: palette.textSecondary, marginTop: 2 }}
        />

        {sizeClass === 'expanded' && (
          <TextWidget
            text={
              isDone
                ? "Great consistency. Review worked explanations for every question in today's set."
                : "Short daily practice sharpens exam recall without overwhelming your schedule."
            }
            maxLines={2}
            style={{ fontSize: 11, color: palette.textMuted, marginTop: 6 }}
          />
        )}
      </FlexWidget>

      {isDone ? (
        <FlexWidget
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            backgroundColor: palette.surfaceSage,
            borderRadius: WIDGET_RADII.row,
            paddingHorizontal: 12,
            paddingVertical: 9,
            width: 'match_parent',
          }}
        >
          <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
            <WidgetVectorIcon name="checkDone" size={18} color={palette.sage} />
            <FlexWidget style={{ flexDirection: 'column', marginLeft: 8 }}>
              <TextWidget
                text={`Completed · Score ${data.scorePct ?? 0}%`}
                style={{ fontSize: 12.5, fontWeight: '700', color: palette.text }}
              />
              {data.completedAtLabel ? (
                <TextWidget
                  text={`Finished at ${data.completedAtLabel}`}
                  style={{ fontSize: 10.5, color: palette.textSecondary }}
                />
              ) : null}
            </FlexWidget>
          </FlexWidget>
          <TextWidget text="Review answers →" style={{ fontSize: 11.5, fontWeight: '700', color: palette.sage }} />
        </FlexWidget>
      ) : (
        <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', width: 'match_parent' }}>
          <TextWidget
            text={isInProgress ? 'Challenge in progress' : "Ready for today's challenge?"}
            style={{ fontSize: 11.5, fontWeight: '600', color: palette.textSecondary }}
          />
          <FlexWidget
            style={{
              backgroundColor: palette.coral,
              borderRadius: WIDGET_RADII.pill,
              paddingHorizontal: 15,
              paddingVertical: 8,
            }}
          >
            <TextWidget
              text={isInProgress ? 'Resume Challenge →' : 'Start Challenge →'}
              style={{ fontSize: 12, fontWeight: '700', color: palette.onAccent }}
            />
          </FlexWidget>
        </FlexWidget>
      )}

      <WidgetOfflineCaption isOffline={isOffline} lastUpdatedLabel={lastUpdatedLabel} palette={palette} />
    </WidgetShell>
  );
}
