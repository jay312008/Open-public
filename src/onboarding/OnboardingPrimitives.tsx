import React, { useEffect, useRef } from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import { useTheme } from '@/theme/ThemeContext';
import {
  getOnboardingPalette,
  ONBOARDING_FONT,
  ONBOARDING_RADII,
} from './onboardingTheme';

export function StaggeredEntrance({
  delay = 0,
  children,
  style,
}: {
  delay?: number;
  children: React.ReactNode;
  style?: ViewStyle;
}) {
  const { reducedMotion } = useTheme();
  const opacity = useRef(new Animated.Value(reducedMotion ? 1 : 0)).current;
  const translateY = useRef(new Animated.Value(reducedMotion ? 0 : 14)).current;

  useEffect(() => {
    if (reducedMotion) {
      opacity.setValue(1);
      translateY.setValue(0);
      return;
    }
    const anim = Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration: 280,
        delay,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(translateY, {
        toValue: 0,
        duration: 300,
        delay,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]);
    anim.start();
    return () => anim.stop();
  }, [delay, opacity, translateY, reducedMotion]);

  return (
    <Animated.View style={[{ opacity, transform: [{ translateY }] }, style]}>
      {children}
    </Animated.View>
  );
}

export function OnboardingHeader({
  stepNumber,
  totalSteps,
  onBack,
  onSkip,
  skipLabel = 'Skip',
}: {
  stepNumber: number;
  totalSteps: number;
  onBack?: () => void;
  onSkip?: () => void;
  skipLabel?: string;
}) {
  const { isDark, reducedMotion } = useTheme();
  const palette = getOnboardingPalette(isDark);
  const progress = Math.max(0, Math.min(1, stepNumber / totalSteps));
  const widthAnim = useRef(new Animated.Value(progress)).current;

  useEffect(() => {
    if (reducedMotion) {
      widthAnim.setValue(progress);
      return;
    }
    Animated.timing(widthAnim, {
      toValue: progress,
      duration: 260,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [progress, widthAnim, reducedMotion]);

  const fillWidth = widthAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0%', '100%'],
  });

  return (
    <View style={styles.headerWrap}>
      <View style={styles.headerTopRow}>
        {onBack ? (
          <AnimatedPressable
            onPress={onBack}
            accessibilityLabel="Go back"
            style={[
              styles.backBtn,
              { backgroundColor: palette.white, borderColor: palette.border },
            ]}
          >
            <Ionicons name="chevron-back" size={20} color={palette.text} />
          </AnimatedPressable>
        ) : (
          <View style={styles.backPlaceholder} />
        )}

        <Text style={[ONBOARDING_FONT.caption, { color: palette.textSecondary, fontWeight: '700' }]}>
          Step {stepNumber} of {totalSteps}
        </Text>

        {onSkip ? (
          <AnimatedPressable onPress={onSkip} accessibilityLabel={skipLabel} style={styles.skipBtn}>
            <Text style={[ONBOARDING_FONT.caption, { color: palette.textSecondary, fontWeight: '700' }]}>
              {skipLabel}
            </Text>
          </AnimatedPressable>
        ) : (
          <View style={styles.backPlaceholder} />
        )}
      </View>

      <View style={[styles.track, { backgroundColor: palette.softNeutral }]}>
        <Animated.View
          style={[
            styles.trackFill,
            { backgroundColor: palette.coral, width: fillWidth },
          ]}
        />
      </View>
    </View>
  );
}

export function OnboardingPrimaryButton({
  label,
  onPress,
  disabled = false,
  loading = false,
  icon = 'arrow-forward',
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
  icon?: keyof typeof Ionicons.glyphMap | null;
}) {
  const { isDark } = useTheme();
  const palette = getOnboardingPalette(isDark);

  return (
    <AnimatedPressable
      onPress={disabled || loading ? undefined : onPress}
      disabled={disabled || loading}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={[
        styles.primaryBtn,
        {
          backgroundColor: disabled ? palette.softNeutral : palette.coral,
          opacity: disabled ? 0.72 : 1,
        },
      ]}
    >
      {loading ? (
        <ActivityIndicator color="#FFFFFF" size="small" />
      ) : (
        <View style={styles.btnInner}>
          <Text
            style={[
              styles.primaryBtnText,
              { color: disabled ? palette.textMuted : '#FFFFFF' },
            ]}
          >
            {label}
          </Text>
          {icon ? (
            <Ionicons
              name={icon}
              size={18}
              color={disabled ? palette.textMuted : '#FFFFFF'}
            />
          ) : null}
        </View>
      )}
    </AnimatedPressable>
  );
}

export function OnboardingSelectionCard({
  title,
  subtitle,
  badge,
  icon,
  selected,
  onPress,
  multi = false,
}: {
  title: string;
  subtitle?: string;
  badge?: string;
  icon: keyof typeof Ionicons.glyphMap;
  selected: boolean;
  onPress: () => void;
  multi?: boolean;
}) {
  const { isDark, reducedMotion } = useTheme();
  const palette = getOnboardingPalette(isDark);
  const scaleAnim = useRef(new Animated.Value(1)).current;

  const handlePress = () => {
    if (!reducedMotion) {
      Animated.sequence([
        Animated.timing(scaleAnim, { toValue: 0.98, duration: 70, useNativeDriver: true }),
        Animated.spring(scaleAnim, { toValue: 1, damping: 14, stiffness: 260, useNativeDriver: true }),
      ]).start();
    }
    onPress();
  };

  return (
    <Animated.View style={{ transform: [{ scale: scaleAnim }] }}>
      <AnimatedPressable
        onPress={handlePress}
        accessibilityRole={multi ? 'checkbox' : 'radio'}
        accessibilityState={{ checked: selected, selected }}
        accessibilityLabel={title}
        style={[
          styles.selectionCard,
          {
            backgroundColor: selected ? palette.softCoral : palette.white,
            borderColor: selected ? palette.coral : palette.border,
            borderWidth: selected ? 1.8 : 1,
          },
        ]}
      >
        <View
          style={[
            styles.cardIconBox,
            {
              backgroundColor: selected ? palette.coral : palette.softNeutral,
            },
          ]}
        >
          <Ionicons
            name={icon}
            size={21}
            color={selected ? '#FFFFFF' : palette.coral}
          />
        </View>

        <View style={{ flex: 1, gap: 2 }}>
          <View style={styles.cardTitleRow}>
            <Text style={[ONBOARDING_FONT.h2, { color: palette.text, fontSize: 16 }]} numberOfLines={1}>
              {title}
            </Text>
            {badge ? (
              <View
                style={[
                  styles.badgePill,
                  { backgroundColor: selected ? palette.white : palette.softNeutral },
                ]}
              >
                <Text
                  style={{
                    fontSize: 10.5,
                    fontWeight: '700',
                    color: selected ? palette.deepCoral : palette.textSecondary,
                  }}
                >
                  {badge}
                </Text>
              </View>
            ) : null}
          </View>
          {subtitle ? (
            <Text style={[ONBOARDING_FONT.caption, { color: palette.textSecondary }]} numberOfLines={2}>
              {subtitle}
            </Text>
          ) : null}
        </View>

        <View
          style={[
            styles.checkCircle,
            {
              borderRadius: multi ? 8 : 12,
              backgroundColor: selected ? palette.coral : 'transparent',
              borderColor: selected ? palette.coral : palette.border,
            },
          ]}
        >
          {selected ? <Ionicons name="checkmark" size={14} color="#FFFFFF" /> : null}
        </View>
      </AnimatedPressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  headerWrap: {
    paddingHorizontal: 20,
    paddingTop: 6,
    paddingBottom: 10,
    gap: 10,
  },
  headerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backPlaceholder: {
    width: 38,
    height: 38,
  },
  skipBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  track: {
    height: 5,
    borderRadius: 999,
    overflow: 'hidden',
    width: '100%',
  },
  trackFill: {
    height: '100%',
    borderRadius: 999,
  },
  primaryBtn: {
    height: 54,
    borderRadius: ONBOARDING_RADII.pill,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  btnInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  primaryBtnText: {
    fontSize: 15.5,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  selectionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 15,
    borderRadius: ONBOARDING_RADII.md,
  },
  cardIconBox: {
    width: 44,
    height: 44,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  badgePill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  checkCircle: {
    width: 24,
    height: 24,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
