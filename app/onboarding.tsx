import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { AppBackground } from '@/components/AppBackground';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import { CompanionAvatar } from '@/components/CompanionAvatar';
import { MollyCharacter } from '@/components/molly/MollyCharacter';
import { MollyOnboardingIntro } from '@/components/molly/MollyOnboardingIntro';
import { COMPANION_REGISTRY, CompanionId } from '@/constants/assets';
import { useTheme } from '@/theme/ThemeContext';
import { useApp } from '@/store/AppContext';
import {
  getPersonalityById,
  TeacherPersonalityId,
} from '@/services/teaching/TeacherPersonalityConfig';
import { TeacherPersonaSelectorList } from '@/components/teaching/TeacherPersonaPickerModal';
import {
  speakTextEngine,
  stopSpeechEngine,
  unlockSpeechEngine,
} from '@/services/voice/WebAudioSpeech';
import { playSound } from '@/services/sound/SoundManager';

const INTRO_SEEN_KEY = '@learnymol_intro_seen_v1';

const LEVELS = [
  { id: 'O-Level', label: 'O-Level / Secondary', sub: 'GCE O-Level, WAEC, High School', key: 'o-level' },
  { id: 'A-Level', label: 'A-Level / High School', sub: 'GCE A-Level, IB, AP, Sixth Form', key: 'a-level' },
  { id: 'University', label: 'University / College', sub: 'Undergraduate, Engineering, Medicine, CS', key: 'university' },
] as const;

type StreamId = 'Science' | 'Arts' | 'Commercial' | 'General';

const STREAMS: { id: StreamId; label: string; sub: string; icon: keyof typeof Ionicons.glyphMap; color: string }[] = [
  { id: 'Science', label: 'Science', sub: 'Math, Physics, Chem, Bio, CS', icon: 'flask-outline', color: '#0284C7' },
  { id: 'Arts', label: 'Arts', sub: 'History, Literature, Geo, French', icon: 'book-outline', color: '#9333EA' },
  { id: 'Commercial', label: 'Commercial', sub: 'Economics, Accounting, Commerce', icon: 'stats-chart-outline', color: '#16A34A' },
  { id: 'General', label: 'Mixed / All', sub: 'Combine any subjects freely', icon: 'sparkles-outline', color: '#EA580C' },
];

const GOALS = [
  { id: 'exams', label: 'Ace Exams', icon: 'trophy-outline' as const },
  { id: 'understand', label: 'Master Topics', icon: 'bulb-outline' as const },
  { id: 'practice', label: 'Daily Quizzes', icon: 'checkmark-done-outline' as const },
  { id: 'homework', label: 'Homework Help', icon: 'document-text-outline' as const },
];

function matchesStream(subjectName: string, stream: StreamId): boolean {
  if (stream === 'General') return true;
  const n = subjectName.toLowerCase();
  if (stream === 'Science') {
    return /math|phys|chem|bio|comp|ict|geol|food|human|stat|calc|data|logic|further/.test(n);
  }
  if (stream === 'Commercial') {
    return /econ|account|commerce|business|math|english|ict|comp/.test(n);
  }
  // Arts
  return /hist|lit|geo|french|english|relig|phil|civ|art|music|lang/.test(n);
}

