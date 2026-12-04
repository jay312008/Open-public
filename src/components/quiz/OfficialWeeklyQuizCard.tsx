/**
 * OfficialWeeklyQuizCard
 * ------------------------------------------------------------
 * Admin-set Weekly Official Challenge Exam:
 *  - Student chooses their Level (O-Level / A-Level / University) and Subjects.
 *  - AI generates a unique mixed paper (MCQ + Essay) tailored to that student.
 *  - Strictly timed; leaving the app (AppState background/inactive) or leaving
 *    the exam screen immediately disqualifies the student ("Lost") until the
 *    next weekly quiz is set by the Admin.
 *  - Results & answers are held for 48 hours (2 days) or until released by Admin.
 *  - Top 20 finishers earn tiered free credits on the Official Quiz Leaderboard.
 */
import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  AppState,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import { useTheme } from '@/theme/ThemeContext';
import { useApp } from '@/store/AppContext';
import { generateQuizQuestions, gradeEssayAnswerAPI } from '@/lib/aiGateway';
import { playSound } from '@/services/sound/SoundManager';
import {
  loadOfficialQuizConfig,
  loadOfficialSubmissions,
  OfficialQuizAnswerReview,
  OfficialQuizConfig,
  OfficialQuizSubmission,
  saveOfficialSubmission,
} from '@/services/challenge/OfficialChallengeService';

type ExamLevel = 'O-Level' | 'A-Level' | 'University';

const SUBJECT_OPTIONS: Record<ExamLevel, string[]> = {
  'O-Level': ['Mathematics', 'Physics', 'Chemistry', 'Biology', 'English', 'Computer Science', 'Economics', 'History'],
  'A-Level': ['Further Math', 'Physics', 'Chemistry', 'Biology', 'Computer Science', 'Economics', 'Literature'],
  University: ['Calculus', 'Linear Algebra', 'Physics', 'Organic Chemistry', 'Data Structures', 'Macroeconomics'],
};

interface OfficialExamQuestion {
  id: string;
  type: 'MCQ' | 'Essay';
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export function OfficialWeeklyQuizCard() {
  const { colors } = useTheme();
  const router = useRouter();
  const { profile, logStudyActivity, pushNotification } = useApp();

  const [cfg, setCfg] = useState<OfficialQuizConfig | null>(null);
  const [mySub, setMySub] = useState<OfficialQuizSubmission | null>(null);
  const [level, setLevel] = useState<ExamLevel>(
    profile.educationLevel.toLowerCase().includes('university')
      ? 'University'
      : profile.educationLevel.toLowerCase().includes('a-level')
        ? 'A-Level'
        : 'O-Level'
  );
  const [selectedSubjects, setSelectedSubjects] = useState<string[]>(['Mathematics', 'Physics']);

  // Active exam state
  const [inExam, setInExam] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [questions, setQuestions] = useState<OfficialExamQuestion[]>([]);
  const [mcqAnswers, setMcqAnswers] = useState<Record<string, number>>({});
  const [essayAnswers, setEssayAnswers] = useState<Record<string, string>>({});
  const [secondsLeft, setSecondsLeft] = useState(0);

  const inExamRef = useRef(false);
  const submittedRef = useRef(false);
  inExamRef.current = inExam;

  useEffect(() => {
    void Promise.all([loadOfficialQuizConfig(), loadOfficialSubmissions()]).then(([c, subs]) => {
      setCfg(c);
      const existing = subs.find((s) => s.quizId === c.id && s.userId === profile.id) ?? null;
      setMySub(existing);
    });
  }, [profile.id]);

  const disqualifyNow = async (reason: string) => {
    if (!cfg || submittedRef.current) return;
    submittedRef.current = true;
    setInExam(false);
    const sub: OfficialQuizSubmission = {
      id: `sub-${Date.now()}`,
      quizId: cfg.id,
      userId: profile.id,
      displayName: profile.displayName,
      username: profile.username,
      email: profile.email || '',
      avatarBg: profile.avatarBg,
      level,
      subjects: selectedSubjects,
      status: 'disqualified',
      scorePct: 0,
      mcqCorrect: 0,
      mcqTotal: cfg.mcqCount,
      essayAvg: 0,
      reviews: [],
      submittedAt: Date.now(),
      releaseAt: Date.now(),
      creditsAwarded: 0,
    };
    await saveOfficialSubmission(sub);
    setMySub(sub);
    Alert.alert(
      'Disqualified — Exam Lost',
      `${reason}\n\nYou have been marked as lost for ${cfg.weekLabel}. You can enter again when the next Weekly Official Quiz is set.`
    );
  };

  // Anti-cheat: Leaving the app (background / inactive) disqualifies immediately
  useEffect(() => {
    if (!inExam) return;
    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState !== 'active' && inExamRef.current && !submittedRef.current) {
        void disqualifyNow('You left the LearnyMol app during the timed Official Quiz.');
      }
    });
    return () => {
      sub.remove();
      // Leaving the quiz page before submitting also disqualifies
      if (inExamRef.current && !submittedRef.current) {
        void disqualifyNow('You left the Official Quiz screen before submitting.');
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inExam]);

