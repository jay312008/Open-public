import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/theme/ThemeContext';
import { GameComponentProps } from '../types';
import { CellExplorerSim } from '@/components/visuals/CellExplorerSim';

const FOOD_CHAINS = [
  {
    habitat: 'Cameroon Savanna Ecosystem',
    correctOrder: ['Savanna Grass (Producer)', 'Grasshopper (Primary)', 'Lizard (Secondary)', 'Hawk (Tertiary)'],
    shuffled: ['Hawk (Tertiary)', 'Grasshopper (Primary)', 'Savanna Grass (Producer)', 'Lizard (Secondary)'],
  },
  {
    habitat: 'Freshwater Pond Ecosystem',
    correctOrder: ['Algae (Producer)', 'Tadpole (Primary)', 'Tilapia Fish (Secondary)', 'Kingfisher (Tertiary)'],
    shuffled: ['Tilapia Fish (Secondary)', 'Algae (Producer)', 'Kingfisher (Tertiary)', 'Tadpole (Primary)'],
  },
];

export function BiologyChallengeGame({ onScoreChange, onComplete }: GameComponentProps) {
  const { colors } = useTheme();
  const [mode, setMode] = useState<'food_chain' | 'cell_lab'>('food_chain');
  const [chainIdx, setChainIdx] = useState(0);
  const [picked, setPicked] = useState<string[]>([]);
  const [score, setScore] = useState(0);
  const [feedback, setFeedback] = useState<string | null>(null);

  const chain = FOOD_CHAINS[chainIdx % FOOD_CHAINS.length];

  const handlePick = (item: string) => {
    if (picked.includes(item)) return;
    setPicked((p) => [...p, item]);
    setFeedback(null);
  };

  const handleCheck = () => {
    if (picked.length < chain.correctOrder.length) {
      setFeedback('Place all 4 organisms in trophic order from Producer to Tertiary Consumer.');
      return;
    }
    const ok = chain.correctOrder.every((v, i) => picked[i] === v);
    if (ok) {
      const nextScore = score + 30;
      setScore(nextScore);
      onScoreChange(nextScore);
      setFeedback(`Valid energy flow! Producer → Primary → Secondary → Tertiary (+30 pts).`);
      if (chainIdx + 1 >= FOOD_CHAINS.length) {
        onComplete({
          score: nextScore,
          maxScore: FOOD_CHAINS.length * 30,
          correctCount: FOOD_CHAINS.length,
          totalCount: FOOD_CHAINS.length,
          completed: true,
          summaryNote: 'Built all Biology Challenge food chains!',
        });
      } else {
        setChainIdx((i) => i + 1);
        setPicked([]);
      }
    } else {
      setFeedback('Energy flow order is off — start with the photosynthesizing Producer!');
      setPicked([]);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
      <View style={styles.tabRow}>
        {[
          { id: 'food_chain' as const, label: 'Food Chain Builder' },
          { id: 'cell_lab' as const, label: 'Cell Explorer' },
        ].map((t) => {
          const on = mode === t.id;
          return (
            <TouchableOpacity
              key={t.id}
              onPress={() => setMode(t.id)}
              style={[
                styles.tabBtn,
                {
                  backgroundColor: on ? colors.mintDark : colors.surface,
                  borderColor: on ? colors.mintDark : colors.border,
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

      {mode === 'cell_lab' && <CellExplorerSim title="Plant & Animal Cell Explorer" />}

      {mode === 'food_chain' && (
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={styles.rowBetween}>
            <Text style={[styles.title, { color: colors.text }]}>{chain.habitat}</Text>
            <Text style={{ color: colors.mintDark, fontWeight: '800' }}>Score: {score}</Text>
          </View>
          <Text style={{ color: colors.textSecondary, fontSize: 12.5 }}>
            Tap organisms in order of energy flow: Producer → Primary → Secondary → Tertiary Consumer.
          </Text>

          <View style={styles.slotsBox}>
            {[0, 1, 2, 3].map((slot) => (
              <View
                key={slot}
                style={[styles.slot, { backgroundColor: colors.background, borderColor: colors.border }]}
              >
                <Text style={{ color: colors.textMuted, fontSize: 11, fontWeight: '700' }}>
                  Trophic Level {slot + 1}
                </Text>
                <Text style={{ color: colors.text, fontSize: 13, fontWeight: '700' }}>
                  {picked[slot] ?? 'Tap an organism below'}
                </Text>
              </View>
            ))}
          </View>

          <View style={styles.pool}>
            {chain.shuffled.map((item) => {
              const used = picked.includes(item);
              return (
                <TouchableOpacity
                  key={item}
                  disabled={used}
                  onPress={() => handlePick(item)}
                  style={[
                    styles.orgBtn,
                    {
                      backgroundColor: used ? colors.surfaceMuted : colors.surfaceMint,
                      borderColor: used ? colors.border : colors.mintDark,
                      opacity: used ? 0.45 : 1,
                    },
                  ]}
                >
                  <Text style={{ color: colors.text, fontSize: 12.5, fontWeight: '700' }}>{item}</Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {feedback && (
            <View style={[styles.msgBox, { backgroundColor: colors.surfaceMint }]}>
              <Text style={{ color: colors.text, fontSize: 12.5, fontWeight: '600' }}>{feedback}</Text>
            </View>
          )}

          <View style={styles.actions}>
            <TouchableOpacity onPress={handleCheck} style={[styles.cta, { backgroundColor: colors.mintDark }]}>
              <Ionicons name="checkmark-circle-outline" size={16} color="#FFFFFF" />
              <Text style={styles.ctaText}>Verify Food Chain</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => {
                setPicked([]);
                setFeedback(null);
              }}
              style={[styles.resetBtn, { borderColor: colors.border }]}
            >
              <Text style={{ color: colors.text, fontWeight: '700' }}>Clear</Text>
            </TouchableOpacity>
          </View>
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
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontSize: 15, fontWeight: '800' },
  slotsBox: { gap: 8 },
  slot: { borderWidth: 1, borderRadius: 10, padding: 10, gap: 2 },
  pool: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  orgBtn: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8 },
  msgBox: { borderRadius: 10, padding: 10 },
  actions: { flexDirection: 'row', gap: 10 },
  cta: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderRadius: 12, paddingVertical: 12 },
  ctaText: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },
  resetBtn: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 16, justifyContent: 'center' },
});
