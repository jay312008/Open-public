import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Svg, { Line, Polygon, Rect, Text as SvgText } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import { useTheme } from '@/theme/ThemeContext';
import { GameComponentProps, GameDifficulty } from '../types';
import { playGameSound } from '../GameAudioService';

interface EquationStep {
  lhs: string;
  rhs: string;
  prompt: string;
  correctOpId: string;
  options: { id: string; label: string; whyWrong?: string }[];
  explanation: string;
}

interface EquationPuzzle {
  title: string;
  steps: EquationStep[];
  finalSolution: string;
}

const PUZZLES: Record<GameDifficulty, EquationPuzzle[]> = {
  easy: [
    {
      title: 'Two-Step Linear Equation',
      finalSolution: 'x = 5',
      steps: [
        {
          lhs: '2x + 4',
          rhs: '14',
          prompt: 'Step 1: Remove +4 from the left side while keeping both sides balanced.',
          correctOpId: 'sub4',
          options: [
            { id: 'sub4', label: 'Subtract 4 from both sides' },
            { id: 'add4', label: 'Add 4 to both sides', whyWrong: 'Adding 4 turns +4 into +8 instead of canceling it.' },
            { id: 'div2', label: 'Divide only 2x by 2', whyWrong: 'Any operation must be applied to EVERY term on both sides.' },
          ],
          explanation: '2x + 4 − 4 = 14 − 4 simplifies cleanly to 2x = 10.',
        },
        {
          lhs: '2x',
          rhs: '10',
          prompt: 'Step 2: Isolate x completely.',
          correctOpId: 'div2',
          options: [
            { id: 'div2', label: 'Divide both sides by 2' },
            { id: 'sub2', label: 'Subtract 2 from both sides', whyWrong: '2 is multiplying x, so the inverse of multiplication is division.' },
            { id: 'mul2', label: 'Multiply both sides by 2', whyWrong: 'Multiplying gives 4x = 20, making the coefficient larger.' },
          ],
          explanation: '2x ÷ 2 = 10 ÷ 2 gives x = 5. Check: 2(5) + 4 = 14!',
        },
      ],
    },
    {
      title: 'Equation with Subtraction',
      finalSolution: 'x = 7',
      steps: [
        {
          lhs: '3x − 5',
          rhs: '16',
          prompt: 'Step 1: Undo the −5 on the left side.',
          correctOpId: 'add5',
          options: [
            { id: 'add5', label: 'Add 5 to both sides' },
            { id: 'sub5', label: 'Subtract 5 from both sides', whyWrong: 'Subtracting 5 gives 3x − 10 = 11.' },
            { id: 'div3', label: 'Divide only 16 by 3', whyWrong: '16 is not divisible by 3, and you must divide both sides equally.' },
          ],
          explanation: '3x − 5 + 5 = 16 + 5 simplifies to 3x = 21.',
        },
        {
          lhs: '3x',
          rhs: '21',
          prompt: 'Step 2: Solve for x.',
          correctOpId: 'div3',
          options: [
            { id: 'div3', label: 'Divide both sides by 3' },
            { id: 'sub3', label: 'Subtract 3 from both sides', whyWrong: '3 multiplies x; divide by 3 to cancel it.' },
          ],
          explanation: '3x ÷ 3 = 21 ÷ 3 gives x = 7. Check: 3(7) − 5 = 16.',
        },
      ],
    },
  ],
  medium: [
    {
      title: 'Brackets Equation',
      finalSolution: 'x = 7',
      steps: [
        {
          lhs: '3(x − 2)',
          rhs: '15',
          prompt: 'Step 1: Choose the cleanest first move to open or simplify the bracket.',
          correctOpId: 'div3',
          options: [
            { id: 'div3', label: 'Divide both sides by 3' },
            { id: 'add2', label: 'Add 2 to both sides immediately', whyWrong: 'The −2 is locked inside the bracket multiplied by 3!' },
            { id: 'sub3', label: 'Subtract 3 from both sides', whyWrong: '3 is multiplying the bracket, not added to it.' },
          ],
          explanation: 'Dividing both sides by 3 gives x − 2 = 5 (since 15 ÷ 3 = 5).',
        },
        {
          lhs: 'x − 2',
          rhs: '5',
          prompt: 'Step 2: Isolate x.',
          correctOpId: 'add2',
          options: [
            { id: 'add2', label: 'Add 2 to both sides' },
            { id: 'sub2', label: 'Subtract 2 from both sides', whyWrong: 'Subtracting 2 gives x − 4 = 3.' },
          ],
          explanation: 'x − 2 + 2 = 5 + 2 gives x = 7. Check: 3(7 − 2) = 3(5) = 15.',
        },
      ],
    },
    {
      title: 'Variables on Both Sides',
      finalSolution: 'x = 6',
      steps: [
        {
          lhs: '5x − 4',
          rhs: '2x + 14',
          prompt: 'Step 1: Collect all x terms onto the left side.',
          correctOpId: 'sub2x',
          options: [
            { id: 'sub2x', label: 'Subtract 2x from both sides' },
            { id: 'add2x', label: 'Add 2x to both sides', whyWrong: 'Adding 2x gives 7x − 4 = 4x + 14, keeping x on both sides.' },
            { id: 'div5', label: 'Divide both sides by 5', whyWrong: 'Dividing first creates awkward fractions.' },
          ],
          explanation: '5x − 2x − 4 = 14 simplifies to 3x − 4 = 14.',
        },
        {
          lhs: '3x − 4',
          rhs: '14',
          prompt: 'Step 2: Move the constant term −4 to the right side.',
          correctOpId: 'add4',
          options: [
            { id: 'add4', label: 'Add 4 to both sides' },
            { id: 'sub4', label: 'Subtract 4 from both sides', whyWrong: 'Subtracting 4 gives 3x − 8 = 10.' },
          ],
          explanation: '3x = 18.',
        },
        {
          lhs: '3x',
          rhs: '18',
          prompt: 'Step 3: Solve for x.',
          correctOpId: 'div3',
          options: [
            { id: 'div3', label: 'Divide both sides by 3' },
            { id: 'mul3', label: 'Multiply both sides by 3', whyWrong: 'Multiplying gives 9x = 54.' },
          ],
          explanation: 'x = 18 ÷ 3 = 6. Check: 5(6)−4 = 26 and 2(6)+14 = 26!',
        },
      ],
    },
  ],
  hard: [
    {
      title: 'Fractional Linear Equation',
      finalSolution: 'x = 10',
      steps: [
        {
          lhs: '(x + 4) / 2',
          rhs: '7',
          prompt: 'Step 1: Clear the denominator 2 from the fraction.',
          correctOpId: 'mul2',
          options: [
            { id: 'mul2', label: 'Multiply both sides by 2' },
            { id: 'sub4', label: 'Subtract 4 from both sides', whyWrong: 'The +4 is part of the numerator divided by 2, so clear the denominator first.' },
            { id: 'div2', label: 'Divide both sides by 2', whyWrong: 'Dividing turns the denominator into 4 instead of canceling it.' },
          ],
          explanation: 'Multiplying both sides by 2 cancels the denominator: x + 4 = 14.',
        },
        {
          lhs: 'x + 4',
          rhs: '14',
          prompt: 'Step 2: Isolate x.',
          correctOpId: 'sub4',
          options: [
            { id: 'sub4', label: 'Subtract 4 from both sides' },
            { id: 'add4', label: 'Add 4 to both sides', whyWrong: 'Adding 4 gives x + 8 = 18.' },
          ],
          explanation: 'x = 14 − 4 = 10. Check: (10 + 4) / 2 = 14 / 2 = 7.',
        },
      ],
    },
    {
      title: 'Simultaneous Elimination Step',
      finalSolution: 'x = 4, y = 2',
      steps: [
        {
          lhs: '(x + y) + (x − y)',
          rhs: '6 + 2',
          prompt: 'Given x + y = 6 and x − y = 2, how do we eliminate y in one move?',
          correctOpId: 'addEq',
          options: [
            { id: 'addEq', label: 'Add both equations together (+y and −y cancel)' },
            { id: 'mulEq', label: 'Multiply the equations', whyWrong: 'Multiplying creates x² − y², which is harder to solve.' },
          ],
          explanation: 'Adding gives 2x = 8 because +y + (−y) = 0!',
        },
        {
          lhs: '2x',
          rhs: '8',
          prompt: 'Step 2: Solve for x, then substitute into x + y = 6.',
          correctOpId: 'div2',
          options: [
            { id: 'div2', label: 'Divide both sides by 2 → x = 4, so y = 2' },
            { id: 'sub2', label: 'Subtract 2 from both sides → x = 6', whyWrong: '2 multiplies x, so divide by 2.' },
          ],
          explanation: 'x = 4. Substituting into 4 + y = 6 gives y = 2.',
        },
      ],
    },
  ],
};

