import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Image, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { CompanionAssets } from '@/constants/assets';
import { SubjectItem } from '@/types/models';
import { useTheme } from '@/theme/ThemeContext';
import { getOnboardingPalette, ONBOARDING_FONT, ONBOARDING_RADII } from '../onboardingTheme';
import { OnboardingPrimaryButton, StaggeredEntrance } from '../OnboardingPrimitives';
import {
  AcademicLevelId,
  CourseCategoryId,
  getMotivationalMessageForLevel,
} from '../onboardingService';

export function CelebrationStep({
  displayName,
  educationLevel,
  courseCategory,
  selectedSubjects,
  isGuest,
  onStartLearning,
}: {
  displayName: string;
  educationLevel: AcademicLevelId;
  courseCategory: CourseCategoryId;
  selectedSubjects: SubjectItem[];
  isGuest: boolean;
  onStartLearning: () => void;
}) {
  const { isDark, reducedMotion } = useTheme();
  const palette = getOnboardingPalette(isDark);
  const firstName = displayName.trim().split(' ')[0] || 'Scholar';
  const motivation = getMotivationalMessageForLevel(educationLevel, courseCategory);

  const ringScale = useRef(new Animated.Value(reducedMotion ? 1 : 0.7)).current;
  const ringOpacity = useRef(new Animated.Value(reducedMotion ? 1 : 0)).current;
  const starFloat = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (reducedMotion) {
      ringScale.setValue(1);
      ringOpacity.setValue(1);
      return;
    }

    Animated.parallel([
      Animated.timing(ringOpacity, {
        toValue: 1,
        duration: 420,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.spring(ringScale, {
        toValue: 1,
        damping: 14,
        stiffness: 160,
        useNativeDriver: true,
      }),
    ]).start();

    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(starFloat, {
          toValue: -5,
          duration: 1400,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(starFloat, {
          toValue: 0,
          duration: 1400,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [ringScale, ringOpacity, starFloat, reducedMotion]);

  return (
    <View style={[styles.container, { backgroundColor: palette.ivory }]}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Celebratory Emblem + Static Molly Celebrate Pose */}
        <Animated.View
          style={[
            styles.emblemWrap,
            { opacity: ringOpacity, transform: [{ scale: ringScale }] },
          ]}
        >
          <View style={[styles.outerRing, { backgroundColor: palette.softCoral, borderColor: palette.border }]}>
            <View style={[styles.innerRing, { backgroundColor: palette.softSage }]}>
              <Image
                source={CompanionAssets.molly}
                style={styles.mollyImg}
                resizeMode="contain"
              />
            </View>

            <Animated.View
              style={[
                styles.starBadge,
                styles.starLeft,
                { backgroundColor: palette.white, borderColor: palette.border, transform: [{ translateY: starFloat }] },
              ]}
            >
              <Ionicons name="sparkles" size={16} color={palette.coral} />
            </Animated.View>

            <Animated.View
              style={[
                styles.starBadge,
                styles.starRight,
                { backgroundColor: palette.white, borderColor: palette.border, transform: [{ translateY: starFloat }] },
              ]}
            >
              <Ionicons name="checkmark-circle" size={16} color={palette.sage} />
            </Animated.View>
          </View>
        </Animated.View>

        {/* Personalized Greeting */}
        <StaggeredEntrance delay={120}>
          <Text style={[ONBOARDING_FONT.display, { color: palette.text, textAlign: 'center' }]}>
            Welcome, {firstName}!
          </Text>
          <Text
            style={[
              ONBOARDING_FONT.bodyStrong,
              { color: palette.coral, textAlign: 'center', marginTop: 6 },
            ]}
          >
            {motivation.headline}
          </Text>
        </StaggeredEntrance>

        {/* Realistic Motivational Message */}
        <StaggeredEntrance delay={200}>
          <Text
            style={[
              ONBOARDING_FONT.body,
              { color: palette.textSecondary, textAlign: 'center', marginTop: 10 },
            ]}
          >
            {motivation.body}
          </Text>
        </StaggeredEntrance>

        {/* Personalized Learning Summary Card */}
        <StaggeredEntrance delay={260} style={{ width: '100%', marginTop: 22 }}>
          <View style={[styles.summaryCard, { backgroundColor: palette.white, borderColor: palette.border }]}>
            <View style={styles.summaryRow}>
              <View style={[styles.pill, { backgroundColor: palette.softCoral }]}>
                <Text style={{ fontSize: 12, fontWeight: '700', color: palette.deepCoral }}>
                  {educationLevel} · {courseCategory}
                </Text>
              </View>
              <View style={[styles.pill, { backgroundColor: palette.softSage }]}>
                <Text style={{ fontSize: 12, fontWeight: '700', color: palette.sage }}>
                  {selectedSubjects.length} {selectedSubjects.length === 1 ? 'Subject' : 'Subjects'}
                </Text>
              </View>
            </View>

            <Text style={[ONBOARDING_FONT.caption, { color: palette.textSecondary, marginTop: 10 }]}>
              Ready in My Subjects:{' '}
              <Text style={{ fontWeight: '700', color: palette.text }}>
                {selectedSubjects.map((s) => s.name).slice(0, 5).join(', ')}
                {selectedSubjects.length > 5 ? ` +${selectedSubjects.length - 5} more` : ''}
              </Text>
            </Text>

            {isGuest ? (
              <Text style={[ONBOARDING_FONT.caption, { color: palette.textMuted, marginTop: 6 }]}>
                Saved locally in Guest mode · Link an account anytime in Settings.
              </Text>
            ) : null}
          </View>
        </StaggeredEntrance>
      </ScrollView>

      <StaggeredEntrance delay={320} style={styles.footer}>
        <OnboardingPrimaryButton label="LET'S START LEARNING" onPress={onStartLearning} />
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
    paddingTop: 20,
    paddingBottom: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emblemWrap: {
    marginBottom: 24,
  },
  outerRing: {
    width: 190,
    height: 190,
    borderRadius: 95,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  innerRing: {
    width: 144,
    height: 144,
    borderRadius: 72,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mollyImg: {
    width: 128,
    height: 128,
  },
  starBadge: {
    position: 'absolute',
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  starLeft: {
    top: 16,
    left: 6,
  },
  starRight: {
    bottom: 18,
    right: 6,
  },
  summaryCard: {
    borderRadius: ONBOARDING_RADII.md,
    borderWidth: 1,
    padding: 16,
  },
  summaryRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  pill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  footer: {
    paddingHorizontal: 24,
    paddingBottom: 18,
    paddingTop: 8,
  },
});
