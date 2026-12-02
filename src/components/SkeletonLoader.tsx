import React, { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, ActivityIndicator, Animated, Easing, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { usePathname } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/theme/ThemeContext';
import { AnimatedPressable } from '@/components/AnimatedPressable';

interface SkeletonBlockProps {
  width?: number | `${number}%`;
  height: number;
  radius?: number;
  style?: ViewStyle;
}

/**
 * Mobile-grade sliding shimmer skeleton placeholder.
 * Sweeps a soft highlight band left-to-right across the placeholder box,
 * respecting light/dark theme and reduced-motion accessibility.
 */
export function SkeletonBlock({ width = '100%', height, radius = 12, style }: SkeletonBlockProps) {
  const { isDark } = useTheme();
  const shimmer = useRef(new Animated.Value(0)).current;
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
      shimmer.setValue(0.5);
      return;
    }
    const loop = Animated.loop(
      Animated.timing(shimmer, {
        toValue: 1,
        duration: 1250,
        easing: Easing.inOut(Easing.ease),
        useNativeDriver: false,
      })
    );
    loop.start();
    return () => loop.stop();
  }, [shimmer, reduceMotion]);

  const baseBg = isDark ? '#252C3A' : '#F3DCD7';
  const highlightColors: [string, string, string] = isDark
    ? ['rgba(255,255,255,0)', 'rgba(255,255,255,0.10)', 'rgba(255,255,255,0)']
    : ['rgba(255,255,255,0)', 'rgba(255,255,255,0.68)', 'rgba(255,255,255,0)'];

  const translateX = shimmer.interpolate({
    inputRange: [0, 1],
    outputRange: [-180, 260],
  });

  return (
    <View
      style={[
        {
          width,
          height,
          borderRadius: radius,
          backgroundColor: baseBg,
          overflow: 'hidden',
        },
        style,
      ]}
    >
      {!reduceMotion && (
        <Animated.View
          style={{
            position: 'absolute',
            top: 0,
            bottom: 0,
            width: 140,
            transform: [{ translateX }],
          }}
        >
          <LinearGradient
            colors={highlightColors}
            start={{ x: 0, y: 0.5 }}
            end={{ x: 1, y: 0.5 }}
            style={{ flex: 1 }}
          />
        </Animated.View>
      )}
    </View>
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
      <SkeletonBlock width="75%" height={24} radius={10} />
      <SkeletonBlock width="42%" height={14} radius={8} />
      <SkeletonBlock height={14} radius={7} />
      <SkeletonBlock height={14} radius={7} />
      <SkeletonBlock width="88%" height={14} radius={7} />
      <SkeletonBlock height={120} radius={18} />
      <SkeletonBlock width="65%" height={14} radius={7} />
      <SkeletonBlock height={14} radius={7} />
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

/** Shimmering equation/step skeleton rendered right on the Live Board while Molly prepares a lesson */
export function BoardStepSkeleton() {
  return (
    <View style={{ alignItems: 'center', gap: 14, paddingVertical: 18, paddingHorizontal: 12 }}>
      <SkeletonBlock width="52%" height={16} radius={8} />
      <SkeletonBlock width="76%" height={28} radius={10} />
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <SkeletonBlock width={58} height={24} radius={8} />
        <SkeletonBlock width={58} height={24} radius={8} />
        <SkeletonBlock width={58} height={24} radius={8} />
      </View>
      <SkeletonBlock width="82%" height={36} radius={12} />
      <SkeletonBlock width="68%" height={30} radius={12} />
      <SkeletonBlock width="88%" height={44} radius={14} />
    </View>
  );
}

/**
 * Route-aware Suspense fallback skeleton so navigating to ANY page
 * renders that exact page's shimmering layout instead of a white screen.
 */
export function RouteTransitionSkeleton() {
  const pathname = usePathname() || '/';
  const { colors } = useTheme();
  let body: React.ReactNode = <HomeSkeleton />;
  if (pathname.includes('live-teacher')) body = <LiveBoardSkeleton />;
  else if (pathname.includes('subjects')) body = <SubjectsSkeleton />;
  else if (pathname.includes('community') || pathname.includes('groups')) body = <CommunitySkeleton />;
  else if (pathname.includes('profile') || pathname.includes('settings')) body = <ProfileSkeleton />;
  else if (pathname.includes('lesson')) body = <LessonSkeleton />;
  return (
    <View style={{ flex: 1, backgroundColor: colors.background, paddingTop: 12 }}>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 8,
          paddingVertical: 8,
          marginHorizontal: 16,
          marginBottom: 4,
          borderRadius: 999,
          backgroundColor: colors.surface,
          borderWidth: 1,
          borderColor: colors.border,
        }}
      >
        <ActivityIndicator size="small" color={colors.coral} />
        <Text style={{ fontSize: 12.5, fontWeight: '800', color: colors.text }}>Loading LearnyMol...</Text>
      </View>
      {body}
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
