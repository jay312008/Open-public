import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { AppBackground } from '@/components/AppBackground';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import { CompanionAvatar } from '@/components/CompanionAvatar';
import { COMPANION_REGISTRY, CompanionId } from '@/constants/assets';
import { useTheme } from '@/theme/ThemeContext';
import { useApp } from '@/store/AppContext';
import {
  getPersonalityById,
  TEACHER_PERSONALITIES,
  TeacherPersonalityId,
} from '@/services/teaching/TeacherPersonalityConfig';
import {
  speakTextEngine,
  stopSpeechEngine,
  unlockSpeechEngine,
} from '@/services/voice/WebAudioSpeech';

const LEVELS = [
  { id: 'Secondary / O-Level', label: 'Secondary / O-Level', sub: 'GCE O-Level, WAEC, High School' },
  { id: 'High School / A-Level', label: 'High School / A-Level', sub: 'GCE A-Level, IB, AP' },
  { id: 'University / Undergraduate', label: 'University / College', sub: 'Degree, Engineering, Medicine, CS' },
];

const GOALS = [
  { id: 'exams', label: 'Ace Upcoming Exams', icon: 'trophy-outline' as const },
  { id: 'understand', label: 'Understand Tough Topics', icon: 'bulb-outline' as const },
  { id: 'practice', label: 'Daily Practice & Quizzes', icon: 'checkmark-done-outline' as const },
  { id: 'homework', label: 'Homework & Past Papers', icon: 'document-text-outline' as const },
];

const PRIORITY_SUBJECTS = [
  'Mathematics',
  'Physics',
  'Chemistry',
  'Biology',
  'Computer Science',
  'Economics',
  'English Language',
  'Geography',
  'History',
  'Accounting',
];

