import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { AppBackground } from '@/components/AppBackground';
import { BrandHeader } from '@/components/BrandHeader';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import { MollyCharacter, MollyAnimationState } from '@/components/molly/MollyCharacter';
import { useTheme } from '@/theme/ThemeContext';
import { useApp } from '@/store/AppContext';
import { requireCoins } from '@/lib/coinGuard';
import { getCompanionById } from '@/constants/assets';
import { EssayGradeResult, generateQuizQuestions, gradeEssayAnswerAPI } from '@/lib/aiGateway';
import { buildQuizResultFeedback, getAnswerReaction } from '@/services/quiz/QuizReactionEngine';
import { playSound } from '@/services/sound/SoundManager';
import { OfficialWeeklyQuizCard } from '@/components/quiz/OfficialWeeklyQuizCard';
import {
  getOrAssignDailyChallenge,
  updateDailyChallengeState,
} from '@/widgets/widgetDataService';

const SAVED_QUIZZES_KEY = 'learnymol_saved_quizzes_v1';

type QuizViewMode = 'setup' | 'taking' | 'results';
type QuizCategory = 'private' | 'public' | 'official';
type QuizFormat = 'MCQ' | 'Essay';
type AcademicLevel = 'O-Level' | 'A-Level' | 'University';
type DifficultyLevel = 'Easy' | 'Medium' | 'Hard';

interface QuizQuestionItem {
  id: string;
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

interface SavedQuizPack {
  id: string;
  subject: string;
  topic: string;
  level: AcademicLevel;
  format: QuizFormat;
  difficulty: DifficultyLevel;
  count: number;
  createdAt: string;
  lastScore?: number;
  questions: QuizQuestionItem[];
}

export default function QuizGeneratorScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const params = useLocalSearchParams<{ dailyChallenge?: string; review?: string }>();
  const {
    profile,
    subjects,
    timetableSlots,
    learningMemory,
    updateLearningMemory,
    recordQuizCompletion,
    logStudyActivity,
    createPost,
    consumeCredits,
  } = useApp();
  const companion = getCompanionById(profile.companionId);
  const dailyHandledRef = useRef(false);
  const activeDailyPackIdRef = useRef<string | null>(null);

  const [quizCategory, setQuizCategory] = useState<QuizCategory>('private');
  const [viewMode, setViewMode] = useState<QuizViewMode>('setup');
  const [subject, setSubject] = useState('Physics');
  const [topic, setTopic] = useState('Waves and Optics');
  const [format, setFormat] = useState<QuizFormat>('MCQ');
  const [level, setLevel] = useState<AcademicLevel>('O-Level');
  const [difficulty, setDifficulty] = useState<DifficultyLevel>('Medium');
  const [count, setCount] = useState<number>(5);
  const [timedExam, setTimedExam] = useState<boolean>(false);
  const [secondsLeft, setSecondsLeft] = useState<number>(0);

  const [loading, setLoading] = useState(false);
  const [savedQuizzes, setSavedQuizzes] = useState<SavedQuizPack[]>([]);
  const [activeQuiz, setActiveQuiz] = useState<SavedQuizPack | null>(null);
  const [mcqAnswers, setMcqAnswers] = useState<Record<string, number>>({});
  const [checkedIds, setCheckedIds] = useState<Record<string, boolean>>({});
  const [streak, setStreak] = useState<number>(0);
  const [liveMollyState, setLiveMollyState] = useState<MollyAnimationState>('idle');
  const [liveMollyMsg, setLiveMollyMsg] = useState<string>('');
  const [essayAnswers, setEssayAnswers] = useState<Record<string, string>>({});
  const [essayGrades, setEssayGrades] = useState<Record<string, EssayGradeResult>>({});
  const [finalScorePct, setFinalScorePct] = useState<number>(0);
  const [correctCount, setCorrectCount] = useState<number>(0);
  const [resultSeed, setResultSeed] = useState<number>(0);

