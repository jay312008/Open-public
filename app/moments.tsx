import React, { useEffect, useState } from 'react';
import { ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { AppBackground } from '@/components/AppBackground';
import { BrandHeader } from '@/components/BrandHeader';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import { MollyCanvasMascot } from '@/studio-animations/MollyCanvasMascot';
import { MollyMomentModal } from '@/components/moments/MollyMomentModal';
import { useTheme } from '@/theme/ThemeContext';
import { useApp } from '@/store/AppContext';
import {
  ACHIEVEMENT_CATALOG,
  AnimationVariationId,
  getMonthKey,
  getNextStreakMilestone,
  loadMollyMoments,
  MollyAchievement,
  MollyMomentsState,
  pickAnimationForTier,
} from '@/services/moments/MollyMomentsService';

export default function MollyMomentsScreen() {
  const { colors } = useTheme();
  const { profile, completedLessonIds } = useApp();
  const [state, setState] = useState<MollyMomentsState | null>(null);
  const [previewAch, setPreviewAch] = useState<MollyAchievement | null>(null);
  const [previewAnim, setPreviewAnim] = useState<AnimationVariationId>('happy_jump');

  useEffect(() => {
    void loadMollyMoments().then(setState);
  }, []);

  const currentStreak = Math.max(state?.currentStreak ?? 0, profile.streakDays ?? 0);
  const longestStreak = Math.max(state?.longestStreak ?? 0, currentStreak);
  const totalDays = state?.totalLearningDays ?? (currentStreak > 0 ? currentStreak : 0);
  const nextMilestone = getNextStreakMilestone(currentStreak);
  const unlockedMap = state?.unlockedIds ?? {};
  const monthKey = getMonthKey();
  const monthLessons = state?.monthlyLessons?.[monthKey] ?? completedLessonIds.length;
  const monthBrainPlay = state?.monthlyBrainPlay?.[monthKey] ?? 0;

  const unlockedCount = Object.keys(unlockedMap).length;

  const handleShareRecap = async () => {
    const msg = [
      `My LearnyMol Monthly Recap (${monthKey})`,
      `Student: ${profile.displayName}`,
      `Current Streak: ${currentStreak} day(s) | Best Streak: ${longestStreak} day(s)`,
      `Total Learning Days: ${totalDays} | Lessons Completed: ${monthLessons}`,
      `Achievements Unlocked: ${unlockedCount}/${ACHIEVEMENT_CATALOG.length}`,
      `Join LearnyMol: https://learny-nu.vercel.app`,
    ].join('\n');
    try {
      await Share.share({ message: msg });
    } catch {
      // cancelled
    }
  };

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe} edges={['top']}>
        <BrandHeader showBack title="Molly Moments" />

        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          {/* Hero Streak Card */}
          <View style={[styles.heroCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <MollyCanvasMascot character="molly" size={112} state={currentStreak > 0 ? 'happy' : 'wave'} />
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={[styles.heroLabel, { color: colors.coral }]}>DAILY LEARNING STREAK</Text>
              <Text style={[styles.heroStreak, { color: colors.text }]}>
                {currentStreak} {currentStreak === 1 ? 'Day' : 'Days'}
              </Text>
              <Text style={[styles.heroSub, { color: colors.textSecondary }]}>
                Next milestone: {nextMilestone} days · Best: {longestStreak} days
              </Text>
            </View>
          </View>

          {/* Monthly Learning Recap */}
          <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <View style={styles.rowBetween}>
              <Text style={[styles.sectionTitle, { color: colors.text }]}>Monthly Recap ({monthKey})</Text>
              <AnimatedPressable
                onPress={handleShareRecap}
                style={[styles.sharePill, { backgroundColor: colors.surfaceCoralSoft }]}
              >
                <Ionicons name="share-social-outline" size={14} color={colors.coral} />
                <Text style={{ color: colors.coral, fontSize: 12, fontWeight: '800' }}>Share</Text>
              </AnimatedPressable>
            </View>

            <View style={styles.statsGrid}>
              {[
                { label: 'Learning Days', val: String(totalDays) },
                { label: 'Lessons', val: String(monthLessons) },
                { label: 'BrainPlay', val: String(monthBrainPlay) },
                { label: 'Unlocked', val: `${unlockedCount}/${ACHIEVEMENT_CATALOG.length}` },
              ].map((s) => (
                <View
                  key={s.label}
                  style={[styles.statBox, { backgroundColor: colors.background, borderColor: colors.border }]}
                >
                  <Text style={[styles.statVal, { color: colors.text }]}>{s.val}</Text>
                  <Text style={[styles.statLbl, { color: colors.textMuted }]}>{s.label}</Text>
                </View>
              ))}
            </View>
          </View>

          {/* Personal Achievement Collection */}
          <Text style={[styles.collectionHeading, { color: colors.textMuted }]}>
            ACHIEVEMENT COLLECTION ({unlockedCount}/{ACHIEVEMENT_CATALOG.length})
          </Text>

          {ACHIEVEMENT_CATALOG.map((ach) => {
            const unlockedAt = unlockedMap[ach.id];
            const isUnlocked = Boolean(unlockedAt);
            return (
              <AnimatedPressable
                key={ach.id}
                onPress={() => {
                  setPreviewAnim(pickAnimationForTier(ach.tier, state?.lastAnimationId ?? null));
                  setPreviewAch(ach);
                }}
                style={[
                  styles.achRow,
                  {
                    backgroundColor: colors.surface,
                    borderColor: isUnlocked ? colors.coral : colors.border,
                    opacity: isUnlocked ? 1 : 0.65,
                  },
                ]}
              >
                <View
                  style={[
                    styles.achIcon,
                    { backgroundColor: isUnlocked ? colors.surfaceCoralSoft : colors.surfaceMuted },
                  ]}
                >
                  <Ionicons
                    name={ach.icon as never}
                    size={20}
                    color={isUnlocked ? colors.coral : colors.textMuted}
                  />
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={[styles.achTitle, { color: colors.text }]}>{ach.title}</Text>
                  <Text style={[styles.achSub, { color: colors.textSecondary }]}>{ach.subtitle}</Text>
                  <Text style={{ color: colors.textMuted, fontSize: 10.5, fontWeight: '700' }}>
                    {ach.category} · Tier {ach.tier} {isUnlocked ? '· Unlocked' : '· Locked'}
                  </Text>
                </View>
                <Ionicons
                  name={isUnlocked ? 'play-circle' : 'lock-closed-outline'}
                  size={22}
                  color={isUnlocked ? colors.coral : colors.textMuted}
                />
              </AnimatedPressable>
            );
          })}
        </ScrollView>

        <MollyMomentModal
          visible={previewAch !== null}
          achievement={previewAch}
          animationId={previewAnim}
          studentName={profile.displayName}
          currentStreak={currentStreak}
          longestStreak={longestStreak}
          onClose={() => setPreviewAch(null)}
        />
      </SafeAreaView>
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { paddingHorizontal: 16, paddingBottom: 40, gap: 12 },
  heroCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 22,
    padding: 14,
    gap: 12,
  },
  heroLabel: { fontSize: 11, fontWeight: '900', letterSpacing: 0.6 },
  heroStreak: { fontSize: 28, fontWeight: '900' },
  heroSub: { fontSize: 12.5, lineHeight: 17 },
  card: { borderWidth: 1, borderRadius: 20, padding: 14, gap: 12 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sectionTitle: { fontSize: 15, fontWeight: '800' },
  sharePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
  statsGrid: { flexDirection: 'row', gap: 8 },
  statBox: { flex: 1, borderWidth: 1, borderRadius: 12, paddingVertical: 10, alignItems: 'center' },
  statVal: { fontSize: 15, fontWeight: '900' },
  statLbl: { fontSize: 10.5, fontWeight: '700', marginTop: 2 },
  collectionHeading: { fontSize: 11.5, fontWeight: '800', letterSpacing: 0.5, marginTop: 4 },
  achRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 16,
    padding: 12,
    gap: 12,
  },
  achIcon: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  achTitle: { fontSize: 14, fontWeight: '800' },
  achSub: { fontSize: 12, lineHeight: 16 },
});
