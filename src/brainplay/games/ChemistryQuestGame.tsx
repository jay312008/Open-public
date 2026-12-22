import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/theme/ThemeContext';
import { GameComponentProps } from '../types';
import { AtomBuilderSim } from '@/components/visuals/AtomBuilderSim';

type ChemMode = 'sandbox' | 'atom_challenge' | 'balance';

const ATOM_TARGETS = [
  { label: 'Neutral Carbon-12 (Z=6, Mass=12)', p: 6, n: 6, e: 6 },
  { label: 'Neutral Oxygen-16 (Z=8, Mass=16)', p: 8, n: 8, e: 8 },
  { label: 'Sodium Ion Na+ (Z=11, Mass=23, +1 charge)', p: 11, n: 12, e: 10 },
  { label: 'Chloride Ion Cl- (Z=17, Mass=35, -1 charge)', p: 17, n: 18, e: 18 },
];

const EQUATIONS = [
  {
    prompt: 'Combustion of Hydrogen',
    lhs: ['H₂', 'O₂'],
    rhs: ['H₂O'],
    solution: [2, 1, 2],
    explain: '2 H₂ + 1 O₂ → 2 H₂O (4 H and 2 O atoms on each side).',
  },
  {
    prompt: 'Haber Process (Ammonia)',
    lhs: ['N₂', 'H₂'],
    rhs: ['NH₃'],
    solution: [1, 3, 2],
    explain: '1 N₂ + 3 H₂ → 2 NH₃ (2 N and 6 H atoms on each side).',
  },
  {
    prompt: 'Synthesis of Iron(III) Oxide',
    lhs: ['Fe', 'O₂'],
    rhs: ['Fe₂O₃'],
    solution: [4, 3, 2],
    explain: '4 Fe + 3 O₂ → 2 Fe₂O₃ (4 Fe and 6 O atoms on each side).',
  },
];