export default function OnboardingScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const {
    profile,
    subjects,
    teacherConfig,
    updateProfile,
    updateTeacherConfig,
    setCompanion,
    logStudyActivity,
  } = useApp();

  const initialLevel = profile.educationLevel.toLowerCase().includes('university')
    ? 'University'
    : profile.educationLevel.toLowerCase().includes('a-level')
      ? 'A-Level'
      : 'O-Level';

  const [showIntro, setShowIntro] = useState<boolean>(!profile.onboardingComplete);
  const [step, setStep] = useState<0 | 1 | 2 | 3>(0);

  useEffect(() => {
    if (profile.onboardingComplete) {
      setShowIntro(false);
      return;
    }
    AsyncStorage.getItem(INTRO_SEEN_KEY)
      .then((seen) => {
        if (seen === '1') setShowIntro(false);
      })
      .catch(() => {});
  }, [profile.onboardingComplete]);

  const dismissIntro = () => {
    setShowIntro(false);
    AsyncStorage.setItem(INTRO_SEEN_KEY, '1').catch(() => {});
  };
  const [name, setName] = useState(profile.displayName === 'Alex Johnson' ? '' : profile.displayName);
  const [educationLevel, setEducationLevel] = useState<'O-Level' | 'A-Level' | 'University'>(initialLevel);
  const [stream, setStream] = useState<StreamId>(profile.academicStream ?? 'Science');
  const [goalId, setGoalId] = useState('exams');
  const [companionId, setCompanionId] = useState<CompanionId>(
    teacherConfig.characterId || profile.companionId || 'molly'
  );
  const [personalityId, setPersonalityId] = useState<TeacherPersonalityId>(
    getPersonalityById(teacherConfig.personalityId).id
  );
  const [acknowledgedWarnings, setAcknowledgedWarnings] = useState<string[]>(
    profile.teacherPreferences?.acknowledgedWarnings ?? teacherConfig.acknowledgedWarnings ?? []
  );
  const [pickedSubjectIds, setPickedSubjectIds] = useState<string[]>(profile.selectedSubjectIds ?? []);
  const [mollyTapCount, setMollyTapCount] = useState(0);

  // Lively animations: floating Molly + tap bounce + smooth step entrance
  const floatAnim = useRef(new Animated.Value(0)).current;
  const bounceAnim = useRef(new Animated.Value(1)).current;
  const stepFade = useRef(new Animated.Value(1)).current;
  const stepSlide = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(floatAnim, { toValue: -7, duration: 1100, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(floatAnim, { toValue: 0, duration: 1100, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [floatAnim]);

  useEffect(() => {
    stepFade.setValue(0);
    stepSlide.setValue(18);
    Animated.parallel([
      Animated.timing(stepFade, { toValue: 1, duration: 260, useNativeDriver: true }),
      Animated.spring(stepSlide, { toValue: 0, damping: 16, stiffness: 200, useNativeDriver: true }),
    ]).start();
  }, [step, stepFade, stepSlide]);

  const triggerMollyBounce = () => {
    setMollyTapCount((c) => c + 1);
    Animated.sequence([
      Animated.spring(bounceAnim, { toValue: 1.16, damping: 8, stiffness: 320, useNativeDriver: true }),
      Animated.spring(bounceAnim, { toValue: 1, damping: 12, stiffness: 220, useNativeDriver: true }),
    ]).start();
  };

  // Strictly filter catalog subjects by the chosen Level (ZERO mixing O-Level vs A-Level!)
  const levelKey = educationLevel.toLowerCase();
  const levelSubjects = useMemo(() => {
    const filtered = subjects.filter((s) => s.level.toLowerCase().includes(levelKey));
    return [...filtered].sort((a, b) => {
      const aMatch = matchesStream(a.name, stream) ? 0 : 1;
      const bMatch = matchesStream(b.name, stream) ? 0 : 1;
      if (aMatch !== bMatch) return aMatch - bMatch;
      return a.name.localeCompare(b.name);
    });
  }, [subjects, levelKey, stream]);

  // Keep pickedSubjectIds synced strictly to the chosen level when level changes
  useEffect(() => {
    setPickedSubjectIds((prev) => {
      const validForLevel = prev.filter((id) => levelSubjects.some((s) => s.id === id));
      if (validForLevel.length > 0) return validForLevel;
      return levelSubjects
        .filter((s) => matchesStream(s.name, stream))
        .slice(0, 4)
        .map((s) => s.id);
    });
  }, [levelSubjects, stream]);

  const totalSteps = 4;
  const progressPct = Math.round(((step + 1) / totalSteps) * 100);
  const activePersonality = getPersonalityById(personalityId);
  const selectedSubjectObjs = levelSubjects.filter((s) => pickedSubjectIds.includes(s.id));

  const mollySpeech = useMemo(() => {
    const first = name.trim().split(' ')[0];
    if (mollyTapCount > 0 && step === 0) {
      return first
        ? `Hehe! Ready to crush ${educationLevel}, ${first}? Let's build your personal study space!`
        : "Hi! Tap my friends later or type your name so I know what to call you!";
    }
    if (step === 0) {
      return first
        ? `Awesome to meet you, ${first}! I'll tailor every lesson and quiz just for you.`
        : "Hey there! I'm Molly, your AI Live Teacher. What should I call you?";
    }
    if (step === 1) {
      return `Got it — ${educationLevel} (${stream} track)! Next I'll show ONLY ${educationLevel} subjects so nothing gets mixed up.`;
    }
    if (step === 2) {
      return selectedSubjectObjs.length > 0
        ? `Nice picks! I've locked in ${selectedSubjectObjs.length} ${educationLevel} subject${selectedSubjectObjs.length === 1 ? '' : 's'} for My Subjects & all AI teachers.`
        : `Tap the ${educationLevel} subjects you take in school — I'll remember them everywhere!`;
    }
    return `Almost ready! Pick how you want me to teach you — tap any style to hear my voice.`;
  }, [step, name, educationLevel, stream, selectedSubjectObjs.length, mollyTapCount]);

  const toggleSubjectId = (id: string) => {
    setPickedSubjectIds((prev) =>
      prev.includes(id)
        ? prev.length > 1
          ? prev.filter((x) => x !== id)
          : prev
        : [...prev, id]
    );
    triggerMollyBounce();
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
    const goalLabel = GOALS.find((g) => g.id === goalId)?.label ?? 'Ace Exams';
    const chosenIds = selectedSubjectObjs.map((s) => s.id);
    const chosenNames = selectedSubjectObjs.map((s) => s.name);

    updateProfile({
      displayName: cleanName,
      educationLevel,
      academicStream: stream,
      companionId,
      selectedSubjectIds: chosenIds,
      selectedSubjects: chosenNames,
      teacherPreferences: {
        activeTeacherId: personalityId,
        acknowledgedWarnings,
      },
      bio: skipped
        ? profile.bio
        : `${educationLevel} (${stream}) student · ${chosenNames.slice(0, 4).join(', ')} · Goal: ${goalLabel}.`,
      onboardingComplete: true,
    });
    setCompanion(companionId);
    updateTeacherConfig({
      characterId: companionId,
      personalityId,
      acknowledgedWarnings,
      onboardingCompleted: true,
    });
    logStudyActivity(`Completed LearnyMol setup (${educationLevel} ${stream}, ${chosenNames.length} subjects)`);
    router.replace('/(tabs)' as never);
  };

  if (showIntro) {
    return (
      <AppBackground>
        <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
          <MollyOnboardingIntro onContinue={dismissIntro} onSkip={dismissIntro} />
        </SafeAreaView>
      </AppBackground>
    );
  }

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        {/* Top Progress Header */}
        <View style={styles.topRow}>
          {step > 0 ? (
            <AnimatedPressable
              onPress={() => {
                playSound('tap');
                setStep((s) => Math.max(0, s - 1) as 0 | 1 | 2 | 3);
              }}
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

        {/* Interactive Animated Molly Header Banner (present on every step!) */}
        <View style={styles.mollyBanner}>
          <AnimatedPressable
            onPress={() => {
              playSound('greeting');
              triggerMollyBounce();
            }}
            accessibilityLabel="Tap Molly"
          >
            <Animated.View style={{ transform: [{ translateY: floatAnim }, { scale: bounceAnim }] }}>
              <MollyCharacter
                companionId={companionId}
                state={step === 3 ? 'celebrate' : step === 2 ? 'happy' : mollyTapCount > 0 ? 'wave' : 'idle'}
                size={68}
                showShadow={false}
              />
            </Animated.View>
          </AnimatedPressable>
          <View style={[styles.bubble, { backgroundColor: colors.surface, borderColor: colors.coral }]}>
            <Text style={{ fontSize: 12.5, fontWeight: '700', color: colors.text, lineHeight: 18 }}>
              {mollySpeech}
            </Text>
          </View>
        </View>

        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          <Animated.View style={{ opacity: stepFade, transform: [{ translateY: stepSlide }] }}>
            {/* STEP 0: WELCOME & NAME */}
            {step === 0 && (
              <View style={styles.stepWrap}>
                <Text style={[styles.heroTitle, { color: colors.text }]}>Welcome to LearnyMol</Text>
                <Text style={[styles.heroSub, { color: colors.textSecondary }]}>
                  Let&apos;s personalize your AI Live Teacher, subjects, and study path in 30 seconds.
                </Text>

                <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                  <Text style={[styles.label, { color: colors.text }]}>What should we call you?</Text>
                  <TextInput
                    value={name}
                    onChangeText={setName}
                    placeholder="Enter your first name..."
                    placeholderTextColor={colors.textMuted}
                    style={[
                      styles.input,
                      { backgroundColor: colors.surfaceMuted, color: colors.text, borderColor: colors.border },
                    ]}
                  />
                </View>

                <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                  {[
                    { icon: 'easel-outline' as const, title: 'AI Live Whiteboard', desc: 'Step-by-step voice + visual teaching tailored to your class level.' },
                    { icon: 'book-outline' as const, title: 'Your Own My Subjects List', desc: 'Only the exact subjects you pick — zero endless scrolling.' },
                    { icon: 'sparkles-outline' as const, title: 'Every AI Knows Your Subjects', desc: 'Live Teacher, Ask Molly & Study Groups adapt to your stream.' },
                  ].map((f) => (
                    <View key={f.title} style={styles.featureRow}>
                      <View style={[styles.featureIcon, { backgroundColor: colors.surfaceCoralSoft }]}>
                        <Ionicons name={f.icon} size={18} color={colors.coral} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={{ fontSize: 13.5, fontWeight: '800', color: colors.text }}>{f.title}</Text>
                        <Text style={{ fontSize: 12, color: colors.textSecondary }}>{f.desc}</Text>
                      </View>
                    </View>
                  ))}
                </View>
              </View>
            )}

            {/* STEP 1: LEVEL + STREAM (SCIENCE / ARTS / COMMERCIAL) + GOAL */}
            {step === 1 && (
              <View style={styles.stepWrap}>
                <Text style={[styles.stepHeading, { color: colors.text }]}>Your Class Level &amp; Stream</Text>
                <Text style={[styles.stepSub, { color: colors.textSecondary }]}>
                  Choose your level first so we match the exact syllabus (e.g. O-Level Physics vs A-Level Physics).
                </Text>

                <Text style={[styles.label, { color: colors.text }]}>1. Academic Level</Text>
                <View style={{ gap: 8 }}>
                  {LEVELS.map((lvl) => {
                    const active = educationLevel === lvl.id;
                    return (
                      <AnimatedPressable
                        key={lvl.id}
                        onPress={() => {
                          setEducationLevel(lvl.id);
                          triggerMollyBounce();
                        }}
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

                <Text style={[styles.label, { color: colors.text, marginTop: 4 }]}>2. Department / Stream</Text>
                <View style={styles.goalGrid}>
                  {STREAMS.map((st) => {
                    const active = stream === st.id;
                    return (
                      <AnimatedPressable
                        key={st.id}
                        onPress={() => {
                          setStream(st.id);
                          triggerMollyBounce();
                        }}
                        style={[
                          styles.goalTile,
                          {
                            backgroundColor: active ? `${st.color}18` : colors.surface,
                            borderColor: active ? st.color : colors.border,
                          },
                        ]}
                      >
                        <Ionicons name={st.icon} size={22} color={active ? st.color : colors.textSecondary} />
                        <Text style={{ fontSize: 13.5, fontWeight: '900', color: colors.text }}>{st.label}</Text>
                        <Text style={{ fontSize: 11, color: colors.textSecondary, textAlign: 'center' }}>
                          {st.sub}
                        </Text>
                      </AnimatedPressable>
                    );
                  })}
                </View>

                <Text style={[styles.label, { color: colors.text, marginTop: 4 }]}>3. Main Goal</Text>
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
                        <Ionicons name={g.icon} size={19} color={active ? colors.mintDark : colors.textSecondary} />
                        <Text style={{ fontSize: 12.5, fontWeight: '800', color: colors.text, textAlign: 'center' }}>
                          {g.label}
                        </Text>
                      </AnimatedPressable>
                    );
                  })}
                </View>
              </View>
            )}

            {/* STEP 2: EXACT LEVEL-MATCHED SUBJECTS */}
            {step === 2 && (
              <View style={styles.stepWrap}>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                  <Text style={[styles.stepHeading, { color: colors.text }]}>
                    Pick Your {educationLevel} Subjects
                  </Text>
                  <View style={{ backgroundColor: colors.surfaceCoralSoft, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 }}>
                    <Text style={{ fontSize: 11.5, fontWeight: '900', color: colors.coral }}>
                      {selectedSubjectObjs.length} selected
                    </Text>
                  </View>
                </View>
                <Text style={[styles.stepSub, { color: colors.textSecondary }]}>
                  Showing strictly <Text style={{ fontWeight: '900', color: colors.text }}>{educationLevel}</Text> subjects ({stream} first). These become your <Text style={{ fontWeight: '900', color: colors.coral }}>My Subjects</Text> list and teach every AI what you study.
                </Text>

                <View style={{ gap: 8 }}>
                  {levelSubjects.map((sub) => {
                    const active = pickedSubjectIds.includes(sub.id);
                    const inStream = stream !== 'General' && matchesStream(sub.name, stream);
                    return (
                      <AnimatedPressable
                        key={sub.id}
                        onPress={() => toggleSubjectId(sub.id)}
                        style={[
                          styles.choiceCard,
                          {
                            backgroundColor: active ? colors.surfaceCoralSoft : colors.surface,
                            borderColor: active ? colors.coral : colors.border,
                          },
                        ]}
                      >
                        <View style={{ flex: 1, gap: 2 }}>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                            <Text style={{ fontSize: 14, fontWeight: '800', color: colors.text }}>{sub.name}</Text>
                            <View style={{ backgroundColor: colors.surfaceMuted, paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6 }}>
                              <Text style={{ fontSize: 10, fontWeight: '800', color: colors.textSecondary }}>
                                {sub.level}
                              </Text>
                            </View>
                            {inStream && (
                              <View style={{ backgroundColor: colors.surfaceMint, paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6 }}>
                                <Text style={{ fontSize: 10, fontWeight: '800', color: colors.mintDark }}>
                                  {stream}
                                </Text>
                              </View>
                            )}
                          </View>
                          <Text style={{ fontSize: 11.5, color: colors.textSecondary }}>
                            {sub.code ? `${sub.code} · ` : ''}{sub.topics.length} syllabus topics
                          </Text>
                        </View>
                        <Ionicons
                          name={active ? 'checkmark-circle' : 'ellipse-outline'}
                          size={22}
                          color={active ? colors.coral : colors.textMuted}
                        />
                      </AnimatedPressable>
                    );
                  })}
                </View>
              </View>
            )}

            {/* STEP 3: COMPANION & TEACHING PERSONALITY */}
            {step === 3 && (
              <View style={styles.stepWrap}>
                <Text style={[styles.stepHeading, { color: colors.text }]}>Choose Your AI Teacher</Text>
                <Text style={[styles.stepSub, { color: colors.textSecondary }]}>
                  Pick your companion and teaching personality — tap any personality to hear how they teach!
                </Text>

                <View style={styles.compGrid}>
                  {COMPANION_REGISTRY.map((c) => {
                    const active = companionId === c.id;
                    return (
                      <AnimatedPressable
                        key={c.id}
                        onPress={() => {
                          setCompanionId(c.id);
                          triggerMollyBounce();
                        }}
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

                <Text style={[styles.label, { color: colors.text, marginTop: 4 }]}>AI Teacher Persona (29 Styles)</Text>
                <TeacherPersonaSelectorList
                  selectedId={personalityId}
                  acknowledgedWarnings={acknowledgedWarnings}
                  onSelect={(nextId, nextAck) => {
                    setPersonalityId(nextId);
                    setAcknowledgedWarnings(nextAck);
                    triggerMollyBounce();
                  }}
                  onPreview={(spec) => previewPersonality(spec.id)}
                  compact
                />

                <View style={[styles.card, { backgroundColor: colors.surfaceMint, borderColor: colors.mintDark }]}>
                  <Text style={{ fontSize: 12.5, fontWeight: '900', color: colors.mintDark }}>
                    YOUR PERSONALIZED SETUP
                  </Text>
                  <Text style={{ fontSize: 13, color: colors.text, lineHeight: 19 }}>
                    {name.trim() || 'Student'} · {educationLevel} ({stream}) · {activePersonality.name} · My Subjects: {selectedSubjectObjs.map((s) => s.name).join(', ')}
                  </Text>
                </View>
              </View>
            )}
          </Animated.View>
        </ScrollView>

        {/* Bottom Primary CTA */}
        <View style={[styles.footer, { gap: 8 }]}>
          <AnimatedPressable
            onPress={() => {
              if (step < 3) {
                setStep((s) => (s + 1) as 0 | 1 | 2 | 3);
                triggerMollyBounce();
              } else {
                finishOnboarding(false);
              }
            }}
            style={[styles.ctaBtn, { backgroundColor: colors.coral }]}
          >
            <Text style={styles.ctaText}>
              {step === 3 ? 'Start Learning (Guest / Local)' : 'Continue'}
            </Text>
            <Ionicons name={step === 3 ? 'rocket-outline' : 'arrow-forward'} size={18} color="#FFFFFF" />
          </AnimatedPressable>

          {step === 3 && (
            <AnimatedPressable
              onPress={() => {
                finishOnboarding(false);
                router.push('/auth' as never);
              }}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 7,
                paddingVertical: 11,
                borderRadius: 14,
                borderWidth: 1,
                borderColor: colors.border,
                backgroundColor: colors.surface,
              }}
            >
              <Ionicons name="logo-google" size={16} color="#EA4335" />
              <Text style={{ fontSize: 13, fontWeight: '800', color: colors.text }}>
                Sign in with Google or Email to Sync Progress
              </Text>
            </AnimatedPressable>
          )}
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
    paddingBottom: 6,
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
  mollyBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  bubble: {
    flex: 1,
    borderRadius: 16,
    borderWidth: 1.5,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  scroll: { paddingHorizontal: 18, paddingBottom: 26 },
  stepWrap: { gap: 13, paddingTop: 4 },
  heroTitle: { fontSize: 24, fontWeight: '900' },
  heroSub: { fontSize: 13.5, lineHeight: 20 },
  stepHeading: { fontSize: 21, fontWeight: '900' },
  stepSub: { fontSize: 13, lineHeight: 19 },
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
    padding: 12,
    alignItems: 'center',
    gap: 5,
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
  footer: { paddingHorizontal: 18, paddingTop: 8, paddingBottom: 14 },
  ctaBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 18,
    paddingVertical: 15,
  },
  ctaText: { color: '#FFFFFF', fontSize: 15.5, fontWeight: '900' },
});
