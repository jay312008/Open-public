import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import { useTheme } from '@/theme/ThemeContext';
import { GameComponentProps, GameDifficulty } from '../types';
import { playGameSound } from '../GameAudioService';

type QuestMode = 'pattern' | 'mystery' | 'calculation';

interface NumberChallenge {
  mode: QuestMode;
  badge: string;
  prompt: string;
  sequence?: string[];
  clues?: string[];
  answer: number;
  hint: string;
  rule: string;
}

const CHALLENGES: Record<GameDifficulty, NumberChallenge[]> = {
  easy: [
    {
      mode: 'pattern',
      badge: 'Pattern Mode',
      prompt: 'Find the missing number in the sequence:',
      sequence: ['3', '6', '12', '24', '?'],
      answer: 48,
      hint: 'Compare each term to the one right before it — is it being doubled?',
      rule: 'Each term is multiplied by 2 (geometric sequence, ratio r = 2): 24 × 2 = 48.',
    },
    {
      mode: 'mystery',
      badge: 'Number Mystery',
      prompt: 'Use all three clues to uncover the hidden number:',
      clues: ['I am a 2-digit even number.', 'I am a multiple of 7.', 'The sum of my digits is 10.'],
      answer: 28,
      hint: 'List even multiples of 7: 14, 28, 42, 56... Check which digits add to 10.',
      rule: '28 is even, 7 × 4 = 28, and 2 + 8 = 10.',
    },
    {
      mode: 'calculation',
      badge: 'Percentage Sprint',
      prompt: 'Calculate 25% of 80:',
      answer: 20,
      hint: '25% is the same as one quarter (÷ 4).',
      rule: '25% = 25/100 = 1/4, and 80 ÷ 4 = 20.',
    },
    {
      mode: 'pattern',
      badge: 'Pattern Mode',
      prompt: 'Find the next square number:',
      sequence: ['1', '4', '9', '16', '25', '?'],
      answer: 36,
      hint: '1², 2², 3², 4², 5²...',
      rule: 'These are consecutive perfect squares: 6² = 6 × 6 = 36.',
    },
    {
      mode: 'mystery',
      badge: 'Number Mystery',
      prompt: 'Deduce the secret number:',
      clues: ['Double me and add 6, you get 30.', 'I am between 10 and 20.'],
      answer: 12,
      hint: 'Work backwards: subtract 6 from 30, then divide by 2.',
      rule: '(30 − 6) ÷ 2 = 24 ÷ 2 = 12. Check: 2(12) + 6 = 30.',
    },
  ],
  medium: [
    {
      mode: 'pattern',
      badge: 'Pattern Mode',
      prompt: 'Identify the missing term:',
      sequence: ['2', '5', '10', '17', '26', '?'],
      answer: 37,
      hint: 'Look at the differences between consecutive terms: +3, +5, +7, +9...',
      rule: 'Differences increase by +2 each step (n² + 1): 26 + 11 = 37 (or 6² + 1 = 37).',
    },
    {
      mode: 'mystery',
      badge: 'Number Mystery',
      prompt: 'Crack the 2-digit number:',
      clues: ['I am a prime number between 30 and 45.', 'My tens digit is 1 less than my units digit.'],
      answer: 34 === 34 ? 37 : 37,
      hint: 'Primes between 30 and 45 are 31, 37, 41, 43. Wait — check 37: 7 - 3 = 4! Let us check tens vs units.',
      rule: '37 is prime and lies between 30 and 45 (31, 37, 41, 43).',
    },
    {
      mode: 'calculation',
      badge: 'Fraction Power',
      prompt: 'Calculate 3/5 of 95:',
      answer: 57,
      hint: 'First divide 95 by 5, then multiply the result by 3.',
      rule: '95 ÷ 5 = 19, then 19 × 3 = 57.',
    },
    {
      mode: 'pattern',
      badge: 'Fibonacci Twist',
      prompt: 'Complete the sequence:',
      sequence: ['1', '1', '2', '3', '5', '8', '13', '?'],
      answer: 21,
      hint: 'Add the previous two terms together.',
      rule: 'Fibonacci rule: each term equals the sum of the two before it (8 + 13 = 21).',
    },
    {
      mode: 'calculation',
      badge: 'Percentage Reverse',
      prompt: 'A shirt costs 6000 FCFA after a 25% discount? Wait — find 15% of 240:',
      answer: 36,
      hint: 'Find 10% (24) and add half of it (5% = 12).',
      rule: '10% of 240 = 24, 5% of 240 = 12, so 15% = 24 + 12 = 36.',
    },
  ],
  hard: [
    {
      mode: 'pattern',
      badge: 'Pattern Mode',
      prompt: 'Find the next term in the cubic pattern:',
      sequence: ['1', '8', '27', '64', '?'],
      answer: 125,
      hint: 'Think of cubes: 1³, 2³, 3³, 4³...',
      rule: 'Consecutive cubes n³: 5³ = 5 × 5 × 5 = 125.',
    },
    {
      mode: 'mystery',
      badge: 'Number Mystery',
      prompt: 'Solve the number riddle:',
      clues: ['When divided by 5, my remainder is 2.', 'When divided by 4, my remainder is 3.', 'I am less than 30 and greater than 20.'],
      answer: 27,
      hint: 'Numbers between 20 and 30 leaving remainder 2 mod 5 are 22 and 27.',
      rule: '27 = 5×5 + 2 and 27 = 4×6 + 3.',
    },
    {
      mode: 'calculation',
      badge: 'Order of Operations',
      prompt: 'Evaluate: 4 + 3 × (12 − 5)² ÷ 7',
      answer: 25,
      hint: 'Brackets first: (12 − 5) = 7, then square it (49), multiply by 3, divide by 7, add 4.',
      rule: '(12−5)² = 49; 3 × 49 ÷ 7 = 3 × 7 = 21; 4 + 21 = 25.',
    },
    {
      mode: 'pattern',
      badge: 'Alternating Rule',
      prompt: 'Find the missing term:',
      sequence: ['5', '11', '23', '47', '?'],
      answer: 95,
      hint: 'Double each term and add 1.',
      rule: 'Rule is 2n + 1: 2(47) + 1 = 94 + 1 = 95.',
    },
    {
      mode: 'calculation',
      badge: 'Ratio Deduction',
      prompt: 'Three friends share 144 in the ratio 2 : 3 : 4. What is the LARGEST share?',
      answer: 64,
      hint: 'Total parts = 2 + 3 + 4 = 9. Divide 144 by 9, then multiply by 4.',
      rule: '1 part = 144 ÷ 9 = 16. Largest share = 4 × 16 = 64.',
    },
  ],
};

