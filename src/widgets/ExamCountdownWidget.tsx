'use no memo';
/**
 * Widget 2 — Exam Preparation (Countdown & Readiness)
 * ------------------------------------------------------------
 * Displays real examination countdown, transparent lesson-based
 * readiness %, and per-subject preparation summary.
 * Never fabricates an examination date.
 */
import React from 'react';
import { FlexWidget, TextWidget } from 'react-native-android-widget';
import { ExamPrepWidgetData } from './widgetDataService';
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
  WidgetVectorIcon,
} from './WidgetPrimitives';

export interface ExamCountdownWidgetProps {
  data: ExamPrepWidgetData;
  mode?: WidgetThemeMode;
  width?: number;
  height?: number;
  isOffline?: boolean;
  lastUpdatedLabel?: string;
}

export function ExamCountdownWidget({
  data,
  mode = 'light',
  width,
  height,
  isOffline = false,
  lastUpdatedLabel = '',
}: ExamCountdownWidgetProps) {
  const palette = getWidgetPalette(mode);
  const { w, h, sizeClass } = resolveWidgetDimensions(width, height, 320, 165);

  // EMPTY STATE: No examination configured yet
  if (!data.configured) {
    const configUri = 'learnymol://(tabs)/journey?openPlanBuilder=1';
    if (sizeClass === 'small') {
      return (
        <WidgetShell
          palette={palette}
          sizePad="small"
          clickUri={configUri}
          accessibilityLabel="Exam Preparation: Add an examination"
        >
          <WidgetVectorIcon name="exam" size={20} color={palette.coral} />
          <FlexWidget style={{ flexDirection: 'column' }}>
            <TextWidget text="No exam set" style={{ fontSize: 13.5, fontWeight: '700', color: palette.text }} />
            <TextWidget
              text="Add exam →"
              style={{ fontSize: 11, fontWeight: '700', color: palette.coral, marginTop: 2 }}
            />
          </FlexWidget>
        </WidgetShell>
      );
    }

    return (
      <WidgetShell
        palette={palette}
        clickUri={configUri}
        accessibilityLabel="Exam Preparation: Configure your examination"
      >
        <WidgetHeaderRow icon="exam" label="Exam Preparation" palette={palette} />
        <FlexWidget style={{ flexDirection: 'column' }}>
          <TextWidget
            text="Set up your examination goal"
            style={{ fontSize: WIDGET_TYPE.subhead, fontWeight: '700', color: palette.text }}
          />
          <TextWidget
            text="Your exam countdown will appear here once you add an examination."
            maxLines={2}
            style={{ fontSize: 11.5, color: palette.textSecondary, marginTop: 3 }}
          />
        </FlexWidget>
        <FlexWidget
          style={{
            backgroundColor: palette.coral,
            borderRadius: WIDGET_RADII.pill,
            paddingHorizontal: 13,
            paddingVertical: 6,
            width: 'wrap_content',
          }}
        >
          <TextWidget
            text="Add examination →"
            style={{ fontSize: 11.5, fontWeight: '700', color: palette.onAccent }}
          />
        </FlexWidget>
      </WidgetShell>
    );
  }

  const days = data.daysRemaining ?? 0;
  const pct = data.overallPreparationPct;
  const planUri = 'learnymol://(tabs)/journey?tab=plan';
  const progressUri = 'learnymol://(tabs)/journey?tab=progress';

  // 1. SMALL LAYOUT (~2x2): Days remaining + compact readiness indicator + exam icon
  if (sizeClass === 'small') {
    return (
      <WidgetShell
        palette={palette}
        sizePad="small"
        clickUri={planUri}
        accessibilityLabel={`${data.examName}: ${days} days remaining, ${pct}% prepared`}
      >
        <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', width: 'match_parent' }}>
          <WidgetVectorIcon name="exam" size={22} color={palette.coral} />
          <WidgetCircularRing
            percent={pct}
            size={32}
            strokeWidth={3.5}
            trackColor={palette.track}
            fillColor={palette.sage}
            centerText={`${pct}%`}
            textColor={palette.text}
          />
        </FlexWidget>
        <FlexWidget style={{ flexDirection: 'column' }}>
          <TextWidget
            text={data.isPastExam ? 'Done' : data.isExamDay ? 'Today' : String(days)}
            style={{ fontSize: WIDGET_TYPE.statSmallHero, fontWeight: '700', color: palette.text }}
          />
          <TextWidget
            text={
              data.isPastExam
                ? 'Exam passed'
                : data.isExamDay
                  ? 'Exam day'
                  : `${days === 1 ? 'day' : 'days'} left`
            }
            maxLines={1}
            style={{ fontSize: 11, fontWeight: '600', color: palette.textSecondary }}
          />
        </FlexWidget>
      </WidgetShell>
    );
  }

  // 2. MEDIUM LAYOUT (~4x2): Exam name, days remaining, preparation %, compact progress bar
  if (sizeClass === 'medium') {
    const barW = Math.max(120, w - 28);
    return (
      <WidgetShell palette={palette} clickUri={planUri} accessibilityLabel={data.examName}>
        <WidgetHeaderRow
          icon="exam"
          label={data.examName}
          rightText={data.examDateFormatted}
          palette={palette}
        />

        <FlexWidget style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', width: 'match_parent' }}>
          <FlexWidget style={{ flexDirection: 'column' }}>
            <TextWidget
              text={
                data.isPastExam
                  ? 'Exam completed'
                  : data.isExamDay
                    ? 'Exam day today'
                    : `${days} ${days === 1 ? 'day' : 'days'} remaining`
              }
              style={{ fontSize: 20, fontWeight: '700', color: palette.text }}
            />
            <TextWidget
              text={data.statusLabel}
              style={{ fontSize: 11, color: palette.textSecondary, marginTop: 1 }}
            />
          </FlexWidget>

          <FlexWidget
            clickAction="OPEN_URI"
            clickActionData={{ uri: progressUri }}
            style={{ flexDirection: 'column', alignItems: 'flex-end' }}
          >
            <TextWidget
              text={`${pct}%`}
              style={{ fontSize: 18, fontWeight: '700', color: palette.sage }}
            />
            <TextWidget
              text="prepared"
              style={{ fontSize: 10, color: palette.textSecondary }}
            />
          </FlexWidget>
        </FlexWidget>

        <FlexWidget
          clickAction="OPEN_URI"
          clickActionData={{ uri: progressUri }}
          style={{ flexDirection: 'column', width: 'match_parent' }}
        >
          <WidgetLinearProgress
            percent={pct}
            width={barW}
            height={8}
            trackColor={palette.track}
            fillColor={palette.sage}
          />
        </FlexWidget>
      </WidgetShell>
    );
  }

  // 3. LARGE (~4x3) & EXPANDED (~4x4+) LAYOUTS
  const barW = Math.max(140, w - 56);
  const shownSubjects = data.subjects.slice(0, sizeClass === 'expanded' ? 4 : 3);

  return (
    <WidgetShell
      palette={palette}
      sizePad="large"
      justify="space-between"
      clickUri={planUri}
      accessibilityLabel={`${data.examName} preparation overview`}
    >
      <WidgetHeaderRow
        icon="exam"
        label="Final Exam Preparation"
        rightText={data.examDateFormatted}
        palette={palette}
      />

      {/* Countdown + Readiness Card */}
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
          <FlexWidget style={{ flexDirection: 'column', flex: 1 }}>
            <TextWidget
              text={data.examName}
              maxLines={1}
              style={{ fontSize: 12.5, fontWeight: '700', color: palette.coral }}
            />
            <TextWidget
              text={
                data.isPastExam
                  ? 'Examination completed'
                  : data.isExamDay
                    ? 'Examination is today'
                    : `${days} ${days === 1 ? 'day' : 'days'} remaining`
              }
              style={{ fontSize: 22, fontWeight: '700', color: palette.text, marginTop: 1 }}
            />
          </FlexWidget>

          <FlexWidget
            clickAction="OPEN_URI"
            clickActionData={{ uri: progressUri }}
            style={{
              backgroundColor: palette.surfaceSage,
              borderRadius: 10,
              paddingHorizontal: 10,
              paddingVertical: 6,
              alignItems: 'center',
            }}
          >
            <TextWidget text={`${pct}%`} style={{ fontSize: 16, fontWeight: '700', color: palette.sage }} />
            <TextWidget text="readiness" style={{ fontSize: 9.5, fontWeight: '600', color: palette.sage }} />
          </FlexWidget>
        </FlexWidget>

        <FlexWidget
          clickAction="OPEN_URI"
          clickActionData={{ uri: progressUri }}
          style={{ flexDirection: 'column', width: 'match_parent', marginTop: 9 }}
        >
          <WidgetLinearProgress
            percent={pct}
            width={barW}
            height={7}
            trackColor={palette.track}
            fillColor={palette.sage}
          />
          <TextWidget
            text={
              data.totalSubjectsCount > 0
                ? `${data.preparedSubjectsCount} of ${data.totalSubjectsCount} subjects have recorded preparation progress (${data.completedPlanLessons}/${data.totalPlanLessons} lessons).`
                : `${data.completedPlanLessons} of ${data.totalPlanLessons} plan lessons completed.`
            }
            maxLines={2}
            style={{ fontSize: 10.5, color: palette.textSecondary, marginTop: 6 }}
          />
        </FlexWidget>
      </FlexWidget>

      {/* Subject Preparation Breakdown */}
      {shownSubjects.length > 0 && (
        <FlexWidget style={{ flexDirection: 'column', width: 'match_parent' }}>
          {sizeClass === 'expanded' ? (
            shownSubjects.map((s) => {
              const chip = getSubjectAccent(s.name, mode);
              return (
                <FlexWidget
                  key={s.subjectId}
                  clickAction="OPEN_URI"
                  clickActionData={{
                    uri: `learnymol://(tabs)/subjects?subject=${encodeURIComponent(s.subjectId)}`,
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
                    paddingVertical: 7,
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
                    <TextWidget text={s.name} maxLines={1} style={{ fontSize: 12, fontWeight: '600', color: palette.text }} />
                  </FlexWidget>
                  <TextWidget
                    text={`${s.completedLessons}/${s.totalLessons} · ${s.percent}%`}
                    style={{
                      fontSize: 11,
                      fontWeight: '700',
                      color: s.hasProgress ? palette.sage : palette.textMuted,
                    }}
                  />
                </FlexWidget>
              );
            })
          ) : (
            <FlexWidget style={{ flexDirection: 'row', justifyContent: 'space-between', width: 'match_parent' }}>
              {shownSubjects.map((s, idx) => {
                const chip = getSubjectAccent(s.name, mode);
                return (
                  <FlexWidget
                    key={s.subjectId}
                    clickAction="OPEN_URI"
                    clickActionData={{
                      uri: `learnymol://(tabs)/subjects?subject=${encodeURIComponent(s.subjectId)}`,
                    }}
                    style={{
                      flex: 1,
                      backgroundColor: palette.surface,
                      borderRadius: 10,
                      borderWidth: 1,
                      borderColor: palette.border,
                      paddingHorizontal: 8,
                      paddingVertical: 7,
                      marginRight: idx < shownSubjects.length - 1 ? 6 : 0,
                      flexDirection: 'column',
                    }}
                  >
                    <TextWidget text={chip.code} style={{ fontSize: 10, fontWeight: '700', color: chip.fg }} />
                    <TextWidget text={s.name} maxLines={1} style={{ fontSize: 11, fontWeight: '600', color: palette.text, marginTop: 1 }} />
                    <TextWidget
                      text={`${s.percent}%`}
                      style={{
                        fontSize: 11,
                        fontWeight: '700',
                        color: s.hasProgress ? palette.sage : palette.textMuted,
                        marginTop: 2,
                      }}
                    />
                  </FlexWidget>
                );
              })}
            </FlexWidget>
          )}
        </FlexWidget>
      )}

      <WidgetOfflineCaption isOffline={isOffline} lastUpdatedLabel={lastUpdatedLabel} palette={palette} />
    </WidgetShell>
  );
}
