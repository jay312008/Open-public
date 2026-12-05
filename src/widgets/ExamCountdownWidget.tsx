/**
 * Native Android Widget — Examination Countdown
 * ------------------------------------------------------------
 * Large/Medium: Vibrant royal-to-sky blue background, 3D Calendar icon +
 * Exam Countdown header, bold white Days, non-overlapping green progress bar
 * + "65% ready" label cleanly positioned below the trophy!
 * Small (2x2): Blue card with 3D calendar + bold white Days + 3D alarm clock.
 */
import React from 'react';
import { FlexWidget, ImageWidget, OverlapWidget, TextWidget } from 'react-native-android-widget';
import { getSizeBucket, safeWidgetDims, WIDGET_BACKGROUNDS, WIDGET_ICONS } from './widgetTheme';

interface Props {
  examName?: string;
  examDateIso?: string;
  completedLessons: number;
  totalLessons: number;
  width?: number;
  height?: number;
}

export function ExamCountdownWidget({
  examName,
  examDateIso,
  completedLessons,
  totalLessons,
  width,
  height,
}: Props) {
  const { w, h } = safeWidgetDims(width, height, 340, 185);
  const size = getSizeBucket(w, h);
  let daysLeft: number | null = null;
  if (examDateIso) {
    const target = new Date(examDateIso);
    if (!Number.isNaN(target.getTime())) {
      const diffMs = target.getTime() - Date.now();
      daysLeft = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
    }
  }

  const pct = totalLessons > 0 ? Math.min(100, Math.round((completedLessons / totalLessons) * 100)) : 0;
  const barTrackW = Math.max(120, Math.round(w * 0.54));

  // SMALL (2x2) LAYOUT — matches Exam Countdown Small in reference
  if (size === 'compact') {
    return (
      <OverlapWidget
        clickAction="OPEN_URI"
        clickActionData={{ uri: 'learnymol://timetable' }}
        style={{ height: 'match_parent', width: 'match_parent', borderRadius: 24, backgroundColor: '#2563EB' }}
      >
        <ImageWidget
          image={WIDGET_BACKGROUNDS.smallExam}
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
            <ImageWidget image={WIDGET_ICONS.calendar} imageWidth={26} imageHeight={26} />
            <TextWidget
              text={daysLeft !== null && daysLeft >= 0 ? String(daysLeft) : '--'}
              style={{ fontSize: 28, fontWeight: 'bold', color: '#FFFFFF', marginLeft: 7 }}
            />
          </FlexWidget>
          <FlexWidget style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', width: 'match_parent' }}>
            <TextWidget
              text={daysLeft !== null ? 'Days' : 'Set Exam'}
              style={{ fontSize: 15, fontWeight: 'bold', color: '#E0F2FE' }}
            />
            <ImageWidget image={WIDGET_ICONS.alarm} imageWidth={40} imageHeight={40} />
          </FlexWidget>
        </FlexWidget>
      </OverlapWidget>
    );
  }

  // No exam date set yet — never invent one
  if (daysLeft === null) {
    return (
      <OverlapWidget
        clickAction="OPEN_URI"
        clickActionData={{ uri: 'learnymol://timetable' }}
        style={{ height: 'match_parent', width: 'match_parent', borderRadius: 24, backgroundColor: '#2563EB' }}
      >
        <ImageWidget
          image={WIDGET_BACKGROUNDS.exam}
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
              <ImageWidget image={WIDGET_ICONS.calendar} imageWidth={20} imageHeight={20} />
              <TextWidget text="Exam Countdown" style={{ fontSize: 12.5, fontWeight: 'bold', color: '#E0F2FE', marginLeft: 6 }} />
            </FlexWidget>
            <TextWidget text="Set Exam Date" style={{ fontSize: 20, fontWeight: 'bold', color: '#FFFFFF', marginTop: 4 }} />
            <TextWidget
              text="Tap to add your exam date for live revision tracking."
              maxLines={2}
              style={{ fontSize: 11, color: '#E0F2FE', marginTop: 3 }}
            />
          </FlexWidget>
          <FlexWidget style={{ backgroundColor: '#22C55E', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 6, width: 136, alignItems: 'center' }}>
            <TextWidget text="Add Exam Date" style={{ fontSize: 11, fontWeight: 'bold', color: '#FFFFFF' }} />
          </FlexWidget>
        </FlexWidget>
      </OverlapWidget>
    );
  }

  const isPostExam = daysLeft < 0;
  const isExamDay = daysLeft === 0;

  return (
    <OverlapWidget
      clickAction="OPEN_URI"
      clickActionData={{ uri: 'learnymol://timetable' }}
      style={{ height: 'match_parent', width: 'match_parent', borderRadius: 24, backgroundColor: '#2563EB' }}
    >
      <ImageWidget
        image={WIDGET_BACKGROUNDS.exam}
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
            <ImageWidget image={WIDGET_ICONS.calendar} imageWidth={20} imageHeight={20} />
            <TextWidget
              text={examName || 'Exam Countdown'}
              maxLines={1}
              style={{ fontSize: 12.5, fontWeight: 'bold', color: '#FFFFFF', marginLeft: 6 }}
            />
          </FlexWidget>
          <TextWidget
            text={isPostExam ? 'Completed' : isExamDay ? 'Exam Day!' : `${daysLeft} Days`}
            style={{ fontSize: 28, fontWeight: 'bold', color: '#FFFFFF', marginTop: 3 }}
          />
          <TextWidget
            text={isPostExam ? 'Tap to set your next goal' : 'Until your exams'}
            maxLines={1}
            style={{ fontSize: 12, color: '#DBEAFE', fontWeight: 'bold' }}
          />
        </FlexWidget>

        {/* Bottom Progress Bar + Ready % (cleanly aligned, zero overlap with trophy) */}
        <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', width: 'match_parent' }}>
          <FlexWidget style={{ height: 10, width: barTrackW, backgroundColor: '#FFFFFF', borderRadius: 5, flexDirection: 'row' }}>
            <FlexWidget
              style={{
                height: 10,
                width: Math.max(14, Math.round((pct / 100) * barTrackW)),
                backgroundColor: '#22C55E',
                borderRadius: 5,
              }}
            />
          </FlexWidget>
          <TextWidget text={`${pct}% ready`} style={{ fontSize: 12, fontWeight: 'bold', color: '#FFFFFF' }} />
        </FlexWidget>
      </FlexWidget>
    </OverlapWidget>
  );
}
