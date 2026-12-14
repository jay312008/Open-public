import React, { useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import { useTheme } from '@/theme/ThemeContext';
import { GameComponentProps, GameDifficulty } from '../types';
import { playGameSound } from '../GameAudioService';

interface RushQuestion {
  tag: string;
  q: string;
  options: string[];
  correct: string;
}

const RUSH_BANK: Record<GameDifficulty, RushQuestion[]> = {
  easy: [
    { tag: 'Math', q: 'What is 12 × 8?', options: ['84', '96', '108', '88'], correct: '96' },
    { tag: 'Science', q: 'Which gas do plants absorb during photosynthesis?', options: ['Oxygen', 'Carbon dioxide', 'Nitrogen', 'Helium'], correct: 'Carbon dioxide' },
    { tag: 'Geography', q: 'Which ocean borders the coast of Cameroon?', options: ['Indian', 'Pacific', 'Atlantic', 'Arctic'], correct: 'Atlantic' },
    { tag: 'Logic', q: 'Next letter: A, C, E, G, ?', options: ['H', 'I', 'J', 'K'], correct: 'I' },
    { tag: 'Vocabulary', q: 'Opposite (antonym) of "scarce"?', options: ['Rare', 'Abundant', 'Empty', 'Tiny'], correct: 'Abundant' },
    { tag: 'Math', q: 'How many degrees are in a straight line?', options: ['90°', '180°', '270°', '360°'], correct: '180°' },
    { tag: 'Science', q: 'Boiling point of pure water at sea level?', options: ['50°C', '80°C', '100°C', '120°C'], correct: '100°C' },
    { tag: 'Logic', q: 'If 3 notebooks cost 900 FCFA, 1 notebook costs:', options: ['200 FCFA', '300 FCFA', '450 FCFA', '250 FCFA'], correct: '300 FCFA' },
  ],
  medium: [
    { tag: 'Chemistry', q: 'Chemical symbol for Sodium?', options: ['So', 'Na', 'Sd', 'K'], correct: 'Na' },
    { tag: 'Physics', q: 'SI unit of electrical resistance?', options: ['Volt', 'Ampere', 'Ohm', 'Watt'], correct: 'Ohm' },
    { tag: 'Math', q: 'What is √169?', options: ['11', '12', '13', '14'], correct: '13' },
    { tag: 'Biology', q: 'Which blood cells fight infections?', options: ['Red blood cells', 'White blood cells', 'Platelets', 'Plasma'], correct: 'White blood cells' },
    { tag: 'Geography', q: 'Capital of Kenya?', options: ['Kampala', 'Nairobi', 'Addis Ababa', 'Kigali'], correct: 'Nairobi' },
    { tag: 'Logic', q: 'Complete: 2, 6, 18, 54, ?', options: ['108', '162', '148', '216'], correct: '162' },
    { tag: 'Math', q: 'Solve 4x = 52 → x =', options: ['12', '13', '14', '11'], correct: '13' },
    { tag: 'Science', q: 'Which planet is closest to the Sun?', options: ['Venus', 'Mars', 'Mercury', 'Earth'], correct: 'Mercury' },
  ],
  hard: [
    { tag: 'Physics', q: 'Force = Mass × Acceleration. If m = 5 kg and a = 3 m/s², F =', options: ['8 N', '15 N', '1.6 N', '25 N'], correct: '15 N' },
    { tag: 'Chemistry', q: 'pH of a strictly neutral solution at 25°C?', options: ['0', '5', '7', '14'], correct: '7' },
    { tag: 'Math', q: 'Derivative of x³ with respect to x:', options: ['3x', '3x²', 'x²', '2x³'], correct: '3x²' },
    { tag: 'Biology', q: 'Powerhouse organelle for aerobic respiration:', options: ['Ribosome', 'Mitochondria', 'Golgi body', 'Lysosome'], correct: 'Mitochondria' },
    { tag: 'History', q: 'Year of Cameroon’s Reunification?', options: ['1958', '1960', '1961', '1972'], correct: '1961' },
    { tag: 'Logic', q: 'If all A are B, and no B are C, then:', options: ['Some A are C', 'No A are C', 'All C are A', 'Cannot tell'], correct: 'No A are C' },
    { tag: 'Math', q: 'log₁₀(1000) =', options: ['2', '3', '10', '100'], correct: '3' },
    { tag: 'Physics', q: 'Speed of light in vacuum (approx):', options: ['3×10⁵ m/s', '3×10⁸ m/s', '3×10⁶ m/s', '3×10³ m/s'], correct: '3×10⁸ m/s' },
  ],
};

export function BrainRushGame({
  difficulty,
  onScoreChange,
  onComplete,
  isPaused,
}: GameComponentProps) {
  const { colors, isDark } = useTheme();
  const questions = useMemo(() => RUSH_BANK[difficulty], [difficulty]);
  const [untimed, setUntimed] = useState(false);
  const [timeLeft, setTimeLeft] = useState(60);
  const [idx, setIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [flash, setFlash] = useState<'none' | 'good' | 'bad'>('none');

  const cur = questions[idx];
  const multiplier = streak >= 5 ? 3 : streak >= 3 ? 2 : 1;

  useEffect(() => {
    if (untimed || isPaused) return;
    const t = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(t);
          onComplete({
            score,
            maxScore: questions.length * 150,
            correctCount,
            totalCount: Math.max(1, idx),
            completed: true,
            summaryNote: `Time's up! You answered ${correctCount} questions with a peak ${multiplier}x combo!`,
          });
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [untimed, isPaused, score, correctCount, idx, questions.length, multiplier, onComplete]);

  const handlePick = (opt: string) => {
    const isRight = opt === cur.correct;
    let nextScore = score;
    let nextStreak = streak;
    let nextCorrect = correctCount;

    if (isRight) {
      playGameSound(streak >= 2 ? 'streak' : 'correct');
      nextStreak = streak + 1;
      const mult = nextStreak >= 5 ? 3 : nextStreak >= 3 ? 2 : 1;
      nextScore = score + 80 * mult;
      nextCorrect = correctCount + 1;
      setFlash('good');
    } else {
      playGameSound('incorrect');
      nextStreak = 0;
      setFlash('bad');
    }

    setScore(nextScore);
    setStreak(nextStreak);
    setCorrectCount(nextCorrect);
    onScoreChange(nextScore, nextStreak);

    setTimeout(() => {
      setFlash('none');
      if (idx + 1 >= questions.length) {
        onComplete({
          score: nextScore,
          maxScore: questions.length * 160,
          correctCount: nextCorrect,
          totalCount: questions.length,
          completed: true,
          summaryNote: `Completed all ${questions.length} rapid-fire challenges (${untimed ? 'Untimed Practice' : `${timeLeft}s remaining`})!`,
        });
      } else {
        setIdx((i) => i + 1);
      }
    }, 280);
  };

  const timerPct = Math.max(0, Math.min(100, (timeLeft / 60) * 100));

  return (
    <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
      {/* Mode Switch + Combo */}
      <View style={styles.topRow}>
        <AnimatedPressable
          onPress={() => {
            playGameSound('tap');
            setUntimed((u) => !u);
          }}
          style={[
            styles.modeChip,
            { backgroundColor: untimed ? '#16A34A' : colors.surface, borderColor: colors.border },
          ]}
        >
          <Ionicons
            name={untimed ? 'infinite-outline' : 'timer-outline'}
            size={14}
            color={untimed ? '#FFFFFF' : '#D97706'}
          />
          <Text style={[styles.modeText, { color: untimed ? '#FFFFFF' : colors.text }]}>
            {untimed ? 'Untimed Practice' : `${timeLeft}s Left`}
          </Text>
        </AnimatedPressable>

        <View style={[styles.comboBadge, { backgroundColor: 'rgba(217,119,6,0.16)' }]}>
          <Ionicons name="flash" size={13} color="#D97706" />
          <Text style={styles.comboText}>Combo ×{multiplier}</Text>
        </View>
      </View>

      {/* Countdown Progress Bar */}
      {!untimed && (
        <View style={[styles.barTrack, { backgroundColor: colors.surfaceMuted }]}>
          <View
            style={[
              styles.barFill,
              {
                width: `${timerPct}%`,
                backgroundColor: timeLeft <= 12 ? '#EF4444' : '#D97706',
              },
            ]}
          />
        </View>
      )}

      {/* Question Card */}
      <View
        style={[
          styles.qCard,
          {
            backgroundColor:
              flash === 'good'
                ? 'rgba(22,163,74,0.18)'
                : flash === 'bad'
                  ? 'rgba(239,68,68,0.16)'
                  : colors.surface,
            borderColor:
              flash === 'good' ? '#16A34A' : flash === 'bad' ? '#EF4444' : colors.border,
          },
        ]}
      >
        <View style={styles.qMetaRow}>
          <View style={[styles.tagPill, { backgroundColor: isDark ? 'rgba(217,119,6,0.22)' : '#FEF3C7' }]}>
            <Text style={styles.tagText}>{cur.tag}</Text>
          </View>
          <Text style={[styles.countText, { color: colors.textMuted }]}>
            {idx + 1} / {questions.length}
          </Text>
        </View>
        <Text style={[styles.qText, { color: colors.text }]}>{cur.q}</Text>
      </View>

      {/* Rapid Options */}
      <View style={{ gap: 10 }}>
        {cur.options.map((opt) => (
          <AnimatedPressable
            key={opt}
            onPress={() => handlePick(opt)}
            style={[styles.optBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
          >
            <Text style={[styles.optText, { color: colors.text }]}>{opt}</Text>
            <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
          </AnimatedPressable>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: 14, gap: 12, paddingBottom: 28 },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  modeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 99,
    borderWidth: 1,
  },
  modeText: { fontSize: 12, fontWeight: '800' },
  comboBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 99,
  },
  comboText: { fontSize: 12, fontWeight: '900', color: '#D97706' },
  barTrack: { height: 7, borderRadius: 99, overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: 99 },
  qCard: { borderRadius: 22, borderWidth: 1.5, padding: 18, gap: 10 },
  qMetaRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  tagPill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 99 },
  tagText: { fontSize: 11, fontWeight: '900', color: '#B45309' },
  countText: { fontSize: 12, fontWeight: '800' },
  qText: { fontSize: 18, fontWeight: '900', lineHeight: 25 },
  optBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 15,
    borderRadius: 16,
    borderWidth: 1,
  },
  optText: { fontSize: 15.5, fontWeight: '800' },
});
