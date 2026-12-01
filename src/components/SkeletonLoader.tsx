import React, { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/theme/ThemeContext';
import { AnimatedPressable } from '@/components/AnimatedPressable';

interface SkeletonBlockProps {
  width?: number | `${number}%`;
  height: number;
  radius?: number;
  style?: ViewStyle;
}

export function SkeletonBlock({ width = '100%', height, radius = 12, style }: SkeletonBlockProps) {
  const { isDark } = useTheme();
  const pulse = useRef(new Animated.Value(0.45)).current;
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled?.()
      .then((enabled) => {
        if (mounted) setReduceMotion(Boolean(enabled));
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (reduceMotion) {
      pulse.setValue(0.7);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 0.95, duration: 750, useNativeDriver: false }),
        Animated.timing(pulse, { toValue: 0.45, duration: 750, useNativeDriver: false }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [pulse, reduceMotion]);

  const bg = isDark ? '#272E3B' : '#F6DFDA';

  return (
    <Animated.View
      style={[
        {
          width,
          height,
          borderRadius: radius,
          backgroundColor: bg,
          opacity: pulse,
        },
        style,
      ]}
    />
  );
}

export function HomeSkeleton() {
  const { colors } = useTheme();
  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={styles.rowBetween}>
        <View style={{ gap: 8, flex: 1 }}>
          <SkeletonBlock width="45%" height={14} radius={8} />
          <SkeletonBlock width="70%" height={24} radius={10} />
        </View>
        <SkeletonBlock width={46} height={46} radius={23} />
      </View>
      <SkeletonBlock height={116} radius={22} />
      <View style={styles.gridRow}>
        <SkeletonBlock width="48%" height={138} radius={20} />
        <SkeletonBlock width="48%" height={138} radius={20} />
      </View>
      <View style={styles.gridRow}>
        <SkeletonBlock width="48%" height={138} radius={20} />
        <SkeletonBlock width="48%" height={138} radius={20} />
      </View>
    </View>
  );
}

export function SubjectsSkeleton() {
  const { colors } = useTheme();
  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <SkeletonBlock width="50%" height={26} radius={10} />
      <SkeletonBlock height={46} radius={16} />
      <View style={styles.gridRow}>
        <SkeletonBlock width="48%" height={124} radius={20} />
        <SkeletonBlock width="48%" height={124} radius={20} />
      </View>
      <View style={styles.gridRow}>
        <SkeletonBlock width="48%" height={124} radius={20} />
        <SkeletonBlock width="48%" height={124} radius={20} />
      </View>
    </View>
  );
}

export function LessonSkeleton() {
  const { colors } = useTheme();
  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <SkeletonBlock width="75%" height={26} radius={10} />
      <SkeletonBlock width="40%" height={14} radius={8} />
      <SkeletonBlock height={14} radius={7} />
      <SkeletonBlock height={14} radius={7} />
      <SkeletonBlock width="88%" height={14} radius={7} />
      <SkeletonBlock height={130} radius={18} />
      <SkeletonBlock height={48} radius={999} />
    </View>
  );
}

export function CommunitySkeleton() {
  const { colors } = useTheme();
  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {[0, 1, 2].map((i) => (
        <View key={i} style={[styles.cardWrap, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={styles.rowGap}>
            <SkeletonBlock width={38} height={38} radius={19} />
            <View style={{ gap: 6, flex: 1 }}>
              <SkeletonBlock width="42%" height={13} radius={6} />
              <SkeletonBlock width="28%" height={10} radius={5} />
            </View>
          </View>
          <SkeletonBlock height={13} radius={6} />
          <SkeletonBlock width="82%" height={13} radius={6} />
          <SkeletonBlock height={110} radius={14} />
        </View>
      ))}
    </View>
  );
}

export function ProfileSkeleton() {
  const { colors } = useTheme();
  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={{ alignItems: 'center', gap: 10 }}>
        <SkeletonBlock width={84} height={84} radius={42} />
        <SkeletonBlock width="48%" height={20} radius={8} />
        <SkeletonBlock width="32%" height={13} radius={6} />
      </View>
      <View style={styles.gridRow}>
        <SkeletonBlock width="31%" height={76} radius={16} />
        <SkeletonBlock width="31%" height={76} radius={16} />
        <SkeletonBlock width="31%" height={76} radius={16} />
      </View>
      <SkeletonBlock height={54} radius={16} />
      <SkeletonBlock height={54} radius={16} />
    </View>
  );
}

export function LiveBoardSkeleton() {
  const { colors } = useTheme();
  return (
    <View style={[styles.container, { backgroundColor: colors.background, flex: 1 }]}>
      <View style={styles.rowBetween}>
        <SkeletonBlock width={38} height={38} radius={19} />
        <SkeletonBlock width="46%" height={20} radius={10} />
        <SkeletonBlock width={38} height={38} radius={19} />
      </View>
      <SkeletonBlock width="58%" height={14} radius={7} />
      <SkeletonBlock height={8} radius={4} />
      <View style={{ flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: 8 }}>
        <SkeletonBlock width="62%" height={48} radius={16} />
        <SkeletonBlock width={48} height={48} radius={24} />
      </View>
      <SkeletonBlock height={340} radius={24} />
      <View style={styles.rowGap}>
        <SkeletonBlock width={48} height={48} radius={24} />
        <SkeletonBlock width="82%" height={48} radius={24} />
      </View>
    </View>
  );
}

export function AsyncStateNotice({
  mode,
  title,
  message,
  onRetry,
}: {
  mode: 'error' | 'empty' | 'offline';
  title: string;
  message: string;
  onRetry?: () => void;
}) {
  const { colors } = useTheme();
  const icon =
    mode === 'offline' ? 'cloud-offline-outline' : mode === 'error' ? 'alert-circle-outline' : 'sparkles-outline';
  return (
    <View style={[styles.noticeCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <Ionicons name={icon} size={30} color={mode === 'error' ? colors.coral : colors.textMuted} />
      <Text style={[styles.noticeTitle, { color: colors.text }]}>{title}</Text>
      <Text style={[styles.noticeMsg, { color: colors.textSecondary }]}>{message}</Text>
      {onRetry && (
        <AnimatedPressable onPress={onRetry} style={[styles.retryBtn, { backgroundColor: colors.coral }]}>
          <Ionicons name="refresh" size={14} color="#FFFFFF" />
          <Text style={styles.retryText}>Try Again</Text>
        </AnimatedPressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 14 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  rowGap: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  gridRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
  cardWrap: { borderRadius: 18, borderWidth: 1, padding: 14, gap: 10 },
  noticeCard: { borderRadius: 20, borderWidth: 1, padding: 24, alignItems: 'center', gap: 8 },
  noticeTitle: { fontSize: 16, fontWeight: '800', textAlign: 'center' },
  noticeMsg: { fontSize: 13, lineHeight: 19, textAlign: 'center' },
  retryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 999,
    marginTop: 4,
  },
  retryText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
});
