/**
 * Learnly Shared Lightweight Widget Animation System
 * ------------------------------------------------------------
 * Provides smooth, accessible, battery-conscious animations for
 * the in-app Widget Preview Gallery and streak/progress surfaces:
 *   - AnimatedStreakFlame: gentle flame movement, subtle inner-core
 *     flicker & brightness variation, milestone celebration pulse
 *   - AnimatedWidgetProgressBar: smooth 0%-accurate progress fill
 *   - AnimatedTabularStat: subtle number-counting transition
 *
 * Molly's character animation is intentionally excluded per Phase 10 spec.
 * Respects OS/app `reducedMotion` preferences automatically.
 */
import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, TextStyle, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';
import { useTheme } from '@/theme/ThemeContext';

const AnimatedPath = Animated.createAnimatedComponent(Path);

export function AnimatedStreakFlame({
  streakDays,
  maintainedToday,
  isMilestone,
  size = 36,
}: {
  streakDays: number;
  maintainedToday: boolean;
  isMilestone: boolean;
  size?: number;
}) {
  const { reducedMotion } = useTheme();
  const sway = useSharedValue(0);
  const flicker = useSharedValue(1);
  const haloPulse = useSharedValue(1);

  const isDormant = streakDays <= 0;

  useEffect(() => {
    if (reducedMotion || isDormant) {
      sway.value = 0;
      flicker.value = 1;
      haloPulse.value = 1;
      return;
    }

    sway.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 1400, easing: Easing.inOut(Easing.quad) }),
        withTiming(-1, { duration: 1500, easing: Easing.inOut(Easing.quad) })
      ),
      -1,
      true
    );

    flicker.value = withRepeat(
      withSequence(
        withTiming(0.88, { duration: 950, easing: Easing.inOut(Easing.sin) }),
        withTiming(1.04, { duration: 1100, easing: Easing.inOut(Easing.sin) })
      ),
      -1,
      true
    );

    if (isMilestone) {
      haloPulse.value = withRepeat(
        withSequence(
          withTiming(1.08, { duration: 1200, easing: Easing.out(Easing.quad) }),
          withTiming(0.96, { duration: 1200, easing: Easing.inOut(Easing.quad) })
        ),
        -1,
        true
      );
    } else {
      haloPulse.value = withTiming(1, { duration: 240 });
    }
  }, [reducedMotion, isDormant, isMilestone, sway, flicker, haloPulse]);

  const containerStyle = useAnimatedStyle(() => ({
    transform: [
      { rotate: `${sway.value * 2.4}deg` },
      { scale: isDormant ? 1 : 0.98 + flicker.value * 0.03 },
    ],
  }));

  const coreProps = useAnimatedProps(() => ({
    opacity: isDormant ? 0.85 : Math.min(1, Math.max(0.76, flicker.value)),
  }));

  const outerColor = isDormant ? '#C5BDBA' : isMilestone ? '#E96355' : '#F07867';
  const innerColor = isDormant
    ? '#DFD9D6'
    : maintainedToday || isMilestone
      ? '#F8C15C'
      : '#FAD089';

  return (
    <Animated.View style={[{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }, containerStyle]}>
      <Svg width={size} height={size} viewBox="0 0 32 32">
        {(maintainedToday || isMilestone) && !isDormant && (
          <Circle
            cx="16"
            cy="17"
            r="14"
            fill="#FFF0EC"
            opacity={isMilestone ? 0.9 : 0.55}
          />
        )}
        {isMilestone && !isDormant && (
          <>
            <Circle cx="25.5" cy="7.5" r="1.6" fill="#F07867" />
            <Circle cx="6.5" cy="9.5" r="1.3" fill="#F8C15C" />
          </>
        )}
        <Path
          d="M15.8 3.2C16.2 7.8 11.4 10.4 9.5 14.8C7.7 18.9 9.2 24.4 13.8 26.8C15.2 27.5 16.9 27.6 18.4 27.1C22.9 25.7 25.1 20.5 23.2 15.8C22.1 13.1 19.9 11.5 19.4 8.9C18.9 10.6 17.8 11.8 16.7 12.4C17.8 9.4 17.6 6.1 15.8 3.2Z"
          fill={outerColor}
        />
        <AnimatedPath
          animatedProps={coreProps}
          d="M16.1 13.6C14.7 15.8 13.0 17.2 12.8 19.9C12.6 22.6 14.4 24.8 16.6 25.1C18.9 25.3 20.5 23.1 20.1 20.4C19.8 18.4 18.1 17.3 17.7 15.4C17.3 16.3 16.7 16.8 16.1 17.1C16.5 15.9 16.5 14.7 16.1 13.6Z"
          fill={innerColor}
        />
      </Svg>
    </Animated.View>
  );
}

/**
 * Smooth animated progress bar where 0% strictly renders 0 width.
 */
export function AnimatedWidgetProgressBar({
  percent,
  height = 8,
  trackColor,
  fillColor,
}: {
  percent: number;
  height?: number;
  trackColor: string;
  fillColor: string;
}) {
  const { reducedMotion } = useTheme();
  const clamped = Math.max(0, Math.min(100, Math.round(percent)));
  const progress = useSharedValue(clamped);

  useEffect(() => {
    progress.value = reducedMotion
      ? clamped
      : withTiming(clamped, { duration: 420, easing: Easing.out(Easing.cubic) });
  }, [clamped, reducedMotion, progress]);

  const fillStyle = useAnimatedStyle(() => ({
    width: progress.value <= 0 ? 0 : `${progress.value}%`,
    opacity: progress.value <= 0 ? 0 : 1,
  }));

  return (
    <View
      style={[
        styles.track,
        {
          height,
          borderRadius: height / 2,
          backgroundColor: trackColor,
        },
      ]}
    >
      <Animated.View
        style={[
          {
            height,
            borderRadius: height / 2,
            backgroundColor: fillColor,
          },
          fillStyle,
        ]}
      />
    </View>
  );
}

/**
 * Subtle tabular number-counting text for streaks, percentages, and countdowns.
 */
export function AnimatedTabularStat({
  value,
  suffix = '',
  style,
}: {
  value: number;
  suffix?: string;
  style?: TextStyle;
}) {
  const { reducedMotion } = useTheme();
  const [displayed, setDisplayed] = useState(value);

  useEffect(() => {
    if (reducedMotion || displayed === value) {
      setDisplayed(value);
      return;
    }
    const start = displayed;
    const diff = value - start;
    const steps = Math.min(14, Math.max(4, Math.abs(diff)));
    let step = 0;
    const timer = setInterval(() => {
      step += 1;
      if (step >= steps) {
        setDisplayed(value);
        clearInterval(timer);
      } else {
        const eased = 1 - Math.pow(1 - step / steps, 3);
        setDisplayed(Math.round(start + diff * eased));
      }
    }, 22);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, reducedMotion]);

  return (
    <Text style={[{ fontVariant: ['tabular-nums'] }, style]}>
      {displayed}
      {suffix}
    </Text>
  );
}

const styles = StyleSheet.create({
  track: {
    width: '100%',
    overflow: 'hidden',
  },
});
