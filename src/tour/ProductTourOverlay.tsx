import React, { useEffect, useRef } from 'react';
import {
  Animated,
  Dimensions,
  Easing,
  Modal,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import { useApp } from '@/store/AppContext';
import { useTheme } from '@/theme/ThemeContext';
import { getOnboardingPalette, ONBOARDING_FONT, ONBOARDING_RADII } from '@/onboarding/onboardingTheme';
import { OnboardingPrimaryButton } from '@/onboarding/OnboardingPrimitives';
import { useProductTour } from './TourContext';

export function ProductTourOverlay() {
  const { isDark, reducedMotion } = useTheme();
  const { profile } = useApp();
  const palette = getOnboardingPalette(isDark);
  const {
    phase,
    stepIndex,
    totalSteps,
    currentStep,
    targetRect,
    beginTour,
    nextStep,
    prevStep,
    skipTour,
    closeTour,
    finishTour,
  } = useProductTour();

  const pulseAnim = useRef(new Animated.Value(1)).current;
  const cardFade = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (phase !== 'active') return;
    cardFade.setValue(reducedMotion ? 1 : 0);
    if (!reducedMotion) {
      Animated.timing(cardFade, {
        toValue: 1,
        duration: 220,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start();
    }

    if (reducedMotion) {
      pulseAnim.setValue(1);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.03,
          duration: 900,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 900,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [phase, stepIndex, pulseAnim, cardFade, reducedMotion]);

  const firstName = profile.displayName?.trim().split(' ')[0] || 'there';

  // 1. INTRO PROMPT MODAL
  if (phase === 'intro') {
    return (
      <Modal transparent animationType="fade" visible statusBarTranslucent>
        <View style={styles.modalBackdrop}>
          <View
            style={[
              styles.modalCard,
              { backgroundColor: palette.ivory, borderColor: palette.border },
            ]}
          >
            <View style={[styles.iconBadge, { backgroundColor: palette.softCoral }]}>
              <Ionicons name="compass-outline" size={28} color={palette.coral} />
            </View>
            <Text style={[ONBOARDING_FONT.h1, { color: palette.text, textAlign: 'center', marginTop: 12 }]}>
              Let&apos;s take a quick tour!
            </Text>
            <Text
              style={[
                ONBOARDING_FONT.body,
                { color: palette.textSecondary, textAlign: 'center', marginTop: 8 },
              ]}
            >
              Discover the tools that will make your learning journey easier. It takes less than a minute.
            </Text>

            <View style={{ width: '100%', gap: 10, marginTop: 22 }}>
              <OnboardingPrimaryButton label="Start Tour" onPress={beginTour} />
              <AnimatedPressable onPress={skipTour} style={styles.skipModalBtn}>
                <Text style={{ fontSize: 13.5, fontWeight: '700', color: palette.textSecondary }}>
                  Skip for Now
                </Text>
              </AnimatedPressable>
            </View>
          </View>
        </View>
      </Modal>
    );
  }

  // 2. COMPLETION MODAL
  if (phase === 'complete') {
    return (
      <Modal transparent animationType="fade" visible statusBarTranslucent>
        <View style={styles.modalBackdrop}>
          <View
            style={[
              styles.modalCard,
              { backgroundColor: palette.ivory, borderColor: palette.border },
            ]}
          >
            <View style={[styles.iconBadge, { backgroundColor: palette.softSage }]}>
              <Ionicons name="checkmark-circle" size={30} color={palette.sage} />
            </View>
            <Text style={[ONBOARDING_FONT.h1, { color: palette.text, textAlign: 'center', marginTop: 12 }]}>
              You&apos;re all set, {firstName}!
            </Text>
            <Text
              style={[
                ONBOARDING_FONT.body,
                { color: palette.textSecondary, textAlign: 'center', marginTop: 8 },
              ]}
            >
              Your learning journey is ready. Explore, practise, ask questions and keep making progress.
            </Text>

            <View style={{ width: '100%', marginTop: 22 }}>
              <OnboardingPrimaryButton label="START EXPLORING" onPress={finishTour} />
            </View>
          </View>
        </View>
      </Modal>
    );
  }

  if (phase !== 'active' || !currentStep) return null;

  const win = Dimensions.get('window');
  const pad = 6;
  const spot = targetRect
    ? {
        x: Math.max(4, targetRect.x - pad),
        y: Math.max(4, targetRect.y - pad),
        w: Math.min(win.width - 8, targetRect.width + pad * 2),
        h: Math.min(win.height - 8, targetRect.height + pad * 2),
      }
    : null;

  // Compute safe tooltip vertical placement so it never clips off-screen
  const placeTop = spot
    ? currentStep.preferredPosition === 'top'
      ? spot.y > 230
      : spot.y > win.height * 0.56
    : false;

  const tooltipStyle = spot
    ? placeTop
      ? { bottom: Math.max(24, win.height - spot.y + 14) }
      : { top: Math.min(win.height - 245, spot.y + spot.h + 14) }
    : { top: win.height * 0.3 };

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      {/* 4-quadrant dimmed backdrop around the spotlight (or full scrim if fallback) */}
      {spot ? (
        <>
          <View
            pointerEvents="auto"
            style={[styles.scrim, { top: 0, left: 0, right: 0, height: spot.y }]}
          />
          <View
            pointerEvents="auto"
            style={[
              styles.scrim,
              { top: spot.y + spot.h, left: 0, right: 0, bottom: 0 },
            ]}
          />
          <View
            pointerEvents="auto"
            style={[
              styles.scrim,
              { top: spot.y, left: 0, width: spot.x, height: spot.h },
            ]}
          />
          <View
            pointerEvents="auto"
            style={[
              styles.scrim,
              { top: spot.y, left: spot.x + spot.w, right: 0, height: spot.h },
            ]}
          />

          {/* Pulsing Coral Spotlight Ring */}
          <Animated.View
            pointerEvents="none"
            style={[
              styles.spotlightRing,
              {
                top: spot.y,
                left: spot.x,
                width: spot.w,
                height: spot.h,
                borderColor: palette.coral,
                transform: [{ scale: pulseAnim }],
              },
            ]}
          />
        </>
      ) : (
        <View pointerEvents="auto" style={[StyleSheet.absoluteFill, styles.scrim]} />
      )}

      {/* Tooltip Card */}
      <Animated.View
        style={[
          styles.tooltipCard,
          tooltipStyle,
          {
            backgroundColor: palette.ivory,
            borderColor: palette.border,
            opacity: cardFade,
          },
        ]}
      >
        <View style={styles.tooltipHeader}>
          <View style={[styles.stepPill, { backgroundColor: palette.softCoral }]}>
            <Text style={{ fontSize: 11, fontWeight: '800', color: palette.deepCoral }}>
              Step {stepIndex + 1} of {totalSteps}
            </Text>
          </View>
          <AnimatedPressable onPress={closeTour} accessibilityLabel="Close tour" style={styles.closeBtn}>
            <Ionicons name="close" size={18} color={palette.textSecondary} />
          </AnimatedPressable>
        </View>

        <Text style={[ONBOARDING_FONT.h2, { color: palette.text, marginTop: 8 }]}>
          {currentStep.title}
        </Text>
        <Text style={[ONBOARDING_FONT.caption, { color: palette.textSecondary, marginTop: 4, fontSize: 13.5, lineHeight: 19 }]}>
          {currentStep.description}
        </Text>

        <View style={[styles.instructionBox, { backgroundColor: palette.softSage }]}>
          <Ionicons name="hand-left-outline" size={14} color={palette.sage} />
          <Text style={{ flex: 1, fontSize: 12, fontWeight: '700', color: palette.sage }}>
            {currentStep.instruction}
          </Text>
        </View>

        <View style={styles.controlsRow}>
          <AnimatedPressable onPress={skipTour} style={styles.textControl}>
            <Text style={{ fontSize: 12.5, fontWeight: '700', color: palette.textSecondary }}>
              Skip
            </Text>
          </AnimatedPressable>

          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            {stepIndex > 0 ? (
              <AnimatedPressable
                onPress={prevStep}
                style={[styles.backControl, { borderColor: palette.border, backgroundColor: palette.white }]}
              >
                <Text style={{ fontSize: 12.5, fontWeight: '700', color: palette.text }}>
                  Back
                </Text>
              </AnimatedPressable>
            ) : null}

            <AnimatedPressable
              onPress={nextStep}
              style={[styles.nextControl, { backgroundColor: palette.coral }]}
            >
              <Text style={{ fontSize: 12.5, fontWeight: '800', color: '#FFFFFF' }}>
                {currentStep.nextLabel || 'Next'}
              </Text>
              <Ionicons name="arrow-forward" size={14} color="#FFFFFF" />
            </AnimatedPressable>
          </View>
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(18, 18, 24, 0.62)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  modalCard: {
    width: '100%',
    maxWidth: 380,
    borderRadius: ONBOARDING_RADII.lg,
    borderWidth: 1,
    padding: 24,
    alignItems: 'center',
  },
  iconBadge: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  skipModalBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
  },
  scrim: {
    position: 'absolute',
    backgroundColor: 'rgba(18, 18, 24, 0.62)',
  },
  spotlightRing: {
    position: 'absolute',
    borderRadius: 16,
    borderWidth: 2.5,
  },
  tooltipCard: {
    position: 'absolute',
    left: 18,
    right: 18,
    borderRadius: ONBOARDING_RADII.lg,
    borderWidth: 1,
    padding: 16,
    shadowColor: '#000',
    shadowOpacity: 0.16,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 10,
  },
  tooltipHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  stepPill: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
  },
  closeBtn: {
    padding: 4,
  },
  instructionBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
    marginTop: 10,
  },
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 14,
  },
  textControl: {
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  backControl: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
  },
  nextControl: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
  },
});
