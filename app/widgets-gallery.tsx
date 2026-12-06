/**
 * Learnly Home-Screen Widgets Gallery & Live Preview
 * ------------------------------------------------------------
 * Synchronized in-app showcase of all 6 redesigned Android Home-Screen
 * widgets across Small (2x2), Medium (4x2), Large (4x3), and Expanded
 * (4x4) sizes, using the exact same shared data calculations, design
 * tokens, Light/Dark palettes, and lightweight animations.
 */
import React, { useEffect, useMemo, useState } from 'react';
import { Alert, Image, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { AppBackground } from '@/components/AppBackground';
import { BrandHeader } from '@/components/BrandHeader';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import { useTheme } from '@/theme/ThemeContext';
import { useApp } from '@/store/AppContext';
import {
  computeExamPrepWidgetData,
  computeMollyWidgetData,
  computeProgressWidgetData,
  computeStreakWidgetData,
  computeStudyPlanWidgetData,
  DayShort,
  getOrAssignDailyChallenge,
  ORDERED_DAYS,
  StoredDailyChallenge,
} from '@/widgets/widgetDataService';
import {
  getSubjectAccent,
  getWidgetPalette,
  MOLLY_WIDGET_POSES,
  WidgetSizeClass,
  WidgetThemeMode,
} from '@/widgets/widgetTheme';
import {
  AnimatedStreakFlame,
  AnimatedTabularStat,
  AnimatedWidgetProgressBar,
} from '@/widgets/animations/WidgetMotion';
import type { LearnlyWidgetName } from '@/widgets/widget-task-handler';

const SIZE_TABS: { id: WidgetSizeClass; label: string; grid: string }[] = [
  { id: 'small', label: 'Small', grid: '2×2' },
  { id: 'medium', label: 'Medium', grid: '4×2' },
  { id: 'large', label: 'Large', grid: '4×3' },
  { id: 'expanded', label: 'Expanded', grid: '4×4' },
];

export default function WidgetsGalleryScreen() {
  const { colors, isDark } = useTheme();
  const router = useRouter();
  const {
    profile,
    subjects,
    timetableSlots,
    journeyPlan,
    completedLessonIds,
    quizzesCompleted,
    quizHistory,
    activityLog,
    learningMemory,
    conversations,
    toggleTimetableSlot,
  } = useApp();

  const [sizeClass, setSizeClass] = useState<WidgetSizeClass>('large');
  const [previewTheme, setPreviewTheme] = useState<WidgetThemeMode>(isDark ? 'dark' : 'light');
  const [selectedDay, setSelectedDay] = useState<DayShort | undefined>(undefined);
  const [dailyChallenge, setDailyChallenge] = useState<StoredDailyChallenge | null>(null);

  useEffect(() => {
    setPreviewTheme(isDark ? 'dark' : 'light');
  }, [isDark]);

  useEffect(() => {
    void getOrAssignDailyChallenge({
      profile,
      timetableSlots,
      subjects,
      weakTopics: learningMemory.weakTopics,
    }).then(setDailyChallenge);
  }, [profile, timetableSlots, subjects, learningMemory.weakTopics]);

  const pal = getWidgetPalette(previewTheme);

  const studyPlan = useMemo(
    () => computeStudyPlanWidgetData(timetableSlots, subjects, new Date(), selectedDay),
    [timetableSlots, subjects, selectedDay]
  );
  const examPrep = useMemo(
    () => computeExamPrepWidgetData(journeyPlan, subjects, completedLessonIds, quizHistory),
    [journeyPlan, subjects, completedLessonIds, quizHistory]
  );
  const streak = useMemo(() => computeStreakWidgetData(profile), [profile]);
  const progress = useMemo(
    () =>
      computeProgressWidgetData({
        profile,
        subjects,
        completedLessonIds,
        quizzesCompleted,
        quizHistory,
        activityLog,
      }),
    [profile, subjects, completedLessonIds, quizzesCompleted, quizHistory, activityLog]
  );
  const molly = useMemo(
    () =>
      computeMollyWidgetData({
        studyPlan,
        weakTopics: learningMemory.weakTopics,
        conversations,
        subjects,
        selectedSubjects: profile.selectedSubjects ?? [],
      }),
    [studyPlan, learningMemory.weakTopics, conversations, subjects, profile.selectedSubjects]
  );

  const handlePinWidget = async (widgetName: LearnlyWidgetName, title: string) => {
    if (Platform.OS === 'android') {
      try {
        const { requestPinWidget, refreshAllAndroidWidgets } = require('react-native-android-widget');
        void refreshAllAndroidWidgets;
        const { scheduleAndroidWidgetRefresh } = require('@/widgets/widget-task-handler');
        scheduleAndroidWidgetRefresh();
        const accepted = await requestPinWidget({ widgetName });
        if (accepted) return;
      } catch {}
    }

    Alert.alert(
      `Add "${title}" Widget`,
      Platform.OS === 'android'
        ? 'Long-press an empty area on your Android Home Screen → tap Widgets → select Learnly / LearnyMol → drag your preferred widget onto your Home Screen and resize freely.'
        : 'Android Home-Screen Widgets are available in the Android app. Long-press your Android Home Screen → Widgets → Learnly to place and resize.',
      [{ text: 'Got it' }]
    );
  };

  const isSmall = sizeClass === 'small';
  const cardWidthStyle = isSmall ? { width: '48.5%' as const } : { width: '100%' as const };

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe} edges={['top']}>
        <BrandHeader showBack title="Home-Screen Widgets" />
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          {/* Intro + Theme Switcher */}
          <View style={styles.topBar}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.heading, { color: colors.text }]}>Android Widget System</Text>
              <Text style={[styles.sub, { color: colors.textSecondary }]}>
                Live, resizable widgets connected directly to your study schedule, exams, streak, and progress.
              </Text>
            </View>
            <AnimatedPressable
              onPress={() => setPreviewTheme((m) => (m === 'light' ? 'dark' : 'light'))}
              style={[
                styles.themeBtn,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <Ionicons
                name={previewTheme === 'dark' ? 'moon' : 'sunny-outline'}
                size={16}
                color={colors.coral}
              />
              <Text style={{ fontSize: 12, fontWeight: '700', color: colors.text }}>
                {previewTheme === 'dark' ? 'Dark' : 'Light'}
              </Text>
            </AnimatedPressable>
          </View>

          {/* 4 Size Class Tabs */}
          <View style={styles.sizeTabs}>
            {SIZE_TABS.map((t) => {
              const active = sizeClass === t.id;
              return (
                <AnimatedPressable
                  key={t.id}
                  onPress={() => setSizeClass(t.id)}
                  style={[
                    styles.sizePill,
                    {
                      backgroundColor: active ? colors.coral : colors.surface,
                      borderColor: active ? colors.coral : colors.border,
                    },
                  ]}
                >
                  <Text style={{ fontSize: 12, fontWeight: '800', color: active ? '#FFF' : colors.text }}>
                    {t.label}
                  </Text>
                  <Text
                    style={{
                      fontSize: 10,
                      fontWeight: '600',
                      color: active ? 'rgba(255,255,255,0.85)' : colors.textMuted,
                    }}
                  >
                    {t.grid}
                  </Text>
                </AnimatedPressable>
              );
            })}
          </View>

          {/* Synchronized Widget Previews */}
          <View style={[styles.gridWrap, isSmall && styles.gridWrapSmall]}>
            {/* 1. MY STUDY PLAN */}
            <View style={[styles.previewBlock, cardWidthStyle]}>
              <View style={[styles.wCard, { backgroundColor: pal.bg, borderColor: pal.border }]}>
                {isSmall ? (
                  <AnimatedPressable onPress={() => router.push('/timetable' as never)} style={{ gap: 8 }}>
                    <View style={styles.rowBetween}>
                      <Text style={{ fontSize: 10.5, fontWeight: '700', color: pal.textSecondary }}>
                        {studyPlan.dateHeader}
                      </Text>
                      <Ionicons name="calendar-outline" size={14} color={pal.coral} />
                    </View>
                    {studyPlan.nextSession ? (
                      <View>
                        <Text numberOfLines={1} style={{ fontSize: 14, fontWeight: '700', color: pal.text }}>
                          {studyPlan.nextSession.subjectName}
                        </Text>
                        <Text style={{ fontSize: 11.5, fontWeight: '700', color: pal.sage, marginTop: 2 }}>
                          {studyPlan.nextSession.timeRange}
                        </Text>
                      </View>
                    ) : (
                      <View>
                        <Text style={{ fontSize: 14, fontWeight: '700', color: pal.text }}>Day is clear</Text>
                        <Text style={{ fontSize: 11, fontWeight: '700', color: pal.coral, marginTop: 2 }}>
                          Plan session →
                        </Text>
                      </View>
                    )}
                  </AnimatedPressable>
                ) : (
                  <View style={{ gap: 10 }}>
                    <View style={styles.rowBetween}>
                      <Text style={[styles.eyebrow, { color: pal.textSecondary }]}>MY STUDY PLAN</Text>
                      <Text style={{ fontSize: 11, fontWeight: '600', color: pal.textMuted }}>
                        {studyPlan.totalToday > 0
                          ? `${studyPlan.completedToday}/${studyPlan.totalToday} done`
                          : studyPlan.dateHeader}
                      </Text>
                    </View>

                    {(sizeClass === 'large' || sizeClass === 'expanded') && (
                      <View style={[styles.daySelector, { backgroundColor: pal.surfaceNeutral }]}>
                        {ORDERED_DAYS.map((d) => {
                          const sel = d === studyPlan.selectedDay;
                          return (
                            <AnimatedPressable
                              key={d}
                              onPress={() => setSelectedDay(d)}
                              style={[
                                styles.dayChip,
                                sel && { backgroundColor: pal.surface },
                              ]}
                            >
                              <Text
                                style={{
                                  fontSize: 10,
                                  fontWeight: sel ? '800' : '600',
                                  color: sel ? pal.coral : pal.textSecondary,
                                }}
                              >
                                {d}
                              </Text>
                            </AnimatedPressable>
                          );
                        })}
                      </View>
                    )}

                    {studyPlan.sessions.length === 0 ? (
                      <AnimatedPressable
                        onPress={() => router.push('/timetable?action=create' as never)}
                        style={[styles.innerSurface, { backgroundColor: pal.surface, borderColor: pal.border }]}
                      >
                        <Text style={{ fontSize: 14, fontWeight: '700', color: pal.text }}>
                          Your day is clear.
                        </Text>
                        <Text style={{ fontSize: 12, color: pal.textSecondary, marginTop: 2 }}>
                          Create a study plan and organize your next learning session.
                        </Text>
                        <Text style={{ fontSize: 11.5, fontWeight: '700', color: pal.coral, marginTop: 8 }}>
                          Create study plan →
                        </Text>
                      </AnimatedPressable>
                    ) : (
                      studyPlan.sessions
                        .slice(0, sizeClass === 'medium' ? 1 : sizeClass === 'large' ? 3 : 5)
                        .map((slot) => {
                          const chip = getSubjectAccent(slot.subjectName, previewTheme);
                          return (
                            <View
                              key={slot.id}
                              style={[
                                styles.sessionRow,
                                {
                                  backgroundColor: slot.isNow ? pal.surfaceCoral : pal.surface,
                                  borderColor: slot.isNow || slot.isNext ? pal.coral : pal.border,
                                },
                              ]}
                            >
                              <AnimatedPressable onPress={() => toggleTimetableSlot(slot.id)}>
                                <Ionicons
                                  name={slot.completed ? 'checkmark-circle' : 'ellipse-outline'}
                                  size={20}
                                  color={slot.completed ? pal.sage : pal.textMuted}
                                />
                              </AnimatedPressable>
                              <View style={[styles.codeBadge, { backgroundColor: chip.bg }]}>
                                <Text style={{ fontSize: 9.5, fontWeight: '800', color: chip.fg }}>
                                  {chip.code}
                                </Text>
                              </View>
                              <AnimatedPressable
                                onPress={() =>
                                  router.push(
                                    (slot.lessonId
                                      ? `/lesson/${slot.lessonId}`
                                      : `/timetable?day=${slot.day}`) as never
                                  )
                                }
                                style={{ flex: 1 }}
                              >
                                <Text numberOfLines={1} style={{ fontSize: 12.5, fontWeight: '700', color: pal.text }}>
                                  {slot.subjectName}
                                </Text>
                                <Text numberOfLines={1} style={{ fontSize: 10.5, color: pal.textSecondary }}>
                                  {slot.topic}
                                </Text>
                              </AnimatedPressable>
                              <Text style={{ fontSize: 10.5, fontWeight: '600', color: pal.textMuted }}>
                                {slot.timeRange}
                              </Text>
                            </View>
                          );
                        })
                    )}
                  </View>
                )}
              </View>
              <WidgetInstallCaption
                title="My Study Plan"
                onPin={() => handlePinWidget('StudyTimetable', 'My Study Plan')}
                colors={colors}
              />
            </View>

            {/* 2. STUDY STREAK */}
            <View style={[styles.previewBlock, cardWidthStyle]}>
              <View style={[styles.wCard, { backgroundColor: pal.bg, borderColor: pal.border }]}>
                <AnimatedPressable onPress={() => router.push('/leaderboard')} style={{ gap: 10 }}>
                  {isSmall ? (
                    <View style={{ gap: 8 }}>
                      <View style={styles.rowBetween}>
                        <AnimatedStreakFlame
                          streakDays={streak.currentStreak}
                          maintainedToday={streak.maintainedToday}
                          isMilestone={streak.isMilestoneDay}
                          size={28}
                        />
                        <Text style={{ fontSize: 10, fontWeight: '700', color: pal.sage }}>
                          {streak.daysStudiedThisWeek}/7
                        </Text>
                      </View>
                      <View>
                        <AnimatedTabularStat
                          value={streak.currentStreak}
                          style={{ fontSize: 24, fontWeight: '800', color: pal.text }}
                        />
                        <Text style={{ fontSize: 11, color: pal.textSecondary }}>day streak</Text>
                      </View>
                    </View>
                  ) : (
                    <>
                      <View style={styles.rowBetween}>
                        <Text style={[styles.eyebrow, { color: pal.textSecondary }]}>YOUR STUDY STREAK</Text>
                        <Text style={{ fontSize: 11, fontWeight: '600', color: pal.textMuted }}>
                          {streak.daysStudiedThisWeek} of 7 days this week
                        </Text>
                      </View>
                      <View style={styles.rowBetween}>
                        <View style={{ flex: 1, paddingRight: 10 }}>
                          <AnimatedTabularStat
                            value={streak.currentStreak}
                            suffix={streak.currentStreak === 1 ? ' day' : ' days'}
                            style={{ fontSize: 24, fontWeight: '800', color: pal.text }}
                          />
                          <Text numberOfLines={2} style={{ fontSize: 11.5, color: pal.textSecondary, marginTop: 2 }}>
                            {streak.motivationalMessage}
                          </Text>
                        </View>
                        <AnimatedStreakFlame
                          streakDays={streak.currentStreak}
                          maintainedToday={streak.maintainedToday}
                          isMilestone={streak.isMilestoneDay}
                          size={40}
                        />
                      </View>
                      <View style={[styles.weekRow, { backgroundColor: pal.surface, borderColor: pal.border }]}>
                        {streak.weekCells.map((c) => {
                          const done = c.status === 'completed';
                          const today = c.status === 'today_pending';
                          return (
                            <View key={c.dateKey} style={{ alignItems: 'center', gap: 4 }}>
                              <Text
                                style={{
                                  fontSize: 10,
                                  fontWeight: today || done ? '800' : '600',
                                  color: today ? pal.coral : pal.textSecondary,
                                }}
                              >
                                {c.letter}
                              </Text>
                              <View
                                style={[
                                  styles.dayDot,
                                  {
                                    backgroundColor: done ? pal.coral : 'transparent',
                                    borderColor: done || today ? pal.coral : pal.border,
                                  },
                                ]}
                              >
                                {done && <Ionicons name="checkmark" size={12} color="#FFF" />}
                              </View>
                            </View>
                          );
                        })}
                      </View>
                      {(sizeClass === 'large' || sizeClass === 'expanded') && (
                        <View style={{ gap: 5 }}>
                          <View style={styles.rowBetween}>
                            <Text style={{ fontSize: 11, fontWeight: '700', color: pal.text }}>
                              Next milestone: {streak.nextMilestone} days
                            </Text>
                            <Text style={{ fontSize: 11, fontWeight: '700', color: pal.coral }}>
                              {streak.currentStreak}/{streak.nextMilestone}d
                            </Text>
                          </View>
                          <AnimatedWidgetProgressBar
                            percent={
                              streak.nextMilestone > 0
                                ? (streak.currentStreak / streak.nextMilestone) * 100
                                : 0
                            }
                            height={6}
                            trackColor={pal.track}
                            fillColor={pal.coral}
                          />
                        </View>
                      )}
                    </>
                  )}
                </AnimatedPressable>
              </View>
              <WidgetInstallCaption
                title="Study Streak"
                onPin={() => handlePinWidget('StudyStreak', 'Study Streak')}
                colors={colors}
              />
            </View>

            {/* 3. EXAM PREPARATION */}
            <View style={[styles.previewBlock, cardWidthStyle]}>
              <View style={[styles.wCard, { backgroundColor: pal.bg, borderColor: pal.border }]}>
                <AnimatedPressable
                  onPress={() =>
                    router.push(
                      (examPrep.configured
                        ? '/(tabs)/journey?tab=plan'
                        : '/(tabs)/journey?openPlanBuilder=1') as never
                    )
                  }
                  style={{ gap: 10 }}
                >
                  {!examPrep.configured ? (
                    isSmall ? (
                      <View style={{ gap: 8 }}>
                        <Ionicons name="school-outline" size={18} color={pal.coral} />
                        <View>
                          <Text style={{ fontSize: 13.5, fontWeight: '700', color: pal.text }}>No exam set</Text>
                          <Text style={{ fontSize: 11, fontWeight: '700', color: pal.coral, marginTop: 2 }}>
                            Add exam →
                          </Text>
                        </View>
                      </View>
                    ) : (
                      <View style={{ gap: 6 }}>
                        <Text style={[styles.eyebrow, { color: pal.textSecondary }]}>EXAM PREPARATION</Text>
                        <Text style={{ fontSize: 14.5, fontWeight: '700', color: pal.text }}>
                          Set up your examination goal
                        </Text>
                        <Text style={{ fontSize: 12, color: pal.textSecondary }}>
                          Your exam countdown will appear here once you add an examination.
                        </Text>
                        <Text style={{ fontSize: 12, fontWeight: '700', color: pal.coral, marginTop: 4 }}>
                          Add examination →
                        </Text>
                      </View>
                    )
                  ) : isSmall ? (
                    <View style={{ gap: 8 }}>
                      <View style={styles.rowBetween}>
                        <Ionicons name="school-outline" size={16} color={pal.coral} />
                        <Text style={{ fontSize: 11, fontWeight: '800', color: pal.sage }}>
                          {examPrep.overallPreparationPct}%
                        </Text>
                      </View>
                      <View>
                        <AnimatedTabularStat
                          value={examPrep.daysRemaining ?? 0}
                          style={{ fontSize: 24, fontWeight: '800', color: pal.text }}
                        />
                        <Text style={{ fontSize: 11, color: pal.textSecondary }}>days left</Text>
                      </View>
                    </View>
                  ) : (
                    <>
                      <View style={styles.rowBetween}>
                        <Text style={[styles.eyebrow, { color: pal.textSecondary }]}>{examPrep.examName}</Text>
                        <Text style={{ fontSize: 11, color: pal.textMuted }}>{examPrep.examDateFormatted}</Text>
                      </View>
                      <View style={styles.rowBetween}>
                        <AnimatedTabularStat
                          value={examPrep.daysRemaining ?? 0}
                          suffix=" days remaining"
                          style={{ fontSize: 21, fontWeight: '800', color: pal.text }}
                        />
                        <Text style={{ fontSize: 15, fontWeight: '800', color: pal.sage }}>
                          {examPrep.overallPreparationPct}%
                        </Text>
                      </View>
                      <AnimatedWidgetProgressBar
                        percent={examPrep.overallPreparationPct}
                        height={8}
                        trackColor={pal.track}
                        fillColor={pal.sage}
                      />
                      {(sizeClass === 'large' || sizeClass === 'expanded') && (
                        <Text style={{ fontSize: 11.5, color: pal.textSecondary }}>
                          {examPrep.preparedSubjectsCount} of {examPrep.totalSubjectsCount} subjects have recorded preparation progress.
                        </Text>
                      )}
                    </>
                  )}
                </AnimatedPressable>
              </View>
              <WidgetInstallCaption
                title="Exam Preparation"
                onPin={() => handlePinWidget('ExamCountdown', 'Exam Preparation')}
                colors={colors}
              />
            </View>

            {/* 4. DAILY CHALLENGE */}
            {dailyChallenge && (
              <View style={[styles.previewBlock, cardWidthStyle]}>
                <View style={[styles.wCard, { backgroundColor: pal.bg, borderColor: pal.border }]}>
                  <AnimatedPressable
                    onPress={() => router.push('/tools/quiz-generator?dailyChallenge=1' as never)}
                    style={{ gap: 10 }}
                  >
                    {isSmall ? (
                      <View style={{ gap: 8 }}>
                        <Ionicons
                          name={dailyChallenge.status === 'completed' ? 'checkmark-circle' : 'locate-outline'}
                          size={18}
                          color={dailyChallenge.status === 'completed' ? pal.sage : pal.coral}
                        />
                        <View>
                          <Text numberOfLines={1} style={{ fontSize: 13.5, fontWeight: '700', color: pal.text }}>
                            {dailyChallenge.subjectName}
                          </Text>
                          <Text
                            style={{
                              fontSize: 11,
                              fontWeight: '700',
                              color: dailyChallenge.status === 'completed' ? pal.sage : pal.coral,
                              marginTop: 2,
                            }}
                          >
                            {dailyChallenge.status === 'completed'
                              ? `Done · ${dailyChallenge.scorePct ?? 0}%`
                              : 'Ready today →'}
                          </Text>
                        </View>
                      </View>
                    ) : (
                      <>
                        <View style={styles.rowBetween}>
                          <Text style={[styles.eyebrow, { color: pal.textSecondary }]}>DAILY CHALLENGE</Text>
                          <Text style={{ fontSize: 11, color: pal.textMuted }}>
                            {dailyChallenge.questionCount} questions · {dailyChallenge.estimatedMinutes} min
                          </Text>
                        </View>
                        <View style={styles.rowBetween}>
                          <View style={{ flex: 1, paddingRight: 10 }}>
                            <Text style={{ fontSize: 15.5, fontWeight: '800', color: pal.text }}>
                              {dailyChallenge.subjectName} · {dailyChallenge.academicLevel}
                            </Text>
                            <Text numberOfLines={1} style={{ fontSize: 12, color: pal.textSecondary, marginTop: 2 }}>
                              {dailyChallenge.status === 'completed'
                                ? `Completed · Score ${dailyChallenge.scorePct ?? 0}%`
                                : dailyChallenge.topicName}
                            </Text>
                          </View>
                          <View
                            style={[
                              styles.pillBtn,
                              {
                                backgroundColor:
                                  dailyChallenge.status === 'completed' ? pal.surfaceSage : pal.coral,
                              },
                            ]}
                          >
                            <Text
                              style={{
                                fontSize: 12,
                                fontWeight: '700',
                                color: dailyChallenge.status === 'completed' ? pal.sage : '#FFF',
                              }}
                            >
                              {dailyChallenge.status === 'completed' ? 'Review →' : 'Start →'}
                            </Text>
                          </View>
                        </View>
                      </>
                    )}
                  </AnimatedPressable>
                </View>
                <WidgetInstallCaption
                  title="Daily Challenge"
                  onPin={() => handlePinWidget('DailyChallenge', 'Daily Challenge')}
                  colors={colors}
                />
              </View>
            )}

            {/* 5. LEARN WITH MOLLY */}
            <View style={[styles.previewBlock, cardWidthStyle]}>
              <View style={[styles.wCard, { backgroundColor: pal.bg, borderColor: pal.border }]}>
                <AnimatedPressable
                  onPress={() =>
                    router.push(
                      (molly.initialQuestion
                        ? `/tools/ask-molly?initialQuestion=${encodeURIComponent(molly.initialQuestion)}`
                        : '/tools/ask-molly') as never
                    )
                  }
                  style={{ gap: 10 }}
                >
                  {isSmall ? (
                    <View style={{ gap: 8 }}>
                      <View style={[styles.mollyTag, { backgroundColor: pal.surfaceCoral }]}>
                        <Ionicons name="sparkles" size={12} color={pal.coral} />
                        <Text style={{ fontSize: 10.5, fontWeight: '700', color: pal.deepCoral }}>Molly</Text>
                      </View>
                      <View>
                        <Text numberOfLines={1} style={{ fontSize: 13, fontWeight: '700', color: pal.text }}>
                          {molly.topicTitle || 'AI Study Tutor'}
                        </Text>
                        <Text style={{ fontSize: 11.5, fontWeight: '700', color: pal.coral, marginTop: 2 }}>
                          Ask Molly →
                        </Text>
                      </View>
                    </View>
                  ) : (
                    <>
                      <View style={styles.rowBetween}>
                        <Text style={[styles.eyebrow, { color: pal.textSecondary }]}>LEARN WITH MOLLY</Text>
                        {molly.subjectName && (
                          <Text style={{ fontSize: 11, color: pal.textMuted }}>{molly.subjectName}</Text>
                        )}
                      </View>
                      <View style={styles.rowBetween}>
                        <View style={{ flex: 1, paddingRight: 10 }}>
                          <Text numberOfLines={2} style={{ fontSize: 15, fontWeight: '800', color: pal.text }}>
                            {molly.headline}
                          </Text>
                          <Text numberOfLines={2} style={{ fontSize: 12, color: pal.textSecondary, marginTop: 2 }}>
                            {molly.supportingText}
                          </Text>
                        </View>
                        <Image
                          source={MOLLY_WIDGET_POSES.happy}
                          style={{ width: 42, height: 42 }}
                          resizeMode="contain"
                        />
                      </View>
                      <View style={[styles.pillBtn, { backgroundColor: pal.coral, alignSelf: 'flex-start' }]}>
                        <Text style={{ fontSize: 12, fontWeight: '700', color: '#FFF' }}>Ask Molly →</Text>
                      </View>
                    </>
                  )}
                </AnimatedPressable>
              </View>
              <WidgetInstallCaption
                title="Learn with Molly"
                onPin={() => handlePinWidget('MollyReminder', 'Learn with Molly')}
                colors={colors}
              />
            </View>

            {/* 6. YOUR PROGRESS */}
            <View style={[styles.previewBlock, cardWidthStyle]}>
              <View style={[styles.wCard, { backgroundColor: pal.bg, borderColor: pal.border }]}>
                <AnimatedPressable
                  onPress={() => router.push('/(tabs)/journey?tab=progress' as never)}
                  style={{ gap: 10 }}
                >
                  {isSmall ? (
                    <View style={{ gap: 8 }}>
                      <Text style={[styles.eyebrow, { color: pal.textSecondary }]}>PROGRESS</Text>
                      <View>
                        <AnimatedTabularStat
                          value={progress.overallLessonPct}
                          suffix="%"
                          style={{ fontSize: 24, fontWeight: '800', color: pal.text }}
                        />
                        <Text numberOfLines={1} style={{ fontSize: 11, color: pal.textSecondary }}>
                          {progress.hasAnyActivity
                            ? `${progress.completedLessonsCount} lessons done`
                            : 'Start learning →'}
                        </Text>
                      </View>
                      <AnimatedWidgetProgressBar
                        percent={progress.overallLessonPct}
                        height={6}
                        trackColor={pal.track}
                        fillColor={pal.sage}
                      />
                    </View>
                  ) : (
                    <>
                      <View style={styles.rowBetween}>
                        <Text style={[styles.eyebrow, { color: pal.textSecondary }]}>YOUR PROGRESS</Text>
                        <Text style={{ fontSize: 11, color: pal.textMuted }}>
                          {progress.activeSubjectsCount}/{progress.totalSubjectsCount} active subjects
                        </Text>
                      </View>
                      <View style={styles.rowBetween}>
                        <View>
                          <AnimatedTabularStat
                            value={progress.overallLessonPct}
                            suffix="%"
                            style={{ fontSize: 24, fontWeight: '800', color: pal.text }}
                          />
                          <Text style={{ fontSize: 11.5, color: pal.textSecondary }}>
                            {progress.hasAnyActivity
                              ? 'Enrolled lesson completion'
                              : 'Your learning journey starts here.'}
                          </Text>
                        </View>
                        <View style={{ flexDirection: 'row', gap: 8 }}>
                          <View style={[styles.statBox, { backgroundColor: pal.surface, borderColor: pal.border }]}>
                            <Text style={{ fontSize: 13.5, fontWeight: '800', color: pal.text }}>
                              {progress.completedLessonsCount}
                            </Text>
                            <Text style={{ fontSize: 9.5, color: pal.textSecondary }}>Lessons</Text>
                          </View>
                          <View style={[styles.statBox, { backgroundColor: pal.surface, borderColor: pal.border }]}>
                            <Text style={{ fontSize: 13.5, fontWeight: '800', color: pal.text }}>
                              {progress.completedQuizzesCount}
                            </Text>
                            <Text style={{ fontSize: 9.5, color: pal.textSecondary }}>Quizzes</Text>
                          </View>
                        </View>
                      </View>
                      <AnimatedWidgetProgressBar
                        percent={progress.overallLessonPct}
                        height={8}
                        trackColor={pal.track}
                        fillColor={pal.sage}
                      />
                      {(sizeClass === 'large' || sizeClass === 'expanded') &&
                        progress.subjectBreakdown.slice(0, sizeClass === 'expanded' ? 4 : 3).map((s) => {
                          const chip = getSubjectAccent(s.name, previewTheme);
                          return (
                            <View
                              key={s.subjectId}
                              style={[
                                styles.sessionRow,
                                { backgroundColor: pal.surface, borderColor: pal.border },
                              ]}
                            >
                              <View style={[styles.codeBadge, { backgroundColor: chip.bg }]}>
                                <Text style={{ fontSize: 9.5, fontWeight: '800', color: chip.fg }}>
                                  {chip.code}
                                </Text>
                              </View>
                              <Text numberOfLines={1} style={{ flex: 1, fontSize: 12, fontWeight: '600', color: pal.text }}>
                                {s.name}
                              </Text>
                              <Text style={{ fontSize: 11, fontWeight: '700', color: s.lessonPct > 0 ? pal.sage : pal.textMuted }}>
                                {s.completedLessons}/{s.totalLessons} · {s.lessonPct}%
                              </Text>
                            </View>
                          );
                        })}
                    </>
                  )}
                </AnimatedPressable>
              </View>
              <WidgetInstallCaption
                title="Your Progress"
                onPin={() => handlePinWidget('LearningProgress', 'Your Progress')}
                colors={colors}
              />
            </View>
          </View>

          {/* Honest Installation Guide */}
          <View style={[styles.guideBox, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={{ fontSize: 14, fontWeight: '800', color: colors.text }}>
              How to place & resize on Android
            </Text>
            <Text style={{ fontSize: 12.5, lineHeight: 19, color: colors.textSecondary, marginTop: 4 }}>
              1. Tap &ldquo;Pin to Home Screen&rdquo; beneath any widget above, or long-press an empty space on your Android Home Screen and select Widgets.{'\n'}
              2. Drag any widget onto your Home Screen, then long-press its border handles to resize between Small (2×2), Medium (4×2), Large (4×3), and Expanded (4×4).
            </Text>
          </View>
        </ScrollView>
      </SafeAreaView>
    </AppBackground>
  );
}

function WidgetInstallCaption({
  title,
  onPin,
  colors,
}: {
  title: string;
  onPin: () => void;
  colors: any;
}) {
  return (
    <View style={styles.captionRow}>
      <Text numberOfLines={1} style={{ fontSize: 12, fontWeight: '700', color: colors.textSecondary, flex: 1 }}>
        {title}
      </Text>
      <AnimatedPressable onPress={onPin} style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
        <Ionicons name="add-circle-outline" size={14} color={colors.coral} />
        <Text style={{ fontSize: 12, fontWeight: '800', color: colors.coral }}>Pin</Text>
      </AnimatedPressable>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { paddingHorizontal: 16, paddingBottom: 44, gap: 14 },
  topBar: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  heading: { fontSize: 21, fontWeight: '800' },
  sub: { fontSize: 12.5, lineHeight: 18, marginTop: 3 },
  themeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
  },
  sizeTabs: { flexDirection: 'row', gap: 7 },
  sizePill: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
  },
  gridWrap: { gap: 14 },
  gridWrapSmall: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  previewBlock: { gap: 6 },
  wCard: { borderRadius: 22, borderWidth: 1, padding: 14 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  eyebrow: { fontSize: 10, fontWeight: '800', letterSpacing: 0.6 },
  daySelector: { flexDirection: 'row', borderRadius: 10, padding: 3 },
  dayChip: { flex: 1, paddingVertical: 4, borderRadius: 7, alignItems: 'center' },
  innerSurface: { borderRadius: 12, borderWidth: 1, padding: 12 },
  sessionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  codeBadge: { borderRadius: 6, paddingHorizontal: 6, paddingVertical: 3 },
  weekRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  dayDot: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillBtn: { borderRadius: 999, paddingHorizontal: 14, paddingVertical: 7 },
  mollyTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    alignSelf: 'flex-start',
    borderRadius: 8,
    paddingHorizontal: 7,
    paddingVertical: 4,
  },
  statBox: {
    borderRadius: 9,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 5,
    alignItems: 'center',
  },
  captionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
  },
  guideBox: { borderRadius: 16, borderWidth: 1, padding: 14, marginTop: 4 },
});
