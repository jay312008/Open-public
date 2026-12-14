import React, { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useTheme } from '@/theme/ThemeContext';
import { useApp } from '@/store/AppContext';
import { AuthUserSummary, syncProfileToCloud } from '@/services/auth/authService';
import { useProductTour } from '@/tour/TourContext';
import {
  AcademicLevelId,
  clearOnboardingDraft,
  CourseCategoryId,
  getCourseCategoriesForLevel,
  getSubjectsForLevelAndCategory,
  loadOnboardingDraft,
  mapCategoryToAcademicStream,
  mergeGuestAndCloudProfile,
  OnboardingStepId,
  revalidateSubjectIds,
  saveOnboardingDraft,
  suggestUsernameFromName,
} from '@/onboarding/onboardingService';
import { getOnboardingPalette } from '@/onboarding/onboardingTheme';
import { OnboardingHeader } from '@/onboarding/OnboardingPrimitives';
import { WelcomeStep } from '@/onboarding/steps/WelcomeStep';
import { PersonalInfoStep } from '@/onboarding/steps/PersonalInfoStep';
import { EducationLevelStep } from '@/onboarding/steps/EducationLevelStep';
import { CourseCategoryStep } from '@/onboarding/steps/CourseCategoryStep';
import { SubjectSelectionStep } from '@/onboarding/steps/SubjectSelectionStep';
import { SummaryStep } from '@/onboarding/steps/SummaryStep';
import { AccountStep } from '@/onboarding/steps/AccountStep';
import { CelebrationStep } from '@/onboarding/steps/CelebrationStep';

const FORM_STEPS: OnboardingStepId[] = [
  'personal',
  'level',
  'category',
  'subjects',
  'summary',
  'account',
];

