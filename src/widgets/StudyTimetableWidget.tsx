'use no memo';
/**
 * Widget 1 — My Study Plan (Timetable)
 * ------------------------------------------------------------
 * Intentionally designed Small, Medium, Large, and Expanded layouts.
 * Answers at a glance:
 *   - What subjects & topics am I studying today?
 *   - When is my next study session?
 *   - Have I completed today's scheduled activities?
 */
import React from 'react';
import { FlexWidget, TextWidget } from 'react-native-android-widget';
import {
  DayShort,
  ORDERED_DAYS,
  StudyPlanWidgetData,
  TimetableSessionItem,
} from './widgetDataService';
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
  WidgetLinearProgress,
  WidgetOfflineCaption,
  WidgetShell,
  WidgetVectorIcon,
} from './WidgetPrimitives';

export interface StudyTimetableWidgetProps {
  data: StudyPlanWidgetData;
  mode?: WidgetThemeMode;
  width?: number;
  height?: number;
  isOffline?: boolean;
  lastUpdatedLabel?: string;
}

function buildSessionDeepLink(session: TimetableSessionItem): string {
  if (session.lessonId && !session.completed) {
    return `learnymol://lesson/${encodeURIComponent(session.lessonId)}`;
  }
  if (session.subjectId) {
    return `learnymol://(tabs)/subjects?subject=${encodeURIComponent(session.subjectId)}`;
  }
  return `learnymol://timetable?day=${encodeURIComponent(session.day)}`;
}

