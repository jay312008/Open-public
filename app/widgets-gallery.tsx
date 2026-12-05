/**
 * Native Android Widget Gallery & Setup Guide
 * ------------------------------------------------------------
 * Introduces all 6 native Android Home Screen Widgets with
 * Compact / Medium / Large size previews, Study Timetable preselected
 * as the Primary widget, and honest Android widget pinning instructions.
 */
import React, { useState } from 'react';
import { Alert, Image, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { AppBackground } from '@/components/AppBackground';
import { BrandHeader } from '@/components/BrandHeader';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import { useTheme } from '@/theme/ThemeContext';
import { useApp } from '@/store/AppContext';
import { MOLLY_WIDGET_POSES, WIDGET_COLORS } from '@/widgets/widgetTheme';

type PreviewSize = 'Compact' | 'Medium' | 'Large';

interface WidgetMeta {
  id: string;
  title: string;
  desc: string;
  recommendedSize: PreviewSize;
  primary?: boolean;
  accent: string;
  bg: string;
  pose: number;
}

const WIDGET_CATALOG: WidgetMeta[] = [
  {
    id: 'StudyTimetable',
    title: 'My Study Plan (Timetable)',
    desc: "Primary widget: 7-day weekly planner showing today's subjects, topics & live STUDY NOW highlights.",
    recommendedSize: 'Large',
    primary: true,
    accent: WIDGET_COLORS.coral,
    bg: WIDGET_COLORS.bgCream,
    pose: MOLLY_WIDGET_POSES.studying,
  },
  {
    id: 'StudyStreak',
    title: 'Study Streak',
    desc: 'Warm streak counter with 7-day M-T-W-T-F-S-S activity rings and Molly celebrations.',
    recommendedSize: 'Medium',
    accent: WIDGET_COLORS.amber,
    bg: WIDGET_COLORS.bgWarm,
    pose: MOLLY_WIDGET_POSES.celebrating,
  },
  {
    id: 'ExamCountdown',
    title: 'Exam Countdown',
    desc: 'Stage-aware countdown to your saved exam date with real revision progress.',
    recommendedSize: 'Medium',
    accent: WIDGET_COLORS.blue,
    bg: WIDGET_COLORS.bgSky,
    pose: MOLLY_WIDGET_POSES.encouraging,
  },
  {
    id: 'MollyReminder',
    title: 'Learn with Molly',
    desc: '1-tap Home Screen shortcuts to Ask Molly AI and Molly Live Teaching.',
    recommendedSize: 'Medium',
    accent: WIDGET_COLORS.purple,
    bg: WIDGET_COLORS.bgPurple,
    pose: MOLLY_WIDGET_POSES.happy,
  },
  {
    id: 'DailyChallenge',
    title: 'Daily Challenge',
    desc: 'Daily subject challenge card to test exam readiness without spoiling answers.',
    recommendedSize: 'Medium',
    accent: WIDGET_COLORS.mint,
    bg: WIDGET_COLORS.bgMint,
    pose: MOLLY_WIDGET_POSES.thinking,
  },
  {
    id: 'LearningProgress',
    title: 'Learning Progress',
    desc: 'Topic completion counts and revision alerts across your active subjects.',
    recommendedSize: 'Medium',
    accent: WIDGET_COLORS.purple,
    bg: WIDGET_COLORS.surface,
    pose: MOLLY_WIDGET_POSES.studying,
  },
];

export default function WidgetsGalleryScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const { profile, timetableSlots } = useApp();

  const [sizeMode, setSizeMode] = useState<PreviewSize>('Large');
  const [selected, setSelected] = useState<string[]>(['StudyTimetable', 'StudyStreak', 'MollyReminder']);

  const toggleWidget = (id: string) => {
    if (id === 'StudyTimetable') return; // Primary widget stays preselected
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleAddSelected = () => {
    const names = WIDGET_CATALOG.filter((w) => selected.includes(w.id))
      .map((w) => `• ${w.title}`)
      .join('\n');

    if (Platform.OS === 'web') {
      Alert.alert(
        'Android Home Screen Widgets',
        `Install the LearnyMol Android APK, then long-press your phone's Home Screen → Widgets → LearnyMol to place:\n\n${names}`
      );
      return;
    }

    Alert.alert(
      'Place Widgets on Your Home Screen',
      `Your ${selected.length} selected LearnyMol widget(s) are ready in Android's Widget Picker:\n\n${names}\n\nTo pin them:\n1. Go to your phone's Home Screen\n2. Long-press an empty space → tap Widgets\n3. Scroll to LearnyMol and drag your widgets onto your Home Screen!`,
      [{ text: 'Got It', onPress: () => router.back() }]
    );
  };

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe} edges={['top']}>
        <BrandHeader showBack title="Home Screen Widgets" />
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          {/* Hero Header */}
          <View style={styles.hero}>
            <Text style={[styles.heading, { color: colors.text }]}>Learning goes wherever you go.</Text>
            <Text style={[styles.sub, { color: colors.textSecondary }]}>
              Add LearnyMol native widgets to your Android Home Screen and stay connected to your study plan.
            </Text>
          </View>

          {/* Size Preview Selector */}
          <View style={styles.sizeRow}>
            {(['Compact', 'Medium', 'Large'] as const).map((sz) => {
              const active = sizeMode === sz;
              return (
                <AnimatedPressable
                  key={sz}
                  onPress={() => setSizeMode(sz)}
                  style={[
                    styles.sizePill,
                    {
                      backgroundColor: active ? colors.coral : colors.surface,
                      borderColor: active ? colors.coral : colors.border,
                    },
                  ]}
                >
                  <Text style={{ color: active ? '#FFFFFF' : colors.text, fontWeight: '800', fontSize: 12.5 }}>
                    {sz}
                  </Text>
                </AnimatedPressable>
              );
            })}
          </View>

          {/* Live Widget Cards */}
          {WIDGET_CATALOG.map((w) => {
            const isPicked = selected.includes(w.id);
            return (
              <AnimatedPressable
                key={w.id}
                onPress={() => toggleWidget(w.id)}
                style={[
                  styles.widgetCard,
                  {
                    backgroundColor: w.bg,
                    borderColor: isPicked ? w.accent : colors.border,
                    borderWidth: isPicked ? 2 : 1,
                  },
                ]}
              >
                <View style={styles.cardTop}>
                  <View style={{ flex: 1 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                      <Text style={{ color: w.accent, fontSize: 11, fontWeight: '900' }}>
                        {w.primary ? 'PRIMARY · RECOMMENDED' : `RECOMMENDED: ${w.recommendedSize.toUpperCase()}`}
                      </Text>
                    </View>
                    <Text style={{ color: '#0F172A', fontSize: 16, fontWeight: '900', marginTop: 2 }}>{w.title}</Text>
                  </View>
                  <Image source={w.pose} style={{ width: 44, height: 44 }} resizeMode="contain" />
                </View>

                <Text style={{ color: '#475569', fontSize: 12.5, lineHeight: 18 }}>{w.desc}</Text>

                {/* Size-aware Mini Preview Strip */}
                {w.id === 'StudyTimetable' && sizeMode === 'Large' && (
                  <View style={styles.dayStrip}>
                    {['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'].map((d, i) => (
                      <View
                        key={d}
                        style={[
                          styles.dayPill,
                          { backgroundColor: i === 0 ? WIDGET_COLORS.coral : '#F1F5F9' },
                        ]}
                      >
                        <Text style={{ color: i === 0 ? '#FFFFFF' : '#475569', fontSize: 9.5, fontWeight: '900' }}>
                          {d}
                        </Text>
                      </View>
                    ))}
                  </View>
                )}

                {w.id === 'StudyTimetable' && (
                  <View style={styles.previewSlot}>
                    <Text style={{ color: '#0F172A', fontSize: 12, fontWeight: '800' }}>
                      {timetableSlots[0]
                        ? `${timetableSlots[0].subjectName}: ${timetableSlots[0].topic}`
                        : 'Mathematics: Matrices & Determinants'}
                    </Text>
                    <Text style={{ color: WIDGET_COLORS.coral, fontSize: 11, fontWeight: '800' }}>
                      {timetableSlots[0]?.timeRange || '18:00 – 19:30'}
                    </Text>
                  </View>
                )}

                {w.id === 'StudyStreak' && (
                  <Text style={{ color: WIDGET_COLORS.amber, fontSize: 13, fontWeight: '900' }}>
                    {profile.streakDays} DAYS · M T W T F S S
                  </Text>
                )}

                <View style={styles.selectRow}>
                  <Ionicons
                    name={isPicked ? 'checkbox' : 'square-outline'}
                    size={20}
                    color={isPicked ? w.accent : '#94A3B8'}
                  />
                  <Text style={{ color: isPicked ? w.accent : '#64748B', fontSize: 12.5, fontWeight: '800' }}>
                    {w.primary ? 'Always Included (Primary)' : isPicked ? 'Selected' : 'Tap to Select'}
                  </Text>
                </View>
              </AnimatedPressable>
            );
          })}

          {/* Primary Action Buttons */}
          <AnimatedPressable onPress={handleAddSelected} style={[styles.cta, { backgroundColor: colors.coral }]}>
            <Ionicons name="add-circle-outline" size={18} color="#FFFFFF" />
            <Text style={styles.ctaText}>Add Selected Widgets ({selected.length})</Text>
          </AnimatedPressable>

          <AnimatedPressable onPress={() => router.back()} style={styles.skipBtn}>
            <Text style={{ color: colors.textSecondary, fontWeight: '800', fontSize: 13.5 }}>
              Skip for now · Customize later in Settings
            </Text>
          </AnimatedPressable>
        </ScrollView>
      </SafeAreaView>
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { paddingHorizontal: 18, paddingBottom: 44, gap: 12 },
  hero: { gap: 4, marginBottom: 4 },
  heading: { fontSize: 22, fontWeight: '900' },
  sub: { fontSize: 13.5, lineHeight: 20 },
  sizeRow: { flexDirection: 'row', gap: 8 },
  sizePill: { flex: 1, paddingVertical: 9, borderRadius: 999, borderWidth: 1, alignItems: 'center' },
  widgetCard: { borderRadius: 22, padding: 15, gap: 9 },
  cardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  dayStrip: { flexDirection: 'row', justifyContent: 'space-between', gap: 4 },
  dayPill: { flex: 1, paddingVertical: 5, borderRadius: 8, alignItems: 'center' },
  previewSlot: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 8,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  selectRow: { flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 2 },
  cta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 15,
    borderRadius: 999,
    marginTop: 6,
  },
  ctaText: { color: '#FFFFFF', fontSize: 15, fontWeight: '900' },
  skipBtn: { alignItems: 'center', paddingVertical: 10 },
});
