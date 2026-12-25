import React, { useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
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
import { MollyCanvasMascot } from '@/studio-animations/MollyCanvasMascot';
import {
  AnimationVariationId,
  getAnimationMascotState,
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

export function MollyMomentModal({
  visible,
  achievement,
  animationId,
  studentName,
  currentStreak,
  longestStreak,
  isComeback,
  onClose,
}: MollyMomentModalProps) {
  const { colors } = useTheme();
  const [reduceMotion, setReduceMotion] = useState(false);
  const scaleAnim = useRef(new Animated.Value(0.85)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;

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
    scaleAnim.setValue(0.86);
    opacityAnim.setValue(0);
    Animated.parallel([
      Animated.spring(scaleAnim, { toValue: 1, friction: 6, tension: 110, useNativeDriver: true }),
      Animated.timing(opacityAnim, { toValue: 1, duration: 240, useNativeDriver: true }),
    ]).start();
  }, [visible, reduceMotion]);

  if (!achievement) return null;

  const tier = achievement.tier;
  const mascotState = getAnimationMascotState(animationId);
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
          <View style={[styles.tierPill, { backgroundColor: `${accent}18` }]}>
            <Ionicons name={tier >= 4 ? 'trophy' : 'sparkles'} size={14} color={accent} />
            <Text style={[styles.tierText, { color: accent }]}>{TIER_LABELS[tier]}</Text>
          </View>

          <View style={styles.mascotWrap}>
            <MollyCanvasMascot
              character="molly"
              size={146}
              state={mascotState}
              tapToCycle={false}
            />
          </View>

          <Text style={[styles.title, { color: colors.text }]}>{achievement.title}</Text>
          <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
            {isComeback
              ? `Hey ${studentName}, you're back! I've missed our learning sessions. Ready to make some progress together?`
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
    padding: 22,
    alignItems: 'center',
    gap: 12,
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
  mascotWrap: { marginVertical: 4 },
  title: { fontSize: 21, fontWeight: '900', textAlign: 'center' },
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