export function EquationMasterGame({ difficulty, onScoreChange, onComplete }: GameComponentProps) {
  const { colors, isDark } = useTheme();
  const puzzles = useMemo(() => PUZZLES[difficulty], [difficulty]);
  const [puzzleIdx, setPuzzleIdx] = useState(0);
  const [stepIdx, setStepIdx] = useState(0);
  const [history, setHistory] = useState<string[]>([]);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [correctSteps, setCorrectSteps] = useState(0);
  const [totalStepsAttempted, setTotalStepsAttempted] = useState(0);

  const puzzle = puzzles[puzzleIdx];
  const step = puzzle.steps[stepIdx];
  const totalSteps = puzzles.reduce((acc, p) => acc + p.steps.length, 0);

  const handleChooseOp = (opt: { id: string; label: string; whyWrong?: string }) => {
    if (feedback?.ok) return;
    setTotalStepsAttempted((n) => n + 1);
    if (opt.id === step.correctOpId) {
      playGameSound('correct');
      const nextScore = score + 100 + streak * 10;
      const nextStreak = streak + 1;
      setScore(nextScore);
      setStreak(nextStreak);
      setCorrectSteps((c) => c + 1);
      setHistory((h) => [...h, `${step.lhs} = ${step.rhs}  →  (${opt.label})`]);
      setFeedback({ ok: true, text: step.explanation });
      onScoreChange(nextScore, nextStreak);
    } else {
      playGameSound('incorrect');
      setStreak(0);
      setFeedback({
        ok: false,
        text: opt.whyWrong || 'That operation does not simplify the equation cleanly. Try another move!',
      });
      onScoreChange(score, 0);
    }
  };

  const handleAdvance = () => {
    setFeedback(null);
    if (stepIdx + 1 < puzzle.steps.length) {
      setStepIdx((s) => s + 1);
      return;
    }
    if (puzzleIdx + 1 < puzzles.length) {
      setPuzzleIdx((p) => p + 1);
      setStepIdx(0);
      setHistory([]);
      return;
    }
    onComplete({
      score,
      maxScore: totalSteps * 110,
      correctCount: correctSteps,
      totalCount: Math.max(totalSteps, totalStepsAttempted),
      completed: true,
      summaryNote: `You balanced and solved all ${puzzles.length} algebra challenges step-by-step!`,
    });
  };

  return (
    <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
      <View style={styles.topRow}>
        <Text style={[styles.title, { color: colors.text }]}>{puzzle.title}</Text>
        <Text style={[styles.meta, { color: colors.textSecondary }]}>
          Equation {puzzleIdx + 1}/{puzzles.length}
        </Text>
      </View>

      {/* Interactive SVG Balance Scale visualizing LHS = RHS */}
      <View style={[styles.scaleCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Svg width="100%" height={130} viewBox="0 0 320 130">
          {/* Base & Fulcrum */}
          <Polygon points="145,120 175,120 160,92" fill="#7C5CFA" />
          <Line x1="56" y1="92" x2="264" y2="92" stroke="#7C5CFA" strokeWidth="5" strokeLinecap="round" />
          {/* Left Pan */}
          <Rect x="22" y="34" width="114" height="44" rx="12" fill={isDark ? '#2D2448' : '#F3EFFE'} stroke="#7C5CFA" strokeWidth="2" />
          <SvgText x="79" y="61" textAnchor="middle" fontSize="16" fontWeight="bold" fill={isDark ? '#EDE9FE' : '#2E1065'}>
            {step.lhs}
          </SvgText>
          {/* Equals Sign */}
          <SvgText x="160" y="62" textAnchor="middle" fontSize="22" fontWeight="bold" fill="#7C5CFA">
            =
          </SvgText>
          {/* Right Pan */}
          <Rect x="184" y="34" width="114" height="44" rx="12" fill={isDark ? '#1E3A2F' : '#ECFDF5'} stroke="#16A34A" strokeWidth="2" />
          <SvgText x="241" y="61" textAnchor="middle" fontSize="16" fontWeight="bold" fill={isDark ? '#D1FAE5' : '#065F46'}>
            {step.rhs}
          </SvgText>
        </Svg>

        {history.length > 0 && (
          <View style={styles.historyBox}>
            {history.map((line, i) => (
              <Text key={i} style={[styles.historyLine, { color: colors.textMuted }]}>
                {i + 1}. {line}
              </Text>
            ))}
          </View>
        )}
      </View>

      {/* Step Instruction + Operation Choices */}
      <Text style={[styles.prompt, { color: colors.text }]}>{step.prompt}</Text>
      <View style={{ gap: 9 }}>
        {step.options.map((opt) => (
          <AnimatedPressable
            key={opt.id}
            onPress={() => handleChooseOp(opt)}
            style={[
              styles.opBtn,
              {
                backgroundColor:
                  feedback?.ok && opt.id === step.correctOpId
                    ? 'rgba(22,163,74,0.16)'
                    : colors.surface,
                borderColor:
                  feedback?.ok && opt.id === step.correctOpId ? '#16A34A' : colors.border,
              },
            ]}
          >
            <Ionicons
              name={feedback?.ok && opt.id === step.correctOpId ? 'checkmark-circle' : 'git-compare-outline'}
              size={18}
              color={feedback?.ok && opt.id === step.correctOpId ? '#16A34A' : '#7C5CFA'}
            />
            <Text style={[styles.opText, { color: colors.text }]}>{opt.label}</Text>
          </AnimatedPressable>
        ))}
      </View>

      {/* Live Pedagogical Feedback */}
      {feedback && (
        <View
          style={[
            styles.feedbackBox,
            {
              backgroundColor: feedback.ok
                ? isDark
                  ? 'rgba(22,163,74,0.16)'
                  : '#F0FDF4'
                : isDark
                  ? 'rgba(239,68,68,0.15)'
                  : '#FEF2F2',
              borderColor: feedback.ok ? '#86EFAC' : '#FECACA',
            },
          ]}
        >
          <Text style={[styles.feedbackTitle, { color: feedback.ok ? '#16A34A' : '#DC2626' }]}>
            {feedback.ok
              ? stepIdx + 1 === puzzle.steps.length
                ? `Solved! ${puzzle.finalSolution}`
                : 'Balanced Move!'
              : 'Balance Check'}
          </Text>
          <Text style={[styles.feedbackBody, { color: colors.text }]}>{feedback.text}</Text>
          {feedback.ok && (
            <AnimatedPressable
              onPress={handleAdvance}
              style={[styles.nextBtn, { backgroundColor: '#7C5CFA' }]}
            >
              <Text style={styles.nextBtnText}>
                {stepIdx + 1 < puzzle.steps.length
                  ? 'Apply Next Step'
                  : puzzleIdx + 1 < puzzles.length
                    ? 'Next Equation'
                    : 'Complete Challenge'}
              </Text>
              <Ionicons name="arrow-forward" size={16} color="#FFFFFF" />
            </AnimatedPressable>
          )}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: 14, gap: 12, paddingBottom: 28 },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontSize: 15.5, fontWeight: '900' },
  meta: { fontSize: 12.5, fontWeight: '800' },
  scaleCard: { borderRadius: 20, borderWidth: 1, padding: 10, gap: 6 },
  historyBox: { paddingHorizontal: 8, paddingTop: 4, gap: 3 },
  historyLine: { fontSize: 11.5, fontWeight: '600' },
  prompt: { fontSize: 14.5, fontWeight: '800', lineHeight: 21 },
  opBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1.5,
  },
  opText: { flex: 1, fontSize: 14, fontWeight: '800' },
  feedbackBox: { borderRadius: 18, borderWidth: 1, padding: 14, gap: 7 },
  feedbackTitle: { fontSize: 15, fontWeight: '900' },
  feedbackBody: { fontSize: 13.5, lineHeight: 20, fontWeight: '600' },
  nextBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 13,
    borderRadius: 14,
    marginTop: 4,
  },
  nextBtnText: { color: '#FFFFFF', fontSize: 14.5, fontWeight: '900' },
});
