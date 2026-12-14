import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import { useTheme } from '@/theme/ThemeContext';
import { GameComponentProps, GameDifficulty } from '../types';
import { playGameSound } from '../GameAudioService';

interface MysteryClue {
  id: string;
  label: string;
  text: string;
  isRedHerring?: boolean;
}

interface MysteryCase {
  id: string;
  category: string;
  title: string;
  scenario: string;
  clues: MysteryClue[];
  question: string;
  suspects: string[];
  correct: string;
  deduction: string;
}

const CASES: Record<GameDifficulty, MysteryCase[]> = {
  easy: [
    {
      id: 'm-e1',
      category: 'Science Mystery',
      title: 'The Unlabelled Lab Liquid',
      scenario: 'Three clear liquids were left on a school laboratory bench: Pure Water, Vinegar (acid), and Soap Solution (alkali). A student tested Sample X.',
      clues: [
        { id: 'c1', label: 'Litmus Test', text: 'Sample X turned blue litmus paper RED.' },
        { id: 'c2', label: 'Desk Note', text: 'The laboratory window was open all morning.', isRedHerring: true },
        { id: 'c3', label: 'pH Reading', text: 'Universal indicator showed pH 3.' },
      ],
      question: 'Based on the evidence, what is Sample X?',
      suspects: ['Pure Water', 'Vinegar (Acid)', 'Soap Solution (Alkali)'],
      correct: 'Vinegar (Acid)',
      deduction: 'Turning blue litmus red and reading pH 3 (below 7) both prove Sample X is acidic — Vinegar. The open window is irrelevant.',
    },
    {
      id: 'm-e2',
      category: 'Logic Deduction',
      title: 'Who Finished First?',
      scenario: 'Three friends — Amina, Bello, and Clara — ran a 100 m school sprint. No two tied.',
      clues: [
        { id: 'c1', label: 'Clue A', text: 'Bello finished right after Clara.' },
        { id: 'c2', label: 'Clue B', text: 'Amina did NOT finish last.' },
        { id: 'c3', label: 'Clue C', text: 'Clara was NOT first.' },
      ],
      question: 'Who won 1st place in the sprint?',
      suspects: ['Amina', 'Bello', 'Clara'],
      correct: 'Amina',
      deduction: 'Since Bello is after Clara, Bello cannot be 1st. Since Clara is not 1st either, Amina MUST be 1st (Order: Amina → Clara → Bello).',
    },
  ],
  medium: [
    {
      id: 'm-m1',
      category: 'Math Mystery',
      title: 'The Missing Market Crates',
      scenario: 'A Douala fruit vendor has 3 crates: Mangoes, Oranges, and Bananas, holding 60 fruits in total.',
      clues: [
        { id: 'c1', label: 'Inventory 1', text: 'There are twice as many Oranges as Mangoes.' },
        { id: 'c2', label: 'Receipt Note', text: 'The stall opened at 7:00 AM.', isRedHerring: true },
        { id: 'c3', label: 'Inventory 2', text: 'There are 12 Bananas in the third crate.' },
      ],
      question: 'How many MANGOES are in the crate?',
      suspects: ['12 Mangoes', '16 Mangoes', '24 Mangoes', '32 Mangoes'],
      correct: '16 Mangoes',
      deduction: 'Subtract 12 Bananas from 60 → 48 fruits left for Mangoes + Oranges. With M + 2M = 48 → 3M = 48 → M = 16 Mangoes (and 32 Oranges).',
    },
    {
      id: 'm-m2',
      category: 'Chemistry Case',
      title: 'Mystery Gas in the Test Tube',
      scenario: 'A colourless gas was collected during a reaction between zinc metal and dilute hydrochloric acid.',
      clues: [
        { id: 'c1', label: 'Limewater Test', text: 'The gas did NOT turn limewater milky.' },
        { id: 'c2', label: 'Flame Test', text: 'A lit splint produced a sharp "squeaky pop" sound.' },
        { id: 'c3', label: 'Room Temp', text: 'The lab thermometer read 26°C.', isRedHerring: true },
      ],
      question: 'Which gas was collected?',
      suspects: ['Carbon Dioxide (CO₂)', 'Oxygen (O₂)', 'Hydrogen (H₂)', 'Nitrogen (N₂)'],
      correct: 'Hydrogen (H₂)',
      deduction: 'A squeaky pop with a lighted splint is the classic confirmatory test for Hydrogen gas (H₂). CO₂ would turn limewater milky.',
    },
  ],
  hard: [
    {
      id: 'm-h1',
      category: 'Contradiction Logic',
      title: 'The Library Key Mystery',
      scenario: 'Exactly ONE of three prefects — Daniel, Eposi, or Femi — borrowed the science library key. Only ONE prefect is telling the truth.',
      clues: [
        { id: 'c1', label: 'Daniel says', text: '"I did NOT take the key."' },
        { id: 'c2', label: 'Eposi says', text: '"Daniel took the key."' },
        { id: 'c3', label: 'Femi says', text: '"I did NOT take the key."' },
      ],
      question: 'Who actually took the library key?',
      suspects: ['Daniel', 'Eposi', 'Femi'],
      correct: 'Femi',
      deduction: 'Daniel and Eposi contradict each other, so exactly ONE of them tells the truth. That means Femi MUST be lying — therefore Femi took the key!',
    },
    {
      id: 'm-h2',
      category: 'Physics Investigation',
      title: 'The Unknown Metal Block',
      scenario: 'A shiny metal cube has a mass of 54 g and dimensions 2 cm × 2 cm × 5 cm.',
      clues: [
        { id: 'c1', label: 'Volume', text: 'V = 2 × 2 × 5 = 20 cm³.' },
        { id: 'c2', label: 'Reference Densities', text: 'Aluminium ≈ 2.7 g/cm³ · Iron ≈ 7.9 g/cm³ · Copper ≈ 8.9 g/cm³.' },
        { id: 'c3', label: 'Magnet Check', text: 'The block was NOT attracted to a bar magnet.' },
      ],
      question: 'Which metal is the block made of?',
      suspects: ['Aluminium', 'Iron', 'Copper'],
      correct: 'Aluminium',
      deduction: 'Density ρ = mass / volume = 54 g ÷ 20 cm³ = 2.7 g/cm³, matching Aluminium (and confirming non-magnetic behaviour).',
    },
  ],
};