export function ChemistryQuestGame({ onScoreChange, onComplete }: GameComponentProps) {
  const { colors } = useTheme();
  const [mode, setMode] = useState<ChemMode>('atom_challenge');
  const [score, setScore] = useState(0);

  // Atom Challenge state
  const [atomIdx, setAtomIdx] = useState(0);
  const [p, setP] = useState(6);
  const [n, setN] = useState(6);
  const [e, setE] = useState(6);
  const [atomMsg, setAtomMsg] = useState<string | null>(null);

  // Balance Equation state
  const [eqIdx, setEqIdx] = useState(0);
  const [coeffs, setCoeffs] = useState<number[]>([1, 1, 1]);
  const [eqMsg, setEqMsg] = useState<string | null>(null);

  const target = ATOM_TARGETS[atomIdx % ATOM_TARGETS.length];
  const eq = EQUATIONS[eqIdx % EQUATIONS.length];

  const checkAtom = () => {
    if (p === target.p && n === target.n && e === target.e) {
      const nextScore = score + 25;
      setScore(nextScore);
      onScoreChange(nextScore);
      setAtomMsg(`Exact match! ${target.label} verified (+25 pts).`);
      if (atomIdx + 1 >= ATOM_TARGETS.length) {
        onComplete({
          score: nextScore,
          maxScore: ATOM_TARGETS.length * 25,
          correctCount: ATOM_TARGETS.length,
          totalCount: ATOM_TARGETS.length,
          completed: true,
          summaryNote: 'Completed all Atom Construction challenges!',
        });
      } else {
        setAtomIdx((i) => i + 1);
      }
    } else {
      setAtomMsg(
        `Not quite! Check Protons (Z=${target.p}), Neutrons (A-Z=${target.n}), and Electrons (Z - charge=${target.e}).`
      );
    }
  };

  const checkBalance = () => {
    const ok = eq.solution.every((val, i) => coeffs[i] === val);
    if (ok) {
      const nextScore = score + 30;
      setScore(nextScore);
      onScoreChange(nextScore);
      setEqMsg(`Balanced! ${eq.explain} (+30 pts)`);
      if (eqIdx + 1 >= EQUATIONS.length) {
        onComplete({
          score: nextScore,
          maxScore: EQUATIONS.length * 30,
          correctCount: EQUATIONS.length,
          totalCount: EQUATIONS.length,
          completed: true,
          summaryNote: 'Balanced all Chemistry Quest equations!',
        });
      } else {
        setEqIdx((i) => i + 1);
        setCoeffs([1, 1, 1]);
      }
    } else {
      setEqMsg('Atom counts do not match on both sides yet. Adjust the coefficients!');
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
      <View style={styles.tabRow}>
        {[
          { id: 'atom_challenge' as const, label: 'Build Atom' },
          { id: 'balance' as const, label: 'Balance Eq' },
          { id: 'sandbox' as const, label: 'Atom Lab' },
        ].map((t) => {
          const on = mode === t.id;
          return (
            <TouchableOpacity
              key={t.id}
              onPress={() => setMode(t.id)}
              style={[
                styles.tabBtn,
                {
                  backgroundColor: on ? colors.coral : colors.surface,
                  borderColor: on ? colors.coral : colors.border,
                },
              ]}
            >
              <Text style={{ color: on ? '#FFFFFF' : colors.text, fontSize: 12, fontWeight: '700' }}>
                {t.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {mode === 'sandbox' && <AtomBuilderSim title="Free Atom & Shell Sandbox" />}

      {mode === 'atom_challenge' && (
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={styles.rowBetween}>
            <Text style={[styles.cardTitle, { color: colors.text }]}>
              Challenge {atomIdx + 1}/{ATOM_TARGETS.length}
            </Text>
            <Text style={{ color: colors.coral, fontWeight: '800' }}>Score: {score}</Text>
          </View>
          <Text style={[styles.targetText, { color: colors.coral }]}>{target.label}</Text>

          {[
            { label: 'Protons (+)', val: p, set: setP, min: 1, max: 18 },
            { label: 'Neutrons (0)', val: n, set: setN, min: 0, max: 24 },
            { label: 'Electrons (-)', val: e, set: setE, min: 0, max: 18 },
          ].map((c) => (
            <View key={c.label} style={styles.rowBetween}>
              <Text style={{ color: colors.textSecondary, fontWeight: '600' }}>{c.label}</Text>
              <View style={styles.stepperRow}>
                <TouchableOpacity
                  onPress={() => c.set((v) => Math.max(c.min, v - 1))}
                  style={[styles.stepBtn, { borderColor: colors.border }]}
                >
                  <Text style={{ color: colors.text, fontWeight: '700' }}>-</Text>
                </TouchableOpacity>
                <Text style={[styles.valText, { color: colors.text }]}>{c.val}</Text>
                <TouchableOpacity
                  onPress={() => c.set((v) => Math.min(c.max, v + 1))}
                  style={[styles.stepBtn, { borderColor: colors.border }]}
                >
                  <Text style={{ color: colors.text, fontWeight: '700' }}>+</Text>
                </TouchableOpacity>
              </View>
            </View>
          ))}

          {atomMsg && (
            <View style={[styles.msgBox, { backgroundColor: colors.surfaceCoralSoft }]}>
              <Text style={{ color: colors.text, fontSize: 12.5, fontWeight: '600' }}>{atomMsg}</Text>
            </View>
          )}

          <TouchableOpacity onPress={checkAtom} style={[styles.cta, { backgroundColor: colors.coral }]}>
            <Ionicons name="checkmark-circle-outline" size={16} color="#FFFFFF" />
            <Text style={styles.ctaText}>Verify Atom</Text>
          </TouchableOpacity>
        </View>
      )}

      {mode === 'balance' && (
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={styles.rowBetween}>
            <Text style={[styles.cardTitle, { color: colors.text }]}>{eq.prompt}</Text>
            <Text style={{ color: colors.coral, fontWeight: '800' }}>Score: {score}</Text>
          </View>
          <View style={[styles.eqBox, { backgroundColor: colors.background, borderColor: colors.border }]}>
            <Text style={[styles.eqText, { color: colors.text }]}>
              {coeffs[0]} {eq.lhs[0]} + {coeffs[1]} {eq.lhs[1]}  →  {coeffs[2]} {eq.rhs[0]}
            </Text>
          </View>

          {[
            { label: `Coeff for ${eq.lhs[0]}`, idx: 0 },
            { label: `Coeff for ${eq.lhs[1]}`, idx: 1 },
            { label: `Coeff for ${eq.rhs[0]}`, idx: 2 },
          ].map((item) => (
            <View key={item.label} style={styles.rowBetween}>
              <Text style={{ color: colors.textSecondary, fontWeight: '600' }}>{item.label}</Text>
              <View style={styles.stepperRow}>
                <TouchableOpacity
                  onPress={() =>
                    setCoeffs((prev) => prev.map((v, i) => (i === item.idx ? Math.max(1, v - 1) : v)))
                  }
                  style={[styles.stepBtn, { borderColor: colors.border }]}
                >
                  <Text style={{ color: colors.text, fontWeight: '700' }}>-</Text>
                </TouchableOpacity>
                <Text style={[styles.valText, { color: colors.text }]}>{coeffs[item.idx]}</Text>
                <TouchableOpacity
                  onPress={() =>
                    setCoeffs((prev) => prev.map((v, i) => (i === item.idx ? Math.min(8, v + 1) : v)))
                  }
                  style={[styles.stepBtn, { borderColor: colors.border }]}
                >
                  <Text style={{ color: colors.text, fontWeight: '700' }}>+</Text>
                </TouchableOpacity>
              </View>
            </View>
          ))}

          {eqMsg && (
            <View style={[styles.msgBox, { backgroundColor: colors.surfaceCoralSoft }]}>
              <Text style={{ color: colors.text, fontSize: 12.5, fontWeight: '600' }}>{eqMsg}</Text>
            </View>
          )}

          <TouchableOpacity onPress={checkBalance} style={[styles.cta, { backgroundColor: colors.coral }]}>
            <Ionicons name="flask-outline" size={16} color="#FFFFFF" />
            <Text style={styles.ctaText}>Check Balanced Equation</Text>
          </TouchableOpacity>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 14, gap: 12, paddingBottom: 32 },
  tabRow: { flexDirection: 'row', gap: 8 },
  tabBtn: { flex: 1, borderWidth: 1, borderRadius: 10, paddingVertical: 9, alignItems: 'center' },
  card: { borderWidth: 1, borderRadius: 16, padding: 14, gap: 12 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  cardTitle: { fontSize: 15, fontWeight: '800' },
  targetText: { fontSize: 14, fontWeight: '700' },
  stepperRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  stepBtn: { width: 32, height: 32, borderRadius: 8, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  valText: { minWidth: 30, textAlign: 'center', fontSize: 14, fontWeight: '800' },
  eqBox: { borderWidth: 1, borderRadius: 12, padding: 14, alignItems: 'center' },
  eqText: { fontSize: 17, fontWeight: '800' },
  msgBox: { borderRadius: 10, padding: 10 },
  cta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 12, paddingVertical: 12 },
  ctaText: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },
});
