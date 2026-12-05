/**
 * Native Android Home Screen Widget — Today's Study Timetable
 * ------------------------------------------------------------
 * Appears in Android's system Widget Picker (long-press Home Screen -> Widgets -> LearnyMol).
 * Displays today's subjects & topics to read from the student's timetable,
 * highlights active sessions with a bright "STUDY NOW" badge, and opens
 * LearnyMol directly to the Timetable when tapped.
 */
import React from 'react';
import { FlexWidget, TextWidget } from 'react-native-android-widget';

export interface WidgetTimetableSlot {
  id: string;
  day: string;
  timeRange: string;
  subjectName: string;
  topic: string;
  completed?: boolean;
}

interface Props {
  dayLabel: string;
  slots: WidgetTimetableSlot[];
  activeSlotId?: string | null;
}

export function StudyTimetableWidget({ dayLabel, slots, activeSlotId }: Props) {
  const hasActive = Boolean(activeSlotId);

  return (
    <FlexWidget
      clickAction="OPEN_URI"
      clickActionData={{ uri: 'learnymol://timetable' }}
      style={{
        height: 'match_parent',
        width: 'match_parent',
        backgroundColor: '#FFF9F5',
        borderRadius: 22,
        padding: 14,
        flexDirection: 'column',
        justifyContent: 'space-between',
        borderWidth: hasActive ? 2 : 1,
        borderColor: hasActive ? '#F16B51' : '#E2E8F0',
      }}
    >
      {/* Header */}
      <FlexWidget
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          width: 'match_parent',
        }}
      >
        <TextWidget
          text={`LearnyMol · ${dayLabel} Timetable`}
          style={{
            fontSize: 14,
            fontWeight: 'bold',
            color: '#1E293B',
          }}
        />
        <FlexWidget
          style={{
            backgroundColor: hasActive ? '#F16B51' : '#16A34A',
            borderRadius: 12,
            paddingHorizontal: 8,
            paddingVertical: 3,
          }}
        >
          <TextWidget
            text={hasActive ? 'STUDY NOW' : 'TODAY'}
            style={{
              fontSize: 10,
              fontWeight: 'bold',
              color: '#FFFFFF',
            }}
          />
        </FlexWidget>
      </FlexWidget>

      {/* Today's Subjects & Topics */}
      <FlexWidget
        style={{
          flexDirection: 'column',
          width: 'match_parent',
          marginTop: 6,
        }}
      >
        {slots.length === 0 ? (
          <FlexWidget
            style={{
              backgroundColor: '#F1F5F9',
              borderRadius: 12,
              padding: 10,
              width: 'match_parent',
            }}
          >
            <TextWidget
              text={`No subjects scheduled for ${dayLabel}. Tap to set your AI Timetable!`}
              style={{
                fontSize: 12,
                color: '#475569',
              }}
            />
          </FlexWidget>
        ) : (
          slots.slice(0, 3).map((slot) => {
            const isNow = slot.id === activeSlotId;
            return (
              <FlexWidget
                key={slot.id}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  backgroundColor: isNow ? '#FFE8E2' : '#F8FAFC',
                  borderRadius: 10,
                  paddingHorizontal: 10,
                  paddingVertical: 6,
                  marginBottom: 4,
                  width: 'match_parent',
                }}
              >
                <TextWidget
                  text={`${slot.completed ? '✓ ' : ''}${slot.subjectName}: ${slot.topic}`}
                  maxLines={1}
                  style={{
                    fontSize: 12,
                    fontWeight: isNow ? 'bold' : 'normal',
                    color: isNow ? '#C2410C' : '#0F172A',
                  }}
                />
                <TextWidget
                  text={slot.timeRange}
                  style={{
                    fontSize: 10,
                    fontWeight: 'bold',
                    color: isNow ? '#F16B51' : '#64748B',
                  }}
                />
              </FlexWidget>
            );
          })
        )}
      </FlexWidget>

      {/* Footer */}
      <TextWidget
        text="Tap to open LearnyMol Timetable & study with Molly"
        style={{
          fontSize: 10,
          color: '#64748B',
        }}
      />
    </FlexWidget>
  );
}
