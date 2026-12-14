import React, { useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import { useTheme } from '@/theme/ThemeContext';
import { GameComponentProps } from '../types';
import { playGameSound } from '../GameAudioService';

interface WordEntry {
  word: string;
  meaning: string;
}

const WORD_PACKS: Record<string, WordEntry[]> = {
  Science: [
    { word: 'ATOM', meaning: 'The smallest unit of a chemical element that retains its properties.' },
    { word: 'CELL', meaning: 'The basic structural and functional unit of all living organisms.' },
    { word: 'FORCE', meaning: 'A push or pull that can change an object’s motion or shape.' },
    { word: 'LIGHT', meaning: 'Electromagnetic radiation visible to the human eye.' },
    { word: 'ACID', meaning: 'A substance with pH below 7 that donates hydrogen ions in water.' },
    { word: 'OSMOSIS', meaning: 'Movement of water molecules across a semi-permeable membrane.' },
    { word: 'GRAVITY', meaning: 'The attractive force between objects with mass.' },
    { word: 'ENERGY', meaning: 'The capacity to do work or cause change.' },
  ],
  Mathematics: [
    { word: 'ANGLE', meaning: 'The space between two intersecting lines measured in degrees.' },
    { word: 'RATIO', meaning: 'A quantitative comparison between two or more quantities.' },
    { word: 'PRIME', meaning: 'A whole number greater than 1 divisible only by 1 and itself.' },
    { word: 'CHORD', meaning: 'A line segment whose endpoints both lie on a circle.' },
    { word: 'GRAPH', meaning: 'A visual diagram showing the relationship between variables.' },
    { word: 'MATRIX', meaning: 'A rectangular array of numbers arranged in rows and columns.' },
    { word: 'VECTOR', meaning: 'A quantity possessing both magnitude and direction.' },
    { word: 'RADIUS', meaning: 'The distance from the centre of a circle to its circumference.' },
  ],
  Geography: [
    { word: 'DELTA', meaning: 'A triangular landform created by sediment at a river mouth.' },
    { word: 'BASIN', meaning: 'An area of land drained by a river and its tributaries.' },
    { word: 'FAULT', meaning: 'A fracture in Earth’s crust along which rocks move.' },
    { word: 'EQUATOR', meaning: 'The 0° latitude line dividing Earth into Northern and Southern hemispheres.' },
    { word: 'SAVANNA', meaning: 'Tropical grassland with scattered trees common across Africa.' },
    { word: 'VOLCANO', meaning: 'An opening in Earth’s crust through which magma erupts, like Mt. Cameroon.' },
    { word: 'CLIMATE', meaning: 'The average weather conditions of a region over many years.' },
    { word: 'ESTUARY', meaning: 'The tidal mouth of a large river where fresh and salt water meet.' },
  ],
  English: [
    { word: 'SIMILE', meaning: 'A figure of speech comparing two things using "like" or "as".' },
    { word: 'CLAUSE', meaning: 'A group of words containing a subject and a verb.' },
    { word: 'SYNTAX', meaning: 'The arrangement of words to form well-structured sentences.' },
    { word: 'IRONY', meaning: 'Expression where intended meaning contrasts with literal words.' },
    { word: 'THEME', meaning: 'The central underlying message or idea of a literary work.' },
    { word: 'STANZA', meaning: 'A grouped set of lines forming a recurring unit in a poem.' },
    { word: 'PROLOGUE', meaning: 'An introductory section that sets the scene of a story.' },
    { word: 'METAPHOR', meaning: 'A direct comparison stating one thing is another without "like" or "as".' },
  ],
};

const FOUND_COLORS = ['#16A34A', '#2563EB', '#D97706', '#7C3AED', '#E11D48', '#0D9488'];

interface PlacedWord {
  entry: WordEntry;
  cells: [number, number][];
}

function generateGrid(entries: WordEntry[], size: number, allowDiagonal: boolean) {
  const grid: string[][] = Array.from({ length: size }, () => Array(size).fill(''));
  const placed: PlacedWord[] = [];
  const dirs: [number, number][] = allowDiagonal
    ? [[0, 1], [1, 0], [1, 1], [1, -1], [0, -1], [-1, 0]]
    : [[0, 1], [1, 0]];

  for (const entry of entries) {
    const w = entry.word.toUpperCase();
    if (w.length > size) continue;
    let success = false;
    for (let attempt = 0; attempt < 90 && !success; attempt++) {
      const [dr, dc] = dirs[Math.floor(Math.random() * dirs.length)];
      const r0 = Math.floor(Math.random() * size);
      const c0 = Math.floor(Math.random() * size);
      const rEnd = r0 + dr * (w.length - 1);
      const cEnd = c0 + dc * (w.length - 1);
      if (rEnd < 0 || rEnd >= size || cEnd < 0 || cEnd >= size) continue;

      let ok = true;
      const cells: [number, number][] = [];
      for (let i = 0; i < w.length; i++) {
        const rr = r0 + dr * i;
        const cc = c0 + dc * i;
        if (grid[rr][cc] !== '' && grid[rr][cc] !== w[i]) {
          ok = false;
          break;
        }
        cells.push([rr, cc]);
      }
      if (!ok) continue;
      cells.forEach(([rr, cc], i) => {
        grid[rr][cc] = w[i];
      });
      placed.push({ entry, cells });
      success = true;
    }
  }

  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (!grid[r][c]) {
        grid[r][c] = alphabet[Math.floor(Math.random() * alphabet.length)];
      }
    }
  }
  return { grid, placed };
}

