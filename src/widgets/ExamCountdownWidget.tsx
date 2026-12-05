/**
 * Native Android Widget — Examination Countdown
 * ------------------------------------------------------------
 * Vibrant royal-to-sky blue illustrated background with 3D golden trophy
 * & stacked textbooks on the right. Uses the student's REAL saved exam date.
 */
import React from 'react';
import { FlexWidget, ImageWidget, OverlapWidget, TextWidget } from 'react-native-android-widget';
import { WIDGET_BACKGROUNDS } from './widgetTheme';

interface Props {
  examName?: string;
  examDateIso?: string;
  completedLessons: number;
  totalLessons: number;
}

export function ExamCountdownWidget({
  examName,
  examDateIso,
  completedLessons,
  totalLessons,
}: Props) {
  let daysLeft: number | null = null;
  let formattedDate = '';
  if (examDateIso) {
    const target = new Date(examDateIso);
    if (!Number.isNaN(target.getTime())) {
      const diffMs = target.getTime() - Date.now();
      daysLeft = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
      formattedDate = target.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
    }
  }

  const pct = totalLessons > 0 ? Math.min(100, Math.round((completedLessons / totalLessons) * 100)) : 0;

  // No exam date set yet — never invent one
  if (daysLeft === null) {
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
        <ImageWidget image={WIDGET_BACKGROUNDS.exam} imageWidth={360} imageHeight={200} radius={24} />
        <FlexWidget
          style={{
            height: 'match_parent',
            width: 'match_parent',
            padding: 15,
            flexDirection: 'column',
            justifyContent: 'space-between',
          }}
        >
          <FlexWidget style={{ flexDirection: 'column', width: 210 }}>
            <TextWidget text="EXAM COUNTDOWN" style={{ fontSize: 10.5, fontWeight: 'bold', color: '#BAE6FD' }} />
            <TextWidget text="Set Your Exam Date" style={{ fontSize: 17, fontWeight: 'bold', color: '#FFFFFF', marginTop: 2 }} />
            <TextWidget
              text="Tap to add your exam date so Molly can track your revision."
              maxLines={2}
              style={{ fontSize: 11, color: '#E0F2FE', marginTop: 4 }}
            />
          </FlexWidget>
          <FlexWidget style={{ backgroundColor: '#22C55E', borderRadius: 12, paddingHorizontal: 12, paddingVertical: 5, width: 130, alignItems: 'center' }}>
            <TextWidget text="Add Exam Date" style={{ fontSize: 11, fontWeight: 'bold', color: '#FFFFFF' }} />
          </FlexWidget>
        </FlexWidget>
      </OverlapWidget>
    );
  }

  const isPostExam = daysLeft < 0;
  const isExamDay = daysLeft === 0;
  const message = isPostExam
    ? 'Exam completed! Tap to set your next goal.'
    : isExamDay
      ? 'Good luck today! Stay calm — you are ready.'
      : daysLeft <= 7
        ? 'Final stretch! Focus on key formulas & past papers.'
        : daysLeft <= 14
          ? 'Keep pushing — review your remaining weak topics.'
          : 'Keep preparing. You are making steady progress.';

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
      <ImageWidget image={WIDGET_BACKGROUNDS.exam} imageWidth={360} imageHeight={200} radius={24} />
      <FlexWidget
        style={{
          height: 'match_parent',
          width: 'match_parent',
          padding: 15,
          flexDirection: 'column',
          justifyContent: 'space-between',
        }}
      >
        <FlexWidget style={{ flexDirection: 'column', width: 210 }}>
          <TextWidget
            text={(examName || 'YOUR EXAM').toUpperCase()}
            maxLines={1}
            style={{ fontSize: 10.5, fontWeight: 'bold', color: '#BAE6FD' }}
          />
          <TextWidget
            text={isPostExam ? 'COMPLETED' : isExamDay ? 'EXAM DAY!' : `${daysLeft} DAYS LEFT`}
            style={{ fontSize: 22, fontWeight: 'bold', color: '#FFFFFF', marginTop: 1 }}
          />
          <TextWidget text={formattedDate} style={{ fontSize: 10.5, color: '#E0F2FE', fontWeight: 'bold' }} />
          <TextWidget text={message} maxLines={2} style={{ fontSize: 11, color: '#F0F9FF', marginTop: 4 }} />
        </FlexWidget>

        {/* Bottom Revision Progress Bar */}
        <FlexWidget style={{ flexDirection: 'column', width: 'match_parent' }}>
          <FlexWidget style={{ flexDirection: 'row', justifyContent: 'space-between', width: 'match_parent', marginBottom: 4 }}>
            <TextWidget
              text={totalLessons > 0 ? `Revision: ${completedLessons}/${totalLessons} topics` : 'Revision Progress'}
              style={{ fontSize: 10, fontWeight: 'bold', color: '#FFFFFF' }}
            />
            <TextWidget text={`${pct}%`} style={{ fontSize: 10, fontWeight: 'bold', color: '#86EFAC' }} />
          </FlexWidget>
          <FlexWidget style={{ height: 7, width: 'match_parent', backgroundColor: '#1E3A8A', borderRadius: 4, flexDirection: 'row' }}>
            <FlexWidget style={{ height: 7, width: Math.max(12, Math.round((pct / 100) * 280)), backgroundColor: '#22C55E', borderRadius: 4 }} />
          </FlexWidget>
        </FlexWidget>
      </FlexWidget>
    </OverlapWidget>
  );
}