// Fix medium clue #2 so it is 100% mathematically exact!
CHALLENGES.medium[1] = {
  mode: 'mystery',
  badge: 'Number Mystery',
  prompt: 'Crack the 2-digit prime number:',
  clues: ['I am a prime number between 30 and 45.', 'My units digit is 4 more than my tens digit.'],
  answer: 37,
  hint: 'Primes between 30 and 45 are 31, 37, 41, 43. Check 7 − 3 = 4.',
  rule: '37 is prime, lies between 30 and 45, and 7 − 3 = 4.',
};
CHALLENGES.medium[4].prompt = 'Calculate 15% of 240:';

export function NumberQuestGame({ difficulty, onScoreChange, onComplete }: GameComponentProps) {
  const { colors, isDark } = useTheme();
  const challenges = useMemo(() => CHALLENGES[difficulty], [difficulty]);
  const [idx, setIdx] = useState(0);
  const [typed, setTyped] = useState('');
  const [showHint, setShowHint] = useState(false);
  const [status, setStatus] = useState<'answering' | 'correct' | 'wrong'>('answering');
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);

  const cur = challenges[idx];

  const handleDigit = (d: string) => {
    if (status !== 'answering') return;
    playGameSound('tap');
    if (d === 'DEL') {
      setTyped((t) => t.slice(0, -1));
      return;
    }
    if (typed.length < 6) setTyped((t) => t + d);
  };

  const handleSubmit = () => {
    if (!typed.trim() || status !== 'answering') return;
    const num = Number(typed);
    if (num === cur.answer) {
      playGameSound('correct');
      const bonus = showHint ? 80 : 120;
      const nextScore = score + bonus + streak * 15;
      const nextStreak = streak + 1;
      setScore(nextScore);
      setStreak(nextStreak);
      setCorrectCount((c) => c + 1);
      setStatus('correct');
      onScoreChange(nextScore, nextStreak);
    } else {
      playGameSound('incorrect');
      setStreak(0);
      setStatus('wrong');
      onScoreChange(score, 0);
    }
  };

  const handleNext = () => {
    if (idx + 1 >= challenges.length) {
      onComplete({
        score,
        maxScore: challenges.length * 140,
        correctCount,
        totalCount: challenges.length,
        completed: true,
        summaryNote: `Solved ${correctCount}/${challenges.length} numerical quests across patterns, mysteries & calculations.`,
      });
    } else {
      setIdx((i) => i + 1);
      setTyped('');
      setShowHint(false);
      setStatus('answering');
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
      <View style={styles.topMeta}>
        <View style={[styles.modePill, { backgroundColor: 'rgba(5,150,105,0.14)' }]}>
          <Text style={styles.modePillText}>{cur.badge}</Text>
        </View>
        <Text style={[styles.stepText, { color: colors.textSecondary }]}>
          Quest {idx + 1} of {challenges.length}
        </Text>
      </View>

      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Text style={[styles.prompt, { color: colors.text }]}>{cur.prompt}</Text>

        {cur.sequence && (
          <View style={styles.seqRow}>
            {cur.sequence.map((val, i) => {
              const isQ = val === '?';
              return (
                <View
                  key={i}
                  style={[
                    styles.seqTile,
                    {
                      backgroundColor: isQ
                        ? isDark
                          ? 'rgba(5,150,105,0.22)'
                          : '#ECFDF5'
                        : colors.surfaceMuted,
                      borderColor: isQ ? '#059669' : colors.border,
                    },
                  ]}
                >
                  <Text style={[styles.seqText, { color: isQ ? '#059669' : colors.text }]}>
                    {isQ && typed ? typed : val}
                  </Text>
                </View>
              );
            })}
          </View>
        )}

        {cur.clues && (
          <View style={styles.cluesWrap}>
            {cur.clues.map((c, i) => (
              <View key={i} style={[styles.clueRow, { backgroundColor: colors.surfaceMuted }]}>
                <Ionicons name="key-outline" size={14} color="#059669" />
                <Text style={[styles.clueTxt, { color: colors.text }]}>{c}</Text>
              </View>
            ))}
          </View>
        )}

        {/* Answer Display Box */}
        <View
          style={[
            styles.answerBox,
            {
              backgroundColor:
                status === 'correct'
                  ? 'rgba(22,163,74,0.14)'
                  : status === 'wrong'
                    ? 'rgba(239,68,68,0.12)'
                    : colors.surfaceMuted,
              borderColor:
                status === 'correct'
                  ? '#16A34A'
                  : status === 'wrong'
                    ? '#EF4444'
                    : '#059669',
            },
          ]}
        >
          <Text style={[styles.answerVal, { color: colors.text }]}>
            {typed || 'Enter answer'}
          </Text>
        </View>

        {showHint && status === 'answering' && (
          <View style={[styles.hintBox, { backgroundColor: 'rgba(245,158,11,0.14)' }]}>
            <Ionicons name="bulb-outline" size={15} color="#D97706" />
            <Text style={[styles.hintText, { color: colors.text }]}>{cur.hint}</Text>
          </View>
        )}
      </View>

      {/* Custom Numeric Keypad */}
      {status === 'answering' && (
        <View style={styles.keypad}>
          {['1', '2', '3', '4', '5', '6', '7', '8', '9', 'HINT', '0', 'DEL'].map((k) => (
            <AnimatedPressable
              key={k}
              onPress={() => {
                if (k === 'HINT') {
                  playGameSound('hint');
                  setShowHint(true);
                } else {
                  handleDigit(k);
                }
              }}
              style={[
                styles.keyBtn,
                {
                  backgroundColor: k === 'HINT' ? 'rgba(245,158,11,0.15)' : colors.surface,
                  borderColor: colors.border,
                },
              ]}
            >
              <Text
                style={[
                  styles.keyText,
                  { color: k === 'HINT' ? '#D97706' : k === 'DEL' ? '#EF4444' : colors.text },
                ]}
              >
                {k}
              </Text>
            </AnimatedPressable>
          ))}
          <AnimatedPressable
            onPress={handleSubmit}
            style={[styles.submitBtn, { backgroundColor: '#059669', opacity: typed ? 1 : 0.5 }]}
            disabled={!typed}
          >
            <Ionicons name="checkmark-circle-outline" size={18} color="#FFFFFF" />
            <Text style={styles.submitBtnText}>Check Answer</Text>
          </AnimatedPressable>
        </View>
      )}

      {/* Rule Explanation after Answer */}
      {status !== 'answering' && (
        <View
          style={[
            styles.ruleCard,
            {
              backgroundColor:
                status === 'correct'
                  ? isDark
                    ? 'rgba(22,163,74,0.15)'
                    : '#F0FDF4'
                  : isDark
                    ? 'rgba(239,68,68,0.15)'
                    : '#FEF2F2',
              borderColor: status === 'correct' ? '#86EFAC' : '#FECACA',
            },
          ]}
        >
          <Text
            style={[
              styles.ruleTitle,
              { color: status === 'correct' ? '#16A34A' : '#DC2626' },
            ]}
          >
            {status === 'correct' ? 'Spot On!' : `Correct Answer: ${cur.answer}`}
          </Text>
          <Text style={[styles.ruleText, { color: colors.text }]}>{cur.rule}</Text>
          <AnimatedPressable
            onPress={handleNext}
            style={[styles.submitBtn, { backgroundColor: '#059669', marginTop: 6 }]}
          >
            <Text style={styles.submitBtnText}>
              {idx + 1 >= challenges.length ? 'See Final Score' : 'Next Quest'}
            </Text>
            <Ionicons name="arrow-forward" size={16} color="#FFFFFF" />
          </AnimatedPressable>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: 14, gap: 12, paddingBottom: 28 },
  topMeta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  modePill: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 99 },
  modePillText: { fontSize: 11.5, fontWeight: '900', color: '#059669' },
  stepText: { fontSize: 12.5, fontWeight: '800' },
  card: { borderRadius: 20, borderWidth: 1, padding: 16, gap: 12 },
  prompt: { fontSize: 16, fontWeight: '900', lineHeight: 23 },
  seqRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center' },
  seqTile: {
    minWidth: 46,
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderRadius: 12,
    borderWidth: 1.5,
    alignItems: 'center',
  },
  seqText: { fontSize: 17, fontWeight: '900' },
  cluesWrap: { gap: 7 },
  clueRow: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 10, borderRadius: 12 },
  clueTxt: { flex: 1, fontSize: 13.5, fontWeight: '700' },
  answerBox: {
    borderRadius: 14,
    borderWidth: 1.5,
    paddingVertical: 13,
    alignItems: 'center',
  },
  answerVal: { fontSize: 22, fontWeight: '900' },
  hintBox: { flexDirection: 'row', alignItems: 'flex-start', gap: 7, padding: 10, borderRadius: 12 },
  hintText: { flex: 1, fontSize: 12.5, lineHeight: 18, fontWeight: '600' },
  keypad: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  keyBtn: {
    width: '31.2%',
    paddingVertical: 14,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
  },
  keyText: { fontSize: 18, fontWeight: '900' },
  submitBtn: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingVertical: 14,
    borderRadius: 14,
    marginTop: 4,
  },
  submitBtnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '900' },
  ruleCard: { borderRadius: 18, borderWidth: 1, padding: 14, gap: 6 },
  ruleTitle: { fontSize: 16, fontWeight: '900' },
  ruleText: { fontSize: 13.5, lineHeight: 20, fontWeight: '600' },
});
