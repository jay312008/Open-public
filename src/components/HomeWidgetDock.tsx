/**
 * HomeWidgetDock — Customizable LearnyMol Widget System
 * ------------------------------------------------------------
 * Primary Widget (Always Pinned):
 *  - Today's Study Timetable: shows today's subjects & topics to read,
 *    with a clean pulsing Reanimated "STUDY NOW" animation when the
 *    current time reaches a scheduled study session.
 *
 * Selectable Widgets (Customizable by the student):
 *  - Molly Live Teacher & AI Chat Reminder
 *  - Daily XP Milestones Tracker (active time, 10m Molly, 5 quizzes, 2 topics)
 *  - Official Weekly Challenge Quiz Quick-Launch
 */
import React, { useEffect, useMemo, useState } from 'react';
import { Modal, StyleSheet, Switch, Text, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import { useTheme } from '@/theme/ThemeContext';
import { useApp } from '@/store/AppContext';
import type { TimetableSlot } from '@/types/models';
import {
  DailyActivityState,
  loadDailyActivity,
  loadOfficialQuizConfig,
  OfficialQuizConfig,
} from '@/services/challenge/OfficialChallengeService';

const WIDGET_PREFS_KEY = '@learnymol_widget_prefs_v1';

interface WidgetPrefs {
  liveTeacherReminder: boolean;
  dailyXpTracker: boolean;
  officialQuizCard: boolean;
}

const DEFAULT_PREFS: WidgetPrefs = {
  liveTeacherReminder: true,
  dailyXpTracker: true,
  officialQuizCard: false,
};

const DAY_MAP: TimetableSlot['day'][] = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** Parses "18:00 – 19:30" into [startMinutesFromMidnight, endMinutesFromMidnight]. */
function parseTimeWindow(range: string): [number, number] | null {
  const matches = [...String(range || '').matchAll(/(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/gi)];
  if (matches.length === 0) return null;
  const toMin = (m: RegExpMatchArray) => {
    let h = Number(m[1]) || 0;
    const min = Number(m[2]) || 0;
    const mer = (m[3] || '').toLowerCase();
    if (mer === 'pm' && h < 12) h += 12;
    if (mer === 'am' && h === 12) h = 0;
    return h * 60 + min;
  };
  const start = toMin(matches[0]);
  const end = matches[1] ? toMin(matches[1]) : start + 60;
  return [start, Math.max(start + 15, end)];
}

export function HomeWidgetDock() {
  const { colors } = useTheme();
  const router = useRouter();
  const { timetableSlots } = useApp();

  const [prefs, setPrefs] = useState<WidgetPrefs>(DEFAULT_PREFS);
  const [customizerOpen, setCustomizerOpen] = useState(false);
  const [nowMin, setNowMin] = useState(() => {
    const d = new Date();
    return d.getHours() * 60 + d.getMinutes();
  });
  const [daily, setDaily] = useState<DailyActivityState | null>(null);
  const [officialCfg, setOfficialCfg] = useState<OfficialQuizConfig | null>(null);

  useEffect(() => {
    AsyncStorage.getItem(WIDGET_PREFS_KEY)
      .then((raw) => {
        if (raw) setPrefs({ ...DEFAULT_PREFS, ...JSON.parse(raw) });
      })
      .catch(() => {});
    void loadDailyActivity().then(setDaily);
    void loadOfficialQuizConfig().then(setOfficialCfg);
  }, []);

  // Update clock every 30s so the "STUDY NOW" animation triggers automatically on time
  useEffect(() => {
    const t = setInterval(() => {
      const d = new Date();
      setNowMin(d.getHours() * 60 + d.getMinutes());
    }, 30_000);
    return () => clearInterval(t);
  }, []);

  const updatePref = (key: keyof WidgetPrefs, val: boolean) => {
    setPrefs((prev) => {
      const next = { ...prev, [key]: val };
      AsyncStorage.setItem(WIDGET_PREFS_KEY, JSON.stringify(next)).catch(() => {});
      return next;
    });
  };

  const todayKey = DAY_MAP[new Date().getDay()] ?? 'Mon';
  const todaySlots = useMemo(
    () => timetableSlots.filter((s) => s.day === todayKey),
    [timetableSlots, todayKey]
  );

  // Check if any of today's uncompleted sessions is active RIGHT NOW (or within 10 min)
  const activeStudySlot = useMemo(() => {
    for (const s of todaySlots) {
      if (s.completed) continue;
      const win = parseTimeWindow(s.timeRange);
      if (!win) continue;
      const [start, end] = win;
      if (nowMin >= start - 10 && nowMin <= end) return s;
    }
    return null;
  }, [todaySlots, nowMin]);

  // Clean pulsing animation when it's time to study
  const pulse = useSharedValue(1);
  useEffect(() => {
    if (!activeStudySlot) {
      pulse.value = withTiming(1, { duration: 200 });
      return;
    }
    pulse.value = withRepeat(
      withSequence(
        withTiming(1.035, { duration: 750, easing: Easing.inOut(Easing.sin) }),
        withTiming(1, { duration: 750, easing: Easing.inOut(Easing.sin) })
      ),
      -1,
      true
    );
  }, [activeStudySlot, pulse]);

  const studyPulseStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pulse.value }],
  }));

  return (
    <View style={styles.wrap}>
      {/* Widget Dock Header + Customize Button */}
      <View style={styles.headerRow}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Ionicons name="grid-outline" size={16} color={colors.coral} />
          <Text style={[styles.sectionTitle, { color: colors.text }]}>My Study Widgets</Text>
        </View>
        <AnimatedPressable
          onPress={() => setCustomizerOpen(true)}
          style={[styles.customizeBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
        >
          <Ionicons name="options-outline" size={13} color={colors.textSecondary} />
          <Text style={{ color: colors.textSecondary, fontSize: 11.5, fontWeight: '800' }}>Customize</Text>
        </AnimatedPressable>
      </View>

      {/* 1. PRIMARY PINNED WIDGET: TODAY'S STUDY TIMETABLE */}
      <Animated.View style={activeStudySlot ? studyPulseStyle : undefined}>
        <View
          style={[
            styles.card,
            {
              backgroundColor: colors.surface,
              borderColor: activeStudySlot ? colors.coral : colors.border,
              borderWidth: activeStudySlot ? 2 : 1,
            },
          ]}
        >
          <View style={styles.cardTop}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7, flex: 1 }}>
              <Ionicons
                name={activeStudySlot ? 'alarm' : 'calendar'}
                size={18}
                color={activeStudySlot ? colors.coral : colors.mintDark}
              />
              <Text style={[styles.cardTitle, { color: colors.text }]}>
                Today&apos;s Timetable ({todayKey})
              </Text>
            </View>
            {activeStudySlot ? (
              <View style={[styles.livePill, { backgroundColor: colors.coral }]}>
                <View style={styles.liveDot} />
                <Text style={styles.liveText}>STUDY NOW</Text>
              </View>
            ) : (
              <AnimatedPressable onPress={() => router.push('/timetable' as never)}>
                <Text style={{ color: colors.coral, fontSize: 12, fontWeight: '800' }}>Edit</Text>
              </AnimatedPressable>
            )}
          </View>

          {todaySlots.length === 0 ? (
            <AnimatedPressable
              onPress={() => router.push('/timetable' as never)}
              style={[styles.emptyBox, { backgroundColor: colors.surfaceMuted }]}
            >
              <Text style={{ color: colors.textSecondary, fontSize: 12.5, fontWeight: '600' }}>
                No sessions scheduled for {todayKey} yet. Tap to build your AI Study Timetable!
              </Text>
            </AnimatedPressable>
          ) : (
            <View style={{ gap: 7 }}>
              {todaySlots.slice(0, 3).map((slot) => {
                const isNow = activeStudySlot?.id === slot.id;
                return (
                  <AnimatedPressable
                    key={slot.id}
                    onPress={() => router.push('/timetable' as never)}
                    style={[
                      styles.slotRow,
                      {
                        backgroundColor: isNow ? colors.surfaceCoralSoft : colors.surfaceMuted,
                        borderColor: isNow ? colors.coral : 'transparent',
                        borderWidth: isNow ? 1 : 0,
                      },
                    ]}
                  >
                    <Ionicons
                      name={slot.completed ? 'checkmark-circle' : isNow ? 'play-circle' : 'time-outline'}
                      size={17}
                      color={slot.completed ? colors.mintDark : isNow ? colors.coral : colors.textSecondary}
                    />
                    <View style={{ flex: 1 }}>
                      <Text
                        style={{
                          color: colors.text,
                          fontSize: 13,
                          fontWeight: '800',
                          textDecorationLine: slot.completed ? 'line-through' : 'none',
                        }}
                        numberOfLines={1}
                      >
                        {slot.subjectName} — {slot.topic}
                      </Text>
                      <Text style={{ color: isNow ? colors.coral : colors.textMuted, fontSize: 11, fontWeight: '700' }}>
                        {slot.timeRange} {isNow ? '· Happening now!' : ''}
                      </Text>
                    </View>
                  </AnimatedPressable>
                );
              })}
            </View>
          )}
        </View>
      </Animated.View>

      {/* 2. SELECTABLE WIDGET: MOLLY LIVE TEACHER & AI CHAT REMINDER */}
      {prefs.liveTeacherReminder && (
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={styles.cardTop}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
              <Ionicons name="sparkles" size={17} color={colors.purple} />
              <Text style={[styles.cardTitle, { color: colors.text }]}>Learn with Molly Today</Text>
            </View>
          </View>
          <Text style={{ color: colors.textSecondary, fontSize: 12.5, lineHeight: 18 }}>
            Jump into the interactive Molly Live Board or chat with Molly for 10 minutes to earn +60 XP!
          </Text>
          <View style={styles.btnRow}>
            <AnimatedPressable
              onPress={() => router.push('/tools/live-teacher' as never)}
              style={[styles.widgetBtn, { backgroundColor: colors.coral, flex: 1 }]}
            >
              <Ionicons name="easel-outline" size={14} color="#FFFFFF" />
              <Text style={styles.widgetBtnText}>Live Teacher</Text>
            </AnimatedPressable>
            <AnimatedPressable
              onPress={() => router.push('/tools/ask-molly' as never)}
              style={[styles.widgetBtn, { backgroundColor: colors.purple, flex: 1 }]}
            >
              <Ionicons name="chatbubbles-outline" size={14} color="#FFFFFF" />
              <Text style={styles.widgetBtnText}>Ask Molly Chat</Text>
            </AnimatedPressable>
          </View>
        </View>
      )}

      {/* 3. SELECTABLE WIDGET: DAILY XP MILESTONES */}
      {prefs.dailyXpTracker && daily && (
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={styles.cardTop}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
              <Ionicons name="flame-outline" size={17} color={colors.mintDark} />
              <Text style={[styles.cardTitle, { color: colors.text }]}>Daily XP Milestones</Text>
            </View>
            <Text style={{ color: colors.mintDark, fontSize: 11.5, fontWeight: '800' }}>
              {daily.activeMinutes}m active
            </Text>
          </View>
          <View style={styles.milestoneRow}>
            <View style={[styles.miniStat, { backgroundColor: colors.surfaceMuted }]}>
              <Text style={{ color: colors.text, fontWeight: '900', fontSize: 14 }}>
                {Math.min(10, daily.mollyMinutes)}/10m
              </Text>
              <Text style={{ color: colors.textMuted, fontSize: 10.5, fontWeight: '700' }}>Molly Chat</Text>
            </View>
            <View style={[styles.miniStat, { backgroundColor: colors.surfaceMuted }]}>
              <Text style={{ color: colors.text, fontWeight: '900', fontSize: 14 }}>
                {Math.min(5, daily.quizzesToday)}/5
              </Text>
              <Text style={{ color: colors.textMuted, fontSize: 10.5, fontWeight: '700' }}>Quizzes</Text>
            </View>
            <View style={[styles.miniStat, { backgroundColor: colors.surfaceMuted }]}>
              <Text style={{ color: colors.text, fontWeight: '900', fontSize: 14 }}>
                {Math.min(2, daily.topicsReadToday)}/2
              </Text>
              <Text style={{ color: colors.textMuted, fontSize: 10.5, fontWeight: '700' }}>Topics Read</Text>
            </View>
          </View>
        </View>
      )}

      {/* 4. SELECTABLE WIDGET: OFFICIAL WEEKLY CHALLENGE */}
      {prefs.officialQuizCard && officialCfg && (
        <AnimatedPressable
          onPress={() => router.push('/tools/quiz-generator' as never)}
          style={[styles.card, { backgroundColor: colors.surfaceMint, borderColor: colors.mintDark }]}
        >
          <View style={styles.cardTop}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7, flex: 1 }}>
              <Ionicons name="ribbon" size={18} color={colors.mintDark} />
              <Text style={[styles.cardTitle, { color: colors.mintDark }]} numberOfLines={1}>
                {officialCfg.title}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color={colors.mintDark} />
          </View>
          <Text style={{ color: colors.textSecondary, fontSize: 12 }}>
            {officialCfg.weekLabel} · {officialCfg.durationMinutes}m MCQ + Essay · Top 20 win up to 500 free credits!
          </Text>
        </AnimatedPressable>
      )}

      {/* Widget Customizer Modal */}
      <Modal
        visible={customizerOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setCustomizerOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalSheet, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <View style={styles.cardTop}>
              <Text style={[styles.sectionTitle, { color: colors.text }]}>Customize Widgets</Text>
              <AnimatedPressable onPress={() => setCustomizerOpen(false)}>
                <Ionicons name="close" size={22} color={colors.text} />
              </AnimatedPressable>
            </View>

            <View style={[styles.prefRow, { borderColor: colors.borderSubtle }]}>
              <View style={{ flex: 1 }}>
                <Text style={{ color: colors.text, fontWeight: '800', fontSize: 14 }}>Today&apos;s Timetable</Text>
                <Text style={{ color: colors.textSecondary, fontSize: 12 }}>Primary widget (always pinned)</Text>
              </View>
              <Ionicons name="pin" size={18} color={colors.coral} />
            </View>

            {(
              [
                {
                  key: 'liveTeacherReminder' as const,
                  title: 'Molly Live Teacher & AI Chat',
                  sub: 'Quick reminders to learn with Live Board & Molly Chat',
                },
                {
                  key: 'dailyXpTracker' as const,
                  title: 'Daily XP Milestones',
                  sub: 'Track active time, 10m Molly chat, 5 quizzes & 2 topics',
                },
                {
                  key: 'officialQuizCard' as const,
                  title: 'Official Weekly Challenge',
                  sub: 'Quick launch into the weekly Top-20 credit quiz',
                },
              ] as const
            ).map((item) => (
              <View key={item.key} style={[styles.prefRow, { borderColor: colors.borderSubtle }]}>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: colors.text, fontWeight: '800', fontSize: 14 }}>{item.title}</Text>
                  <Text style={{ color: colors.textSecondary, fontSize: 12 }}>{item.sub}</Text>
                </View>
                <Switch
                  value={prefs[item.key]}
                  onValueChange={(v) => updatePref(item.key, v)}
                  trackColor={{ false: colors.surfaceMuted, true: colors.mintDark }}
                  thumbColor="#FFFFFF"
                />
              </View>
            ))}

            <AnimatedPressable
              onPress={() => setCustomizerOpen(false)}
              style={[styles.widgetBtn, { backgroundColor: colors.coral, paddingVertical: 12, marginTop: 6 }]}
            >
              <Text style={styles.widgetBtnText}>Done</Text>
            </AnimatedPressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 10 },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sectionTitle: { fontSize: 15.5, fontWeight: '900' },
  customizeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
  },
  card: { borderRadius: 20, borderWidth: 1, padding: 14, gap: 9 },
  cardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  cardTitle: { fontSize: 14.5, fontWeight: '900' },
  livePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 3.5,
    borderRadius: 999,
  },
  liveDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#FFFFFF' },
  liveText: { color: '#FFFFFF', fontSize: 10, fontWeight: '900', letterSpacing: 0.4 },
  emptyBox: { borderRadius: 12, padding: 11 },
  slotRow: { flexDirection: 'row', alignItems: 'center', gap: 9, padding: 10, borderRadius: 12 },
  btnRow: { flexDirection: 'row', gap: 8 },
  widgetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    paddingHorizontal: 12,
    borderRadius: 999,
  },
  widgetBtnText: { color: '#FFFFFF', fontSize: 12.5, fontWeight: '800' },
  milestoneRow: { flexDirection: 'row', gap: 8 },
  miniStat: { flex: 1, borderRadius: 12, paddingVertical: 9, alignItems: 'center', gap: 2 },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(15,23,42,0.45)', justifyContent: 'flex-end' },
  modalSheet: {
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    borderWidth: 1,
    padding: 20,
    gap: 12,
  },
  prefRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderTopWidth: 1,
    paddingTop: 12,
  },
});

export default HomeWidgetDock;
