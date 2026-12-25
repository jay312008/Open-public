import React, { useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  Modal,
  Platform,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/theme/ThemeContext';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import {
  AnimationVariationId,
  MollyAchievement,
} from '@/services/moments/MollyMomentsService';

interface MollyMomentModalProps {
  visible: boolean;
  achievement: MollyAchievement | null;
  animationId: AnimationVariationId;
  studentName: string;
  currentStreak: number;
  longestStreak: number;
  isComeback?: boolean;
  onClose: () => void;
}

const TIER_LABELS: Record<number, string> = {
  1: 'MOLLY MOMENT',
  2: 'PROGRESS MILESTONE',
  3: 'MAJOR MILESTONE',
  4: 'EXCEPTIONAL ACHIEVEMENT',
  5: 'RARE LEGENDARY MILESTONE',
};

const SPRINKLE_COLORS = ['#FF6B4A', '#58C45B', '#F5B82E', '#8B5CF6', '#3B82F6', '#EC4899'];
const SPRINKLES = Array.from({ length: 18 }, (_, i) => ({
  id: i,
  leftPct: ((i * 19 + 7) % 92) + 4,
  size: i % 3 === 0 ? 8 : 6,
  color: SPRINKLE_COLORS[i % SPRINKLE_COLORS.length],
  delay: (i % 6) * 140,
}));