  // Strict countdown timer
  useEffect(() => {
    if (!inExam || secondsLeft <= 0) return;
    const t = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(t);
          void handleSubmitOfficial();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inExam, secondsLeft > 0]);

  const toggleSubject = (s: string) => {
    setSelectedSubjects((prev) =>
      prev.includes(s) ? (prev.length > 1 ? prev.filter((x) => x !== s) : prev) : [...prev, s].slice(0, 4)
    );
  };

  const handleStartOfficial = async () => {
    if (!cfg || generating) return;
    setGenerating(true);
    submittedRef.current = false;
    try {
      const subjectStr = selectedSubjects.join(', ');
      const uniqueSeed = `Official ${cfg.weekLabel} unique paper #${Math.floor(Math.random() * 9000 + 1000)}`;
      const [mcqRes, essayRes] = await Promise.all([
        generateQuizQuestions({
          subject: `${level} ${subjectStr}`,
          topic: `${uniqueSeed} — Mixed Multiple Choice`,
          count: cfg.mcqCount,
          difficulty: 'Hard',
        }),
        generateQuizQuestions({
          subject: `${level} ${subjectStr}`,
          topic: `${uniqueSeed} — Written Essay Questions`,
          count: cfg.essayCount,
          difficulty: 'Hard',
        }),
      ]);

      const combined: OfficialExamQuestion[] = [
        ...mcqRes.data.map((q, i) => ({
          id: `omcq-${i}-${Date.now()}`,
          type: 'MCQ' as const,
          prompt: q.prompt,
          options: q.options,
          correctIndex: q.correctIndex,
          explanation: q.explanation,
        })),
        ...essayRes.data.map((q, i) => ({
          id: `oess-${i}-${Date.now()}`,
          type: 'Essay' as const,
          prompt: q.prompt,
          options: [],
          correctIndex: 0,
          explanation: q.explanation,
        })),
      ];

      setQuestions(combined);
      setMcqAnswers({});
      setEssayAnswers({});
      setSecondsLeft(cfg.durationMinutes * 60);
      playSound('quiz_start');
      setInExam(true);
    } finally {
      setGenerating(false);
    }
  };