export default function OnboardingScreen() {
  const { isDark } = useTheme();
  const palette = getOnboardingPalette(isDark);
  const router = useRouter();
  const { profile, subjects, updateProfile, updateTeacherConfig, logStudyActivity } = useApp();
  const { promptTourIfEligible } = useProductTour();

  const [draftHydrated, setDraftHydrated] = useState(false);
  const [step, setStep] = useState<OnboardingStepId>('welcome');
  const [displayName, setDisplayName] = useState(
    profile.displayName && profile.displayName !== 'Alex Johnson' ? profile.displayName : ''
  );
  const [username, setUsername] = useState('');
  const [educationLevel, setEducationLevel] = useState<AcademicLevelId>('O-Level');
  const [courseCategory, setCourseCategory] = useState<CourseCategoryId>('Science');
  const [selectedSubjectIds, setSelectedSubjectIds] = useState<string[]>([]);
  const [likesNovels, setLikesNovels] = useState(false);
  const [authMethod, setAuthMethod] = useState<'google' | 'email' | 'guest' | null>(null);
  const [returnToSummary, setReturnToSummary] = useState(false);

  // Restore interrupted onboarding draft if onboarding isn't completed yet
  useEffect(() => {
    let mounted = true;
    loadOnboardingDraft().then((draft) => {
      if (!mounted) return;
      if (draft && !profile.onboardingComplete) {
        setStep(draft.step);
        if (draft.displayName) setDisplayName(draft.displayName);
        if (draft.username) setUsername(draft.username);
        setEducationLevel(draft.educationLevel);
        setCourseCategory(draft.courseCategory);
        if (draft.selectedSubjectIds.length > 0) {
          setSelectedSubjectIds(draft.selectedSubjectIds);
        }
        setAuthMethod(draft.authMethod);
      }
      setDraftHydrated(true);
    });
    return () => {
      mounted = false;
    };
  }, [profile.onboardingComplete]);

  // Persist draft automatically on every change
  useEffect(() => {
    if (!draftHydrated) return;
    if (step === 'celebration') return;
    void saveOnboardingDraft({
      step,
      displayName,
      username,
      educationLevel,
      courseCategory,
      selectedSubjectIds,
      likesNovels,
      authMethod,
      updatedAt: new Date().toISOString(),
    });
  }, [
    draftHydrated,
    step,
    displayName,
    username,
    educationLevel,
    courseCategory,
    selectedSubjectIds,
    authMethod,
  ]);

  const availableCategories = useMemo(
    () => getCourseCategoriesForLevel(subjects, educationLevel),
    [subjects, educationLevel]
  );

  // Ensure selected category is always valid for the chosen education level
  const effectiveCategory: CourseCategoryId = useMemo(() => {
    if (availableCategories.some((c) => c.id === courseCategory)) {
      return courseCategory;
    }
    return availableCategories[0]?.id ?? 'Science';
  }, [availableCategories, courseCategory]);

  const allLevelSubjects = useMemo(
    () =>
      [...subjects]
        .filter((s) => s.level.toLowerCase().includes(educationLevel.toLowerCase()))
        .sort((a, b) => a.name.localeCompare(b.name)),
    [subjects, educationLevel]
  );

  const availableSubjects = useMemo(
    () => getSubjectsForLevelAndCategory(subjects, educationLevel, effectiveCategory),
    [subjects, educationLevel, effectiveCategory]
  );

  const selectedSubjectObjs = useMemo(
    () => allLevelSubjects.filter((s) => selectedSubjectIds.includes(s.id)),
    [allLevelSubjects, selectedSubjectIds]
  );

  const handleSelectLevel = (nextLevel: AcademicLevelId) => {
    setEducationLevel(nextLevel);
    const nextCats = getCourseCategoriesForLevel(subjects, nextLevel);
    const nextCat = nextCats.some((c) => c.id === courseCategory)
      ? courseCategory
      : nextCats[0]?.id ?? 'Science';
    setCourseCategory(nextCat);
    setSelectedSubjectIds((prev) => revalidateSubjectIds(prev, subjects, nextLevel, nextCat));
  };

  const handleSelectCategory = (nextCat: CourseCategoryId) => {
    setCourseCategory(nextCat);
    setSelectedSubjectIds((prev) =>
      revalidateSubjectIds(prev, subjects, educationLevel, nextCat)
    );
  };

  const handleToggleSubject = (id: string) => {
    setSelectedSubjectIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const persistFinalProfile = async (
    method: 'google' | 'email' | 'guest',
    user?: AuthUserSummary | null,
    cloudProfile?: Partial<typeof profile> | null
  ) => {
    const cleanName = displayName.trim() || user?.displayName || 'Student';
    const cleanUsername =
      username.trim().replace(/^@/, '') || suggestUsernameFromName(cleanName);
    const finalSubjects =
      selectedSubjectObjs.length > 0
        ? selectedSubjectObjs
        : availableSubjects.slice(0, Math.min(3, availableSubjects.length));
    const chosenIds = finalSubjects.map((s) => s.id);
    const chosenNames = finalSubjects.map((s) => s.name);

    const localCandidate = {
      ...profile,
      displayName: cleanName,
      username: cleanUsername,
      email: user?.email || profile.email,
      educationLevel,
      academicStream: mapCategoryToAcademicStream(effectiveCategory),
      selectedSubjectIds: chosenIds,
      selectedSubjects: chosenNames,
      bio: `${educationLevel} (${effectiveCategory}) student · ${chosenNames.slice(0, 4).join(', ')}`,
      isSignedOut: false,
      onboardingComplete: true,
    };

    const merged =
      method === 'guest'
        ? localCandidate
        : {
            ...localCandidate,
            ...mergeGuestAndCloudProfile(localCandidate, cloudProfile ?? null),
            onboardingComplete: true,
            isSignedOut: false,
          };

    updateProfile(merged);
    updateTeacherConfig({
      onboardingCompleted: true,
    });

    if (method !== 'guest') {
      void syncProfileToCloud({ ...profile, ...merged });
    }
    logStudyActivity(`Completed Learnly onboarding (${educationLevel} · ${effectiveCategory})`);
    await clearOnboardingDraft();
  };

  const handleBack = () => {
    if (returnToSummary) {
      setReturnToSummary(false);
      setStep('summary');
      return;
    }
    const idx = FORM_STEPS.indexOf(step);
    if (idx <= 0) {
      setStep('welcome');
      return;
    }
    setStep(FORM_STEPS[idx - 1]);
  };

  const formStepIndex = FORM_STEPS.indexOf(step);
  const showHeader = formStepIndex >= 0;

  return (
    <SafeAreaView
      style={[styles.safe, { backgroundColor: palette.ivory }]}
      edges={['top', 'bottom']}
    >
      {showHeader ? (
        <OnboardingHeader
          stepNumber={formStepIndex + 1}
          totalSteps={FORM_STEPS.length}
          onBack={handleBack}
        />
      ) : null}

      <View style={styles.body}>
        {step === 'welcome' ? (
          <WelcomeStep
            onGetStarted={() => setStep('personal')}
            onAlreadyHaveAccount={() => router.push('/auth' as never)}
          />
        ) : null}

        {step === 'personal' ? (
          <PersonalInfoStep
            displayName={displayName}
            username={username}
            onChangeDisplayName={setDisplayName}
            onChangeUsername={setUsername}
            onContinue={() => {
              if (returnToSummary) {
                setReturnToSummary(false);
                setStep('summary');
              } else {
                setStep('level');
              }
            }}
          />
        ) : null}

        {step === 'level' ? (
          <EducationLevelStep
            displayName={displayName}
            selectedLevel={educationLevel}
            onSelectLevel={handleSelectLevel}
            onContinue={() => {
              if (availableCategories.length === 1) {
                const onlyCat = availableCategories[0].id;
                setCourseCategory(onlyCat);
                setSelectedSubjectIds((prev) =>
                  revalidateSubjectIds(prev, subjects, educationLevel, onlyCat)
                );
                setStep('subjects');
              } else {
                setStep('category');
              }
            }}
          />
        ) : null}

        {step === 'category' ? (
          <CourseCategoryStep
            educationLevel={educationLevel}
            categories={availableCategories}
            selectedCategory={effectiveCategory}
            onSelectCategory={handleSelectCategory}
            onContinue={() => {
              setSelectedSubjectIds((prev) =>
                revalidateSubjectIds(prev, subjects, educationLevel, effectiveCategory)
              );
              setStep('subjects');
            }}
          />
        ) : null}

        {step === 'subjects' ? (
          <SubjectSelectionStep
            educationLevel={educationLevel}
            courseCategory={effectiveCategory}
            subjects={availableSubjects}
            allLevelSubjects={allLevelSubjects}
            selectedSubjectIds={selectedSubjectIds}
            onToggleSubject={handleToggleSubject}
            likesNovels={likesNovels}
            onToggleNovels={() => setLikesNovels((v) => !v)}
            onContinue={() => {
              setReturnToSummary(false);
              setStep('summary');
            }}
          />
        ) : null}

        {step === 'summary' ? (
          <SummaryStep
            displayName={displayName}
            username={username}
            educationLevel={educationLevel}
            courseCategory={effectiveCategory}
            selectedSubjects={selectedSubjectObjs}
            onEditStep={(target) => {
              setReturnToSummary(true);
              setStep(target);
            }}
            onContinue={() => setStep('account')}
          />
        ) : null}

        {step === 'account' ? (
          <AccountStep
            displayName={displayName}
            onAuthenticated={async (method, user, cloud) => {
              setAuthMethod(method);
              await persistFinalProfile(method, user, cloud);
              setStep('celebration');
            }}
            onContinueAsGuest={async () => {
              setAuthMethod('guest');
              await persistFinalProfile('guest');
              setStep('celebration');
            }}
          />
        ) : null}

        {step === 'celebration' ? (
          <CelebrationStep
            displayName={displayName}
            educationLevel={educationLevel}
            courseCategory={effectiveCategory}
            selectedSubjects={selectedSubjectObjs}
            isGuest={authMethod === 'guest'}
            onStartLearning={() => {
              router.replace('/(tabs)' as never);
              setTimeout(() => {
                promptTourIfEligible();
              }, 350);
            }}
          />
        ) : null}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  body: {
    flex: 1,
  },
});
