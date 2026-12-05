/**
 * Native Android Widget — Examination Countdown
 * ------------------------------------------------------------
 * Uses the student's REAL saved exam date (never invents dates).
 * Adapts tone by stage (>30d, 14-30d, 7-14d, 1-7d, exam day, post-exam).
 */
import React from 'react';
import { FlexWidget, ImageWidget, TextWidget } from 'react-native-android-widget';
import { MOLLY_WIDGET_POSES, WIDGET_COLORS } from './widgetTheme';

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

  // No exam date set yet — never invent one
  if (daysLeft === null) {
    return (
      <FlexWidget
        clickAction="OPEN_URI"
        clickActionData={{ uri: 'learnymol://timetable' }}
        style={{
          height: 'match_parent',
          width: 'match_parent',
          backgroundColor: WIDGET_COLORS.bgSky,
          borderRadius: 24,
          padding: 14,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          borderWidth: 1,
          borderColor: '#BAE6FD',
        }}
      >
        <FlexWidget style={{ flex: 1, flexDirection: 'column', marginRight: 8 }}>
          <TextWidget text="EXAM COUNTDOWN" style={{ fontSize: 10, fontWeight: 'bold', color: WIDGET_COLORS.blue }} />
          <TextWidget text="Set Your Exam Date" style={{ fontSize: 15, fontWeight: 'bold', color: WIDGET_COLORS.text }} />
          <TextWidget
            text="Tap to add your exam date so Molly can track your revision countdown."
            style={{ fontSize: 11, color: WIDGET_COLORS.textSecondary, marginTop: 2 }}
          />
        </FlexWidget>
        <ImageWidget image={MOLLY_WIDGET_POSES.thinking} imageWidth={46} imageHeight={46} />
      </FlexWidget>
    );
  }

  const isPostExam = daysLeft < 0;
  const isExamDay = daysLeft === 0;
  const stageColor = isPostExam
    ? WIDGET_COLORS.mint
    : daysLeft <= 7
      ? WIDGET_COLORS.coral
      : daysLeft <= 14
        ? WIDGET_COLORS.amber
        : WIDGET_COLORS.blue;

  const message = isPostExam
    ? 'Exam date passed — tap to set your next goal!'
    : isExamDay
      ? 'Good luck today! Stay calm — you are ready.'
      : daysLeft <= 7
        ? 'Final stretch! Focus on key formulas & past papers.'
        : daysLeft <= 14
          ? 'Keep pushing — review your remaining weak topics.'
          : 'Keep preparing. You are making steady progress.';

  const pose = isExamDay || isPostExam ? MOLLY_WIDGET_POSES.celebrating : daysLeft <= 14 ? MOLLY_WIDGET_POSES.encouraging : MOLLY_WIDGET_POSES.studying;

  return (
    <FlexWidget
      clickAction="OPEN_URI"
      clickActionData={{ uri: 'learnymol://timetable' }}
      style={{
        height: 'match_parent',
        width: 'match_parent',
        backgroundColor: WIDGET_COLORS.bgSky,
        borderRadius: 24,
        padding: 14,
        flexDirection: 'column',
        justifyContent: 'space-between',
        borderWidth: 1.5,
        borderColor: stageColor,
      }}
    >
      <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', width: 'match_parent' }}>
        <FlexWidget style={{ flex: 1, flexDirection: 'column' }}>
          <TextWidget
            text={(examName || 'YOUR EXAM').toUpperCase()}
            maxLines={1}
            style={{ fontSize: 10, fontWeight: 'bold', color: stageColor }}
          />
          <TextWidget
            text={isPostExam ? 'COMPLETED' : isExamDay ? 'EXAM DAY!' : `${daysLeft} DAYS LEFT`}
            style={{ fontSize: 21, fontWeight: 'bold', color: WIDGET_COLORS.text }}
          />
          <TextWidget text={formattedDate} style={{ fontSize: 10.5, color: WIDGET_COLORS.textMuted }} />
        </FlexWidget>
        <ImageWidget image={pose} imageWidth={48} imageHeight={48} />
      </FlexWidget>

      <TextWidget text={message} maxLines={2} style={{ fontSize: 11.5, color: WIDGET_COLORS.textSecondary }} />
      {totalLessons > 0 && (
        <TextWidget
          text={`Revision progress: ${completedLessons} of ${totalLessons} topics completed`}
          style={{ fontSize: 10, fontWeight: 'bold', color: stageColor }}
        />
      )}
    </FlexWidget>
  );
}
