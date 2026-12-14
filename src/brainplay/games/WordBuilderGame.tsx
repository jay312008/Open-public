import React, { useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import { useTheme } from '@/theme/ThemeContext';
import { GameComponentProps, GameDifficulty } from '../types';
import { playGameSound } from '../GameAudioService';

interface BuilderItem {
  word: string;
  topic: string;
  clue: string;
  meaning: string;
  example: string;
}

const BUILDER_BANK: Record<GameDifficulty, BuilderItem[]> = {
  easy: [
    {
      word: 'PLANT',
      topic: 'Biology',
      clue: 'A living organism that makes food through photosynthesis',
      meaning: 'A multicellular organism capable of producing its own food using sunlight.',
      example: 'A green plant absorbs carbon dioxide through its leaves.',
    },
    {
      word: 'ANGLE',
      topic: 'Mathematics',
      clue: 'Formed where two lines meet, measured in degrees',
      meaning: 'The turn between two intersecting rays sharing a vertex.',
      example: 'A right angle measures exactly 90 degrees.',
    },
    {
      word: 'RIVER',
      topic: 'Geography',
      clue: 'A large natural stream of water flowing toward a sea or lake',
      meaning: 'A flowing watercourse draining a geographical basin.',
      example: 'The Sanaga is the longest river in Cameroon.',
    },
    {
      word: 'SOLAR',
      topic: 'Physics',
      clue: 'Relating to energy that comes from the Sun',
      meaning: 'Derived from radiation emitted by the Sun.',
      example: 'Solar panels convert sunlight directly into electrical energy.',
    },
    {
      word: 'NOVEL',
      topic: 'Literature',
      clue: 'A long fictional story written in prose',
      meaning: 'An extended narrative work exploring characters and themes.',
      example: 'We analysed the main theme of the novel in class.',
    },
  ],
  medium: [
    {
      word: 'PROTON',
      topic: 'Chemistry',
      clue: 'Positively charged particle inside an atom’s nucleus',
      meaning: 'A subatomic particle with a +1 electric charge found in the atomic nucleus.',
      example: 'The number of protons defines an element’s atomic number.',
    },
    {
      word: 'RADIUS',
      topic: 'Mathematics',
      clue: 'Distance from the centre of a circle to its outer edge',
      meaning: 'Half the diameter of a circle or sphere.',
      example: 'If the diameter is 14 cm, the radius is 7 cm.',
    },
    {
      word: 'SIMILE',
      topic: 'English',
      clue: 'Comparison using the words "like" or "as"',
      meaning: 'A figure of speech comparing two distinct things using "like" or "as".',
      example: '"Her mind was as sharp as a blade" is a simile.',
    },
    {
      word: 'ENZYME',
      topic: 'Biology',
      clue: 'Biological catalyst that speeds up chemical reactions in cells',
      meaning: 'A protein molecule that lowers activation energy in metabolic reactions.',
      example: 'Amylase is an enzyme that breaks starch down into maltose.',
    },
    {
      word: 'MANTLE',
      topic: 'Geography',
      clue: 'Thick rocky layer between Earth’s crust and outer core',
      meaning: 'The semi-solid silicate layer beneath the Earth’s crust.',
      example: 'Convection currents in the mantle drive tectonic plates.',
    },
  ],
  hard: [
    {
      word: 'OSMOSIS',
      topic: 'Biology',
      clue: 'Diffusion of water across a selectively permeable membrane',
      meaning: 'Net movement of water from high water potential to low water potential.',
      example: 'Plant roots absorb soil water by osmosis.',
    },
    {
      word: 'ISOTOPE',
      topic: 'Chemistry',
      clue: 'Atoms of the same element with different numbers of neutrons',
      meaning: 'Variants of an element sharing atomic number but differing in mass number.',
      example: 'Carbon-12 and Carbon-14 are isotopes of carbon.',
    },
    {
      word: 'TANGENT',
      topic: 'Mathematics',
      clue: 'A straight line touching a curve or circle at exactly one point',
      meaning: 'A line perpendicular to the radius at the point of contact on a circle.',
      example: 'The tangent meets the radius at a 90-degree angle.',
    },
    {
      word: 'VOLTAGE',
      topic: 'Physics',
      clue: 'Electrical potential difference driving current around a circuit',
      meaning: 'Work done per unit charge between two points, measured in volts (V).',
      example: 'Increasing the voltage across a resistor increases the current.',
    },
    {
      word: 'SAVANNA',
      topic: 'Geography',
      clue: 'Tropical grassland biome with seasonal rain and scattered trees',
      meaning: 'An ecosystem transitional between tropical rainforest and desert.',
      example: 'Northern Cameroon features vast savanna plains.',
    },
  ],
};

function scrambleWord(word: string): { id: string; char: string }[] {
  const letters = word.split('').map((char, idx) => ({ id: `${idx}-${char}`, char }));
  for (let tries = 0; tries < 8; tries++) {
    letters.sort(() => Math.random() - 0.5);
    if (letters.map((l) => l.char).join('') !== word) break;
  }
  return letters;
}

export function WordBuilderGame({
  difficulty,
  onScoreChange,
  onComplete,
  isPaused,
}: GameComponentProps) {
  const { colors, isDark } = useTheme();
  const items = useMemo(() => BUILDER_BANK[difficulty], [difficulty]);
  const [index, setIndex] = useState(0);
  const current = items[index];

  const [pool, setPool] = useState<{ id: string; char: string }[]>(() => scrambleWord(items[0].word));
  const [placedIds, setPlacedIds] = useState<string[]>([]);
  const [status, setStatus] = useState<'playing' | 'correct' | 'wrong'>('playing');
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [timeLeft, setTimeLeft] = useState(45);

  useEffect(() => {
    setPool(scrambleWord(current.word));
    setPlacedIds([]);
    setStatus('playing');
    setTimeLeft(difficulty === 'hard' ? 35 : 45);
  }, [index, current.word, difficulty]);

  useEffect(() => {
    if (status !== 'playing' || isPaused) return;
    const t = setInterval(() => {
      setTimeLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(t);
  }, [status, isPaused]);

  const placedChars = placedIds.map((id) => pool.find((p) => p.id === id)?.char ?? '').join('');

  const handleSelectTile = (id: string) => {
    if (status !== 'playing' || placedIds.includes(id)) return;
    playGameSound('select');
    const next = [...placedIds, id];
    setPlacedIds(next);

    if (next.length === current.word.length) {
      const built = next.map((pid) => pool.find((p) => p.id === pid)?.char ?? '').join('');
      if (built === current.word) {
        playGameSound('correct');
        const roundPts = 100 + Math.min(30, timeLeft);
        const nextScore = score + roundPts;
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
      }
    }
  };

  const handleRemoveSlot = (slotIdx: number) => {
    if (status === 'correct') return;
    playGameSound('tap');
    setStatus('playing');
    setPlacedIds((prev) => prev.filter((_, i) => i !== slotIdx));
  };

  const handleHint = () => {
    if (status !== 'playing') return;
    const nextSlot = placedIds.length;
    if (nextSlot >= current.word.length) return;
    const neededChar = current.word[nextSlot];
    const match = pool.find((t) => t.char === neededChar && !placedIds.includes(t.id));
    if (match) {
      playGameSound('hint');
      handleSelectTile(match.id);
    }
  };

  const handleNext = () => {
    if (index + 1 >= items.length) {
      onComplete({
        score,
        maxScore: items.length * 130,
        correctCount,
        totalCount: items.length,
        completed: true,
        summaryNote: `You built ${correctCount}/${items.length} academic words cleanly!`,
      });
    } else {
      setIndex((i) => i + 1);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
      <View style={styles.topRow}>
        <Text style={[styles.progressText, { color: colors.textSecondary }]}>
          Word {index + 1} of {items.length} · {current.topic}
        </Text>
        <View style={[styles.timerPill, { backgroundColor: timeLeft <= 10 ? 'rgba(239,68,68,0.16)' : colors.surfaceMuted }]}>
          <Ionicons name="time-outline" size={13} color={timeLeft <= 10 ? '#EF4444' : colors.text} />
          <Text style={[styles.timerText, { color: timeLeft <= 10 ? '#EF4444' : colors.text }]}>
            {timeLeft}s
          </Text>
        </View>
      </View>

      {/* Clue Card */}
      <View style={[styles.clueCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Text style={[styles.clueTag, { color: '#EA580C' }]}>CLUE</Text>
        <Text style={[styles.clueText, { color: colors.text }]}>{current.clue}</Text>
      </View>

      {/* Answer Slots */}
      <View style={styles.slotsRow}>
        {current.word.split('').map((_, idx) => {
          const ch = placedChars[idx] ?? '';
          return (
            <AnimatedPressable
              key={idx}
              onPress={() => ch && handleRemoveSlot(idx)}
              style={[
                styles.slot,
                {
                  backgroundColor:
                    status === 'correct'
                      ? 'rgba(22,163,74,0.16)'
                      : status === 'wrong'
                        ? 'rgba(239,68,68,0.14)'
                        : colors.surface,
                  borderColor:
                    status === 'correct'
                      ? '#16A34A'
                      : status === 'wrong'
                        ? '#EF4444'
                        : ch
                          ? '#EA580C'
                          : colors.border,
                },
              ]}
            >
              <Text style={[styles.slotLetter, { color: colors.text }]}>{ch}</Text>
            </AnimatedPressable>
          );
        })}
      </View>

      {status === 'wrong' && (
        <Text style={styles.wrongText}>
          Not quite right — tap any placed letter to rearrange and try again!
        </Text>
      )}

      {/* Scrambled Letter Tiles */}
      <View style={styles.tilesWrap}>
        {pool.map((tile) => {
          const used = placedIds.includes(tile.id);
          return (
            <AnimatedPressable
              key={tile.id}
              onPress={() => handleSelectTile(tile.id)}
              disabled={used || status === 'correct'}
              style={[
                styles.tile,
                {
                  backgroundColor: used ? colors.surfaceMuted : isDark ? '#2D241E' : '#FFF7ED',
                  borderColor: used ? colors.border : '#FB923C',
                  opacity: used ? 0.35 : 1,
                },
              ]}
            >
              <Text style={[styles.tileLetter, { color: used ? colors.textMuted : '#C2410C' }]}>
                {tile.char}
              </Text>
            </AnimatedPressable>
          );
        })}
      </View>

      {/* Action Controls */}
      {status !== 'correct' && (
        <View style={styles.controlsRow}>
          <AnimatedPressable
            onPress={() => {
              playGameSound('tap');
              setPlacedIds([]);
              setStatus('playing');
            }}
            style={[styles.ctrlBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
          >
            <Ionicons name="backspace-outline" size={16} color={colors.text} />
            <Text style={[styles.ctrlText, { color: colors.text }]}>Clear</Text>
          </AnimatedPressable>
          <AnimatedPressable
            onPress={() => {
              playGameSound('tap');
              setPool((p) => [...p].sort(() => Math.random() - 0.5));
            }}
            style={[styles.ctrlBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
          >
            <Ionicons name="shuffle" size={16} color={colors.text} />
            <Text style={[styles.ctrlText, { color: colors.text }]}>Shuffle</Text>
          </AnimatedPressable>
          <AnimatedPressable
            onPress={handleHint}
            style={[styles.ctrlBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
          >
            <Ionicons name="bulb-outline" size={16} color="#D97706" />
            <Text style={[styles.ctrlText, { color: colors.text }]}>Hint</Text>
          </AnimatedPressable>
        </View>
      )}

      {/* Solved Definition & Example */}
      {status === 'correct' && (
        <View
          style={[
            styles.meaningCard,
            { backgroundColor: isDark ? 'rgba(22,163,74,0.14)' : '#F0FDF4', borderColor: '#86EFAC' },
          ]}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Ionicons name="checkmark-circle" size={18} color="#16A34A" />
            <Text style={[styles.solvedWord, { color: '#16A34A' }]}>{current.word}</Text>
          </View>
          <Text style={[styles.meaningText, { color: colors.text }]}>{current.meaning}</Text>
          <Text style={[styles.exampleText, { color: colors.textSecondary }]}>
            Example: "{current.example}"
          </Text>
          <AnimatedPressable
            onPress={handleNext}
            style={[styles.nextBtn, { backgroundColor: '#EA580C' }]}
          >
            <Text style={styles.nextBtnText}>
              {index + 1 >= items.length ? 'Finish & View Score' : 'Next Word'}
            </Text>
            <Ionicons name="arrow-forward" size={16} color="#FFFFFF" />
          </AnimatedPressable>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: 14, gap: 14, paddingBottom: 28 },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  progressText: { fontSize: 13, fontWeight: '800' },
  timerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 99,
  },
  timerText: { fontSize: 12.5, fontWeight: '900' },
  clueCard: { borderRadius: 18, borderWidth: 1, padding: 14, gap: 5 },
  clueTag: { fontSize: 10.5, fontWeight: '900', letterSpacing: 0.7 },
  clueText: { fontSize: 15.5, fontWeight: '800', lineHeight: 22 },
  slotsRow: { flexDirection: 'row', justifyContent: 'center', gap: 7, flexWrap: 'wrap' },
  slot: {
    width: 44,
    height: 50,
    borderRadius: 12,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  slotLetter: { fontSize: 21, fontWeight: '900' },
  wrongText: { textAlign: 'center', color: '#EF4444', fontSize: 12.5, fontWeight: '700' },
  tilesWrap: { flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap', gap: 9, marginTop: 4 },
  tile: {
    width: 50,
    height: 54,
    borderRadius: 14,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileLetter: { fontSize: 21, fontWeight: '900' },
  controlsRow: { flexDirection: 'row', justifyContent: 'center', gap: 10 },
  ctrlBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 99,
    borderWidth: 1,
  },
  ctrlText: { fontSize: 13, fontWeight: '800' },
  meaningCard: { borderRadius: 18, borderWidth: 1, padding: 15, gap: 7 },
  solvedWord: { fontSize: 17, fontWeight: '900' },
  meaningText: { fontSize: 14, lineHeight: 20, fontWeight: '600' },
  exampleText: { fontSize: 13, fontStyle: 'italic', lineHeight: 19 },
  nextBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 13,
    borderRadius: 14,
    marginTop: 6,
  },
  nextBtnText: { color: '#FFFFFF', fontSize: 14.5, fontWeight: '900' },
});
