import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '@/theme/ThemeContext';
import { getOnboardingPalette, ONBOARDING_FONT } from '../onboardingTheme';
import {
  OnboardingPrimaryButton,
  OnboardingSelectionCard,
  StaggeredEntrance,
} from '../OnboardingPrimitives';
import {
  AcademicLevelId,
  CourseCategoryId,
  CourseCategoryOption,
} from '../onboardingService';

export function CourseCategoryStep({
  educationLevel,
  categories,
  selectedCategory,
  onSelectCategory,
  onContinue,
}: {
  educationLevel: AcademicLevelId;
  categories: CourseCategoryOption[];
  selectedCategory: CourseCategoryId | null;
  onSelectCategory: (cat: CourseCategoryId) => void;
  onContinue: () => void;
}) {
  const { isDark } = useTheme();
  const palette = getOnboardingPalette(isDark);

  return (
    <View style={styles.flex}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <StaggeredEntrance delay={0}>
          <Text style={[ONBOARDING_FONT.eyebrow, { color: palette.coral, marginBottom: 6 }]}>
            {educationLevel}
          </Text>
          <Text style={[ONBOARDING_FONT.h1, { color: palette.text }]}>
            Which academic path are you following?
          </Text>
          <Text style={[ONBOARDING_FONT.body, { color: palette.textSecondary, marginTop: 6 }]}>
            Choose your course so we can show you the {educationLevel} subjects that matter to you.
          </Text>
        </StaggeredEntrance>

        <View style={styles.cards}>
          {categories.map((cat, idx) => (
            <StaggeredEntrance key={cat.id} delay={60 + idx * 45}>
              <OnboardingSelectionCard
                title={cat.title}
                subtitle={cat.subtitle}
                badge={`${cat.subjectCount} subjects`}
                icon={cat.icon}
                selected={selectedCategory === cat.id}
                onPress={() => onSelectCategory(cat.id)}
              />
            </StaggeredEntrance>
          ))}
        </View>
      </ScrollView>

      <View style={styles.footer}>
        <OnboardingPrimaryButton
          label="Continue"
          onPress={onContinue}
          disabled={!selectedCategory}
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
