import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import { SubjectItem } from '@/types/models';
import { useTheme } from '@/theme/ThemeContext';
import { getOnboardingPalette, ONBOARDING_FONT, ONBOARDING_RADII } from '../onboardingTheme';
import { OnboardingPrimaryButton, StaggeredEntrance } from '../OnboardingPrimitives';
import { AcademicLevelId, CourseCategoryId } from '../onboardingService';

export function SubjectSelectionStep({
  educationLevel,
  courseCategory,
  subjects,
  allLevelSubjects,
  selectedSubjectIds,
  onToggleSubject,
  likesNovels,
  onToggleNovels,
  onContinue,
}: {
  educationLevel: AcademicLevelId;
  courseCategory: CourseCategoryId;
  subjects: SubjectItem[];
  allLevelSubjects?: SubjectItem[];
  selectedSubjectIds: string[];
  onToggleSubject: (id: string) => void;
  likesNovels?: boolean;
  onToggleNovels?: () => void;
  onContinue: () => void;
}) {
  const { isDark } = useTheme();
  const palette = getOnboardingPalette(isDark);
  const [search, setSearch] = useState('');
  const [showAllLevel, setShowAllLevel] = useState(false);

  const hasExtraLevelSubjects =
    Boolean(allLevelSubjects && allLevelSubjects.length > subjects.length);
  const activePool = showAllLevel && allLevelSubjects ? allLevelSubjects : subjects;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return activePool;
    return activePool.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.id.toLowerCase().includes(q) ||
        (s.code?.toLowerCase().includes(q) ?? false)
    );
  }, [activePool, search]);

  const count = selectedSubjectIds.length;
  const showSearch = activePool.length >= 4;

  return (
    <View style={styles.flex}>
      <View style={styles.topArea}>
        <StaggeredEntrance delay={0}>
          <View style={styles.eyebrowRow}>
            <Text style={[ONBOARDING_FONT.eyebrow, { color: palette.coral }]}>
              {educationLevel} · {showAllLevel ? 'All Subjects' : courseCategory}
            </Text>
            <View style={[styles.countPill, { backgroundColor: count > 0 ? palette.softSage : palette.softNeutral }]}>
              <Text
                style={{
                  fontSize: 11.5,
                  fontWeight: '700',
                  color: count > 0 ? palette.sage : palette.textSecondary,
                }}
              >
                {count} {count === 1 ? 'subject' : 'subjects'} selected
              </Text>
            </View>
          </View>

          <Text style={[ONBOARDING_FONT.h1, { color: palette.text, marginTop: 4 }]}>
            Choose your subjects
          </Text>
          <Text style={[ONBOARDING_FONT.body, { color: palette.textSecondary, marginTop: 4 }]}>
            These will configure My Subjects, quizzes, and Molly&apos;s guidance.
          </Text>
        </StaggeredEntrance>

        {hasExtraLevelSubjects ? (
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
            <AnimatedPressable
              onPress={() => setShowAllLevel(false)}
              style={{
                flex: 1,
                paddingVertical: 8,
                paddingHorizontal: 10,
                borderRadius: ONBOARDING_RADII.pill,
                backgroundColor: !showAllLevel ? palette.coral : palette.white,
                borderWidth: 1,
                borderColor: !showAllLevel ? palette.coral : palette.border,
                alignItems: 'center',
              }}
            >
              <Text
                style={{
                  fontSize: 12,
                  fontWeight: '700',
                  color: !showAllLevel ? '#FFFFFF' : palette.textSecondary,
                }}
                numberOfLines={1}
              >
                {courseCategory} ({subjects.length})
              </Text>
            </AnimatedPressable>
            <AnimatedPressable
              onPress={() => setShowAllLevel(true)}
              style={{
                flex: 1,
                paddingVertical: 8,
                paddingHorizontal: 10,
                borderRadius: ONBOARDING_RADII.pill,
                backgroundColor: showAllLevel ? palette.coral : palette.white,
                borderWidth: 1,
                borderColor: showAllLevel ? palette.coral : palette.border,
                alignItems: 'center',
              }}
            >
              <Text
                style={{
                  fontSize: 12,
                  fontWeight: '700',
                  color: showAllLevel ? '#FFFFFF' : palette.textSecondary,
                }}
                numberOfLines={1}
              >
                All {educationLevel} ({allLevelSubjects?.length ?? subjects.length})
              </Text>
            </AnimatedPressable>
          </View>
        ) : null}

        {showSearch ? (
          <View
            style={[
              styles.searchBox,
              { backgroundColor: palette.white, borderColor: palette.border },
            ]}
          >
            <Ionicons name="search-outline" size={17} color={palette.textSecondary} />
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder={`Search ${educationLevel} subjects (e.g. ICT, Physics)...`}
              placeholderTextColor={palette.textMuted}
              style={[styles.searchInput, { color: palette.text }]}
              accessibilityLabel="Search subjects"
            />
            {search.length > 0 ? (
              <AnimatedPressable onPress={() => setSearch('')} accessibilityLabel="Clear search">
                <Ionicons name="close-circle" size={17} color={palette.textMuted} />
              </AnimatedPressable>
            ) : null}
          </View>
        ) : null}
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {subjects.length === 0 ? (
          <View style={[styles.emptyBox, { backgroundColor: palette.white, borderColor: palette.border }]}>
            <Ionicons name="book-outline" size={28} color={palette.coral} />
            <Text style={[ONBOARDING_FONT.h2, { color: palette.text, textAlign: 'center' }]}>
              No subjects found for this filter
            </Text>
            <Text style={[ONBOARDING_FONT.caption, { color: palette.textSecondary, textAlign: 'center' }]}>
              Try going back to pick a different course category or Hybrid.
            </Text>
          </View>
        ) : filtered.length === 0 ? (
          <View style={[styles.emptyBox, { backgroundColor: palette.white, borderColor: palette.border }]}>
            <Text style={[ONBOARDING_FONT.bodyStrong, { color: palette.text }]}>
              No subjects match &ldquo;{search}&rdquo;
            </Text>
            <Text style={[ONBOARDING_FONT.caption, { color: palette.textSecondary }]}>
              Clear the search box to see all {subjects.length} {educationLevel} subjects.
            </Text>
          </View>
        ) : (
          <View style={styles.list}>
            {filtered.map((sub) => {
              const selected = selectedSubjectIds.includes(sub.id);
              const topicCount = sub.topics?.length ?? 0;
              return (
                <AnimatedPressable
                  key={sub.id}
                  onPress={() => onToggleSubject(sub.id)}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: selected }}
                  accessibilityLabel={sub.name}
                  style={[
                    styles.subjectTile,
                    {
                      backgroundColor: selected ? palette.softCoral : palette.white,
                      borderColor: selected ? palette.coral : palette.border,
                      borderWidth: selected ? 1.8 : 1,
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.subjectIcon,
                      {
                        backgroundColor: selected
                          ? palette.coral
                          : isDark
                            ? palette.softNeutral
                            : sub.bgTint || palette.softNeutral,
                      },
                    ]}
                  >
                    <Ionicons
                      name={(sub.icon as keyof typeof Ionicons.glyphMap) || 'book-outline'}
                      size={18}
                      color={selected ? '#FFFFFF' : sub.color || palette.coral}
                    />
                  </View>

                  <View style={{ flex: 1 }}>
                    <Text style={[ONBOARDING_FONT.bodyStrong, { color: palette.text }]} numberOfLines={1}>
                      {sub.name}
                    </Text>
                    <Text style={[ONBOARDING_FONT.caption, { color: palette.textSecondary }]} numberOfLines={1}>
                      {sub.code ? `${sub.code} · ` : ''}
                      {topicCount} {topicCount === 1 ? 'topic' : 'topics'}
                    </Text>
                  </View>

                  <View
                    style={[
                      styles.checkbox,
                      {
                        backgroundColor: selected ? palette.coral : 'transparent',
                        borderColor: selected ? palette.coral : palette.border,
                      },
                    ]}
                  >
                    {selected ? <Ionicons name="checkmark" size={14} color="#FFFFFF" /> : null}
                  </View>
                </AnimatedPressable>
              );
            })}
          </View>
        )}
      </ScrollView>

      <View style={styles.footer}>
        <OnboardingPrimaryButton
          label={count > 0 ? `Continue (${count} selected)` : 'Select at least 1 subject'}
          onPress={onContinue}
          disabled={count === 0}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  topArea: {
    paddingHorizontal: 24,
    paddingTop: 8,
    paddingBottom: 10,
    gap: 10,
  },
  eyebrowRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  countPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: ONBOARDING_RADII.md,
    borderWidth: 1,
    paddingHorizontal: 12,
    height: 44,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    fontWeight: '500',
  },
  scrollContent: {
    paddingHorizontal: 24,
    paddingBottom: 20,
  },
  list: {
    gap: 10,
  },
  subjectTile: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: ONBOARDING_RADII.md,
  },
  subjectIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 8,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyBox: {
    padding: 24,
    borderRadius: ONBOARDING_RADII.md,
    borderWidth: 1,
    alignItems: 'center',
    gap: 8,
    marginTop: 12,
  },
  footer: {
    paddingHorizontal: 24,
    paddingBottom: 16,
    paddingTop: 8,
  },
});