function cellsBetween(a: [number, number], b: [number, number]): [number, number][] | null {
  const dr = b[0] - a[0];
  const dc = b[1] - a[1];
  const steps = Math.max(Math.abs(dr), Math.abs(dc));
  if (steps === 0) return [a];
  // Must be straight horizontal, vertical, or 45° diagonal
  if (dr !== 0 && dc !== 0 && Math.abs(dr) !== Math.abs(dc)) return null;
  const sr = dr === 0 ? 0 : dr / Math.abs(dr);
  const sc = dc === 0 ? 0 : dc / Math.abs(dc);
  const res: [number, number][] = [];
  for (let i = 0; i <= steps; i++) {
    res.push([a[0] + sr * i, a[1] + sc * i]);
  }
  return res;
}

export function WordHuntGame({
  difficulty,
  onScoreChange,
  onComplete,
}: GameComponentProps) {
  const { colors, isDark } = useTheme();
  const packNames = Object.keys(WORD_PACKS);
  const [pack, setPack] = useState<string>('Science');
  const gridSize = difficulty === 'easy' ? 7 : difficulty === 'medium' ? 8 : 9;
  const targetCount = difficulty === 'easy' ? 4 : difficulty === 'medium' ? 5 : 6;

  const [boardSeed, setBoardSeed] = useState(1);
  const { grid, placed } = useMemo(() => {
    const pool = [...WORD_PACKS[pack]].sort(() => Math.random() - 0.5).slice(0, targetCount);
    return generateGrid(pool, gridSize, difficulty !== 'easy');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pack, gridSize, targetCount, difficulty, boardSeed]);

  const [startCell, setStartCell] = useState<[number, number] | null>(null);
  const [foundWords, setFoundWords] = useState<string[]>([]);
  const [hintCell, setHintCell] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string>('Tap the FIRST letter, then the LAST letter of a hidden word.');
  const [hintsUsed, setHintsUsed] = useState(0);
  const [score, setScore] = useState(0);
  const [completedAll, setCompletedAll] = useState(false);

  useEffect(() => {
    setStartCell(null);
    setFoundWords([]);
    setHintCell(null);
    setScore(0);
    setHintsUsed(0);
    setCompletedAll(false);
    setFeedback('Tap the FIRST letter, then the LAST letter of a hidden word.');
    onScoreChange(0, 0);
  }, [pack, boardSeed, onScoreChange]);

  const foundCellColorMap = useMemo(() => {
    const map = new Map<string, string>();
    placed.forEach((p, idx) => {
      if (foundWords.includes(p.entry.word)) {
        const col = FOUND_COLORS[idx % FOUND_COLORS.length];
        p.cells.forEach(([r, c]) => map.set(`${r}-${c}`, col));
      }
    });
    return map;
  }, [placed, foundWords]);

  const handleCellTap = (r: number, c: number) => {
    if (completedAll) return;
    if (!startCell) {
      playGameSound('select');
      setStartCell([r, c]);
      setFeedback(`Selected "${grid[r][c]}" — now tap the last letter of the word.`);
      return;
    }

    if (startCell[0] === r && startCell[1] === c) {
      setStartCell(null);
      setFeedback('Selection cleared. Tap a starting letter.');
      return;
    }

    const line = cellsBetween(startCell, [r, c]);
    if (!line) {
      playGameSound('incorrect');
      setStartCell([r, c]);
      setFeedback('Words run in straight horizontal, vertical, or diagonal lines. Try again!');
      return;
    }

    const forward = line.map(([rr, cc]) => grid[rr][cc]).join('');
    const backward = [...forward].reverse().join('');
    const match = placed.find(
      (p) =>
        !foundWords.includes(p.entry.word) &&
        (p.entry.word === forward || p.entry.word === backward)
    );

    setStartCell(null);
    if (match) {
      playGameSound('word_found');
      const nextFound = [...foundWords, match.entry.word];
      const nextScore = score + 120 - hintsUsed * 10;
      setFoundWords(nextFound);
      setScore(Math.max(0, nextScore));
      setHintCell(null);
      setFeedback(`Found ${match.entry.word}: ${match.entry.meaning}`);
      onScoreChange(Math.max(0, nextScore), nextFound.length);

      if (nextFound.length >= placed.length) {
        setCompletedAll(true);
      }
    } else {
      playGameSound('incorrect');
      setFeedback(`"${forward}" is not in the word list. Keep scanning!`);
    }
  };

  const handleHint = () => {
    const remaining = placed.find((p) => !foundWords.includes(p.entry.word));
    if (!remaining) return;
    playGameSound('hint');
    const [r, c] = remaining.cells[0];
    setHintCell(`${r}-${c}`);
    setHintsUsed((h) => h + 1);
    setFeedback(`Hint: Look for "${remaining.entry.word}" starting at row ${r + 1}, column ${c + 1}.`);
  };

  const handleFinish = () => {
    onComplete({
      score,
      maxScore: placed.length * 120,
      correctCount: foundWords.length,
      totalCount: placed.length,
      completed: true,
      summaryNote: `You uncovered all ${placed.length} ${pack} vocabulary terms and reviewed their meanings!`,
    });
  };

  return (
    <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
      {/* Vocabulary Pack Switcher */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.packRow}>
        {packNames.map((name) => {
          const active = pack === name;
          return (
            <AnimatedPressable
              key={name}
              onPress={() => {
                playGameSound('tap');
                setPack(name);
              }}
              style={[
                styles.packChip,
                {
                  backgroundColor: active ? '#16A34A' : colors.surface,
                  borderColor: active ? '#16A34A' : colors.border,
                },
              ]}
            >
              <Text style={[styles.packText, { color: active ? '#FFFFFF' : colors.text }]}>{name}</Text>
            </AnimatedPressable>
          );
        })}
      </ScrollView>

      {/* Feedback Banner */}
      <View
        style={[
          styles.feedbackCard,
          { backgroundColor: isDark ? 'rgba(22,163,74,0.14)' : '#F0FDF4', borderColor: colors.border },
        ]}
      >
        <Ionicons name="search-outline" size={16} color="#16A34A" />
        <Text style={[styles.feedbackText, { color: colors.text }]}>{feedback}</Text>
      </View>

      {/* Interactive Letter Grid */}
      <View style={[styles.gridCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        {grid.map((row, r) => (
          <View key={r} style={styles.gridRow}>
            {row.map((letter, c) => {
              const key = `${r}-${c}`;
              const isStart = startCell && startCell[0] === r && startCell[1] === c;
              const isHint = hintCell === key;
              const foundCol = foundCellColorMap.get(key);
              return (
                <AnimatedPressable
                  key={key}
                  onPress={() => handleCellTap(r, c)}
                  scaleTo={0.92}
                  style={[
                    styles.cell,
                    {
                      backgroundColor: isStart
                        ? '#F59E0B'
                        : foundCol
                          ? `${foundCol}28`
                          : isHint
                            ? 'rgba(234,88,12,0.22)'
                            : colors.surfaceMuted,
                      borderColor: isStart
                        ? '#D97706'
                        : foundCol
                          ? foundCol
                          : isHint
                            ? '#EA580C'
                            : 'transparent',
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.cellLetter,
                      {
                        fontSize: gridSize >= 9 ? 13 : 15,
                        color: isStart ? '#FFFFFF' : foundCol ? foundCol : colors.text,
                      },
                    ]}
                  >
                    {letter}
                  </Text>
                </AnimatedPressable>
              );
            })}
          </View>
        ))}
      </View>

      {/* Word List + Controls */}
      <View style={[styles.wordsCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <View style={styles.wordsHeader}>
          <Text style={[styles.wordsTitle, { color: colors.text }]}>
            Words ({foundWords.length}/{placed.length})
          </Text>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <AnimatedPressable
              onPress={handleHint}
              style={[styles.smallBtn, { backgroundColor: colors.surfaceMuted }]}
            >
              <Ionicons name="bulb-outline" size={14} color="#D97706" />
              <Text style={[styles.smallBtnText, { color: colors.text }]}>Hint</Text>
            </AnimatedPressable>
            <AnimatedPressable
              onPress={() => setBoardSeed((s) => s + 1)}
              style={[styles.smallBtn, { backgroundColor: colors.surfaceMuted }]}
            >
              <Ionicons name="shuffle" size={14} color={colors.text} />
              <Text style={[styles.smallBtnText, { color: colors.text }]}>New Grid</Text>
            </AnimatedPressable>
          </View>
        </View>

        <View style={styles.wordChipsWrap}>
          {placed.map((p, idx) => {
            const done = foundWords.includes(p.entry.word);
            const col = FOUND_COLORS[idx % FOUND_COLORS.length];
            return (
              <View
                key={p.entry.word}
                style={[
                  styles.wordChip,
                  {
                    backgroundColor: done ? `${col}1E` : colors.surfaceMuted,
                    borderColor: done ? col : colors.border,
                  },
                ]}
              >
                {done && <Ionicons name="checkmark-circle" size={14} color={col} />}
                <Text
                  style={[
                    styles.wordChipText,
                    {
                      color: done ? col : colors.text,
                      textDecorationLine: done ? 'line-through' : 'none',
                    },
                  ]}
                >
                  {p.entry.word}
                </Text>
              </View>
            );
          })}
        </View>

        {/* Discovered Meanings Review */}
        {completedAll && (
          <View style={styles.reviewWrap}>
            <Text style={[styles.wordsTitle, { color: '#16A34A' }]}>
              All Words Discovered! Review Meanings:
            </Text>
            {placed.map((p) => (
              <View key={p.entry.word} style={styles.meaningRow}>
                <Text style={[styles.meaningWord, { color: colors.text }]}>{p.entry.word}:</Text>
                <Text style={[styles.meaningDef, { color: colors.textSecondary }]}>
                  {p.entry.meaning}
                </Text>
              </View>
            ))}
            <AnimatedPressable
              onPress={handleFinish}
              style={[styles.finishBtn, { backgroundColor: '#16A34A' }]}
            >
              <Ionicons name="trophy-outline" size={17} color="#FFFFFF" />
              <Text style={styles.finishBtnText}>Claim Score & Complete</Text>
            </AnimatedPressable>
          </View>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: 12, gap: 10, paddingBottom: 24 },
  packRow: { gap: 8 },
  packChip: { paddingHorizontal: 13, paddingVertical: 7, borderRadius: 99, borderWidth: 1 },
  packText: { fontSize: 12.5, fontWeight: '800' },
  feedbackCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: 14,
    borderWidth: 1,
  },
  feedbackText: { flex: 1, fontSize: 12.5, fontWeight: '700', lineHeight: 18 },
  gridCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 8,
    gap: 4,
  },
  gridRow: { flexDirection: 'row', gap: 4 },
  cell: {
    flex: 1,
    aspectRatio: 1,
    borderRadius: 8,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cellLetter: { fontWeight: '900' },
  wordsCard: { borderRadius: 18, borderWidth: 1, padding: 12, gap: 10 },
  wordsHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  wordsTitle: { fontSize: 14, fontWeight: '900' },
  smallBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 99,
  },
  smallBtnText: { fontSize: 12, fontWeight: '800' },
  wordChipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  wordChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 99,
    borderWidth: 1,
  },
  wordChipText: { fontSize: 12.5, fontWeight: '800' },
  reviewWrap: { gap: 8, marginTop: 6, paddingTop: 10, borderTopWidth: 1, borderTopColor: 'rgba(148,163,184,0.25)' },
  meaningRow: { gap: 2 },
  meaningWord: { fontSize: 13, fontWeight: '900' },
  meaningDef: { fontSize: 12.5, lineHeight: 18 },
  finishBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
    borderRadius: 14,
    marginTop: 6,
  },
  finishBtnText: { color: '#FFFFFF', fontSize: 14.5, fontWeight: '900' },
});
