import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '@/theme/ThemeContext';
import { getOnboardingPalette, ONBOARDING_FONT } from '../onboardingTheme';
import {
  OnboardingPrimaryButton,
  OnboardingSelectionCard,
  StaggeredEntrance,
} from '../OnboardingPrimitives';
import { ACADEMIC_LEVELS, AcademicLevelId } from '../onboardingService';

export function EducationLevelStep({
  displayName,
  selectedLevel,
  onSelectLevel,
  onContinue,
}: {
  displayName: string;
  selectedLevel: AcademicLevelId | null;
  onSelectLevel: (level: AcademicLevelId) => void;
  onContinue: () => void;
}) {
  const { isDark } = useTheme();
  const palette = getOnboardingPalette(isDark);
  const firstName = displayName.trim().split(' ')[0];

  return (
    <View style={styles.flex}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <StaggeredEntrance delay={0}>
          {firstName ? (
            <Text style={[ONBOARDING_FONT.eyebrow, { color: palette.coral, marginBottom: 6 }]}>
              For {firstName}
            </Text>
          ) : null}
          <Text style={[ONBOARDING_FONT.h1, { color: palette.text }]}>
            What level are you studying?
          </Text>
          <Text style={[ONBOARDING_FONT.body, { color: palette.textSecondary, marginTop: 6 }]}>
            Let&apos;s personalize your learning experience to match your education level.
          </Text>
        </StaggeredEntrance>

        <View style={styles.cards}>
          {ACADEMIC_LEVELS.map((lvl, idx) => (
            <StaggeredEntrance key={lvl.id} delay={60 + idx * 50}>
              <OnboardingSelectionCard
                title={lvl.title}
                subtitle={lvl.subtitle}
                badge={lvl.badge}
                icon={lvl.icon}
                selected={selectedLevel === lvl.id}
                onPress={() => onSelectLevel(lvl.id)}
              />
            </StaggeredEntrance>
          ))}
        </View>
      </ScrollView>

      <View style={styles.footer}>
        <OnboardingPrimaryButton
          label="Continue"
          onPress={onContinue}
          disabled={!selectedLevel}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 24,
    paddingTop: 12,
    paddingBottom: 24,
  },
  cards: {
    marginTop: 24,
    gap: 12,
  },
  footer: {
    paddingHorizontal: 24,
    paddingBottom: 16,
    paddingTop: 8,
  },
});
