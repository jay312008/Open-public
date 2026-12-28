import React, { useEffect, useState } from 'react';
import {
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { AppBackground } from '@/components/AppBackground';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import { AnimatedProgressBar, SoftSpringCard } from '@/components/motion/MotionPrimitives';
import { useTheme } from '@/theme/ThemeContext';
import { ACADEMY_TRACKS, AcademyModule, AcademyTrack } from '@/data/academyCatalog';
import { YouTubeVideoSection } from '@/components/YouTubeVideoSection';

const ACADEMY_PROGRESS_KEY = 'learnymol_academy_completed_v1';
type CourseDetailTab = 'Information' | 'Content' | 'Project';

export default function CareerAcademyScreen() {
  const { colors, isDark } = useTheme();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isWide = width >= 820;

  const [selectedTrackId, setSelectedTrackId] = useState<string>(ACADEMY_TRACKS[0].id);
  const [selectedModuleId, setSelectedModuleId] = useState<string>(ACADEMY_TRACKS[0].modules[0].id);
  const [completedIds, setCompletedIds] = useState<string[]>([]);
  const [workspaceCode, setWorkspaceCode] = useState<string>('');
  const [detailTab, setDetailTab] = useState<CourseDetailTab>('Information');
  const [trackPickerOpen, setTrackPickerOpen] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(ACADEMY_PROGRESS_KEY)
      .then((raw) => {
        if (raw) setCompletedIds(JSON.parse(raw));
      })
      .catch(() => {});
  }, []);

  const activeTrack: AcademyTrack =
    ACADEMY_TRACKS.find((t) => t.id === selectedTrackId) ?? ACADEMY_TRACKS[0];
  const activeModuleIndex = Math.max(
    0,
    activeTrack.modules.findIndex((m) => m.id === selectedModuleId)
  );
  const activeModule: AcademyModule = activeTrack.modules[activeModuleIndex] ?? activeTrack.modules[0];

  useEffect(() => {
    setWorkspaceCode(activeModule.starterCode ?? '');
  }, [activeModule.id]);

  const isUnlocked = (modIndex: number) => {
    if (modIndex === 0) return true;
    const prevMod = activeTrack.modules[modIndex - 1];
    return completedIds.includes(prevMod.id);
  };

  const toggleModuleDone = (modId: string) => {
    const next = completedIds.includes(modId)
      ? completedIds.filter((id) => id !== modId)
      : [...completedIds, modId];
    setCompletedIds(next);
    AsyncStorage.setItem(ACADEMY_PROGRESS_KEY, JSON.stringify(next)).catch(() => {});
  };

  const trackDoneCount = activeTrack.modules.filter((m) => completedIds.includes(m.id)).length;
  const trackPct = Math.round((trackDoneCount / activeTrack.modules.length) * 100);
  const isCurrentDone = completedIds.includes(activeModule.id);

  const handleAskMolly = () => {
    router.push({
      pathname: '/tools/ask-molly',
      params: {
        subject: activeTrack.title,
        topic: `${activeModule.stage}: ${activeModule.title}`,
        initialQuestion: `I am studying "${activeModule.title}" (${activeModule.stage}) in ${activeTrack.title}. Explain the core concept clearly and help me with this practical task: ${activeModule.projectTask}`,
      },
    } as never);
  };

  const handleGoToNextOrComplete = () => {
    if (!isCurrentDone) {
      toggleModuleDone(activeModule.id);
    }
    const nextMod = activeTrack.modules[activeModuleIndex + 1];
    if (nextMod) {
      setSelectedModuleId(nextMod.id);
      setDetailTab('Content');
    }
  };

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe} edges={['top']}>
        {/* Sleek Top Bar matching Course Player Mockup */}
        <View style={[styles.topBar, { borderBottomColor: colors.border }]}>
          <AnimatedPressable onPress={() => router.back()} style={styles.backBtn}>
            <Ionicons name="chevron-back" size={20} color={colors.coral} />
            <Text style={{ color: colors.coral, fontSize: 14, fontWeight: '800' }}>Back</Text>
          </AnimatedPressable>
          <AnimatedPressable
            onPress={() => setTrackPickerOpen(true)}
            style={[styles.trackSwitchPill, { backgroundColor: colors.surface, borderColor: colors.border }]}
          >
            <Ionicons name="layers-outline" size={14} color={colors.mintDark} />
            <Text style={{ color: colors.text, fontSize: 12.5, fontWeight: '800' }} numberOfLines={1}>
              {activeTrack.title}
            </Text>
            <Ionicons name="chevron-down" size={14} color={colors.textSecondary} />
          </AnimatedPressable>
        </View>

        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          {/* 1. Video Player Hero Area (matching mockup top video section) */}
          <SoftSpringCard
            style={[
              styles.videoHeroCard,
              {
                backgroundColor: isDark ? '#161B22' : colors.surface,
                borderColor: colors.border,
              },
            ]}
          >
            <YouTubeVideoSection
              subject={activeTrack.title}
              topic={activeModule.title}
              mode="lesson"
              layout="horizontal"
            />

            <View style={styles.courseHeaderBlock}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.courseTitle, { color: colors.text }]}>
                  {activeTrack.title} — {activeModule.title}
                </Text>
                <Text style={{ color: colors.textSecondary, fontSize: 12, marginTop: 3 }}>
                  By Learnly Practical Skills Academy · {activeModule.stage}
                </Text>
              </View>
              <View style={[styles.categoryBadge, { backgroundColor: `${activeTrack.accentColor}22` }]}>
                <Text style={{ color: activeTrack.accentColor, fontSize: 11, fontWeight: '900' }}>
                  {activeTrack.category}
                </Text>
              </View>
            </View>
            <AnimatedProgressBar
              percent={trackPct}
              color={colors.coral}
              trackColor={colors.surfaceMuted}
              height={6}
            />
          </SoftSpringCard>

          {/* 2. Segmented 3-Tab Bar: Information | Content | Project */}
          <View
            style={[
              styles.segmentedBar,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            {(['Information', 'Content', 'Project'] as const).map((t) => {
              const active = detailTab === t;
              return (
                <AnimatedPressable
                  key={t}
                  onPress={() => setDetailTab(t)}
                  style={[
                    styles.segmentBtn,
                    active && { backgroundColor: colors.coral },
                  ]}
                >
                  <Text
                    style={{
                      color: active ? '#FFFFFF' : colors.textSecondary,
                      fontSize: 13,
                      fontWeight: '800',
                    }}
                  >
                    {t}
                  </Text>
                </AnimatedPressable>
              );
            })}
          </View>

          {/* 3. Tab Body */}
          {detailTab === 'Information' && (
            <View style={[styles.infoCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Text style={{ color: colors.text, fontSize: 15, fontWeight: '900' }}>
                Course Information
              </Text>
              <Text style={{ color: colors.textSecondary, fontSize: 13, lineHeight: 19 }}>
                {activeModule.summary}
              </Text>

              {/* 2-Column Metadata Grid matching mockup */}
              <View style={styles.metaGrid}>
                <View style={[styles.metaItem, { backgroundColor: colors.surfaceMuted }]}>
                  <Ionicons name="book-outline" size={16} color={colors.mintDark} />
                  <Text style={{ color: colors.text, fontSize: 12, fontWeight: '800' }}>
                    {activeTrack.modules.length} Structured Stages
                  </Text>
                </View>
                <View style={[styles.metaItem, { backgroundColor: colors.surfaceMuted }]}>
                  <Ionicons name="checkmark-done-outline" size={16} color={colors.coral} />
                  <Text style={{ color: colors.text, fontSize: 12, fontWeight: '800' }}>
                    {trackDoneCount}/{activeTrack.modules.length} Done ({trackPct}%)
                  </Text>
                </View>
                <View style={[styles.metaItem, { backgroundColor: colors.surfaceMuted }]}>
                  <Ionicons name="trending-up-outline" size={16} color={colors.mintDark} />
                  <Text style={{ color: colors.text, fontSize: 12, fontWeight: '800' }}>
                    Beginner to Practical
                  </Text>
                </View>
                <View style={[styles.metaItem, { backgroundColor: colors.surfaceMuted }]}>
                  <Ionicons name="ribbon-outline" size={16} color={colors.coral} />
                  <Text style={{ color: colors.text, fontSize: 12, fontWeight: '800' }}>
                    Portfolio Project
                  </Text>
                </View>
              </View>
            </View>
          )}

          {detailTab === 'Content' && (
            <View style={[styles.infoCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Text style={{ color: colors.text, fontSize: 15, fontWeight: '900' }}>
                Structured Learning Path
              </Text>
              {activeTrack.modules.map((mod, idx) => {
                const unlocked = isUnlocked(idx);
                const done = completedIds.includes(mod.id);
                const selected = mod.id === activeModule.id;
                return (
                  <AnimatedPressable
                    key={mod.id}
                    onPress={() => {
                      if (unlocked) setSelectedModuleId(mod.id);
                    }}
                    style={[
                      styles.lessonRow,
                      {
                        backgroundColor: selected ? colors.surfaceMint : colors.surfaceMuted,
                        borderColor: selected ? colors.mintDark : colors.border,
                        opacity: unlocked ? 1 : 0.55,
                      },
                    ]}
                  >
                    <Ionicons
                      name={done ? 'checkmark-circle' : unlocked ? 'play-circle-outline' : 'lock-closed-outline'}
                      size={20}
                      color={done ? colors.mintDark : selected ? colors.coral : colors.textSecondary}
                    />
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: colors.text, fontSize: 13.5, fontWeight: '800' }}>
                        {idx + 1}. {mod.title}
                      </Text>
                      <Text style={{ color: colors.textSecondary, fontSize: 11.5 }}>{mod.stage}</Text>
                    </View>
                  </AnimatedPressable>
                );
              })}
            </View>
          )}

          {detailTab === 'Project' && (
            <View style={[styles.infoCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Text style={{ color: colors.coral, fontSize: 13, fontWeight: '900' }}>
                Practical Project Task
              </Text>
              <Text style={{ color: colors.text, fontSize: 13.5, lineHeight: 20 }}>
                {activeModule.projectTask}
              </Text>

              {activeModule.starterCode !== undefined && (
                <View style={{ gap: 6, marginTop: 4 }}>
                  <Text style={{ color: colors.textSecondary, fontSize: 12, fontWeight: '800' }}>
                    {isWide ? 'PC Code Workspace' : 'Code Scratchpad'}
                  </Text>
                  <TextInput
                    multiline
                    value={workspaceCode}
                    onChangeText={setWorkspaceCode}
                    style={[
                      styles.codeInput,
                      { backgroundColor: colors.surfaceMuted, color: colors.text, borderColor: colors.border },
                    ]}
                    autoCapitalize="none"
                    autoCorrect={false}
                  />
                </View>
              )}
            </View>
          )}
        </ScrollView>

        {/* Bottom Sticky CTA Bar (matching mockup bottom CTA) */}
        <View style={[styles.bottomBar, { backgroundColor: colors.surface, borderTopColor: colors.border }]}>
          <AnimatedPressable
            onPress={handleAskMolly}
            style={[styles.mollyBtn, { backgroundColor: colors.surfaceMuted, borderColor: colors.border }]}
          >
            <Ionicons name="sparkles-outline" size={16} color={colors.coral} />
            <Text style={{ color: colors.text, fontSize: 13, fontWeight: '800' }}>Ask Molly</Text>
          </AnimatedPressable>

          <AnimatedPressable
            onPress={handleGoToNextOrComplete}
            style={[styles.ctaBtn, { backgroundColor: colors.coral }]}
          >
            <Text style={{ color: '#FFFFFF', fontSize: 14, fontWeight: '900' }}>
              {isCurrentDone ? 'Next Lesson' : 'Complete & Continue'}
            </Text>
            <Ionicons name="arrow-forward" size={16} color="#FFFFFF" />
          </AnimatedPressable>
        </View>

        {/* Track Picker Bottom Sheet */}
        <Modal
          visible={trackPickerOpen}
          transparent
          animationType="slide"
          onRequestClose={() => setTrackPickerOpen(false)}
        >
          <View style={styles.sheetBackdrop}>
            <View style={[styles.sheetCard, { backgroundColor: colors.surface }]}>
              <View style={styles.sheetHeader}>
                <Text style={{ color: colors.text, fontSize: 16, fontWeight: '900' }}>
                  Select Career Skill Track
                </Text>
                <TouchableOpacity onPress={() => setTrackPickerOpen(false)}>
                  <Ionicons name="close" size={22} color={colors.textSecondary} />
                </TouchableOpacity>
              </View>
              <ScrollView style={{ maxHeight: 380 }}>
                {ACADEMY_TRACKS.map((track) => {
                  const active = track.id === activeTrack.id;
                  return (
                    <AnimatedPressable
                      key={track.id}
                      onPress={() => {
                        setSelectedTrackId(track.id);
                        setSelectedModuleId(track.modules[0].id);
                        setTrackPickerOpen(false);
                      }}
                      style={[
                        styles.lessonRow,
                        {
                          marginBottom: 8,
                          backgroundColor: active ? colors.surfaceMint : colors.surfaceMuted,
                          borderColor: active ? colors.mintDark : colors.border,
                        },
                      ]}
                    >
                      <View style={{ flex: 1 }}>
                        <Text style={{ color: colors.text, fontSize: 14, fontWeight: '800' }}>
                          {track.title}
                        </Text>
                        <Text style={{ color: colors.textSecondary, fontSize: 12 }}>
                          {track.category} · {track.modules.length} stages
                        </Text>
                      </View>
                      {active && <Ionicons name="checkmark-circle" size={20} color={colors.mintDark} />}
                    </AnimatedPressable>
                  );
                })}
              </ScrollView>
            </View>
          </View>
        </Modal>
      </SafeAreaView>
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
    gap: 10,
  },
  backBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 4 },
  trackSwitchPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    maxWidth: '68%',
  },
  scroll: { padding: 14, gap: 14, paddingBottom: 28 },
  videoHeroCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 12,
    gap: 10,
  },
  courseHeaderBlock: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  courseTitle: { fontSize: 16, fontWeight: '900', lineHeight: 22 },
  categoryBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  segmentedBar: {
    flexDirection: 'row',
    borderRadius: 14,
    borderWidth: 1,
    padding: 4,
    gap: 4,
  },
  segmentBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 9,
    borderRadius: 10,
  },
  infoCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  metaGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  metaItem: {
    width: '48%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: 12,
  },
  lessonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  codeInput: {
    minHeight: 120,
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    fontFamily: 'monospace',
    fontSize: 12.5,
    textAlignVertical: 'top',
  },
  bottomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderTopWidth: 1,
  },
  mollyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1,
  },
  ctaBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    borderRadius: 14,
  },
  sheetBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  sheetCard: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 18,
    gap: 12,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
});
