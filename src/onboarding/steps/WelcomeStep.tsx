import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Image, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import { BrandAssets, CompanionAssets } from '@/constants/assets';
import { useTheme } from '@/theme/ThemeContext';
import { getOnboardingPalette, ONBOARDING_FONT, ONBOARDING_RADII } from '../onboardingTheme';
import { OnboardingPrimaryButton, StaggeredEntrance } from '../OnboardingPrimitives';

export function WelcomeStep({
  onGetStarted,
  onAlreadyHaveAccount,
}: {
  onGetStarted: () => void;
  onAlreadyHaveAccount: () => void;
}) {
  const { isDark, reducedMotion } = useTheme();
  const palette = getOnboardingPalette(isDark);

  const logoFade = useRef(new Animated.Value(reducedMotion ? 1 : 0)).current;
  const mollyScale = useRef(new Animated.Value(reducedMotion ? 1 : 0.92)).current;
  const mollyFade = useRef(new Animated.Value(reducedMotion ? 1 : 0)).current;

  useEffect(() => {
    if (reducedMotion) {
      logoFade.setValue(1);
      mollyScale.setValue(1);
      mollyFade.setValue(1);
      return;
    }
    Animated.sequence([
      Animated.timing(logoFade, {
        toValue: 1,
        duration: 240,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.parallel([
        Animated.timing(mollyFade, {
          toValue: 1,
          duration: 300,
          useNativeDriver: true,
        }),
        Animated.spring(mollyScale, {
          toValue: 1,
          damping: 16,
          stiffness: 180,
          useNativeDriver: true,
        }),
      ]),
    ]).start();
  }, [logoFade, mollyScale, mollyFade, reducedMotion]);

  return (
    <View style={[styles.container, { backgroundColor: palette.ivory }]}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        bounces={false}
      >
        {/* Learnly Brand Header */}
        <Animated.View style={[styles.brandRow, { opacity: logoFade }]}>
          <Image source={BrandAssets.appIcon} style={styles.logoMark} resizeMode="contain" />
          <Text style={[styles.brandName, { color: palette.text }]}>Learnly</Text>
          <View style={[styles.tagPill, { backgroundColor: palette.softSage }]}>
            <Text style={[styles.tagText, { color: palette.sage }]}>Study Companion</Text>
          </View>
        </Animated.View>

        {/* Composed Static Molly Illustration Stage (No walking video) */}
        <Animated.View
          style={[
            styles.illustrationStage,
            {
              opacity: mollyFade,
              transform: [{ scale: mollyScale }],
            },
          ]}
        >
          <View
            style={[
              styles.backdropDisc,
              { backgroundColor: palette.softCoral, borderColor: palette.border },
            ]}
          >
            {/* Subtle educational symbols */}
            <View style={[styles.eduBadge, styles.eduTopLeft, { backgroundColor: palette.white, borderColor: palette.border }]}>
              <Ionicons name="book-outline" size={16} color={palette.coral} />
            </View>
            <View style={[styles.eduBadge, styles.eduTopRight, { backgroundColor: palette.softSage, borderColor: palette.border }]}>
              <Ionicons name="flask-outline" size={16} color={palette.sage} />
            </View>
            <View style={[styles.eduBadge, styles.eduBottomLeft, { backgroundColor: palette.white, borderColor: palette.border }]}>
              <Ionicons name="calculator-outline" size={16} color={palette.deepCoral} />
            </View>

            <Image
              source={CompanionAssets.molly}
              style={styles.mollyImage}
              resizeMode="contain"
              accessibilityLabel="Molly, your Learnly AI study companion"
            />
          </View>
        </Animated.View>

        {/* Copy Sequence */}
        <View style={styles.copyBlock}>
          <StaggeredEntrance delay={120}>
            <Text style={[ONBOARDING_FONT.display, { color: palette.text, textAlign: 'center' }]}>
              Your learning journey starts here.
            </Text>
          </StaggeredEntrance>

          <StaggeredEntrance delay={200}>
            <Text
              style={[
                ONBOARDING_FONT.body,
                { color: palette.textSecondary, textAlign: 'center', marginTop: 10 },
              ]}
            >
              Meet Learnly. Your personal learning companion, designed to help you understand, practise and grow.
            </Text>
          </StaggeredEntrance>

          {/* Subtle value highlights */}
          <StaggeredEntrance delay={260} style={styles.highlightsRow}>
            {[
              { icon: 'sparkles-outline' as const, label: 'Guided AI Tutor' },
              { icon: 'layers-outline' as const, label: 'Your Subjects' },
              { icon: 'checkmark-done-outline' as const, label: 'Daily Practice' },
            ].map((item) => (
              <View
                key={item.label}
                style={[
                  styles.highlightChip,
                  { backgroundColor: palette.white, borderColor: palette.border },
                ]}
              >
                <Ionicons name={item.icon} size={14} color={palette.coral} />
                <Text style={{ fontSize: 11.5, fontWeight: '700', color: palette.text }}>
                  {item.label}
                </Text>
              </View>
            ))}
          </StaggeredEntrance>
        </View>
      </ScrollView>

      {/* Bottom Action Footer */}
      <StaggeredEntrance delay={320} style={styles.footer}>
        <OnboardingPrimaryButton label="GET STARTED" onPress={onGetStarted} />

        <AnimatedPressable
          onPress={onAlreadyHaveAccount}
          accessibilityRole="button"
          accessibilityLabel="I already have an account"
          style={styles.secondaryBtn}
        >
          <Text style={[styles.secondaryText, { color: palette.textSecondary }]}>
            I ALREADY HAVE AN ACCOUNT
          </Text>
        </AnimatedPressable>
      </StaggeredEntrance>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'space-between',
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 24,
    paddingTop: 18,
    paddingBottom: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 24,
  },
  logoMark: {
    width: 30,
    height: 30,
    borderRadius: 8,
  },
  brandName: {
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  tagPill: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
  },
  tagText: {
    fontSize: 10.5,
    fontWeight: '700',
  },
  illustrationStage: {
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 26,
  },
  backdropDisc: {
    width: 224,
    height: 224,
    borderRadius: 112,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  mollyImage: {
    width: 174,
    height: 174,
  },
  eduBadge: {
    position: 'absolute',
    width: 34,
    height: 34,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  eduTopLeft: {
    top: 14,
    left: 6,
  },
  eduTopRight: {
    top: 22,
    right: 2,
  },
  eduBottomLeft: {
    bottom: 18,
    left: 12,
  },
  copyBlock: {
    width: '100%',
    maxWidth: 380,
    alignItems: 'center',
  },
  highlightsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
    marginTop: 18,
  },
  highlightChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: ONBOARDING_RADII.pill,
    borderWidth: 1,
  },
  footer: {
    paddingHorizontal: 24,
    paddingBottom: 16,
    paddingTop: 8,
    gap: 10,
  },
  secondaryBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
  },
  secondaryText: {
    fontSize: 12.5,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
});
