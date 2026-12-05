/**
 * Primary Native Android Widget — My Study Plan (Timetable)
 * ------------------------------------------------------------
 * Adapts to Large (7-day MON-SUN bar + today's subjects, topics, times & status),
 * Medium (today's subjects + topics + progress), and Compact (next subject & time).
 */
import React from 'react';
import { FlexWidget, ImageWidget, TextWidget } from 'react-native-android-widget';
import { getSizeBucket, getSubjectCode, MOLLY_WIDGET_POSES, WIDGET_COLORS } from './widgetTheme';

export interface WidgetTimetableSlot {
  id: string;
  day: string;
  timeRange: string;
  subjectName: string;
  topic: string;
  completed?: boolean;
}

interface Props {
  dayLabel: string; // 'Mon'..'Sun'
  fullDateLabel: string; // e.g. 'TODAY — MONDAY'
  slots: WidgetTimetableSlot[];
  activeSlotId?: string | null;
  width?: number;
  height?: number;
}

const DAYS = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'] as const;

export function StudyTimetableWidget({
  dayLabel,
  fullDateLabel,
  slots,
  activeSlotId,
  width,
  height,
}: Props) {
  const size = getSizeBucket(width, height);
  const hasActive = Boolean(activeSlotId);
  const completedCount = slots.filter((s) => s.completed).length;
  const activeDayUpper = dayLabel.slice(0, 3).toUpperCase();
  const nextSlot = slots.find((s) => s.id === activeSlotId) ?? slots.find((s) => !s.completed) ?? slots[0];

  // COMPACT LAYOUT
  if (size === 'compact') {
    return (
      <FlexWidget
        clickAction="OPEN_URI"
        clickActionData={{ uri: 'learnymol://timetable' }}
        style={{
          height: 'match_parent',
          width: 'match_parent',
          backgroundColor: WIDGET_COLORS.bgCream,
          borderRadius: 22,
          padding: 12,
          flexDirection: 'column',
          justifyContent: 'space-between',
          borderWidth: hasActive ? 2 : 1,
          borderColor: hasActive ? WIDGET_COLORS.coral : WIDGET_COLORS.border,
        }}
      >
        <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', width: 'match_parent' }}>
          <TextWidget text={activeDayUpper} style={{ fontSize: 11, fontWeight: 'bold', color: WIDGET_COLORS.coral }} />
          <ImageWidget image={hasActive ? MOLLY_WIDGET_POSES.encouraging : MOLLY_WIDGET_POSES.studying} imageWidth={24} imageHeight={24} />
        </FlexWidget>
        <TextWidget
          text={nextSlot ? nextSlot.subjectName : 'My Study Plan'}
          maxLines={1}
          style={{ fontSize: 13, fontWeight: 'bold', color: WIDGET_COLORS.text }}
        />
        <TextWidget
          text={nextSlot ? nextSlot.timeRange : 'Tap to schedule'}
          maxLines={1}
          style={{ fontSize: 11, color: hasActive ? WIDGET_COLORS.coral : WIDGET_COLORS.textSecondary, fontWeight: 'bold' }}
        />
      </FlexWidget>
    );
  }

  // MEDIUM & LARGE LAYOUTS
  const visibleSlots = size === 'large' ? slots.slice(0, 4) : slots.slice(0, 2);

  return (
    <FlexWidget
      clickAction="OPEN_URI"
      clickActionData={{ uri: 'learnymol://timetable' }}
      style={{
        height: 'match_parent',
        width: 'match_parent',
        backgroundColor: WIDGET_COLORS.bgCream,
        borderRadius: 24,
        padding: 14,
        flexDirection: 'column',
        justifyContent: 'space-between',
        borderWidth: hasActive ? 2 : 1,
        borderColor: hasActive ? WIDGET_COLORS.coral : WIDGET_COLORS.border,
      }}
    >
      {/* Top Header */}
      <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', width: 'match_parent' }}>
        <FlexWidget style={{ flexDirection: 'column' }}>
          <TextWidget text="MY STUDY PLAN" style={{ fontSize: 10, fontWeight: 'bold', color: WIDGET_COLORS.coral }} />
          <TextWidget text={fullDateLabel} style={{ fontSize: 13, fontWeight: 'bold', color: WIDGET_COLORS.text }} />
        </FlexWidget>
        <FlexWidget style={{ flexDirection: 'row', alignItems: 'center' }}>
          <FlexWidget
            style={{
              backgroundColor: hasActive ? WIDGET_COLORS.coral : WIDGET_COLORS.mintSoft,
              borderRadius: 12,
              paddingHorizontal: 8,
              paddingVertical: 3,
              marginRight: 6,
            }}
          >
            <TextWidget
              text={hasActive ? 'STUDY NOW' : `${completedCount}/${slots.length} DONE`}
              style={{
                fontSize: 10,
                fontWeight: 'bold',
                color: hasActive ? '#FFFFFF' : WIDGET_COLORS.mint,
              }}
            />
          </FlexWidget>
          <ImageWidget
            image={hasActive ? MOLLY_WIDGET_POSES.encouraging : MOLLY_WIDGET_POSES.studying}
            imageWidth={28}
            imageHeight={28}
          />
        </FlexWidget>
      </FlexWidget>

      {/* 7-Day Selector Strip (Large Widget) */}
      {size === 'large' && (
        <FlexWidget
          style={{
            flexDirection: 'row',
            justifyContent: 'space-between',
            width: 'match_parent',
            marginTop: 8,
            marginBottom: 4,
          }}
        >
          {DAYS.map((d) => {
            const isToday = d === activeDayUpper;
            return (
              <FlexWidget
                key={d}
                style={{
                  backgroundColor: isToday ? WIDGET_COLORS.coral : WIDGET_COLORS.surfaceMuted,
                  borderRadius: 10,
                  paddingHorizontal: 6,
                  paddingVertical: 4,
                  alignItems: 'center',
                }}
              >
                <TextWidget
                  text={d}
                  style={{
                    fontSize: 9.5,
                    fontWeight: 'bold',
                    color: isToday ? '#FFFFFF' : WIDGET_COLORS.textSecondary,
                  }}
                />
              </FlexWidget>
            );
          })}
        </FlexWidget>
      )}

      {/* Scheduled Subjects & Topics */}
      <FlexWidget style={{ flexDirection: 'column', width: 'match_parent', marginTop: 6 }}>
        {visibleSlots.length === 0 ? (
          <FlexWidget style={{ backgroundColor: WIDGET_COLORS.surface, borderRadius: 14, padding: 11, width: 'match_parent' }}>
            <TextWidget
              text={`No topics scheduled for ${dayLabel}. Tap to generate your AI Study Timetable.`}
              style={{ fontSize: 12, color: WIDGET_COLORS.textSecondary }}
            />
          </FlexWidget>
        ) : (
          visibleSlots.map((slot) => {
            const isNow = slot.id === activeSlotId;
            const badge = getSubjectCode(slot.subjectName);
            return (
              <FlexWidget
                key={slot.id}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  backgroundColor: isNow ? WIDGET_COLORS.coralSoft : WIDGET_COLORS.surface,
                  borderRadius: 12,
                  paddingHorizontal: 9,
                  paddingVertical: 6,
                  marginBottom: 5,
                  width: 'match_parent',
                }}
              >
                <FlexWidget
                  style={{
                    backgroundColor: badge.bg,
                    borderRadius: 8,
                    paddingHorizontal: 6,
                    paddingVertical: 3,
                    marginRight: 8,
                  }}
                >
                  <TextWidget text={badge.code} style={{ fontSize: 9.5, fontWeight: 'bold', color: badge.color }} />
                </FlexWidget>
                <FlexWidget style={{ flex: 1, flexDirection: 'column' }}>
                  <TextWidget
                    text={`${slot.completed ? '✓ ' : ''}${slot.subjectName}`}
                    maxLines={1}
                    style={{ fontSize: 11.5, fontWeight: 'bold', color: WIDGET_COLORS.text }}
                  />
                  <TextWidget
                    text={slot.topic}
                    maxLines={1}
                    style={{ fontSize: 10.5, color: WIDGET_COLORS.textSecondary }}
                  />
                </FlexWidget>
                <TextWidget
                  text={slot.timeRange}
                  style={{
                    fontSize: 9.5,
                    fontWeight: 'bold',
                    color: isNow ? WIDGET_COLORS.coral : WIDGET_COLORS.textMuted,
                  }}
                />
              </FlexWidget>
            );
          })
        )}
      </FlexWidget>

      <TextWidget
        text={hasActive ? 'Study time! Tap to jump straight into your lesson' : 'LearnyMol · Tap to open full timetable'}
        style={{ fontSize: 10, color: hasActive ? WIDGET_COLORS.coral : WIDGET_COLORS.textMuted }}
      />
    </FlexWidget>
  );
}