export function MollyMomentModal({
  visible,
  achievement,
  studentName,
  currentStreak,
  longestStreak,
  isComeback,
  onClose,
}: MollyMomentModalProps) {
  const { colors } = useTheme();
  const [reduceMotion, setReduceMotion] = useState(false);
  const scaleAnim = useRef(new Animated.Value(0.88)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;
  const sprinkleAnims = useRef(SPRINKLES.map(() => new Animated.Value(0))).current;

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled()
      .then((v) => setReduceMotion(Boolean(v)))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!visible) return;
    if (Platform.OS !== 'web') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    }
    if (reduceMotion) {
      scaleAnim.setValue(1);
      opacityAnim.setValue(1);
      return;
    }
    scaleAnim.setValue(0.88);
    opacityAnim.setValue(0);
    Animated.parallel([
      Animated.spring(scaleAnim, { toValue: 1, friction: 6, tension: 110, useNativeDriver: true }),
      Animated.timing(opacityAnim, { toValue: 1, duration: 220, useNativeDriver: true }),
    ]).start();

    const loops = sprinkleAnims.map((anim, i) => {
      anim.setValue(0);
      return Animated.loop(
        Animated.sequence([
          Animated.delay(SPRINKLES[i].delay),
          Animated.timing(anim, {
            toValue: 1,
            duration: 1500 + (i % 4) * 250,
            easing: Easing.linear,
            useNativeDriver: true,
          }),
          Animated.timing(anim, { toValue: 0, duration: 0, useNativeDriver: true }),
        ])
      );
    });
    loops.forEach((l) => l.start());
    return () => loops.forEach((l) => l.stop());
  }, [visible, reduceMotion]);

  if (!achievement) return null;

  const tier = achievement.tier;
  const accent =
    tier >= 5
      ? colors.gold
      : tier === 4
        ? colors.purple
        : tier === 3
          ? colors.coral
          : tier === 2
            ? colors.mintDark
            : colors.coral;

  const handleShare = async () => {
    const text = [
      `Molly Moment on LearnyMol!`,
      `${studentName} unlocked: ${achievement.title}`,
      `${achievement.subtitle}`,
      `Current Streak: ${currentStreak} day(s) · Longest Streak: ${longestStreak} day(s)`,
      `Study smarter for Cameroon GCE O-Level & A-Level: https://learny-nu.vercel.app`,
    ].join('\n');
    try {
      await Share.share({ message: text });
    } catch {
      // user cancelled
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Animated.View
          style={[
            styles.card,
            {
              backgroundColor: colors.surface,
              borderColor: accent,
              opacity: opacityAnim,
              transform: [{ scale: scaleAnim }],
            },
          ]}
        >
          {/* Sprinkles-only celebration layer */}
          {!reduceMotion && (
            <View pointerEvents="none" style={StyleSheet.absoluteFill}>
              {SPRINKLES.map((s, idx) => {
                const translateY = sprinkleAnims[idx].interpolate({
                  inputRange: [0, 1],
                  outputRange: [-12, 260],
                });
                const opacity = sprinkleAnims[idx].interpolate({
                  inputRange: [0, 0.15, 0.85, 1],
                  outputRange: [0, 1, 1, 0],
                });
                const rotate = sprinkleAnims[idx].interpolate({
                  inputRange: [0, 1],
                  outputRange: ['0deg', '360deg'],
                });
                return (
                  <Animated.View
                    key={s.id}
                    style={{
                      position: 'absolute',
                      left: `${s.leftPct}%`,
                      top: 0,
                      width: s.size,
                      height: s.size,
                      borderRadius: idx % 2 === 0 ? s.size / 2 : 2,
                      backgroundColor: s.color,
                      opacity,
                      transform: [{ translateY }, { rotate }],
                    }}
                  />
                );
              })}
            </View>
          )}

          <View style={[styles.tierPill, { backgroundColor: `${accent}18` }]}>
            <Ionicons name="sparkles" size={14} color={accent} />
            <Text style={[styles.tierText, { color: accent }]}>{TIER_LABELS[tier]}</Text>
          </View>

          <Text style={[styles.title, { color: colors.text }]}>{achievement.title}</Text>
          <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
            {isComeback
              ? `Hey ${studentName}, you're back! Ready to make some progress together?`
              : achievement.subtitle}
          </Text>

          <View style={[styles.statsRow, { backgroundColor: colors.background, borderColor: colors.border }]}>
            <View style={styles.statCell}>
              <Text style={[styles.statVal, { color: colors.coral }]}>{currentStreak}</Text>
              <Text style={[styles.statLbl, { color: colors.textMuted }]}>Current Streak</Text>
            </View>
            <View style={[styles.divider, { backgroundColor: colors.border }]} />
            <View style={styles.statCell}>
              <Text style={[styles.statVal, { color: colors.text }]}>{longestStreak}</Text>
              <Text style={[styles.statLbl, { color: colors.textMuted }]}>Best Streak</Text>
            </View>
          </View>

          <View style={styles.actions}>
            <AnimatedPressable
              onPress={onClose}
              style={[styles.primaryBtn, { backgroundColor: colors.coral }]}
            >
              <Text style={styles.primaryText}>Continue Learning</Text>
            </AnimatedPressable>
            <AnimatedPressable
              onPress={handleShare}
              style={[styles.shareBtn, { borderColor: colors.border, backgroundColor: colors.background }]}
            >
              <Ionicons name="share-social-outline" size={17} color={colors.text} />
              <Text style={[styles.shareText, { color: colors.text }]}>Share</Text>
            </AnimatedPressable>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.62)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  card: {
    width: '100%',
    maxWidth: 380,
    borderRadius: 28,
    borderWidth: 2,
    padding: 24,
    alignItems: 'center',
    gap: 14,
    overflow: 'hidden',
  },
  tierPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
  },
  tierText: { fontSize: 11, fontWeight: '900', letterSpacing: 0.6 },
  title: { fontSize: 22, fontWeight: '900', textAlign: 'center', marginTop: 4 },
  subtitle: { fontSize: 13.5, lineHeight: 19, textAlign: 'center' },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    borderWidth: 1,
    borderRadius: 16,
    paddingVertical: 10,
    marginTop: 4,
  },
  statCell: { flex: 1, alignItems: 'center' },
  statVal: { fontSize: 18, fontWeight: '900' },
  statLbl: { fontSize: 11, fontWeight: '700', marginTop: 2 },
  divider: { width: 1, height: 28 },
  actions: { flexDirection: 'row', gap: 10, width: '100%', marginTop: 6 },
  primaryBtn: {
    flex: 1,
    borderRadius: 14,
    paddingVertical: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryText: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },
  shareBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 13,
  },
  shareText: { fontSize: 13.5, fontWeight: '700' },
});