export default function OnboardingScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const {
    profile,
    teacherConfig,
    updateProfile,
    updateTeacherConfig,
    setCompanion,
    logStudyActivity,
  } = useApp();

  const [step, setStep] = useState<0 | 1 | 2 | 3>(0);
  const [name, setName] = useState(
    profile.displayName === 'Alex Johnson' ? '' : profile.displayName
  );
  const [educationLevel, setEducationLevel] = useState(profile.educationLevel || LEVELS[0].id);
  const [goalId, setGoalId] = useState('exams');
  const [companionId, setCompanionId] = useState<CompanionId>(
    teacherConfig.characterId || profile.companionId || 'molly'
  );
  const [personalityId, setPersonalityId] = useState<TeacherPersonalityId>(
    teacherConfig.personalityId || 'friendly'
  );
  const [pickedSubjects, setPickedSubjects] = useState<string[]>(['Mathematics', 'Physics']);

  const totalSteps = 4;
  const progressPct = Math.round(((step + 1) / totalSteps) * 100);
  const activePersonality = getPersonalityById(personalityId);

  const toggleSubject = (sub: string) => {
    setPickedSubjects((prev) =>
      prev.includes(sub)
        ? prev.length > 1
          ? prev.filter((s) => s !== sub)
          : prev
        : prev.length < 5
          ? [...prev, sub]
          : prev
    );
  };

  const previewPersonality = (pId: TeacherPersonalityId) => {
    unlockSpeechEngine();
    const p = getPersonalityById(pId);
    speakTextEngine(p.previewLine, {
      language: teacherConfig.language || 'en-US',
      pitch: p.defaultPitch,
      rate: p.defaultRate,
    });
  };

  const finishOnboarding = (skipped = false) => {
    stopSpeechEngine();
    const cleanName = name.trim() || profile.displayName || 'Student';
    const goalLabel = GOALS.find((g) => g.id === goalId)?.label ?? 'Ace Upcoming Exams';
    updateProfile({
      displayName: cleanName,
      educationLevel,
      companionId,
      selectedSubjects: pickedSubjects,
      bio: skipped
        ? profile.bio
        : `${educationLevel} student focusing on ${pickedSubjects.slice(0, 3).join(', ')} · Goal: ${goalLabel}.`,
      onboardingComplete: true,
    });
    setCompanion(companionId);
    updateTeacherConfig({
      characterId: companionId,
      personalityId,
      onboardingCompleted: true,
    });
    logStudyActivity(`Completed LearnyMol setup (${educationLevel}, ${activePersonality.name})`);
    router.replace('/(tabs)' as never);
  };

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        {/* Top Progress Header */}
        <View style={styles.topRow}>
          {step > 0 ? (
            <AnimatedPressable
              onPress={() => setStep((s) => Math.max(0, s - 1) as 0 | 1 | 2 | 3)}
              style={[styles.backBtn, { backgroundColor: colors.surface }]}
              accessibilityLabel="Previous step"
            >
              <Ionicons name="chevron-back" size={19} color={colors.text} />
            </AnimatedPressable>
          ) : (
            <View style={{ width: 36 }} />
          )}

          <View style={[styles.track, { backgroundColor: colors.surfaceMuted }]}>
            <View style={[styles.fill, { width: `${progressPct}%`, backgroundColor: colors.coral }]} />
          </View>

          <AnimatedPressable onPress={() => finishOnboarding(true)}>
            <Text style={{ fontSize: 13, fontWeight: '800', color: colors.textSecondary }}>Skip</Text>
          </AnimatedPressable>
        </View>

        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          {/* STEP 0: WELCOME & NAME */}
          {step === 0 && (
            <View style={styles.stepWrap}>
              <View style={styles.heroWrap}>
                <CompanionAvatar companionId={companionId} mood="happy" size={108} />
                <Text style={[styles.heroTitle, { color: colors.text }]}>
                  Welcome to LearnyMol
                </Text>
                <Text style={[styles.heroSub, { color: colors.textSecondary }]}>
                  Your personal AI tutor, live interactive whiteboard, and exam prep studio — built to help you truly understand every subject.
                </Text>
              </View>

              <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <Text style={[styles.label, { color: colors.text }]}>What should we call you?</Text>
                <TextInput
                  value={name}
                  onChangeText={setName}
                  placeholder="Enter your first name..."
                  placeholderTextColor={colors.textMuted}
                  style={[
                    styles.input,
                    { backgroundColor: colors.surfaceMuted, borderColor: colors.border, color: colors.text },
                  ]}
                />
              </View>

              <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                {[
                  { icon: 'easel-outline' as const, title: 'Live AI Whiteboard', sub: 'Step-by-step teaching with voice & instant interruption' },
                  { icon: 'create-outline' as const, title: 'Student Practice Workspace', sub: 'Write or draw your steps and get marked by Molly' },
                  { icon: 'timer-outline' as const, title: 'Timed Exams & Focus Sprints', sub: 'Prepare under real exam conditions with Weak Topic Radar' },
                ].map((item) => (
                  <View key={item.title} style={styles.featureRow}>
                    <View style={[styles.featureIcon, { backgroundColor: colors.surfaceCoralSoft }]}>
                      <Ionicons name={item.icon} size={18} color={colors.coral} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 13.5, fontWeight: '800', color: colors.text }}>{item.title}</Text>
                      <Text style={{ fontSize: 12, color: colors.textSecondary }}>{item.sub}</Text>
                    </View>
                  </View>
                ))}
              </View>
            </View>
          )}

          {/* STEP 1: LEVEL & GOAL */}
          {step === 1 && (
            <View style={styles.stepWrap}>
              <Text style={[styles.stepHeading, { color: colors.text }]}>
                Tell us your study level
              </Text>
              <Text style={[styles.stepSub, { color: colors.textSecondary }]}>
                Molly adapts every explanation, quiz, and formula to match your curriculum.
              </Text>

              <View style={{ gap: 10 }}>
                {LEVELS.map((lvl) => {
                  const active = educationLevel === lvl.id;
                  return (
                    <AnimatedPressable
                      key={lvl.id}
                      onPress={() => setEducationLevel(lvl.id)}
                      style={[
                        styles.choiceCard,
                        {
                          backgroundColor: active ? colors.surfaceCoralSoft : colors.surface,
                          borderColor: active ? colors.coral : colors.border,
                        },
                      ]}
                    >
                      <View style={{ flex: 1 }}>
                        <Text style={{ fontSize: 14.5, fontWeight: '800', color: colors.text }}>{lvl.label}</Text>
                        <Text style={{ fontSize: 12, color: colors.textSecondary }}>{lvl.sub}</Text>
                      </View>
                      {active && <Ionicons name="checkmark-circle" size={22} color={colors.coral} />}
                    </AnimatedPressable>
                  );
                })}
              </View>

              <Text style={[styles.label, { color: colors.text, marginTop: 8 }]}>Main goal right now</Text>
              <View style={styles.goalGrid}>
                {GOALS.map((g) => {
                  const active = goalId === g.id;
                  return (
                    <AnimatedPressable
                      key={g.id}
                      onPress={() => setGoalId(g.id)}
                      style={[
                        styles.goalTile,
                        {
                          backgroundColor: active ? colors.surfaceMint : colors.surface,
                          borderColor: active ? colors.mintDark : colors.border,
                        },
                      ]}
                    >
                      <Ionicons name={g.icon} size={20} color={active ? colors.mintDark : colors.textSecondary} />
                      <Text style={{ fontSize: 12.5, fontWeight: '800', color: colors.text, textAlign: 'center' }}>
                        {g.label}
                      </Text>
                    </AnimatedPressable>
                  );
                })}
              </View>
            </View>
          )}

          {/* STEP 2: COMPANION & TEACHING PERSONALITY */}
          {step === 2 && (
            <View style={styles.stepWrap}>
              <Text style={[styles.stepHeading, { color: colors.text }]}>
                Choose your AI Teacher
              </Text>
              <Text style={[styles.stepSub, { color: colors.textSecondary }]}>
                Pick your companion and teaching style — tap any personality to hear how they teach!
              </Text>

              <View style={styles.compGrid}>
                {COMPANION_REGISTRY.map((c) => {
                  const active = companionId === c.id;
                  return (
                    <AnimatedPressable
                      key={c.id}
                      onPress={() => setCompanionId(c.id)}
                      style={[
                        styles.compCard,
                        {
                          backgroundColor: active ? colors.surfaceCoralSoft : colors.surface,
                          borderColor: active ? colors.coral : colors.border,
                        },
                      ]}
                    >
                      <CompanionAvatar companionId={c.id} size={46} />
                      <Text style={{ fontSize: 13.5, fontWeight: '800', color: colors.text }}>{c.name}</Text>
                      <Text style={{ fontSize: 11, color: colors.textSecondary }}>{c.subtitle}</Text>
                    </AnimatedPressable>
                  );
                })}
              </View>

              <Text style={[styles.label, { color: colors.text, marginTop: 4 }]}>Teaching Personality</Text>
              <View style={{ gap: 8 }}>
                {TEACHER_PERSONALITIES.map((p) => {
                  const active = personalityId === p.id;
                  return (
                    <View key={p.id} style={{ gap: 5 }}>
                      <AnimatedPressable
                        onPress={() => {
                          setPersonalityId(p.id);
                          previewPersonality(p.id);
                        }}
                        style={[
                          styles.choiceCard,
                          {
                            backgroundColor: active ? `${p.accent}18` : colors.surface,
                            borderColor: active ? p.accent : colors.border,
                          },
                        ]}
                      >
                        <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: p.accent }} />
                        <View style={{ flex: 1 }}>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                            <Text style={{ fontSize: 13.5, fontWeight: '800', color: colors.text }}>{p.name}</Text>
                            {p.warningTitle && (
                              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3, backgroundColor: '#FEE2E2', paddingHorizontal: 6, paddingVertical: 1.5, borderRadius: 6 }}>
                                <Ionicons name="warning" size={10} color="#B91C1C" />
                                <Text style={{ fontSize: 9.5, fontWeight: '900', color: '#B91C1C' }}>WARNING</Text>
                              </View>
                            )}
                          </View>
                          <Text style={{ fontSize: 11.5, color: colors.textSecondary }}>{p.tagline}</Text>
                        </View>
                        <Ionicons name="volume-high-outline" size={16} color={active ? p.accent : colors.textMuted} />
                      </AnimatedPressable>
                      {p.warningMessage && (
                        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 6, padding: 9, borderRadius: 10, backgroundColor: '#FEF2F2', borderWidth: 1, borderColor: '#FCA5A5' }}>
                          <Ionicons name="warning" size={14} color="#B91C1C" style={{ marginTop: 1 }} />
                          <Text style={{ flex: 1, fontSize: 11, color: '#7F1D1D', lineHeight: 15 }}>
                            <Text style={{ fontWeight: '900' }}>{p.warningTitle}: </Text>
                            {p.warningMessage}
                          </Text>
                        </View>
                      )}
                    </View>
                  );
                })}
              </View>
            </View>
          )}

          {/* STEP 3: PRIORITY SUBJECTS & LAUNCH */}
          {step === 3 && (
            <View style={styles.stepWrap}>
              <View style={{ alignItems: 'center', gap: 8 }}>
                <CompanionAvatar companionId={companionId} mood="celebrate" size={78} />
                <Text style={[styles.stepHeading, { color: colors.text, textAlign: 'center' }]}>
                  Pick your focus subjects
                </Text>
                <Text style={[styles.stepSub, { color: colors.textSecondary, textAlign: 'center' }]}>
                  Choose up to 5 subjects to personalize your study path (you still have access to all 44 subjects).
                </Text>
              </View>

              <View style={styles.chipGrid}>
                {PRIORITY_SUBJECTS.map((sub) => {
                  const active = pickedSubjects.includes(sub);
                  return (
                    <AnimatedPressable
                      key={sub}
                      onPress={() => toggleSubject(sub)}
                      style={[
                        styles.subjectChip,
                        {
                          backgroundColor: active ? colors.coral : colors.surface,
                          borderColor: active ? colors.coral : colors.border,
                        },
                      ]}
                    >
                      <Text style={{ fontSize: 13, fontWeight: '800', color: active ? '#FFFFFF' : colors.text }}>
                        {sub}
                      </Text>
                    </AnimatedPressable>
                  );
                })}
              </View>

              <View style={[styles.card, { backgroundColor: colors.surfaceMint, borderColor: colors.mintDark }]}>
                <Text style={{ fontSize: 13, fontWeight: '900', color: colors.mintDark }}>
                  YOUR PERSONALIZED SETUP
                </Text>
                <Text style={{ fontSize: 13, color: colors.text, lineHeight: 19 }}>
                  {name.trim() || 'Student'} · {educationLevel} · {activePersonality.name} · Focus: {pickedSubjects.join(', ')}
                </Text>
              </View>
            </View>
          )}
        </ScrollView>

        {/* Bottom Primary CTA */}
        <View style={styles.footer}>
          <AnimatedPressable
            onPress={() => {
              if (step < 3) {
                setStep((s) => (s + 1) as 0 | 1 | 2 | 3);
              } else {
                finishOnboarding(false);
              }
            }}
            style={[styles.ctaBtn, { backgroundColor: colors.coral }]}
          >
            <Text style={styles.ctaText}>
              {step === 3 ? 'Start Learning with LearnyMol' : 'Continue'}
            </Text>
            <Ionicons name={step === 3 ? 'rocket-outline' : 'arrow-forward'} size={18} color="#FFFFFF" />
          </AnimatedPressable>
        </View>
      </SafeAreaView>
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingTop: 6,
    paddingBottom: 8,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  track: { flex: 1, height: 7, borderRadius: 4, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 4 },
  scroll: { paddingHorizontal: 18, paddingBottom: 24 },
  stepWrap: { gap: 14, paddingTop: 8 },
  heroWrap: { alignItems: 'center', gap: 10, paddingVertical: 6 },
  heroTitle: { fontSize: 25, fontWeight: '900', textAlign: 'center' },
  heroSub: { fontSize: 13.5, lineHeight: 20, textAlign: 'center' },
  stepHeading: { fontSize: 22, fontWeight: '900' },
  stepSub: { fontSize: 13.5, lineHeight: 19 },
  card: { borderRadius: 20, borderWidth: 1, padding: 15, gap: 11 },
  label: { fontSize: 14, fontWeight: '800' },
  input: {
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 15,
    fontWeight: '700',
  },
  featureRow: { flexDirection: 'row', alignItems: 'center', gap: 11 },
  featureIcon: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  choiceCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 16,
    borderWidth: 1.5,
    padding: 13,
  },
  goalGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  goalTile: {
    width: '48%',
    borderRadius: 16,
    borderWidth: 1.5,
    padding: 13,
    alignItems: 'center',
    gap: 6,
  },
  compGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  compCard: {
    width: '48%',
    borderRadius: 16,
    borderWidth: 1.5,
    padding: 12,
    alignItems: 'center',
    gap: 4,
  },
  chipGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center' },
  subjectChip: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 999, borderWidth: 1.5 },
  footer: { paddingHorizontal: 18, paddingBottom: 14, paddingTop: 8 },
  ctaBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 15,
    borderRadius: 999,
  },
  ctaText: { color: '#FFFFFF', fontSize: 15.5, fontWeight: '900' },
});