export function StudyTimetableWidget({
  data,
  mode = 'light',
  width,
  height,
  isOffline = false,
  lastUpdatedLabel = '',
}: StudyTimetableWidgetProps) {
  const palette = getWidgetPalette(mode);
  const { w, h, sizeClass } = resolveWidgetDimensions(width, height, 320, 220);
  const primarySlot = data.nextSession ?? data.sessions[0] ?? null;

  // 1. SMALL LAYOUT (~2x2): Date + Next Subject + Time + Subject Indicator
  if (sizeClass === 'small') {
    if (!primarySlot) {
      return (
        <WidgetShell
          palette={palette}
          sizePad="small"
          clickUri="learnymol://timetable?action=create"
          accessibilityLabel="My Study Plan: Your day is clear. Tap to create a study plan."
        >
          <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', width: 'match_parent' }}>
            <TextWidget
              text={data.dateHeader}
              maxLines={1}
              style={{ fontSize: 10.5, fontWeight: '700', color: palette.textSecondary }}
            />
            <WidgetVectorIcon name="calendar" size={22} color={palette.coral} />
          </FlexWidget>
          <FlexWidget style={{ flexDirection: 'column' }}>
            <TextWidget
              text="Day is clear"
              maxLines={1}
              style={{ fontSize: 14, fontWeight: '700', color: palette.text }}
            />
            <TextWidget
              text="Plan session →"
              maxLines={1}
              style={{ fontSize: 11, fontWeight: '700', color: palette.coral, marginTop: 2 }}
            />
          </FlexWidget>
        </WidgetShell>
      );
    }

    const chip = getSubjectAccent(primarySlot.subjectName, mode);
    const shortTime = primarySlot.timeRange.split(/[–-]/)[0]?.trim() || primarySlot.timeRange;

    return (
      <WidgetShell
        palette={palette}
        sizePad="small"
        clickUri={buildSessionDeepLink(primarySlot)}
        accessibilityLabel={`Next session: ${primarySlot.subjectName} at ${primarySlot.timeRange}`}
      >
        <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', width: 'match_parent' }}>
          <TextWidget
            text={data.dateHeader}
            maxLines={1}
            style={{ fontSize: 10, fontWeight: '700', color: palette.textSecondary }}
          />
          <FlexWidget
            style={{
              backgroundColor: chip.bg,
              borderRadius: 6,
              paddingHorizontal: 5,
              paddingVertical: 2,
            }}
          >
            <TextWidget text={chip.code} style={{ fontSize: 9, fontWeight: '700', color: chip.fg }} />
          </FlexWidget>
        </FlexWidget>

        <FlexWidget style={{ flexDirection: 'column' }}>
          <TextWidget
            text={primarySlot.subjectName}
            maxLines={1}
            style={{ fontSize: 14, fontWeight: '700', color: palette.text }}
          />
          <TextWidget
            text={primarySlot.isNow ? `Now · ${shortTime}` : shortTime}
            maxLines={1}
            style={{
              fontSize: 11.5,
              fontWeight: '700',
              color: primarySlot.isNow ? palette.coral : palette.sage,
              marginTop: 2,
            }}
          />
        </FlexWidget>
      </WidgetShell>
    );
  }

  // 2. MEDIUM LAYOUT (~4x2): Date, session count, next subject & time, compact schedule summary
  if (sizeClass === 'medium') {
    if (data.sessions.length === 0) {
      return (
        <WidgetShell
          palette={palette}
          clickUri="learnymol://timetable?action=create"
          accessibilityLabel="My Study Plan: Your day is clear"
        >
          <WidgetHeaderRow icon="calendar" label="My Study Plan" rightText={data.dateHeader} palette={palette} />
          <FlexWidget style={{ flexDirection: 'column' }}>
            <TextWidget
              text="Your day is clear."
              style={{ fontSize: WIDGET_TYPE.title, fontWeight: '700', color: palette.text }}
            />
            <TextWidget
              text="Create a study plan and organize your next learning session."
              maxLines={2}
              style={{ fontSize: 11.5, color: palette.textSecondary, marginTop: 2 }}
            />
          </FlexWidget>
          <FlexWidget
            style={{
              backgroundColor: palette.surfaceCoral,
              borderRadius: WIDGET_RADII.pill,
              paddingHorizontal: 12,
              paddingVertical: 5,
              width: 'wrap_content',
            }}
          >
            <TextWidget
              text="Create study plan →"
              style={{ fontSize: 11.5, fontWeight: '700', color: palette.deepCoral }}
            />
          </FlexWidget>
        </WidgetShell>
      );
    }

    const chip = primarySlot ? getSubjectAccent(primarySlot.subjectName, mode) : null;
    const allDone = data.totalToday > 0 && data.completedToday === data.totalToday;
    const summaryLabel = allDone
      ? `All ${data.totalToday} completed`
      : `${data.completedToday} of ${data.totalToday} completed`;

    return (
      <WidgetShell
        palette={palette}
        clickUri={`learnymol://timetable?day=${encodeURIComponent(data.selectedDay)}`}
        accessibilityLabel="My Study Plan"
      >
        <WidgetHeaderRow icon="calendar" label="My Study Plan" rightText={`${data.dateHeader} · ${summaryLabel}`} palette={palette} />

        {primarySlot && chip ? (
          <FlexWidget
            clickAction="OPEN_URI"
            clickActionData={{ uri: buildSessionDeepLink(primarySlot) }}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              backgroundColor: palette.surface,
              borderRadius: WIDGET_RADII.row,
              borderWidth: 1,
              borderColor: primarySlot.isNow ? palette.coral : palette.border,
              paddingHorizontal: 11,
              paddingVertical: 9,
              width: 'match_parent',
            }}
          >
            <FlexWidget
              style={{
                backgroundColor: chip.bg,
                borderRadius: WIDGET_RADII.badge,
                paddingHorizontal: 7,
                paddingVertical: 4,
                marginRight: 10,
              }}
            >
              <TextWidget text={chip.code} style={{ fontSize: 10, fontWeight: '700', color: chip.fg }} />
            </FlexWidget>

            <FlexWidget style={{ flex: 1, flexDirection: 'column' }}>
              <TextWidget
                text={primarySlot.subjectName}
                maxLines={1}
                style={{ fontSize: 13.5, fontWeight: '700', color: palette.text }}
              />
              <TextWidget
                text={primarySlot.topic}
                maxLines={1}
                style={{ fontSize: 11, color: palette.textSecondary, marginTop: 1 }}
              />
            </FlexWidget>

            <FlexWidget style={{ flexDirection: 'column', alignItems: 'flex-end', marginLeft: 8 }}>
              <TextWidget
                text={primarySlot.isNow ? 'NOW' : allDone ? 'DONE' : 'NEXT'}
                style={{
                  fontSize: 9.5,
                  fontWeight: '700',
                  color: primarySlot.isNow ? palette.coral : palette.sage,
                }}
              />
              <TextWidget
                text={primarySlot.timeRange}
                style={{ fontSize: 10.5, fontWeight: '600', color: palette.textSecondary, marginTop: 1 }}
              />
            </FlexWidget>
          </FlexWidget>
        ) : null}

        <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', width: 'match_parent' }}>
          <TextWidget
            text={
              data.totalToday > 1
                ? `+${data.totalToday - 1} more scheduled today`
                : allDone
                  ? "Today's sessions complete"
                  : 'Tap session to start studying'
            }
            maxLines={1}
            style={{ fontSize: 10.5, color: palette.textSecondary }}
          />
          <TextWidget
            text="Full timetable →"
            style={{ fontSize: 11, fontWeight: '700', color: palette.coral }}
          />
        </FlexWidget>
      </WidgetShell>
    );
  }

  // 3. LARGE (~4x3) & EXPANDED (~4x4+) LAYOUTS
  const maxRows = sizeClass === 'expanded' ? 5 : 3;
  const visibleRows = data.sessions.slice(0, maxRows);
  const dayPct = data.totalToday > 0 ? Math.round((data.completedToday / data.totalToday) * 100) : 0;

  return (
    <WidgetShell
      palette={palette}
      sizePad="large"
      justify="flex-start"
      clickUri={`learnymol://timetable?day=${encodeURIComponent(data.selectedDay)}`}
      accessibilityLabel="My Study Plan Timetable"
    >
      {/* Top Header */}
      <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', width: 'match_parent' }}>
        <FlexWidget style={{ flexDirection: 'column' }}>
          <FlexWidget style={{ flexDirection: 'row', alignItems: 'center' }}>
            <WidgetVectorIcon name="calendar" size={13} color={palette.coral} />
            <TextWidget
              text="MY STUDY PLAN"
              style={{
                fontSize: WIDGET_TYPE.eyebrow,
                fontWeight: '700',
                letterSpacing: 0.6,
                color: palette.textSecondary,
                marginLeft: 5,
              }}
            />
          </FlexWidget>
          <TextWidget
            text={
              data.selectedDay === data.todayShort
                ? `Today · ${data.fullDayName}`
                : `${data.fullDayName}'s Schedule`
            }
            style={{ fontSize: WIDGET_TYPE.title, fontWeight: '700', color: palette.text, marginTop: 2 }}
          />
        </FlexWidget>

        <FlexWidget
          style={{
            backgroundColor:
              data.totalToday > 0 && data.completedToday === data.totalToday
                ? palette.surfaceSage
                : palette.surfaceNeutral,
            borderRadius: WIDGET_RADII.pill,
            paddingHorizontal: 10,
            paddingVertical: 4,
          }}
        >
          <TextWidget
            text={
              data.totalToday === 0
                ? data.dateHeader
                : `${data.completedToday}/${data.totalToday} done`
            }
            style={{
              fontSize: 10.5,
              fontWeight: '700',
              color:
                data.totalToday > 0 && data.completedToday === data.totalToday
                  ? palette.sage
                  : palette.textSecondary,
            }}
          />
        </FlexWidget>
      </FlexWidget>

      {/* Compact, functional 7-day selector strip (not oversized date boxes) */}
      <FlexWidget
        style={{
          flexDirection: 'row',
          justifyContent: 'space-between',
          width: 'match_parent',
          backgroundColor: palette.surfaceNeutral,
          borderRadius: 10,
          padding: 3,
          marginTop: 8,
          marginBottom: 8,
        }}
      >
        {ORDERED_DAYS.map((d: DayShort) => {
          const isSelected = d === data.selectedDay;
          const hasAny = data.weekHasAnySessions[d];
          return (
            <FlexWidget
              key={d}
              clickAction="SELECT_TIMETABLE_DAY"
              clickActionData={{ day: d }}
              accessibilityLabel={`View ${d} schedule`}
              style={{
                flex: 1,
                backgroundColor: isSelected ? palette.surface : undefined,
                borderRadius: 7,
                paddingVertical: 4,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <TextWidget
                text={d.slice(0, 3)}
                style={{
                  fontSize: 10,
                  fontWeight: isSelected ? '700' : '600',
                  color: isSelected
                    ? palette.coral
                    : hasAny
                      ? palette.text
                      : palette.textMuted,
                }}
              />
            </FlexWidget>
          );
        })}
      </FlexWidget>

      {/* Expanded progress strip */}
      {sizeClass === 'expanded' && data.totalToday > 0 && (
        <FlexWidget style={{ flexDirection: 'column', width: 'match_parent', marginBottom: 8 }}>
          <WidgetLinearProgress
            percent={dayPct}
            width={w - 32}
            height={6}
            trackColor={palette.track}
            fillColor={dayPct === 100 ? palette.sage : palette.coral}
          />
        </FlexWidget>
      )}

      {/* Session List or Meaningful Empty State */}
      {visibleRows.length === 0 ? (
        <FlexWidget
          clickAction="OPEN_URI"
          clickActionData={{ uri: 'learnymol://timetable?action=create' }}
          style={{
            flex: 1,
            width: 'match_parent',
            backgroundColor: palette.surface,
            borderRadius: WIDGET_RADII.row,
            borderWidth: 1,
            borderColor: palette.border,
            padding: 14,
            flexDirection: 'column',
            justifyContent: 'center',
          }}
        >
          <TextWidget
            text="Your day is clear."
            style={{ fontSize: 14, fontWeight: '700', color: palette.text }}
          />
          <TextWidget
            text="Create a study plan and organize your next learning session."
            maxLines={2}
            style={{ fontSize: 11.5, color: palette.textSecondary, marginTop: 3 }}
          />
          <FlexWidget
            style={{
              backgroundColor: palette.coral,
              borderRadius: WIDGET_RADII.pill,
              paddingHorizontal: 12,
              paddingVertical: 6,
              marginTop: 10,
              width: 'wrap_content',
            }}
          >
            <TextWidget
              text="Create study plan →"
              style={{ fontSize: 11, fontWeight: '700', color: palette.onAccent }}
            />
          </FlexWidget>
        </FlexWidget>
      ) : (
        <FlexWidget style={{ flex: 1, flexDirection: 'column', width: 'match_parent' }}>
          {visibleRows.map((slot) => {
            const chip = getSubjectAccent(slot.subjectName, mode);
            const highlight = slot.isNow || slot.isNext;
            return (
              <FlexWidget
                key={slot.id}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  backgroundColor: slot.isNow ? palette.surfaceCoral : palette.surface,
                  borderRadius: WIDGET_RADII.row,
                  borderWidth: 1,
                  borderColor: highlight ? palette.coral : palette.border,
                  paddingHorizontal: 10,
                  paddingVertical: 7,
                  marginBottom: 6,
                  width: 'match_parent',
                }}
              >
                {/* Interactive completion toggle */}
                <FlexWidget
                  clickAction="TOGGLE_TIMETABLE_SLOT"
                  clickActionData={{ slotId: slot.id }}
                  accessibilityLabel={
                    slot.completed
                      ? `Mark ${slot.subjectName} incomplete`
                      : `Mark ${slot.subjectName} complete`
                  }
                  style={{ paddingRight: 8, paddingVertical: 2 }}
                >
                  <WidgetVectorIcon
                    name={slot.completed ? 'checkDone' : 'checkOpen'}
                    size={19}
                    color={slot.completed ? palette.sage : palette.textMuted}
                  />
                </FlexWidget>

                {/* Tapping subject/topic opens lesson or subject page */}
                <FlexWidget
                  clickAction="OPEN_URI"
                  clickActionData={{ uri: buildSessionDeepLink(slot) }}
                  style={{ flex: 1, flexDirection: 'row', alignItems: 'center' }}
                >
                  <FlexWidget
                    style={{
                      backgroundColor: chip.bg,
                      borderRadius: 6,
                      paddingHorizontal: 6,
                      paddingVertical: 3,
                      marginRight: 8,
                    }}
                  >
                    <TextWidget text={chip.code} style={{ fontSize: 9.5, fontWeight: '700', color: chip.fg }} />
                  </FlexWidget>

                  <FlexWidget style={{ flex: 1, flexDirection: 'column' }}>
                    <TextWidget
                      text={slot.subjectName}
                      maxLines={1}
                      style={{
                        fontSize: 12.5,
                        fontWeight: '700',
                        color: slot.completed ? palette.textSecondary : palette.text,
                      }}
                    />
                    <TextWidget
                      text={slot.topic}
                      maxLines={1}
                      style={{ fontSize: 10.5, color: palette.textSecondary }}
                    />
                  </FlexWidget>
                </FlexWidget>

                <FlexWidget style={{ flexDirection: 'column', alignItems: 'flex-end', marginLeft: 6 }}>
                  {slot.isNow ? (
                    <FlexWidget
                      style={{
                        backgroundColor: palette.coral,
                        borderRadius: WIDGET_RADII.pill,
                        paddingHorizontal: 7,
                        paddingVertical: 2,
                      }}
                    >
                      <TextWidget text="Now" style={{ fontSize: 9.5, fontWeight: '700', color: palette.onAccent }} />
                    </FlexWidget>
                  ) : (
                    <TextWidget
                      text={slot.timeRange}
                      style={{
                        fontSize: 10,
                        fontWeight: slot.isNext ? '700' : '600',
                        color: slot.isNext ? palette.coral : palette.textMuted,
                      }}
                    />
                  )}
                </FlexWidget>
              </FlexWidget>
            );
          })}
        </FlexWidget>
      )}

      {/* Footer */}
      <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', width: 'match_parent', marginTop: 2 }}>
        <FlexWidget style={{ flex: 1, marginRight: 8 }}>
          <TextWidget
            text={
              data.sessions.length > visibleRows.length
                ? `+${data.sessions.length - visibleRows.length} more · Open timetable`
                : data.nextSession
                  ? `Next: ${data.nextSession.subjectName} (${data.nextSession.timeRange})`
                  : 'Open full timetable'
            }
            maxLines={1}
            style={{ fontSize: 10.5, fontWeight: '600', color: palette.textSecondary }}
          />
        </FlexWidget>
        <TextWidget text="Timetable →" style={{ fontSize: 11, fontWeight: '700', color: palette.coral }} />
      </FlexWidget>
      <WidgetOfflineCaption isOffline={isOffline} lastUpdatedLabel={lastUpdatedLabel} palette={palette} />
    </WidgetShell>
  );
}
