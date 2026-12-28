import React, { useEffect, useState } from 'react';
import { StyleProp, Text, TextStyle, View, ViewStyle } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useTheme } from '@/theme/ThemeContext';

/**
 * 0001. Soft Spring Settle — Cards
 * Smooth, restrained entrance spring for dashboard & feature cards. Respects reduced-motion.
 */
export function SoftSpringCard({
  children,
  delay = 0,
  style,
}: {
  children: React.ReactNode;
  delay?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const { reducedMotion } = useTheme();
  const opacity = useSharedValue(reducedMotion ? 1 : 0);
  const translateY = useSharedValue(reducedMotion ? 0 : 14);

  useEffect(() => {
    if (reducedMotion) {
      opacity.value = 1;
      translateY.value = 0;
      return;
    }
    opacity.value = withDelay(delay, withTiming(1, { duration: 240, easing: Easing.out(Easing.cubic) }));
    translateY.value = withDelay(delay, withSpring(0, { damping: 18, stiffness: 220, mass: 0.85 }));
  }, [delay, reducedMotion, opacity, translateY]);

  const animStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: translateY.value }],
  }));

  return <Animated.View style={[animStyle, style]}>{children}</Animated.View>;
}

/**
 * Animated Numeric Counter (XP, Coins, Progress)
 * Rolls smoothly to the target number when values change.
 */
export function AnimatedCounterText({
  value,
  suffix = '',
  prefix = '',
  style,
}: {
  value: number;
  suffix?: string;
  prefix?: string;
  style?: StyleProp<TextStyle>;
}) {
  const { reducedMotion } = useTheme();
  const [display, setDisplay] = useState(value);

  useEffect(() => {
    if (reducedMotion || display === value) {
      setDisplay(value);
      return;
    }
    const start = display;
    const diff = value - start;
    const steps = Math.min(18, Math.max(6, Math.abs(diff)));
    let currentStep = 0;
    const timer = setInterval(() => {
      currentStep += 1;
      const progress = currentStep / steps;
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(start + diff * eased));
      if (currentStep >= steps) {
        clearInterval(timer);
        setDisplay(value);
      }
    }, 20);
    return () => clearInterval(timer);
  }, [value, reducedMotion]);

  return (
    <Text style={style}>
      {prefix}
      {display.toLocaleString()}
      {suffix}
    </Text>
  );
}

/**
 * Fluid Spring Progress Bar
 * Smoothly animates width percentage with spring physics.
 */
export function AnimatedProgressBar({
  percent,
  color,
  trackColor,
  height = 8,
  style,
}: {
  percent: number;
  color: string;
  trackColor: string;
  height?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const { reducedMotion } = useTheme();
  const clamped = Math.max(0, Math.min(100, percent));
  const widthPct = useSharedValue(reducedMotion ? clamped : 0);

  useEffect(() => {
    if (reducedMotion) {
      widthPct.value = clamped;
    } else {
      widthPct.value = withSpring(clamped, { damping: 20, stiffness: 160 });
    }
  }, [clamped, reducedMotion, widthPct]);

  const fillStyle = useAnimatedStyle(() => ({
    width: `${Math.max(2, widthPct.value)}%`,
  }));

  return (
    <View
      style={[
        {
          height,
          borderRadius: height / 2,
          backgroundColor: trackColor,
          overflow: 'hidden',
        },
        style,
      ]}
    >
      <Animated.View
        style={[
          {
            height: '100%',
            borderRadius: height / 2,
            backgroundColor: color,
          },
          fillStyle,
        ]}
      />
    </View>
  );
}

/**
 * Live Ambient Pulse Status Dot
 * Subtle breathing indicator for active AI / live group presence.
 */
export function PulseStatusDot({
  color = '#58D166',
  size = 8,
}: {
  color?: string;
  size?: number;
}) {
  const { reducedMotion } = useTheme();
  const scale = useSharedValue(1);
  const opacity = useSharedValue(1);

  useEffect(() => {
    if (reducedMotion) return;
    scale.value = withRepeat(
      withSequence(
        withTiming(1.35, { duration: 900, easing: Easing.inOut(Easing.ease) }),
        withTiming(1, { duration: 900, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      false
    );
    opacity.value = withRepeat(
      withSequence(
        withTiming(0.45, { duration: 900 }),
        withTiming(1, { duration: 900 })
      ),
      -1,
      false
    );
  }, [reducedMotion, scale, opacity]);

  const dotStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
    opacity: opacity.value,
  }));

  return (
    <Animated.View
      style={[
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: color,
        },
        dotStyle,
      ]}
    />
  );
}

/**
 * Validation Error Horizontal Shake
 * Triggers a crisp horizontal shake whenever `triggerKey` increments (e.g., wrong quiz answer or invalid input).
 */
export function ShakeErrorView({
  triggerKey,
  children,
  style,
}: {
  triggerKey: number;
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const { reducedMotion } = useTheme();
  const tx = useSharedValue(0);

  useEffect(() => {
    if (!triggerKey || reducedMotion) return;
    tx.value = withSequence(
      withTiming(-8, { duration: 45 }),
      withTiming(8, { duration: 45 }),
      withTiming(-6, { duration: 45 }),
      withTiming(6, { duration: 45 }),
      withTiming(0, { duration: 45 })
    );
  }, [triggerKey, reducedMotion, tx]);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: tx.value }],
  }));

  return <Animated.View style={[animStyle, style]}>{children}</Animated.View>;
}

/**
 * Lightweight Skeleton Shimmer Placeholder
 * Smooth opacity pulse for loading cards and lists without heavy blur or layout thrashing.
 */
export function ShimmerSkeleton({
  width = '100%',
  height = 16,
  borderRadius = 8,
  style,
}: {
  width?: number | `${number}%`;
  height?: number;
  borderRadius?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors, reducedMotion } = useTheme();
  const opacity = useSharedValue(0.5);

  useEffect(() => {
    if (reducedMotion) return;
    opacity.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 700, easing: Easing.inOut(Easing.ease) }),
        withTiming(0.45, { duration: 700, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      false
    );
  }, [reducedMotion, opacity]);

  const animStyle = useAnimatedStyle(() => ({ opacity: opacity.value }));

  return (
    <Animated.View
      style={[
        {
          width,
          height,
          borderRadius,
          backgroundColor: colors.surfaceMuted,
        },
        animStyle,
        style,
      ]}
    />
  );
}