  useEffect(() => {
    AsyncStorage.getItem(SAVED_QUIZZES_KEY)
      .then((raw) => {
        const parsedList: SavedQuizPack[] = raw ? JSON.parse(raw) : [];
        if (Array.isArray(parsedList)) setSavedQuizzes(parsedList);

        if (params.dailyChallenge === '1' && !dailyHandledRef.current) {
          dailyHandledRef.current = true;
          void (async () => {
            const dc = await getOrAssignDailyChallenge({
              profile,
              timetableSlots,
              subjects,
              weakTopics: learningMemory.weakTopics,
            });
            setSubject(dc.subjectName);
            setTopic(dc.topicName);
            setLevel(dc.academicLevel);
            setDifficulty(dc.difficulty);
            setFormat('MCQ');
            setCount(dc.questionCount);

            const existingPack = dc.quizPackId
              ? parsedList.find((p) => p.id === dc.quizPackId)
              : undefined;

            // Already completed today -> show completed results & review answers (never generate duplicate!)
            if (dc.status === 'completed' && existingPack) {
              activeDailyPackIdRef.current = existingPack.id;
              setActiveQuiz(existingPack);
              const pct = dc.scorePct ?? existingPack.lastScore ?? 0;
              setFinalScorePct(pct);
              setCorrectCount(Math.round((pct / 100) * existingPack.questions.length));
              const reviewMap: Record<string, number> = {};
              existingPack.questions.forEach((q) => {
                reviewMap[q.id] = q.correctIndex;
              });
              setMcqAnswers(reviewMap);
              setViewMode('results');
              return;
            }

            // Already assigned & generated today -> resume existing pack
            if (existingPack) {
              activeDailyPackIdRef.current = existingPack.id;
              setActiveQuiz(existingPack);
              setMcqAnswers({});
              setViewMode('taking');
              return;
            }

            // Generate today's assigned Daily Challenge once
            setLoading(true);
            try {
              const res = await generateQuizQuestions({
                subject: `${dc.academicLevel} ${dc.subjectName}`,
                topic: dc.topicName,
                count: dc.questionCount,
                difficulty: dc.difficulty,
              });
              const packId = `daily-${dc.dateKey}`;
              const pack: SavedQuizPack = {
                id: packId,
                subject: dc.subjectName,
                topic: dc.topicName,
                level: dc.academicLevel,
                format: 'MCQ',
                difficulty: dc.difficulty,
                count: res.data.length,
                createdAt: new Date().toLocaleDateString(),
                questions: res.data,
              };
              activeDailyPackIdRef.current = packId;
              const nextSaved = [pack, ...parsedList.filter((p) => p.id !== packId)].slice(0, 30);
              setSavedQuizzes(nextSaved);
              await AsyncStorage.setItem(SAVED_QUIZZES_KEY, JSON.stringify(nextSaved));
              await updateDailyChallengeState({ status: 'in_progress', quizPackId: packId });
              if (Platform.OS === 'android') {
                try {
                  const { scheduleAndroidWidgetRefresh } = require('@/widgets/widget-task-handler');
                  scheduleAndroidWidgetRefresh();
                } catch {}
              }
              setActiveQuiz(pack);
              setSecondsLeft(dc.estimatedMinutes * 60);
              setTimedExam(true);
              playSound('quiz_start');
              setViewMode('taking');
            } catch {
              // Fall back cleanly to prefilled setup screen if offline
            } finally {
              setLoading(false);
            }
          })();
        }
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.dailyChallenge]);

  const persistQuizzes = (next: SavedQuizPack[]) => {
    setSavedQuizzes(next);
    AsyncStorage.setItem(SAVED_QUIZZES_KEY, JSON.stringify(next)).catch(() => {});
  };

  const resetTakingReactions = () => {
    setCheckedIds({});
    setStreak(0);
    setLiveMollyState('idle');
    setLiveMollyMsg('');
  };

  const handleGenerate = async () => {
    if (!requireCoins(consumeCredits, 2, 'AI Quiz Generator', 'quiz', router)) return;
    if (!subject.trim() || !topic.trim() || loading) return;
    setLoading(true);
    setMcqAnswers({});
    setEssayAnswers({});
    setEssayGrades({});
    resetTakingReactions();
    try {
      const res = await generateQuizQuestions({
        subject: `${level} ${subject.trim()}`,
        topic: topic.trim(),
        count,
        difficulty,
      });
      const pack: SavedQuizPack = {
        id: `quiz-${Date.now()}`,
        subject: subject.trim(),
        topic: topic.trim(),
        level,
        format,
        difficulty,
        count: res.data.length,
        createdAt: new Date().toLocaleDateString(),
        questions: res.data,
      };
      setActiveQuiz(pack);
      persistQuizzes([pack, ...savedQuizzes].slice(0, 30));
      logStudyActivity(`Generated ${level} ${format} quiz (${res.data.length} Qs): ${subject} — ${topic}`);
      if (timedExam) {
        setSecondsLeft(Math.max(60, res.data.length * 60));
      } else {
        setSecondsLeft(0);
      }
      playSound('quiz_start');
      setViewMode('taking');
    } finally {
      setLoading(false);
    }
  };

  const handleCheckMcqQuestion = (q: QuizQuestionItem) => {
    const picked = mcqAnswers[q.id];
    if (typeof picked !== 'number' || checkedIds[q.id]) return;
    const isRight = picked === q.correctIndex;
    const nextStreak = isRight ? streak + 1 : 0;
    setStreak(nextStreak);
    setCheckedIds((prev) => ({ ...prev, [q.id]: true }));
    const reaction = getAnswerReaction(isRight, nextStreak);
    setLiveMollyState(reaction.animation);
    setLiveMollyMsg(reaction.message);
    playSound(reaction.sound);
  };

  const flagWeakTopicIfNeeded = (pct: number, quizTopic: string) => {
    if (pct < 70 && quizTopic.trim() && !learningMemory.weakTopics.includes(quizTopic.trim())) {
      updateLearningMemory({
        weakTopics: [quizTopic.trim(), ...learningMemory.weakTopics].slice(0, 12),
      });
    }
  };

  const handleSubmitMCQ = () => {
    if (!activeQuiz) return;
    const right = activeQuiz.questions.filter((q) => mcqAnswers[q.id] === q.correctIndex).length;
    const pct = Math.round((right / Math.max(1, activeQuiz.questions.length)) * 100);
    setCorrectCount(right);
    setFinalScorePct(pct);
    const seed = Date.now();
    setResultSeed(seed);
    const fb = buildQuizResultFeedback({
      scorePct: pct,
      correctCount: right,
      totalCount: activeQuiz.questions.length,
      seed,
    });
    playSound(fb.sound);
    flagWeakTopicIfNeeded(pct, `${activeQuiz.subject}: ${activeQuiz.topic}`);
    recordQuizCompletion(`${activeQuiz.topic}-${Date.now()}`, pct, `${activeQuiz.subject}: ${activeQuiz.topic}`);
    persistQuizzes(savedQuizzes.map((sq) => (sq.id === activeQuiz.id ? { ...sq, lastScore: pct } : sq)));

    if (activeQuiz.id.startsWith('daily-') || activeDailyPackIdRef.current === activeQuiz.id) {
      const finishedTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      void updateDailyChallengeState({
        status: 'completed',
        scorePct: pct,
        completedAtLabel: finishedTime,
        quizPackId: activeQuiz.id,
      }).then(() => {
        if (Platform.OS === 'android') {
          try {
            const { scheduleAndroidWidgetRefresh } = require('@/widgets/widget-task-handler');
            scheduleAndroidWidgetRefresh();
          } catch {}
        }
      });
    }

    setViewMode('results');
  };

  // Countdown tick when Timed Exam Mode is active
  useEffect(() => {
    if (viewMode !== 'taking' || !timedExam || secondsLeft <= 0) return;
    const t = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(t);
          if (activeQuiz?.format === 'MCQ') {
            handleSubmitMCQ();
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewMode, timedExam, secondsLeft > 0]);

  const handleSubmitEssay = async () => {
    if (!activeQuiz || loading) return;
    setLoading(true);
    try {
      const grades: Record<string, EssayGradeResult> = {};
      let sum = 0;
      let passed = 0;
      for (const q of activeQuiz.questions) {
        const ans = (essayAnswers[q.id] ?? '').trim();
        if (!ans) {
          grades[q.id] = {
            score: 0,
            strengths: 'No answer written.',
            missing: 'Write a clear explanation to earn marks.',
            modelAnswer: q.explanation,
          };
          continue;
        }
        const g = await gradeEssayAnswerAPI({
          subject: `${activeQuiz.level} ${activeQuiz.subject}`,
          topic: `${activeQuiz.topic} — ${q.prompt}`,
          answer: ans,
        });
        grades[q.id] = g.data;
        sum += g.data.score;
        if (g.data.score >= 60) passed += 1;
      }
      const avg = Math.round(sum / Math.max(1, activeQuiz.questions.length));
      setEssayGrades(grades);
      setCorrectCount(passed);
      setFinalScorePct(avg);
      const seed = Date.now();
      setResultSeed(seed);
      const fb = buildQuizResultFeedback({
        scorePct: avg,
        correctCount: passed,
        totalCount: activeQuiz.questions.length,
        seed,
      });
      playSound(fb.sound);
      recordQuizCompletion(`${activeQuiz.topic}-${Date.now()}`, avg, `${activeQuiz.subject}: ${activeQuiz.topic} (Essay)`);
      persistQuizzes(savedQuizzes.map((sq) => (sq.id === activeQuiz.id ? { ...sq, lastScore: avg } : sq)));
      setViewMode('results');
    } finally {
      setLoading(false);
    }
  };

  const missedQuestions = activeQuiz
    ? activeQuiz.questions.filter((q) =>
        activeQuiz.format === 'MCQ'
          ? mcqAnswers[q.id] !== q.correctIndex
          : (essayGrades[q.id]?.score ?? 0) < 60
      )
    : [];

  const handleSendMissedToMolly = () => {
    if (!activeQuiz) return;
    const summaryLines =
      missedQuestions.length > 0
        ? missedQuestions
            .slice(0, 6)
            .map((q, idx) => {
              const userChoice =
                activeQuiz.format === 'MCQ'
                  ? q.options[mcqAnswers[q.id]] ?? 'No answer'
                  : essayAnswers[q.id] || 'No answer';
              const rightAns = activeQuiz.format === 'MCQ' ? q.options[q.correctIndex] : q.explanation;
              return `${idx + 1}) ${q.prompt}\n   My answer: ${userChoice}\n   Correct answer: ${rightAns}`;
            })
            .join('\n')
        : `I scored ${finalScorePct}% on ${activeQuiz.level} ${activeQuiz.subject} (${activeQuiz.topic}). Can you give me 2 harder challenge questions?`;

    const promptText =
      missedQuestions.length > 0
        ? `${companion.name}, I just finished a ${activeQuiz.level} ${activeQuiz.subject} quiz on "${activeQuiz.topic}" and got ${correctCount}/${activeQuiz.questions.length} (${finalScorePct}%). Please explain these questions I missed clearly step by step so I understand them:\n\n${summaryLines}`
        : summaryLines;

    router.push({
      pathname: '/tools/ask-molly',
      params: { initialQuestion: promptText },
    } as never);
  };

  const answeredCount = activeQuiz
    ? activeQuiz.format === 'MCQ'
      ? Object.keys(mcqAnswers).length
      : Object.values(essayAnswers).filter((v) => v.trim().length > 0).length
    : 0;

  const resultFeedback = useMemo(
    () =>
      buildQuizResultFeedback({
        scorePct: finalScorePct,
        correctCount,
        totalCount: activeQuiz?.questions.length ?? 0,
        seed: resultSeed,
      }),
    [finalScorePct, correctCount, activeQuiz?.questions.length, resultSeed]
  );

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe} edges={['top']}>
        <BrandHeader
          showBack
          title={
            viewMode === 'setup'
              ? 'Quiz Generator'
              : viewMode === 'taking'
                ? `${activeQuiz?.subject ?? 'Quiz'} (${activeQuiz?.questions.length ?? 0} Qs)${
                    timedExam && secondsLeft > 0
                      ? ` · ${Math.floor(secondsLeft / 60)}:${String(secondsLeft % 60).padStart(2, '0')}`
                      : ''
                  }`
                : 'Quiz Results'
          }
        />

        {/* STAGE 1: QUIZ SETUP VIEW (3 Modes: Private, Public, Official Weekly) */}
        {viewMode === 'setup' && (
          <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
            <View style={styles.row}>
              {(
                [
                  { id: 'private' as const, label: 'Private', icon: 'lock-closed-outline' as const },
                  { id: 'public' as const, label: 'Public', icon: 'globe-outline' as const },
                  { id: 'official' as const, label: 'Official Weekly', icon: 'ribbon-outline' as const },
                ] as const
              ).map((m) => {
                const active = quizCategory === m.id;
                return (
                  <AnimatedPressable
                    key={m.id}
                    onPress={() => {
                      playSound('tap');
                      setQuizCategory(m.id);
                    }}
                    style={[
                      styles.pill,
                      {
                        flexDirection: 'row',
                        justifyContent: 'center',
                        gap: 5,
                        backgroundColor: active
                          ? m.id === 'official'
                            ? colors.mintDark
                            : m.id === 'public'
                              ? colors.purple
                              : colors.coral
                          : colors.surface,
                        borderWidth: 1,
                        borderColor: colors.border,
                      },
                    ]}
                  >
                    <Ionicons name={m.icon} size={14} color={active ? '#FFFFFF' : colors.text} />
                    <Text style={{ color: active ? '#FFFFFF' : colors.text, fontWeight: '800', fontSize: 12 }}>
                      {m.label}
                    </Text>
                  </AnimatedPressable>
                );
              })}
            </View>

            {quizCategory === 'official' ? (
              <OfficialWeeklyQuizCard />
            ) : (
            <>
            <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Text style={[styles.sectionTitle, { color: colors.text }]}>
                {quizCategory === 'public' ? 'Create a Public Community Quiz' : 'Create a Private Practice Quiz'}
              </Text>

              <Text style={[styles.label, { color: colors.textSecondary }]}>Quiz Type</Text>
              <View style={styles.row}>
                {(['MCQ', 'Essay'] as const).map((f) => (
                  <AnimatedPressable
                    key={f}
                    onPress={() => setFormat(f)}
                    style={[styles.pill, { backgroundColor: format === f ? colors.purple : colors.surfaceMuted }]}
                  >
                    <Text style={{ color: format === f ? '#FFFFFF' : colors.text, fontWeight: '800', fontSize: 13 }}>
                      {f === 'MCQ' ? 'Multiple Choice (MCQ)' : 'Written Essay'}
                    </Text>
                  </AnimatedPressable>
                ))}
              </View>

              <Text style={[styles.label, { color: colors.textSecondary }]}>Academic Level</Text>
              <View style={styles.row}>
                {(['O-Level', 'A-Level', 'University'] as const).map((lvl) => (
                  <AnimatedPressable
                    key={lvl}
                    onPress={() => setLevel(lvl)}
                    style={[styles.pill, { backgroundColor: level === lvl ? colors.coral : colors.surfaceMuted }]}
                  >
                    <Text style={{ color: level === lvl ? '#FFFFFF' : colors.text, fontWeight: '800', fontSize: 12 }}>
                      {lvl}
                    </Text>
                  </AnimatedPressable>
                ))}
              </View>

              <Text style={[styles.label, { color: colors.textSecondary }]}>Number of Questions</Text>
              <View style={styles.row}>
                {[5, 10, 15, 20].map((n) => (
                  <AnimatedPressable
                    key={n}
                    onPress={() => setCount(n)}
                    style={[styles.pill, { backgroundColor: count === n ? colors.mintDark : colors.surfaceMuted }]}
                  >
                    <Text style={{ color: count === n ? '#FFFFFF' : colors.text, fontWeight: '800', fontSize: 13 }}>
                      {n}
                    </Text>
                  </AnimatedPressable>
                ))}
              </View>

              <Text style={[styles.label, { color: colors.textSecondary }]}>Difficulty</Text>
              <View style={styles.row}>
                {(['Easy', 'Medium', 'Hard'] as const).map((d) => (
                  <AnimatedPressable
                    key={d}
                    onPress={() => setDifficulty(d)}
                    style={[styles.pill, { backgroundColor: difficulty === d ? colors.coral : colors.surfaceMuted }]}
                  >
                    <Text style={{ color: difficulty === d ? '#FFFFFF' : colors.text, fontWeight: '800', fontSize: 12 }}>
                      {d}
                    </Text>
                  </AnimatedPressable>
                ))}
              </View>

              <Text style={[styles.label, { color: colors.textSecondary }]}>Exam Simulation Mode</Text>
              <View style={styles.row}>
                {(
                  [
                    { timed: false, label: 'Relaxed Study' },
                    { timed: true, label: `Timed Exam (${count}m)` },
                  ] as const
                ).map((m) => (
                  <AnimatedPressable
                    key={m.label}
                    onPress={() => setTimedExam(m.timed)}
                    style={[styles.pill, { backgroundColor: timedExam === m.timed ? colors.purple : colors.surfaceMuted }]}
                  >
                    <Text style={{ color: timedExam === m.timed ? '#FFFFFF' : colors.text, fontWeight: '800', fontSize: 12 }}>
                      {m.label}
                    </Text>
                  </AnimatedPressable>
                ))}
              </View>

              <Text style={[styles.label, { color: colors.textSecondary }]}>Subject & Topic</Text>
              <TextInput
                value={subject}
                onChangeText={setSubject}
                placeholder="Subject (e.g. Physics, Chemistry, Math)"
                placeholderTextColor={colors.textMuted}
                style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.surfaceMuted }]}
              />
              <TextInput
                value={topic}
                onChangeText={setTopic}
                placeholder="Topic (e.g. Chemical Bonding, Motion)"
                placeholderTextColor={colors.textMuted}
                style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.surfaceMuted }]}
              />