export function MysterySolverGame({ difficulty, onScoreChange, onComplete }: GameComponentProps) {
  const { colors, isDark } = useTheme();
  const cases = useMemo(() => CASES[difficulty], [difficulty]);
  const [idx, setIdx] = useState(0);
  const [inspectedClues, setInspectedClues] = useState<string[]>([]);
  const [picked, setPicked] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);

  const cur = cases[idx];

  const toggleClue = (clueId: string) => {
    playGameSound('tap');
    setInspectedClues((prev) =>
      prev.includes(clueId) ? prev : [...prev, clueId]
    );
  };

  const handleSolve = (suspect: string) => {
    if (picked) return;
    setPicked(suspect);
    if (suspect === cur.correct) {
      playGameSound('correct');
      const nextScore = score + 150;
      setScore(nextScore);
      setCorrectCount((c) => c + 1);
      onScoreChange(nextScore, correctCount + 1);
    } else {
      playGameSound('incorrect');
      onScoreChange(score, 0);
    }
  };

  const handleNext = () => {
    if (idx + 1 >= cases.length) {
      onComplete({
        score,
        maxScore: cases.length * 150,
        correctCount,
        totalCount: cases.length,
        completed: true,
        summaryNote: `Solved ${correctCount}/${cases.length} evidence-based cases by filtering clues logically!`,
      });
    } else {
      setIdx((i) => i + 1);
      setInspectedClues([]);
      setPicked(null);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
      <View style={styles.topRow}>
        <View style={[styles.badge, { backgroundColor: 'rgba(79,70,229,0.14)' }]}>
          <Text style={styles.badgeText}>{cur.category}</Text>
        </View>
        <Text style={[styles.meta, { color: colors.textSecondary }]}>
          Case {idx + 1} / {cases.length}
        </Text>
      </View>

      {/* Case File Card */}
      <View style={[styles.caseCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Text style={[styles.caseTitle, { color: colors.text }]}>{cur.title}</Text>
        <Text style={[styles.scenario, { color: colors.textSecondary }]}>{cur.scenario}</Text>
      </View>

      {/* Inspectable Evidence Cards */}
      <Text style={[styles.sectionLbl, { color: colors.text }]}>
        Inspect Evidence ({inspectedClues.length}/{cur.clues.length} checked)
      </Text>
      <View style={{ gap: 8 }}>
        {cur.clues.map((clue) => {
          const opened = inspectedClues.includes(clue.id) || Boolean(picked);
          return (
            <AnimatedPressable
              key={clue.id}
              onPress={() => toggleClue(clue.id)}
              style={[
                styles.clueCard,
                {
                  backgroundColor: opened
                    ? isDark
                      ? 'rgba(79,70,229,0.14)'
                      : '#EEF2FF'
                    : colors.surface,
                  borderColor: opened ? '#6366F1' : colors.border,
                },
              ]}
            >
              <View style={styles.clueHeader}>
                <Ionicons
                  name={opened ? 'document-text' : 'lock-closed-outline'}
                  size={15}
                  color="#4F46E5"
                />
                <Text style={[styles.clueLabel, { color: '#4F46E5' }]}>{clue.label}</Text>
                {!opened && (
                  <Text style={[styles.tapInspect, { color: colors.textMuted }]}>Tap to inspect</Text>
                )}
              </View>
              {opened && (
                <Text style={[styles.clueText, { color: colors.text }]}>{clue.text}</Text>
              )}
            </AnimatedPressable>
          );
        })}
      </View>

      {/* Final Deduction Choices */}
      <Text style={[styles.question, { color: colors.text }]}>{cur.question}</Text>
      <View style={{ gap: 8 }}>
        {cur.suspects.map((s) => {
          const isRight = s === cur.correct;
          const isPicked = picked === s;
          return (
            <AnimatedPressable
              key={s}
              onPress={() => handleSolve(s)}
              style={[
                styles.optBtn,
                {
                  backgroundColor: !picked
                    ? colors.surface
                    : isRight
                      ? 'rgba(22,163,74,0.18)'
                      : isPicked
                        ? 'rgba(239,68,68,0.15)'
                        : colors.surface,
                  borderColor: !picked
                    ? colors.border
                    : isRight
                      ? '#16A34A'
                      : isPicked
                        ? '#EF4444'
                        : colors.border,
                },
              ]}
            >
              <Text style={[styles.optText, { color: colors.text }]}>{s}</Text>
            </AnimatedPressable>
          );
        })}
      </View>

      {picked && (
        <View
          style={[
            styles.deductionBox,
            {
              backgroundColor:
                picked === cur.correct
                  ? isDark
                    ? 'rgba(22,163,74,0.15)'
                    : '#F0FDF4'
                  : isDark
                    ? 'rgba(239,68,68,0.15)'
                    : '#FEF2F2',
              borderColor: picked === cur.correct ? '#86EFAC' : '#FECACA',
            },
          ]}
        >
          <Text
            style={[
              styles.deductionTitle,
              { color: picked === cur.correct ? '#16A34A' : '#DC2626' },
            ]}
          >
            {picked === cur.correct ? 'Case Closed!' : `Solution: ${cur.correct}`}
          </Text>
          <Text style={[styles.deductionText, { color: colors.text }]}>{cur.deduction}</Text>
          <AnimatedPressable
            onPress={handleNext}
            style={[styles.nextBtn, { backgroundColor: '#4F46E5' }]}
          >
            <Text style={styles.nextBtnText}>
              {idx + 1 >= cases.length ? 'Complete Investigation' : 'Next Case File'}
            </Text>
            <Ionicons name="arrow-forward" size={16} color="#FFFFFF" />
          </AnimatedPressable>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: 14, gap: 11, paddingBottom: 28 },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  badge: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 99 },
  badgeText: { fontSize: 11.5, fontWeight: '900', color: '#4F46E5' },
  meta: { fontSize: 12.5, fontWeight: '800' },
  caseCard: { borderRadius: 18, borderWidth: 1, padding: 14, gap: 6 },
  caseTitle: { fontSize: 17, fontWeight: '900' },
  scenario: { fontSize: 13.5, lineHeight: 20, fontWeight: '600' },
  sectionLbl: { fontSize: 13, fontWeight: '900', marginTop: 2 },
  clueCard: { borderRadius: 14, borderWidth: 1.5, padding: 12, gap: 6 },
  clueHeader: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  clueLabel: { fontSize: 12.5, fontWeight: '900', flex: 1 },
  tapInspect: { fontSize: 11, fontWeight: '700' },
  clueText: { fontSize: 13.5, lineHeight: 19, fontWeight: '600' },
  question: { fontSize: 15, fontWeight: '900', marginTop: 4 },
  optBtn: { padding: 14, borderRadius: 15, borderWidth: 1.5 },
  optText: { fontSize: 14.5, fontWeight: '800' },
  deductionBox: { borderRadius: 18, borderWidth: 1, padding: 14, gap: 6 },
  deductionTitle: { fontSize: 15.5, fontWeight: '900' },
  deductionText: { fontSize: 13.5, lineHeight: 20, fontWeight: '600' },
  nextBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 13,
    borderRadius: 14,
    marginTop: 5,
  },
  nextBtnText: { color: '#FFFFFF', fontSize: 14.5, fontWeight: '900' },
});
