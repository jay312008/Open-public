import React, { useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import { useTheme } from '@/theme/ThemeContext';
import { GameComponentProps } from '../types';
import { playGameSound } from '../GameAudioService';

interface MatchPair {
  id: string;
  left: string;
  right: string;
}

const DECKS: Record<string, MatchPair[]> = {
  'Chemistry': [
    { id: 'na', left: 'Na', right: 'Sodium' },
    { id: 'fe', left: 'Fe', right: 'Iron' },
    { id: 'au', left: 'Au', right: 'Gold' },
    { id: 'k', left: 'K', right: 'Potassium' },
    { id: 'co2', left: 'CO₂', right: 'Carbon Dioxide' },
    { id: 'h2o', left: 'H₂O', right: 'Water' },
  ],
  'Capitals': [
    { id: 'cm', left: 'Cameroon', right: 'Yaoundé' },
    { id: 'ng', left: 'Nigeria', right: 'Abuja' },
    { id: 'ke', left: 'Kenya', right: 'Nairobi' },
    { id: 'gh', left: 'Ghana', right: 'Accra' },
    { id: 'eg', left: 'Egypt', right: 'Cairo' },
    { id: 'ma', left: 'Morocco', right: 'Rabat' },
  ],
  'Formulas': [
    { id: 'ohm', left: 'V = I × R', right: 'Ohm’s Law' },
    { id: 'force', left: 'F = m × a', right: 'Newton’s 2nd Law' },
    { id: 'area', left: 'A = πr²', right: 'Area of Circle' },
    { id: 'speed', left: 'v = d / t', right: 'Average Speed' },
    { id: 'pyth', left: 'a² + b² = c²', right: 'Pythagoras' },
    { id: 'dens', left: 'ρ = m / V', right: 'Density' },
  ],
  'Biology': [
    { id: 'nuc', left: 'Nucleus', right: 'Controls Cell & DNA' },
    { id: 'chl', left: 'Chloroplast', right: 'Photosynthesis' },
    { id: 'mit', left: 'Mitochondria', right: 'Respiration Energy' },
    { id: 'xyl', left: 'Xylem', right: 'Water Transport' },
    { id: 'rbc', left: 'Red Blood Cell', right: 'Carries Oxygen' },
    { id: 'enz', left: 'Enzyme', right: 'Biological Catalyst' },
  ],
};

interface CardTile {
  uid: string;
  pairId: string;
  label: string;
  side: 'left' | 'right';
}

function buildDeck(deckName: string, pairCount: number): CardTile[] {
  const chosen = [...DECKS[deckName]].sort(() => Math.random() - 0.5).slice(0, pairCount);
  const tiles: CardTile[] = [];
  chosen.forEach((p) => {
    tiles.push({ uid: `${p.id}-L`, pairId: p.id, label: p.left, side: 'left' });
    tiles.push({ uid: `${p.id}-R`, pairId: p.id, label: p.right, side: 'right' });
  });
  return tiles.sort(() => Math.random() - 0.5);
}

export function MatchMasterGame({
  difficulty,
  onScoreChange,
  onComplete,
  isPaused,
}: GameComponentProps) {
  const { colors, isDark } = useTheme();
  const deckNames = Object.keys(DECKS);
  const [deck, setDeck] = useState<string>('Chemistry');
  const pairCount = difficulty === 'easy' ? 4 : difficulty === 'medium' ? 5 : 6;

  const [seed, setSeed] = useState(1);
  const cards = useMemo(() => buildDeck(deck, pairCount), [deck, pairCount, seed]);

  const [flipped, setFlipped] = useState<string[]>([]);
  const [matchedIds, setMatchedIds] = useState<string[]>([]);
  const [attempts, setAttempts] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [statusNote, setStatusNote] = useState('Flip two cards to match each term with its pair.');
  const [locked, setLocked] = useState(false);

  useEffect(() => {
    setFlipped([]);
    setMatchedIds([]);
    setAttempts(0);
    setElapsed(0);
    setScore(0);
    setStreak(0);
    setLocked(false);
    setStatusNote('Flip two cards to match each term with its pair.');
    onScoreChange(0, 0);
  }, [deck, seed, onScoreChange]);

  useEffect(() => {
    if (isPaused || matchedIds.length >= pairCount) return;
    const t = setInterval(() => setElapsed((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [isPaused, matchedIds.length, pairCount]);

  const handleFlip = (card: CardTile) => {
    if (locked || flipped.includes(card.uid) || matchedIds.includes(card.pairId)) return;
    playGameSound('select');
    const nextFlipped = [...flipped, card.uid];
    setFlipped(nextFlipped);

    if (nextFlipped.length === 2) {
      setLocked(true);
      setAttempts((a) => a + 1);
      const first = cards.find((c) => c.uid === nextFlipped[0])!;
      const second = card;

      if (first.pairId === second.pairId) {
        setTimeout(() => {
          playGameSound('correct');
          const nextMatched = [...matchedIds, first.pairId];
          const nextStreak = streak + 1;
          const nextScore = score + 110 + nextStreak * 15;
          setMatchedIds(nextMatched);
          setFlipped([]);
          setStreak(nextStreak);
          setScore(nextScore);
          setLocked(false);
          setStatusNote(`Matched: ${first.label} ↔ ${second.label}`);
          onScoreChange(nextScore, nextStreak);

          if (nextMatched.length >= pairCount) {
            onComplete({
              score: nextScore,
              maxScore: pairCount * 150,
              correctCount: pairCount,
              totalCount: Math.max(pairCount, attempts + 1),
              completed: true,
              summaryNote: `Matched all ${pairCount} ${deck} pairs in ${attempts + 1} attempts (${elapsed}s)!`,
            });
          }
        }, 320);
      } else {
        setTimeout(() => {
          playGameSound('incorrect');
          setFlipped([]);
          setStreak(0);
          setLocked(false);
          setStatusNote('Not a match — remember their positions and try again!');
          onScoreChange(score, 0);
        }, 720);
      }
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
      {/* Deck Switcher */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.deckRow}>
        {deckNames.map((name) => {
          const active = deck === name;
          return (
            <AnimatedPressable
              key={name}
              onPress={() => {
                playGameSound('tap');
                setDeck(name);
              }}
              style={[
                styles.deckChip,
                {
                  backgroundColor: active ? '#8B5CF6' : colors.surface,
                  borderColor: active ? '#8B5CF6' : colors.border,
                },
              ]}
            >
              <Text style={[styles.deckText, { color: active ? '#FFFFFF' : colors.text }]}>{name}</Text>
            </AnimatedPressable>
          );
        })}
      </ScrollView>

      {/* Live Stats Strip */}
      <View style={styles.statsRow}>
        <Text style={[styles.statTxt, { color: colors.textSecondary }]}>
          Pairs: {matchedIds.length}/{pairCount}
        </Text>
        <Text style={[styles.statTxt, { color: colors.textSecondary }]}>
          Attempts: {attempts}
        </Text>
        <Text style={[styles.statTxt, { color: colors.textSecondary }]}>
          Time: {elapsed}s
        </Text>
        <AnimatedPressable onPress={() => setSeed((s) => s + 1)}>
          <Ionicons name="refresh" size={16} color={colors.textSecondary} />
        </AnimatedPressable>
      </View>

      <View
        style={[
          styles.noteBar,
          { backgroundColor: isDark ? 'rgba(139,92,246,0.16)' : '#F5F3FF', borderColor: colors.border },
        ]}
      >
        <Ionicons name="layers-outline" size={15} color="#8B5CF6" />
        <Text style={[styles.noteText, { color: colors.text }]}>{statusNote}</Text>
      </View>

      {/* Responsive Memory Card Grid */}
      <View style={styles.grid}>
        {cards.map((card) => {
          const isMatched = matchedIds.includes(card.pairId);
          const isOpen = isMatched || flipped.includes(card.uid);
          return (
            <AnimatedPressable
              key={card.uid}
              onPress={() => handleFlip(card)}
              scaleTo={0.94}
              style={[
                styles.cardTile,
                {
                  width: pairCount >= 6 ? '31.2%' : '47.8%',
                  backgroundColor: isMatched
                    ? 'rgba(22,163,74,0.16)'
                    : isOpen
                      ? colors.surface
                      : isDark
                        ? '#2A2440'
                        : '#EDE9FE',
                  borderColor: isMatched
                    ? '#16A34A'
                    : isOpen
                      ? '#8B5CF6'
                      : isDark
                        ? '#4C3F78'
                        : '#C4B5FD',
                },
              ]}
            >
              {isOpen ? (
                <Text
                  style={[
                    styles.cardLabel,
                    { color: isMatched ? '#16A34A' : colors.text },
                  ]}
                  numberOfLines={3}
                >
                  {card.label}
                </Text>
              ) : (
                <Ionicons name="help-circle-outline" size={26} color="#8B5CF6" />
              )}
            </AnimatedPressable>
          );
        })}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: 14, gap: 12, paddingBottom: 28 },
  deckRow: { gap: 8 },
  deckChip: { paddingHorizontal: 13, paddingVertical: 7, borderRadius: 99, borderWidth: 1 },
  deckText: { fontSize: 12.5, fontWeight: '800' },
  statsRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 4 },
  statTxt: { fontSize: 12.5, fontWeight: '800' },
  noteBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: 14,
    borderWidth: 1,
  },
  noteText: { flex: 1, fontSize: 12.5, fontWeight: '700' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 9, justifyContent: 'space-between' },
  cardTile: {
    minHeight: 88,
    borderRadius: 16,
    borderWidth: 1.5,
    padding: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardLabel: { fontSize: 13, fontWeight: '900', textAlign: 'center', lineHeight: 18 },
});