              <AnimatedPressable onPress={handleGenerate} style={[styles.cta, { backgroundColor: colors.coral }]}>
                {loading ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={styles.ctaText}>
                    Generate {count} {level} {format} Questions
                  </Text>
                )}
              </AnimatedPressable>
            </View>

            {savedQuizzes.length > 0 && (
              <View style={{ gap: 10 }}>
                <Text style={[styles.sectionTitle, { color: colors.text }]}>
                  Saved Quizzes ({savedQuizzes.length})
                </Text>
                {savedQuizzes.map((sq) => (
                  <AnimatedPressable
                    key={sq.id}
                    onPress={() => {
                      setActiveQuiz(sq);
                      setMcqAnswers({});
                      setEssayAnswers({});
                      setEssayGrades({});
                      resetTakingReactions();
                      playSound('quiz_start');
                      setViewMode('taking');
                    }}
                    style={[styles.savedRow, { backgroundColor: colors.surface, borderColor: colors.border }]}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: colors.text, fontSize: 14.5, fontWeight: '800' }}>
                        {sq.subject} — {sq.topic}
                      </Text>
                      <Text style={{ color: colors.textSecondary, fontSize: 12 }}>
                        {sq.level} · {sq.format} · {sq.questions.length} Qs · {sq.difficulty} · {sq.createdAt}
                        {typeof sq.lastScore === 'number' ? ` · Last: ${sq.lastScore}%` : ''}
                      </Text>
                    </View>
                    <Ionicons name="play-circle" size={26} color={colors.coral} />
                  </AnimatedPressable>
                ))}
              </View>
            )}
            </>
            )}
          </ScrollView>
        )}

        {/* STAGE 2: CLEAN DEDICATED QUIZ TAKING PAGE */}
        {viewMode === 'taking' && activeQuiz && (
          <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
            <View style={[styles.progressCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <MollyCharacter
                companionId={profile.companionId}
                state={liveMollyState}
                size={52}
                showShadow={false}
              />
              <View style={{ flex: 1 }}>
                <Text style={{ color: colors.text, fontSize: 14.5, fontWeight: '900' }} numberOfLines={1}>
                  {activeQuiz.level} {activeQuiz.subject} — {activeQuiz.topic}
                </Text>
                <Text style={{ color: colors.textSecondary, fontSize: 12, marginTop: 2 }}>
                  {liveMollyMsg ||
                    `Answered ${answeredCount} of ${activeQuiz.questions.length} · ${activeQuiz.difficulty} ${activeQuiz.format}`}
                </Text>
              </View>
              <AnimatedPressable
                onPress={() => setViewMode('setup')}
                style={[styles.smallBtn, { backgroundColor: colors.surfaceMuted }]}
              >
                <Text style={{ color: colors.text, fontSize: 12, fontWeight: '800' }}>New</Text>
              </AnimatedPressable>
            </View>

            {activeQuiz.questions.map((q, qIdx) => {
              const isChecked = !!checkedIds[q.id];
              const pickedIdx = mcqAnswers[q.id];
              const isRight = pickedIdx === q.correctIndex;
              return (
                <View key={q.id} style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                  <Text style={[styles.qText, { color: colors.text }]}>
                    {qIdx + 1}. {q.prompt}
                  </Text>

                  {activeQuiz.format === 'MCQ' ? (
                    <>
                      {q.options.map((opt, idx) => {
                        const selected = pickedIdx === idx;
                        const showCorrect = isChecked && idx === q.correctIndex;
                        const showWrong = isChecked && selected && !isRight;
                        return (
                          <AnimatedPressable
                            key={`${q.id}-${idx}`}
                            onPress={() => {
                              if (isChecked) return;
                              playSound('select');
                              setMcqAnswers((p) => ({ ...p, [q.id]: idx }));
                            }}
                            style={[
                              styles.opt,
                              {
                                backgroundColor: showCorrect
                                  ? colors.surfaceMint
                                  : showWrong
                                    ? colors.surfaceCoralSoft
                                    : selected
                                      ? colors.surfaceMint
                                      : colors.surfaceMuted,
                                borderColor: showCorrect
                                  ? colors.mintDark
                                  : showWrong
                                    ? colors.coral
                                    : selected
                                      ? colors.mintDark
                                      : colors.border,
                              },
                            ]}
                          >
                            <Text style={{ color: colors.text, fontSize: 14.5, fontWeight: selected || showCorrect ? '800' : '600' }}>
                              {opt}
                            </Text>
                          </AnimatedPressable>
                        );
                      })}
                      {!timedExam && typeof pickedIdx === 'number' && !isChecked && (
                        <AnimatedPressable
                          onPress={() => handleCheckMcqQuestion(q)}
                          style={[styles.smallBtn, { alignSelf: 'flex-start', backgroundColor: colors.surfacePurpleSoft }]}
                        >
                          <Text style={{ color: colors.purple, fontSize: 12, fontWeight: '800' }}>
                            Check Answer
                          </Text>
                        </AnimatedPressable>
                      )}
                      {isChecked && (
                        <View
                          style={[
                            styles.rightBox,
                            { backgroundColor: isRight ? colors.surfaceMint : colors.surfacePurpleSoft },
                          ]}
                        >
                          <Text
                            style={{
                              color: isRight ? colors.mintDark : colors.purple,
                              fontSize: 13,
                              fontWeight: '800',
                            }}
                          >
                            {isRight ? 'Correct!' : `Correct answer: ${q.options[q.correctIndex]}`}
                          </Text>
                          <Text style={{ color: colors.text, fontSize: 13, lineHeight: 19, marginTop: 2 }}>
                            {q.explanation}
                          </Text>
                        </View>
                      )}
                    </>
                  ) : (
                    <TextInput
                      value={essayAnswers[q.id] ?? ''}
                      onChangeText={(txt) => setEssayAnswers((p) => ({ ...p, [q.id]: txt }))}
                      placeholder="Write your full explanation here..."
                      placeholderTextColor={colors.textMuted}
                      multiline
                      style={[
                        styles.input,
                        { minHeight: 92, textAlignVertical: 'top', color: colors.text, borderColor: colors.border, backgroundColor: colors.surfaceMuted },
                      ]}
                    />
                  )}
                </View>
              );
            })}

            <AnimatedPressable
              onPress={activeQuiz.format === 'MCQ' ? handleSubmitMCQ : handleSubmitEssay}
              style={[styles.cta, { backgroundColor: colors.mintDark }]}
            >
              {loading ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.ctaText}>
                  {activeQuiz.format === 'MCQ' ? 'Submit Quiz & See Results' : 'Submit Essays for AI Grading'}
                </Text>
              )}
            </AnimatedPressable>
          </ScrollView>
        )}

        {/* STAGE 3: ANIMATED MOLLY PERSONALIZED RESULTS & ANSWER REVIEW */}
        {viewMode === 'results' && activeQuiz && (
          <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
            <View
              style={[
                styles.celebrationCard,
                {
                  backgroundColor:
                    resultFeedback.tier.accentTone === 'mint' ? colors.surfaceMint : colors.surfacePurpleSoft,
                  borderColor:
                    resultFeedback.tier.accentTone === 'mint' ? colors.mintDark : colors.purple,
                },
              ]}
            >
              {/* 1. Compact Animated Molly Reaction */}
              <MollyCharacter
                companionId={profile.companionId}
                state={resultFeedback.animation}
                size={112}
              />

              {/* 2. Direct First-Person Feedback from Molly */}
              <Text
                style={{
                  color: resultFeedback.tier.accentTone === 'mint' ? colors.mintDark : colors.purple,
                  fontSize: 20,
                  fontWeight: '900',
                  textAlign: 'center',
                }}
              >
                {resultFeedback.headline}
              </Text>
              <Text style={{ color: colors.text, fontSize: 14.5, fontWeight: '700', textAlign: 'center', lineHeight: 21 }}>
                {resultFeedback.body}
              </Text>

              {/* 3 & 4. Final Score + Correct / Incorrect Counts */}
              <View style={styles.scoreRow}>
                <View style={[styles.scoreBadge, { backgroundColor: colors.surface }]}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                    <Ionicons name="ribbon" size={18} color={colors.purple} />
                    <Text style={{ color: colors.purple, fontSize: 19, fontWeight: '900' }}>{finalScorePct}%</Text>
                  </View>
                  <Text style={{ color: colors.textMuted, fontSize: 11, fontWeight: '700' }}>Score</Text>
                </View>
                <View style={[styles.scoreBadge, { backgroundColor: colors.surface }]}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                    <Ionicons name="checkmark-circle" size={18} color={colors.mintDark} />
                    <Text style={{ color: colors.mintDark, fontSize: 19, fontWeight: '900' }}>{correctCount}</Text>
                  </View>
                  <Text style={{ color: colors.textMuted, fontSize: 11, fontWeight: '700' }}>Correct</Text>
                </View>
                <View style={[styles.scoreBadge, { backgroundColor: colors.surface }]}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                    <Ionicons name="close-circle" size={18} color={colors.coral} />
                    <Text style={{ color: colors.coral, fontSize: 19, fontWeight: '900' }}>{missedQuestions.length}</Text>
                  </View>
                  <Text style={{ color: colors.textMuted, fontSize: 11, fontWeight: '700' }}>Missed</Text>
                </View>
              </View>

              {/* 5. Encouragement appropriate to the result */}
              <Text style={{ color: colors.textSecondary, fontSize: 13, fontWeight: '600', textAlign: 'center', lineHeight: 19 }}>
                {resultFeedback.encouragement}
              </Text>
            </View>

            {/* 6. Answer Review */}
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Answer Breakdown</Text>
            {activeQuiz.questions.map((q, qIdx) => {
              const isRight =
                activeQuiz.format === 'MCQ'
                  ? mcqAnswers[q.id] === q.correctIndex
                  : (essayGrades[q.id]?.score ?? 0) >= 60;
              return (
                <View
                  key={q.id}
                  style={[
                    styles.card,
                    {
                      backgroundColor: colors.surface,
                      borderColor: isRight ? colors.mintDark : colors.coral,
                    },
                  ]}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Ionicons
                      name={isRight ? 'checkmark-circle' : 'close-circle'}
                      size={20}
                      color={isRight ? colors.mintDark : colors.coral}
                    />
                    <Text style={{ color: isRight ? colors.mintDark : colors.coral, fontSize: 12.5, fontWeight: '900' }}>
                      {isRight ? 'CORRECT' : 'MISSED — SEE EXPLANATION BELOW'}
                    </Text>
                  </View>
                  <Text style={[styles.qText, { color: colors.text }]}>
                    {qIdx + 1}. {q.prompt}
                  </Text>

                  {activeQuiz.format === 'MCQ' ? (
                    <>
                      {!isRight && (
                        <Text style={{ color: colors.coral, fontSize: 13.5, fontWeight: '700' }}>
                          Your answer: {q.options[mcqAnswers[q.id]] ?? 'Not answered'}
                        </Text>
                      )}
                      <View style={[styles.rightBox, { backgroundColor: colors.surfaceMint }]}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                          <Ionicons name="checkmark" size={16} color={colors.mintDark} />
                          <Text style={{ color: colors.mintDark, fontSize: 14, fontWeight: '800', flex: 1 }}>
                            Correct Answer: {q.options[q.correctIndex]}
                          </Text>
                        </View>
                        <Text style={{ color: colors.text, fontSize: 13.5, lineHeight: 20, marginTop: 3 }}>
                          {q.explanation}
                        </Text>
                      </View>
                    </>
                  ) : (
                    essayGrades[q.id] && (
                      <View style={[styles.rightBox, { backgroundColor: colors.surfaceMint }]}>
                        <Text style={{ color: colors.mintDark, fontSize: 14.5, fontWeight: '900' }}>
                          Score: {essayGrades[q.id].score}%
                        </Text>
                        <Text style={{ color: colors.text, fontSize: 13.5 }}>Strengths: {essayGrades[q.id].strengths}</Text>
                        <Text style={{ color: colors.text, fontSize: 13.5 }}>To Improve: {essayGrades[q.id].missing}</Text>
                        <Text style={{ color: colors.textSecondary, fontSize: 13 }}>
                          Model Answer: {essayGrades[q.id].modelAnswer}
                        </Text>
                      </View>
                    )
                  )}
                </View>
              );
            })}

            {/* First-Person 1-on-1 Review Handoff */}
            <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.purple }]}>
              <Text style={[styles.sectionTitle, { color: colors.text }]}>
                {missedQuestions.length > 0
                  ? 'Want me to walk you through these?'
                  : 'Ready for a tougher challenge?'}
              </Text>
              <Text style={{ color: colors.textSecondary, fontSize: 13.5, lineHeight: 20 }}>
                {missedQuestions.length > 0
                  ? `Bring the ${missedQuestions.length} question${missedQuestions.length > 1 ? 's' : ''} you missed into our chat and I'll break each one down step by step with you.`
                  : "Jump into our chat and I'll give you harder exam-style questions on this topic."}
              </Text>
              <AnimatedPressable
                onPress={handleSendMissedToMolly}
                style={[styles.cta, { backgroundColor: colors.purple }]}
              >
                <Text style={styles.ctaText}>
                  {missedQuestions.length > 0
                    ? `Review My ${missedQuestions.length} Missed Question${missedQuestions.length > 1 ? 's' : ''} Together`
                    : 'Try Harder Challenge Questions'}
                </Text>
              </AnimatedPressable>
            </View>

            <View style={styles.row}>
              <AnimatedPressable
                onPress={() => {
                  setMcqAnswers({});
                  setEssayAnswers({});
                  setEssayGrades({});
                  resetTakingReactions();
                  playSound('quiz_start');
                  setViewMode('taking');
                }}
                style={[styles.secondaryBtn, { flex: 1, backgroundColor: colors.surface, borderColor: colors.border }]}
              >
                <Text style={{ color: colors.text, fontWeight: '800', fontSize: 14 }}>Retake Quiz</Text>
              </AnimatedPressable>
              <AnimatedPressable
                onPress={() => setViewMode('setup')}
                style={[styles.secondaryBtn, { flex: 1, backgroundColor: colors.coral, borderColor: colors.coral }]}
              >
                <Text style={{ color: '#FFFFFF', fontWeight: '800', fontSize: 14 }}>Generate New Quiz</Text>
              </AnimatedPressable>
            </View>
          </ScrollView>
        )}
      </SafeAreaView>
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { paddingHorizontal: 18, paddingBottom: 46, gap: 14 },
  card: { borderRadius: 20, borderWidth: 1, padding: 15, gap: 10 },
  progressCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  smallBtn: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999 },
  sectionTitle: { fontSize: 16.5, fontWeight: '900' },
  label: { fontSize: 12, fontWeight: '700' },
  row: { flexDirection: 'row', gap: 8 },
  pill: { flex: 1, paddingVertical: 9, borderRadius: 999, alignItems: 'center', paddingHorizontal: 6 },
  input: { borderWidth: 1, borderRadius: 12, padding: 11, fontSize: 14.5, fontWeight: '600' },
  cta: { paddingVertical: 14, borderRadius: 999, alignItems: 'center', paddingHorizontal: 16 },
  ctaText: { color: '#FFFFFF', fontSize: 14.5, fontWeight: '800', textAlign: 'center' },
  qText: { fontSize: 15.5, fontWeight: '800', lineHeight: 23 },
  opt: { padding: 12, borderRadius: 12, borderWidth: 1 },
  celebrationCard: {
    borderRadius: 24,
    borderWidth: 1.5,
    padding: 20,
    alignItems: 'center',
    gap: 10,
  },
  scoreRow: { flexDirection: 'row', gap: 10, width: '100%', marginTop: 4 },
  scoreBadge: { flex: 1, borderRadius: 16, paddingVertical: 10, alignItems: 'center', gap: 2 },
  rightBox: { borderRadius: 14, padding: 12, gap: 4 },
  secondaryBtn: { paddingVertical: 13, borderRadius: 999, borderWidth: 1, alignItems: 'center' },
  savedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 16,
    borderWidth: 1,
    padding: 13,
  },
});
