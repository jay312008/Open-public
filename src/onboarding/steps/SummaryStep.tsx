import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import { SubjectItem } from '@/types/models';
import { useTheme } from '@/theme/ThemeContext';
import { getOnboardingPalette, ONBOARDING_FONT, ONBOARDING_RADII } from '../onboardingTheme';
import { OnboardingPrimaryButton, StaggeredEntrance } from '../OnboardingPrimitives';
import { AcademicLevelId, CourseCategoryId, OnboardingStepId } from '../onboardingService';

export function SummaryStep({
  displayName,
  username,
  educationLevel,
  courseCategory,
  selectedSubjects,
  onEditStep,
  onContinue,
}: {
  displayName: string;
  username: string;
  educationLevel: AcademicLevelId;
  courseCategory: CourseCategoryId;
  selectedSubjects: SubjectItem[];
  onEditStep: (step: OnboardingStepId) => void;
  onContinue: () => void;
}) {
  const { isDark, backgroundStyle, setBackgroundStyle, setMode } = useTheme();
  const palette = getOnboardingPalette(isDark);

  return (
    <View style={styles.flex}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <StaggeredEntrance delay={0}>
          <View style={[styles.eyebrowPill, { backgroundColor: palette.softSage }]}>
            <Ionicons name="checkmark-circle" size={14} color={palette.sage} />
            <Text style={{ fontSize: 11.5, fontWeight: '700', color: palette.sage }}>
              Personalized Profile Ready
            </Text>
          </View>
          <Text style={[ONBOARDING_FONT.h1, { color: palette.text, marginTop: 10 }]}>
            Your learning journey is taking shape!
          </Text>
          <Text style={[ONBOARDING_FONT.body, { color: palette.textSecondary, marginTop: 6 }]}>
            Review your setup below. You can adjust anything before saving.
          </Text>
        </StaggeredEntrance>

        {/* Student Profile Summary Card */}
        <StaggeredEntrance delay={80} style={{ marginTop: 22 }}>
          <View style={[styles.card, { backgroundColor: palette.white, borderColor: palette.border }]}>
            <View style={styles.cardHeader}>
              <Text style={[ONBOARDING_FONT.eyebrow, { color: palette.textSecondary }]}>
                Student Profile
              </Text>
              <AnimatedPressable onPress={() => onEditStep('personal')} style={styles.editBtn}>
                <Ionicons name="pencil-outline" size={13} color={palette.coral} />
                <Text style={{ fontSize: 12, fontWeight: '700', color: palette.coral }}>Edit</Text>
              </AnimatedPressable>
            </View>
            <Text style={[ONBOARDING_FONT.h2, { color: palette.text, fontSize: 20 }]}>
              {displayName.trim()}
            </Text>
            {username.trim() ? (
              <Text style={[ONBOARDING_FONT.caption, { color: palette.textSecondary, marginTop: 2 }]}>
                @{username.trim().replace(/^@/, '')}
              </Text>
            ) : null}
          </View>
        </StaggeredEntrance>

        {/* Academic Track Card */}
        <StaggeredEntrance delay={140} style={{ marginTop: 12 }}>
          <View style={[styles.card, { backgroundColor: palette.white, borderColor: palette.border }]}>
            <View style={styles.cardHeader}>
              <Text style={[ONBOARDING_FONT.eyebrow, { color: palette.textSecondary }]}>
                Academic Path
              </Text>
              <AnimatedPressable onPress={() => onEditStep('level')} style={styles.editBtn}>
                <Ionicons name="pencil-outline" size={13} color={palette.coral} />
                <Text style={{ fontSize: 12, fontWeight: '700', color: palette.coral }}>Edit</Text>
              </AnimatedPressable>
            </View>

            <View style={styles.pathRow}>
              <View style={[styles.pathPill, { backgroundColor: palette.softCoral }]}>
                <Ionicons name="school-outline" size={15} color={palette.deepCoral} />
                <Text style={{ fontSize: 13.5, fontWeight: '700', color: palette.deepCoral }}>
                  {educationLevel}
                </Text>
              </View>
              <AnimatedPressable
                onPress={() => onEditStep('category')}
                style={[styles.pathPill, { backgroundColor: palette.softNeutral }]}
              >
                <Ionicons name="compass-outline" size={15} color={palette.text} />
                <Text style={{ fontSize: 13.5, fontWeight: '700', color: palette.text }}>
                  {courseCategory}
                </Text>
              </AnimatedPressable>
            </View>
          </View>
        </StaggeredEntrance>

        {/* Selected Subjects Card */}
        <StaggeredEntrance delay={200} style={{ marginTop: 12 }}>
          <View style={[styles.card, { backgroundColor: palette.white, borderColor: palette.border }]}>
            <View style={styles.cardHeader}>
              <Text style={[ONBOARDING_FONT.eyebrow, { color: palette.textSecondary }]}>
                Selected Subjects ({selectedSubjects.length})
              </Text>
              <AnimatedPressable onPress={() => onEditStep('subjects')} style={styles.editBtn}>
                <Ionicons name="pencil-outline" size={13} color={palette.coral} />
                <Text style={{ fontSize: 12, fontWeight: '700', color: palette.coral }}>Edit</Text>
              </AnimatedPressable>
            </View>

            <View style={styles.subjectChips}>
              {selectedSubjects.map((sub) => (
                <View
                  key={sub.id}
                  style={[
                    styles.subjectChip,
                    { backgroundColor: palette.softNeutral, borderColor: palette.border },
                  ]}
                >
                  <Ionicons
                    name={(sub.icon as keyof typeof Ionicons.glyphMap) || 'book-outline'}
                    size={13}
                    color={palette.coral}
                  />
                  <Text style={{ fontSize: 12.5, fontWeight: '700', color: palette.text }}>
                    {sub.name}
                  </Text>
                </View>
              ))}
            </View>
          </View>
        </StaggeredEntrance>

        {/* App Theme & Background Style Picker */}
        <StaggeredEntrance delay={240} style={{ marginTop: 12 }}>
          <View style={[styles.card, { backgroundColor: palette.white, borderColor: palette.border }]}>
            <Text style={[ONBOARDING_FONT.eyebrow, { color: palette.textSecondary, marginBottom: 8 }]}>
              Background Style
            </Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {(
                [
                  { id: 'pink', label: 'Pink (Default)', swatch: '#FFE3DC', dark: false },
                  { id: 'blue', label: 'Light Blue', swatch: '#DCEEFF', dark: false },
                  { id: 'red', label: 'Light Red', swatch: '#FFD6D6', dark: false },
                  { id: 'yellow', label: 'Light Yellow', swatch: '#FFF0B8', dark: false },
                  { id: 'dark', label: 'Dark Mode', swatch: '#13161A', dark: true },
                ] as const
              ).map((opt) => {
                const active = opt.dark ? isDark : !isDark && backgroundStyle === opt.id;
                return (
                  <AnimatedPressable
                    key={opt.id}
                    onPress={() => {
                      if (opt.dark) {
                        setMode('dark');
                      } else {
                        setBackgroundStyle(opt.id);
                        setMode('light');
                      }
                    }}
                    style={[
                      styles.subjectChip,
                      {
                        backgroundColor: palette.softNeutral,
                        borderColor: active ? palette.coral : palette.border,
                        borderWidth: active ? 1.8 : 1,
                      },
                    ]}
                  >
                    <View
                      style={{
                        width: 13,
                        height: 13,
                        borderRadius: 7,
                        backgroundColor: opt.swatch,
                        borderWidth: 1,
                        borderColor: 'rgba(0,0,0,0.2)',
                      }}
                    />
                    <Text style={{ fontSize: 12.5, fontWeight: '700', color: palette.text }}>
                      {opt.label}
                    </Text>
                  </AnimatedPressable>
                );
              })}
            </View>
          </View>
        </StaggeredEntrance>
      </ScrollView>

      <View style={styles.footer}>
        <OnboardingPrimaryButton label="Looks Great, Continue" onPress={onContinue} />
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
  eyebrowPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  card: {
    borderRadius: ONBOARDING_RADII.md,
    borderWidth: 1,
    padding: 16,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  editBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  pathRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  pathPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
  },
  subjectChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  subjectChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: ONBOARDING_RADII.sm,
    borderWidth: 1,
  },
  footer: {
    paddingHorizontal: 24,
    paddingBottom: 16,
    paddingTop: 8,
  },
});
