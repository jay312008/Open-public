/**
 * Primary Native Android Widget — My Study Plan (Timetable)
 * ------------------------------------------------------------
 * Illustrated lavender-wave background, 3D graduation cap icon,
 * purple active day pill (#6D28D9), clean white session cards,
 * and Molly character. Adapts to Compact, Medium, and Large sizes.
 */
import React from 'react';
import { FlexWidget, ImageWidget, OverlapWidget, TextWidget } from 'react-native-android-widget';
import {
  getSizeBucket,
  getSubjectCode,
  MOLLY_WIDGET_POSES,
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
  const bgW = Math.max(width ?? 360, 360);
  const bgH = Math.max(height ?? 260, 260);

  // COMPACT LAYOUT
  if (size === 'compact') {
    return (
      <OverlapWidget
        clickAction="OPEN_URI"
        clickActionData={{ uri: 'learnymol://timetable' }}
        style={{
          height: 'match_parent',
          width: 'match_parent',
          borderRadius: 24,
        }}
      >
        <ImageWidget image={WIDGET_BACKGROUNDS.timetable} imageWidth={bgW} imageHeight={bgH} radius={24} />
        <FlexWidget
          style={{
            height: 'match_parent',
            width: 'match_parent',
            padding: 12,
            flexDirection: 'column',
            justifyContent: 'space-between',
          }}
        >
          <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', width: 'match_parent' }}>
            <FlexWidget style={{ flexDirection: 'row', alignItems: 'center' }}>
              <ImageWidget image={WIDGET_ICONS.gradcap} imageWidth={20} imageHeight={20} />
              <TextWidget text={activeDayUpper} style={{ fontSize: 11, fontWeight: 'bold', color: '#6D28D9', marginLeft: 5 }} />
            </FlexWidget>
            <ImageWidget image={hasActive ? MOLLY_WIDGET_POSES.encouraging : MOLLY_WIDGET_POSES.studying} imageWidth={24} imageHeight={24} />
          </FlexWidget>
          <TextWidget
            text={nextSlot ? nextSlot.subjectName : 'My Study Plan'}
            maxLines={1}
            style={{ fontSize: 13.5, fontWeight: 'bold', color: '#1E1B4B' }}
          />
          <TextWidget
            text={nextSlot ? nextSlot.timeRange : 'Tap to schedule'}
            maxLines={1}
            style={{ fontSize: 11, color: hasActive ? '#6D28D9' : '#475569', fontWeight: 'bold' }}
          />
        </FlexWidget>
      </OverlapWidget>
    );
  }

  // MEDIUM & LARGE LAYOUTS
  const visibleSlots = size === 'large' ? slots.slice(0, 4) : slots.slice(0, 2);

  return (
    <OverlapWidget
      clickAction="OPEN_URI"
      clickActionData={{ uri: 'learnymol://timetable' }}
      style={{
        height: 'match_parent',
        width: 'match_parent',
        borderRadius: 24,
      }}
    >
      <ImageWidget image={WIDGET_BACKGROUNDS.timetable} imageWidth={bgW} imageHeight={bgH} radius={24} />
      <FlexWidget
        style={{
          height: 'match_parent',
          width: 'match_parent',
          padding: 14,
          flexDirection: 'column',
          justifyContent: 'space-between',
        }}
      >
        {/* Top Header */}
        <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', width: 'match_parent' }}>
          <FlexWidget style={{ flexDirection: 'row', alignItems: 'center' }}>
            <ImageWidget image={WIDGET_ICONS.gradcap} imageWidth={26} imageHeight={26} />
            <FlexWidget style={{ flexDirection: 'column', marginLeft: 8 }}>
              <TextWidget text="MY STUDY PLAN" style={{ fontSize: 10, fontWeight: 'bold', color: '#6D28D9' }} />
              <TextWidget text={fullDateLabel} style={{ fontSize: 13.5, fontWeight: 'bold', color: '#1E1B4B' }} />
            </FlexWidget>
          </FlexWidget>
          <FlexWidget style={{ flexDirection: 'row', alignItems: 'center' }}>
            <FlexWidget
              style={{
                backgroundColor: hasActive ? '#6D28D9' : '#DCFCE7',
                borderRadius: 12,
                paddingHorizontal: 8,
                paddingVertical: 3,
                marginRight: 6,
              }}
            >
              <TextWidget
                text={hasActive ? 'NOW' : `${completedCount}/${slots.length} DONE`}
                style={{
                  fontSize: 10,
                  fontWeight: 'bold',
                  color: hasActive ? '#FFFFFF' : '#15803D',
                }}
              />
            </FlexWidget>
            <ImageWidget
              image={hasActive ? MOLLY_WIDGET_POSES.encouraging : MOLLY_WIDGET_POSES.studying}
              imageWidth={30}
              imageHeight={30}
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
                    backgroundColor: isToday ? '#6D28D9' : '#FFFFFF',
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
                      color: isToday ? '#FFFFFF' : '#475569',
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
            <FlexWidget style={{ backgroundColor: '#FFFFFF', borderRadius: 14, padding: 11, width: 'match_parent' }}>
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
                    backgroundColor: '#FFFFFF',
                    borderRadius: 14,
                    paddingHorizontal: 10,
                    paddingVertical: 7,
                    marginBottom: 6,
                    width: 'match_parent',
                    borderWidth: isNow ? 1.5 : 0,
                    borderColor: isNow ? '#6D28D9' : '#E2E8F0',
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
                      text={slot.subjectName}
                      maxLines={1}
                      style={{ fontSize: 12, fontWeight: 'bold', color: '#1E1B4B' }}
                    />
                    <TextWidget
                      text={slot.topic}
                      maxLines={1}
                      style={{ fontSize: 10.5, color: '#64748B' }}
                    />
                  </FlexWidget>
                  {isNow ? (
                    <FlexWidget style={{ backgroundColor: '#6D28D9', borderRadius: 10, paddingHorizontal: 7, paddingVertical: 3 }}>
                      <TextWidget text="NOW" style={{ fontSize: 9.5, fontWeight: 'bold', color: '#FFFFFF' }} />
                    </FlexWidget>
                  ) : slot.completed ? (
                    <FlexWidget style={{ backgroundColor: '#22C55E', borderRadius: 10, paddingHorizontal: 7, paddingVertical: 3 }}>
                      <TextWidget text="DONE" style={{ fontSize: 9.5, fontWeight: 'bold', color: '#FFFFFF' }} />
                    </FlexWidget>
                  ) : (
                    <TextWidget
                      text={slot.timeRange}
                      style={{ fontSize: 9.5, fontWeight: 'bold', color: '#64748B' }}
                    />
                  )}
                </FlexWidget>
              );
            })
          )}
        </FlexWidget>

        <TextWidget
          text={hasActive ? 'Study time! Tap to jump straight into your lesson' : 'LearnyMol · Tap to open full timetable'}
          style={{ fontSize: 10, fontWeight: 'bold', color: '#5B21B6' }}
        />
      </FlexWidget>
    </OverlapWidget>
  );
}
