/**
 * Primary Native Android Widget — My Study Plan (Timetable)
 * ------------------------------------------------------------
 * Supports Large (date badge, large companion pointing bust, MON 28..SUN 4 strip,
 * crisp white session cards with green ✓ checkmarks / purple Now pill / clock icon,
 * and View full timetable ->), Medium, and Small (2x2) compact card.
 */
import React from 'react';
import { FlexWidget, ImageWidget, OverlapWidget, TextWidget } from 'react-native-android-widget';
import {
  getCompanionWidgetAssets,
  getSizeBucket,
  getSubjectCode,
  safeWidgetDims,
  WIDGET_BACKGROUNDS,
  WIDGET_COLORS,
  WIDGET_ICONS,
} from './widgetTheme';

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
  fullDateLabel: string; // e.g. 'Mon, 28 Apr'
  weekDayNumbers?: number[]; // [28, 29, 30, 1, 2, 3, 4]
  slots: WidgetTimetableSlot[];
  activeSlotId?: string | null;
  companionId?: string;
  width?: number;
  height?: number;
}

const DAYS = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'] as const;

export function StudyTimetableWidget({
  dayLabel,
  fullDateLabel,
  weekDayNumbers,
  slots,
  activeSlotId,
  companionId,
  width,
  height,
}: Props) {
  const { w, h } = safeWidgetDims(width, height, 340, 280);
  const size = getSizeBucket(w, h);
  const companion = getCompanionWidgetAssets(companionId);
  const hasActive = Boolean(activeSlotId);
  const activeDayUpper = dayLabel.slice(0, 3).toUpperCase();
  const nextSlot = slots.find((s) => s.id === activeSlotId) ?? slots.find((s) => !s.completed) ?? slots[0];
  const bustSize = Math.round(Math.min(w * 0.25, 92));

  // SMALL (2x2) LAYOUT — matches Timetable Small in reference
  if (size === 'compact') {
    const shortTime = nextSlot?.timeRange ? nextSlot.timeRange.split('-')[0].trim() : 'Today';
    return (
      <OverlapWidget
        clickAction="OPEN_URI"
        clickActionData={{ uri: 'learnymol://timetable' }}
        style={{ height: 'match_parent', width: 'match_parent', borderRadius: 24, backgroundColor: '#F8F7FF' }}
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
          <FlexWidget style={{ flexDirection: 'row', alignItems: 'center' }}>
            <ImageWidget image={WIDGET_ICONS.calendarPurple} imageWidth={26} imageHeight={26} />
            <TextWidget text={dayLabel} style={{ fontSize: 16, fontWeight: 'bold', color: '#1E1B4B', marginLeft: 7 }} />
          </FlexWidget>
          <FlexWidget style={{ flexDirection: 'column' }}>
            <TextWidget
              text={nextSlot ? nextSlot.subjectName : 'Study Plan'}
              maxLines={1}
              style={{ fontSize: 13, fontWeight: 'bold', color: '#334155' }}
            />
            <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', width: 'match_parent', marginTop: 3 }}>
              <TextWidget
                text={shortTime}
                maxLines={1}
                style={{ fontSize: 12.5, fontWeight: 'bold', color: '#1E1B4B' }}
              />
              <TextWidget text="›" style={{ fontSize: 18, fontWeight: 'bold', color: '#6D28D9' }} />
            </FlexWidget>
          </FlexWidget>
        </FlexWidget>
      </OverlapWidget>
    );
  }

  // MEDIUM & LARGE LAYOUTS
  const visibleSlots = size === 'large' ? slots.slice(0, 3) : slots.slice(0, 2);

  return (
    <OverlapWidget
      clickAction="OPEN_URI"
      clickActionData={{ uri: 'learnymol://timetable' }}
      style={{ height: 'match_parent', width: 'match_parent', borderRadius: 24, backgroundColor: '#EDE9FE' }}
    >
      <ImageWidget
        image={WIDGET_BACKGROUNDS.timetable}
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
          justifyContent: 'flex-start',
        }}
      >
        {/* Top Brand + Date Pill */}
        <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', width: 'match_parent' }}>
          <FlexWidget style={{ flexDirection: 'row', alignItems: 'center' }}>
            <ImageWidget image={WIDGET_ICONS.appLogo} imageWidth={26} imageHeight={26} />
            <TextWidget text="LearnyMol" style={{ fontSize: 13, fontWeight: 'bold', color: '#4C1D95', marginLeft: 6 }} />
          </FlexWidget>
          <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFFFF', borderRadius: 10, paddingHorizontal: 8, paddingVertical: 3 }}>
            <ImageWidget image={WIDGET_ICONS.calendarPurple} imageWidth={13} imageHeight={13} />
            <TextWidget text={fullDateLabel} style={{ fontSize: 10, fontWeight: 'bold', color: '#1E1B4B', marginLeft: 4 }} />
          </FlexWidget>
        </FlexWidget>

        {/* Hero Row: Title + Large Companion Bust */}
        <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', width: 'match_parent', marginTop: 4 }}>
          <FlexWidget style={{ flexDirection: 'column', flex: 1 }}>
            <TextWidget text="My Study Plan" style={{ fontSize: 21, fontWeight: 'bold', color: '#1E1B4B' }} />
            <TextWidget text="Stay on track, you've got this!" style={{ fontSize: 11, color: '#475569', marginTop: 2 }} />
          </FlexWidget>
          <ImageWidget image={companion.point} imageWidth={bustSize} imageHeight={bustSize} />
        </FlexWidget>

        {/* 7-Day Selector Strip with Date Numbers (Large Widget) */}
        {size === 'large' && (
          <FlexWidget
            style={{
              flexDirection: 'row',
              justifyContent: 'space-between',
              width: 'match_parent',
              marginTop: 4,
              marginBottom: 4,
            }}
          >
            {DAYS.map((d, idx) => {
              const isToday = d === activeDayUpper;
              const dateNum = weekDayNumbers?.[idx];
              return (
                <FlexWidget
                  key={d}
                  style={{
                    backgroundColor: isToday ? '#6D28D9' : '#FFFFFF',
                    borderRadius: 12,
                    paddingHorizontal: 6,
                    paddingVertical: 5,
                    alignItems: 'center',
                    flexDirection: 'column',
                  }}
                >
                  <TextWidget
                    text={d}
                    style={{ fontSize: 8.5, fontWeight: 'bold', color: isToday ? '#E9D5FF' : '#64748B' }}
                  />
                  {dateNum !== undefined && (
                    <TextWidget
                      text={String(dateNum)}
                      style={{ fontSize: 11, fontWeight: 'bold', color: isToday ? '#FFFFFF' : '#1E1B4B', marginTop: 1 }}
                    />
                  )}
                </FlexWidget>
              );
            })}
          </FlexWidget>
        )}

        {/* Scheduled Subjects & Topics */}
        <FlexWidget style={{ flexDirection: 'column', width: 'match_parent', marginTop: 4 }}>
          {visibleSlots.length === 0 ? (
            <FlexWidget style={{ backgroundColor: '#FFFFFF', borderRadius: 14, padding: 11, width: 'match_parent' }}>
              <TextWidget
                text={`No topics scheduled for ${dayLabel}. Tap to generate your AI Study Timetable.`}
                style={{ fontSize: 11.5, color: WIDGET_COLORS.textSecondary }}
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
                    backgroundColor: '#FFFFFF',
                    borderRadius: 14,
                    paddingHorizontal: 10,
                    paddingVertical: 7,
                    marginBottom: 5,
                    width: 'match_parent',
                    borderWidth: isNow ? 1.5 : 0,
                    borderColor: isNow ? '#6D28D9' : '#E2E8F0',
                  }}
                >
                  <FlexWidget
                    style={{
                      backgroundColor: badge.bg,
                      borderRadius: 9,
                      width: 30,
                      height: 30,
                      alignItems: 'center',
                      justifyContent: 'center',
                      marginRight: 9,
                    }}
                  >
                    <TextWidget text={badge.code} style={{ fontSize: 9, fontWeight: 'bold', color: badge.color }} />
                  </FlexWidget>
                  <FlexWidget style={{ flex: 1, flexDirection: 'column' }}>
                    <TextWidget
                      text={slot.subjectName}
                      maxLines={1}
                      style={{ fontSize: 12, fontWeight: 'bold', color: '#1E1B4B' }}
                    />
                    <TextWidget
                      text={slot.topic}
                      maxLines={1}
                      style={{ fontSize: 10, color: '#64748B' }}
                    />
                  </FlexWidget>
                  <TextWidget
                    text={slot.timeRange}
                    style={{ fontSize: 9.5, fontWeight: 'bold', color: '#334155', marginRight: 7 }}
                  />
                  {slot.completed ? (
                    <FlexWidget
                      style={{
                        width: 22,
                        height: 22,
                        borderRadius: 11,
                        backgroundColor: '#22C55E',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <TextWidget text="✓" style={{ fontSize: 12, fontWeight: 'bold', color: '#FFFFFF' }} />
                    </FlexWidget>
                  ) : isNow ? (
                    <FlexWidget style={{ backgroundColor: '#6D28D9', borderRadius: 10, paddingHorizontal: 8, paddingVertical: 3 }}>
                      <TextWidget text="Now" style={{ fontSize: 9.5, fontWeight: 'bold', color: '#FFFFFF' }} />
                    </FlexWidget>
                  ) : (
                    <FlexWidget
                      style={{
                        width: 22,
                        height: 22,
                        borderRadius: 11,
                        backgroundColor: '#EDE9FE',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <TextWidget text="◷" style={{ fontSize: 11, fontWeight: 'bold', color: '#6D28D9' }} />
                    </FlexWidget>
                  )}
                </FlexWidget>
              );
            })
          )}
        </FlexWidget>

        <TextWidget
          text={hasActive ? 'Study time now · View full timetable →' : 'View full timetable →'}
          style={{ fontSize: 10.5, fontWeight: 'bold', color: '#6D28D9' }}
        />
      </FlexWidget>
    </OverlapWidget>
  );
}