  const handleSubmitOfficial = async () => {
    if (!cfg || submitting || submittedRef.current) return;
    submittedRef.current = true;
    setSubmitting(true);
    try {
      const mcqQs = questions.filter((q) => q.type === 'MCQ');
      const essayQs = questions.filter((q) => q.type === 'Essay');

      let mcqCorrect = 0;
      const reviews: OfficialQuizAnswerReview[] = [];

      for (const q of mcqQs) {
        const picked = mcqAnswers[q.id];
        const right = picked === q.correctIndex;
        if (right) mcqCorrect += 1;
        reviews.push({
          prompt: q.prompt,
          type: 'MCQ',
          userAnswer: typeof picked === 'number' ? q.options[picked] ?? 'Not answered' : 'Not answered',
          correctAnswer: q.options[q.correctIndex] ?? '',
          explanation: q.explanation,
          scorePct: right ? 100 : 0,
        });
      }

      let essaySum = 0;
      for (const q of essayQs) {
        const ans = (essayAnswers[q.id] ?? '').trim();
        let score = 0;
        let model = q.explanation;
        if (ans) {
          try {
            const g = await gradeEssayAnswerAPI({
              subject: `${level} ${selectedSubjects.join(', ')}`,
              topic: q.prompt,
              answer: ans,
            });
            score = g.data.score;
            model = g.data.modelAnswer || q.explanation;
          } catch {
            score = 50;
          }
        }
        essaySum += score;
        reviews.push({
          prompt: q.prompt,
          type: 'Essay',
          userAnswer: ans || 'Not answered',
          correctAnswer: model,
          explanation: q.explanation,
          scorePct: score,
        });
      }

      const mcqPct = mcqQs.length > 0 ? (mcqCorrect / mcqQs.length) * 100 : 0;
      const essayAvg = essayQs.length > 0 ? Math.round(essaySum / essayQs.length) : 0;
      const overallPct = Math.round(
        essayQs.length > 0 && mcqQs.length > 0
          ? mcqPct * 0.65 + essayAvg * 0.35
          : mcqQs.length > 0
            ? mcqPct
            : essayAvg
      );

      const now = Date.now();
      const releaseAt = cfg.resultsReleased
        ? now
        : now + Math.max(0, cfg.releaseDelayHours) * 60 * 60 * 1000;

      const sub: OfficialQuizSubmission = {
        id: `sub-${now}`,
        quizId: cfg.id,
        userId: profile.id,
        displayName: profile.displayName,
        username: profile.username,
        email: profile.email || '',
        avatarBg: profile.avatarBg,
        level,
        subjects: selectedSubjects,
        status: cfg.resultsReleased || cfg.releaseDelayHours === 0 ? 'released' : 'pending',
        scorePct: overallPct,
        mcqCorrect,
        mcqTotal: mcqQs.length,
        essayAvg,
        reviews,
        submittedAt: now,
        releaseAt,
        creditsAwarded: 0,
      };

      await saveOfficialSubmission(sub);
      setMySub(sub);
      setInExam(false);
      playSound('quiz_complete');
      logStudyActivity(`Submitted Official Weekly Quiz (${cfg.weekLabel}, ${level})`);
      pushNotification({
        title: 'Official Quiz Submitted!',
        body: `Your ${cfg.weekLabel} paper is locked in. Scores & answers unlock in ${cfg.releaseDelayHours}h (or when Admin releases them).`,
        category: 'exam',
        route: '/leaderboard',
      });
    } finally {
      setSubmitting(false);
    }
  };

  if (!cfg) return null;

  // ACTIVE TIMED ANTI-CHEAT EXAM VIEW
  if (inExam) {
    const mins = Math.floor(secondsLeft / 60);
    const secs = String(secondsLeft % 60).padStart(2, '0');
    return (
      <View style={{ gap: 12 }}>
        <View style={[styles.banner, { backgroundColor: colors.surfaceCoralSoft, borderColor: colors.coral }]}>
          <Ionicons name="shield-checkmark" size={20} color={colors.coral} />
          <View style={{ flex: 1 }}>
            <Text style={{ color: colors.coral, fontWeight: '900', fontSize: 13.5 }}>
              STRICT EXAM MODE · {mins}:{secs} LEFT
            </Text>
            <Text style={{ color: colors.textSecondary, fontSize: 11.5 }}>
              Do NOT leave this page or switch apps — leaving disqualifies your attempt for this week!
            </Text>
          </View>
        </View>

        {questions.map((q, idx) => (
          <View key={q.id} style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={{ color: colors.purple, fontSize: 11, fontWeight: '900' }}>
              {q.type === 'MCQ' ? 'SECTION A · MULTIPLE CHOICE' : 'SECTION B · WRITTEN ESSAY'}
            </Text>
            <Text style={[styles.qText, { color: colors.text }]}>
              {idx + 1}. {q.prompt}
            </Text>
            {q.type === 'MCQ' ? (
              q.options.map((opt, oi) => {
                const picked = mcqAnswers[q.id] === oi;
                return (
                  <AnimatedPressable
                    key={`${q.id}-${oi}`}
                    onPress={() => {
                      playSound('select');
                      setMcqAnswers((p) => ({ ...p, [q.id]: oi }));
                    }}
                    style={[
                      styles.opt,
                      {
                        backgroundColor: picked ? colors.surfaceMint : colors.surfaceMuted,
                        borderColor: picked ? colors.mintDark : colors.border,
                      },
                    ]}
                  >
                    <Text style={{ color: colors.text, fontWeight: picked ? '800' : '600', fontSize: 14 }}>{opt}</Text>
                  </AnimatedPressable>
                );
              })
            ) : (
              <TextInput
                value={essayAnswers[q.id] ?? ''}
                onChangeText={(t) => setEssayAnswers((p) => ({ ...p, [q.id]: t }))}
                placeholder="Write your detailed essay answer here..."
                placeholderTextColor={colors.textMuted}
                multiline
                style={[
                  styles.input,
                  { minHeight: 96, textAlignVertical: 'top', color: colors.text, borderColor: colors.border, backgroundColor: colors.surfaceMuted },
                ]}
              />
            )}
          </View>
        ))}

        <AnimatedPressable
          onPress={handleSubmitOfficial}
          disabled={submitting}
          style={[styles.cta, { backgroundColor: colors.mintDark }]}
        >
          {submitting ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.ctaText}>Submit Official Exam Paper</Text>
          )}
        </AnimatedPressable>
      </View>
    );
  }

  // ALREADY ATTEMPTED THIS WEEK (DISQUALIFIED / PENDING / RELEASED)
  if (mySub) {
    if (mySub.status === 'disqualified') {
      return (
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.coral }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Ionicons name="close-circle" size={24} color={colors.coral} />
            <Text style={[styles.title, { color: colors.coral }]}>Attempt Lost ({cfg.weekLabel})</Text>
          </View>
          <Text style={{ color: colors.textSecondary, fontSize: 13.5, lineHeight: 20 }}>
            You left the Official Quiz page or switched apps before submitting. Please wait for the Admin to publish the next weekly quiz.
          </Text>
        </View>
      );
    }

    if (mySub.status === 'pending') {
      const hrsLeft = Math.max(1, Math.ceil((mySub.releaseAt - Date.now()) / (1000 * 60 * 60)));
      return (
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.purple }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Ionicons name="hourglass-outline" size={24} color={colors.purple} />
            <Text style={[styles.title, { color: colors.text }]}>Exam Submitted — Results Pending</Text>
          </View>
          <Text style={{ color: colors.textSecondary, fontSize: 13.5, lineHeight: 20 }}>
            Your unique {mySub.level} ({mySub.subjects.join(', ')}) paper for {cfg.weekLabel} is safely locked in. Scores, full answers, and Top-20 free credit rewards will unlock in ~{hrsLeft} hour(s) or as soon as the Admin releases results.
          </Text>
          <AnimatedPressable
            onPress={() => router.push('/leaderboard' as never)}
            style={[styles.cta, { backgroundColor: colors.purple }]}
          >
            <Text style={styles.ctaText}>View Official Quiz Leaderboard</Text>
          </AnimatedPressable>
        </View>
      );
    }

    // RELEASED RESULTS
    return (
      <View style={{ gap: 12 }}>
        <View style={[styles.card, { backgroundColor: colors.surfaceMint, borderColor: colors.mintDark }]}>
          <Text style={[styles.title, { color: colors.mintDark }]}>
            {cfg.weekLabel} Official Results Released: {mySub.scorePct}%
          </Text>
          <Text style={{ color: colors.text, fontSize: 13.5, fontWeight: '700' }}>
            MCQ: {mySub.mcqCorrect}/{mySub.mcqTotal} · Essay Avg: {mySub.essayAvg}%
            {mySub.creditsAwarded > 0 ? ` · Reward: +${mySub.creditsAwarded} Free Credits!` : ''}
          </Text>
          <AnimatedPressable
            onPress={() => router.push('/leaderboard' as never)}
            style={[styles.cta, { backgroundColor: colors.mintDark }]}
          >
            <Text style={styles.ctaText}>See Your Weekly Rank on Leaderboard</Text>
          </AnimatedPressable>
        </View>

        {mySub.reviews.map((r, i) => (
          <View key={i} style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={{ color: colors.text, fontWeight: '800', fontSize: 14 }}>
              {i + 1}. [{r.type}] {r.prompt}
            </Text>
            <Text style={{ color: colors.textSecondary, fontSize: 13 }}>Your Answer: {r.userAnswer}</Text>
            <Text style={{ color: colors.mintDark, fontSize: 13, fontWeight: '800' }}>
              Correct / Model Answer: {r.correctAnswer}
            </Text>
          </View>
        ))}
      </View>
    );
  }

  // SIGN-UP & LAUNCH SCREEN FOR OFFICIAL WEEKLY QUIZ
  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.mintDark }]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Ionicons name="ribbon" size={22} color={colors.mintDark} />
        <Text style={[styles.title, { color: colors.text }]}>{cfg.title}</Text>
      </View>
      <Text style={{ color: colors.textSecondary, fontSize: 13, lineHeight: 19 }}>
        {cfg.weekLabel} · Timed {cfg.durationMinutes} min · {cfg.mcqCount} MCQs + {cfg.essayCount} Essays · AI generates a unique paper for every student. Top 20 win free credits!
      </Text>

      <Text style={[styles.label, { color: colors.textSecondary }]}>1. Choose Your Level</Text>
      <View style={styles.row}>
        {(['O-Level', 'A-Level', 'University'] as const).map((lvl) => (
          <AnimatedPressable
            key={lvl}
            onPress={() => {
              setLevel(lvl);
              setSelectedSubjects(SUBJECT_OPTIONS[lvl].slice(0, 2));
            }}
            style={[styles.pill, { backgroundColor: level === lvl ? colors.coral : colors.surfaceMuted }]}
          >
            <Text style={{ color: level === lvl ? '#FFFFFF' : colors.text, fontWeight: '800', fontSize: 12 }}>
              {lvl}
            </Text>
          </AnimatedPressable>
        ))}
      </View>

      <Text style={[styles.label, { color: colors.textSecondary }]}>2. Choose Subjects (1–4)</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 7 }}>
        {SUBJECT_OPTIONS[level].map((s) => {
          const active = selectedSubjects.includes(s);
          return (
            <AnimatedPressable
              key={s}
              onPress={() => toggleSubject(s)}
              style={[
                styles.chip,
                {
                  backgroundColor: active ? colors.mintDark : colors.surfaceMuted,
                  borderColor: active ? colors.mintDark : colors.border,
                },
              ]}
            >
              <Text style={{ color: active ? '#FFFFFF' : colors.text, fontSize: 12, fontWeight: '800' }}>{s}</Text>
            </AnimatedPressable>
          );
        })}
      </View>

      <View style={[styles.banner, { backgroundColor: colors.surfaceCoralSoft, borderColor: colors.coral }]}>
        <Ionicons name="warning-outline" size={18} color={colors.coral} />
        <Text style={{ color: colors.coral, fontSize: 12, fontWeight: '700', flex: 1 }}>
          Anti-Cheat Rule: Once you start, leaving this page or app immediately ends your attempt as Lost. Results unlock after {cfg.releaseDelayHours}h or Admin release.
        </Text>
      </View>

      <AnimatedPressable
        onPress={handleStartOfficial}
        disabled={generating}
        style={[styles.cta, { backgroundColor: colors.mintDark }]}
      >
        {generating ? (
          <ActivityIndicator color="#FFFFFF" />
        ) : (
          <Text style={styles.ctaText}>Start Official Weekly Exam ({cfg.durationMinutes}m)</Text>
        )}
      </AnimatedPressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 20, borderWidth: 1.5, padding: 15, gap: 10 },
  banner: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 10, borderRadius: 14, borderWidth: 1 },
  title: { fontSize: 16, fontWeight: '900' },
  label: { fontSize: 12, fontWeight: '800', marginTop: 2 },
  row: { flexDirection: 'row', gap: 8 },
  pill: { flex: 1, paddingVertical: 9, borderRadius: 999, alignItems: 'center' },
  chip: { paddingHorizontal: 11, paddingVertical: 7, borderRadius: 999, borderWidth: 1 },
  qText: { fontSize: 15, fontWeight: '800', lineHeight: 22 },
  opt: { padding: 11, borderRadius: 12, borderWidth: 1 },
  input: { borderWidth: 1, borderRadius: 12, padding: 11, fontSize: 14, fontWeight: '600' },
  cta: { paddingVertical: 14, borderRadius: 999, alignItems: 'center', paddingHorizontal: 16 },
  ctaText: { color: '#FFFFFF', fontSize: 14, fontWeight: '900' },
});
