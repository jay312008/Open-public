import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Polygon, Rect, Text as SvgText } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import { useTheme } from '@/theme/ThemeContext';
import { GameComponentProps, GameDifficulty } from '../types';
import { playGameSound } from '../GameAudioService';

interface GeoQuestion {
  id: string;
  shape: 'triangle_angle' | 'rect_area' | 'circle_area' | 'pythagoras' | 'symmetry' | 'cube_vol';
  badge: string;
  prompt: string;
  options: string[];
  correct: string;
  formulaHint: string;
  explanation: string;
  params: Record<string, number | string>;
}

const GEO_BANK: Record<GameDifficulty, GeoQuestion[]> = {
  easy: [
    {
      id: 'g-e1',
      shape: 'triangle_angle',
      badge: 'Angles in a Triangle',
      prompt: 'Find the missing angle x in this triangle:',
      options: ['50°', '60°', '70°', '80°'],
      correct: '60°',
      formulaHint: 'Angles inside any triangle always add up to 180°.',
      explanation: '75° + 45° = 120°. Therefore x = 180° − 120° = 60°.',
      params: { a: '75°', b: '45°', c: 'x' },
    },
    {
      id: 'g-e2',
      shape: 'rect_area',
      badge: 'Area of a Rectangle',
      prompt: 'Calculate the area of this 9 cm by 5 cm rectangle:',
      options: ['28 cm²', '45 cm²', '14 cm²', '40 cm²'],
      correct: '45 cm²',
      formulaHint: 'Area = length × width.',
      explanation: 'Area = 9 cm × 5 cm = 45 cm² (note: 28 cm is the perimeter, not area!).',
      params: { w: '9 cm', h: '5 cm' },
    },
    {
      id: 'g-e3',
      shape: 'symmetry',
      badge: 'Lines of Symmetry',
      prompt: 'How many lines of symmetry does a regular square have?',
      options: ['2', '4', '6', '8'],
      correct: '4',
      formulaHint: 'Count horizontal, vertical, and both diagonal mirror lines.',
      explanation: 'A square has 4 lines of symmetry: 1 vertical, 1 horizontal, and 2 diagonals.',
      params: {},
    },
    {
      id: 'g-e4',
      shape: 'triangle_angle',
      badge: 'Right-Angled Triangle',
      prompt: 'One angle is 90° and another is 35°. Find angle x:',
      options: ['45°', '55°', '65°', '75°'],
      correct: '55°',
      formulaHint: 'In a right-angled triangle, the two acute angles add to 90°.',
      explanation: '180° − (90° + 35°) = 180° − 125° = 55°.',
      params: { a: '90°', b: '35°', c: 'x' },
    },
  ],
  medium: [
    {
      id: 'g-m1',
      shape: 'pythagoras',
      badge: 'Pythagoras Theorem',
      prompt: 'Find the hypotenuse c of this right-angled triangle (a = 6 cm, b = 8 cm):',
      options: ['10 cm', '12 cm', '14 cm', '9 cm'],
      correct: '10 cm',
      formulaHint: 'c² = a² + b²',
      explanation: 'c² = 6² + 8² = 36 + 64 = 100, so c = √100 = 10 cm.',
      params: { a: '6 cm', b: '8 cm', c: 'c = ?' },
    },
    {
      id: 'g-m2',
      shape: 'circle_area',
      badge: 'Circle Circumference',
      prompt: 'A circle has radius r = 7 cm. Using π = 22/7, find its circumference:',
      options: ['22 cm', '44 cm', '154 cm', '88 cm'],
      correct: '44 cm',
      formulaHint: 'Circumference C = 2πr.',
      explanation: 'C = 2 × (22/7) × 7 = 2 × 22 = 44 cm.',
      params: { r: 'r = 7 cm' },
    },
    {
      id: 'g-m3',
      shape: 'cube_vol',
      badge: 'Volume of a Cube',
      prompt: 'A cube has side length 4 cm. What is its volume?',
      options: ['16 cm³', '48 cm³', '64 cm³', '96 cm³'],
      correct: '64 cm³',
      formulaHint: 'Volume of a cube = s × s × s = s³.',
      explanation: 'V = 4 × 4 × 4 = 64 cm³.',
      params: { s: '4 cm' },
    },
    {
      id: 'g-m4',
      shape: 'rect_area',
      badge: 'Perimeter Challenge',
      prompt: 'Find the PERIMETER of this 12 m by 7 m garden:',
      options: ['19 m', '38 m', '84 m', '34 m'],
      correct: '38 m',
      formulaHint: 'Perimeter = 2 × (length + width).',
      explanation: 'P = 2 × (12 + 7) = 2 × 19 = 38 m.',
      params: { w: '12 m', h: '7 m' },
    },
  ],
  hard: [
    {
      id: 'g-h1',
      shape: 'circle_area',
      badge: 'Area of a Circle',
      prompt: 'A circle has radius r = 7 cm. Using π = 22/7, calculate its AREA:',
      options: ['44 cm²', '154 cm²', '77 cm²', '308 cm²'],
      correct: '154 cm²',
      formulaHint: 'Area A = πr².',
      explanation: 'A = (22/7) × 7 × 7 = 22 × 7 = 154 cm².',
      params: { r: 'r = 7 cm' },
    },
    {
      id: 'g-h2',
      shape: 'pythagoras',
      badge: 'Pythagoras (Missing Leg)',
      prompt: 'Hypotenuse is 13 cm and base is 12 cm. Find height a:',
      options: ['5 cm', '6 cm', '7 cm', '4 cm'],
      correct: '5 cm',
      formulaHint: 'a² = c² − b²',
      explanation: 'a² = 13² − 12² = 169 − 144 = 25, so a = √25 = 5 cm (classic 5-12-13 triple).',
      params: { a: 'a = ?', b: '12 cm', c: '13 cm' },
    },
    {
      id: 'g-h3',
      shape: 'cube_vol',
      badge: 'Total Surface Area',
      prompt: 'A cube has side length 5 cm. Find its TOTAL surface area (all 6 faces):',
      options: ['125 cm²', '150 cm²', '100 cm²', '30 cm²'],
      correct: '150 cm²',
      formulaHint: 'A cube has 6 equal square faces: TSA = 6s².',
      explanation: 'Each face = 5 × 5 = 25 cm². Across 6 faces: 6 × 25 = 150 cm².',
      params: { s: '5 cm' },
    },
    {
      id: 'g-h4',
      shape: 'triangle_angle',
      badge: 'Isosceles Triangle',
      prompt: 'In an isosceles triangle with apex angle 40°, find each base angle x:',
      options: ['70°', '60°', '80°', '50°'],
      correct: '70°',
      formulaHint: 'Base angles of an isosceles triangle are equal: 2x + 40° = 180°.',
      explanation: '2x = 180° − 40° = 140°, so each base angle x = 70°.',
      params: { a: 'x', b: 'x', c: '40°' },
    },
  ],
};

function ShapeDiagram({ q, isDark }: { q: GeoQuestion; isDark: boolean }) {
  const stroke = '#E11D48';
  const fill = isDark ? 'rgba(225,29,72,0.16)' : 'rgba(225,29,72,0.09)';
  const labelColor = isDark ? '#F8FAFC' : '#1E293B';

  return (
    <Svg width="100%" height={165} viewBox="0 0 300 165">
      {q.shape === 'triangle_angle' && (
        <>
          <Polygon points="55,140 245,140 150,24" fill={fill} stroke={stroke} strokeWidth="3" />
          <SvgText x="82" y="130" fontSize="14" fontWeight="bold" fill={labelColor}>{String(q.params.a)}</SvgText>
          <SvgText x="200" y="130" fontSize="14" fontWeight="bold" fill={labelColor}>{String(q.params.b)}</SvgText>
          <SvgText x="145" y="54" fontSize="15" fontWeight="bold" fill="#E11D48">{String(q.params.c)}</SvgText>
        </>
      )}
      {q.shape === 'rect_area' && (
        <>
          <Rect x="60" y="34" width="180" height="96" rx="4" fill={fill} stroke={stroke} strokeWidth="3" />
          <SvgText x="150" y="24" textAnchor="middle" fontSize="14" fontWeight="bold" fill={labelColor}>{String(q.params.w)}</SvgText>
          <SvgText x="255" y="88" fontSize="14" fontWeight="bold" fill={labelColor}>{String(q.params.h)}</SvgText>
        </>
      )}
      {q.shape === 'circle_area' && (
        <>
          <Circle cx="150" cy="82" r="58" fill={fill} stroke={stroke} strokeWidth="3" />
          <Circle cx="150" cy="82" r="3.5" fill={stroke} />
          <Line x1="150" y1="82" x2="208" y2="82" stroke={stroke} strokeWidth="2.5" strokeDasharray="5,4" />
          <SvgText x="178" y="72" textAnchor="middle" fontSize="13.5" fontWeight="bold" fill={labelColor}>{String(q.params.r)}</SvgText>
        </>
      )}
      {q.shape === 'pythagoras' && (
        <>
          <Polygon points="75,135 235,135 75,30" fill={fill} stroke={stroke} strokeWidth="3" />
          <Rect x="75" y="121" width="14" height="14" fill="none" stroke={stroke} strokeWidth="2" />
          <SvgText x="42" y="88" fontSize="13.5" fontWeight="bold" fill={labelColor}>{String(q.params.a)}</SvgText>
          <SvgText x="155" y="154" textAnchor="middle" fontSize="13.5" fontWeight="bold" fill={labelColor}>{String(q.params.b)}</SvgText>
          <SvgText x="172" y="74" fontSize="14" fontWeight="bold" fill="#E11D48">{String(q.params.c)}</SvgText>
        </>
      )}
      {q.shape === 'symmetry' && (
        <>
          <Rect x="95" y="28" width="110" height="110" fill={fill} stroke={stroke} strokeWidth="3" />
          <Line x1="150" y1="16" x2="150" y2="150" stroke="#7C5CFA" strokeWidth="2" strokeDasharray="5,4" />
          <Line x1="82" y1="83" x2="218" y2="83" stroke="#7C5CFA" strokeWidth="2" strokeDasharray="5,4" />
          <Line x1="86" y1="20" x2="214" y2="146" stroke="#16A34A" strokeWidth="1.8" strokeDasharray="5,4" />
          <Line x1="214" y1="20" x2="86" y2="146" stroke="#16A34A" strokeWidth="1.8" strokeDasharray="5,4" />
        </>
      )}
      {q.shape === 'cube_vol' && (
        <>
          <Rect x="95" y="54" width="84" height="84" fill={fill} stroke={stroke} strokeWidth="2.8" />
          <Polygon points="95,54 126,28 210,28 179,54" fill={fill} stroke={stroke} strokeWidth="2.5" />
          <Polygon points="179,54 210,28 210,112 179,138" fill={fill} stroke={stroke} strokeWidth="2.5" />
          <SvgText x="136" y="155" textAnchor="middle" fontSize="13.5" fontWeight="bold" fill={labelColor}>
            s = {String(q.params.s)}
          </SvgText>
        </>
      )}
    </Svg>
  );
}

export function GeometryChallengeGame({ difficulty, onScoreChange, onComplete }: GameComponentProps) {
  const { colors, isDark } = useTheme();
  const questions = useMemo(() => GEO_BANK[difficulty], [difficulty]);
  const [idx, setIdx] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [showHint, setShowHint] = useState(false);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);

  const q = questions[idx];

  const handleSelect = (opt: string) => {
    if (selected) return;
    setSelected(opt);
    if (opt === q.correct) {
      playGameSound('correct');
      const pts = showHint ? 90 : 120;
      const nextScore = score + pts + streak * 15;
      const nextStreak = streak + 1;
      setScore(nextScore);
      setStreak(nextStreak);
      setCorrectCount((c) => c + 1);
      onScoreChange(nextScore, nextStreak);
    } else {
      playGameSound('incorrect');
      setStreak(0);
      onScoreChange(score, 0);
    }
  };

  const handleNext = () => {
    if (idx + 1 >= questions.length) {
      onComplete({
        score,
        maxScore: questions.length * 140,
        correctCount,
        totalCount: questions.length,
        completed: true,
        summaryNote: `Mastered ${correctCount}/${questions.length} SVG geometry theorems and measurements!`,
      });
    } else {
      setIdx((i) => i + 1);
      setSelected(null);
      setShowHint(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
      <View style={styles.topRow}>
        <View style={[styles.badge, { backgroundColor: 'rgba(225,29,72,0.14)' }]}>
          <Text style={styles.badgeText}>{q.badge}</Text>
        </View>
        <Text style={[styles.meta, { color: colors.textSecondary }]}>
          Diagram {idx + 1} / {questions.length}
        </Text>
      </View>

      <View style={[styles.diagramCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <ShapeDiagram q={q} isDark={isDark} />
        <Text style={[styles.prompt, { color: colors.text }]}>{q.prompt}</Text>
        {!selected && (
          <AnimatedPressable
            onPress={() => {
              playGameSound('hint');
              setShowHint(true);
            }}
            style={[styles.hintBtn, { backgroundColor: colors.surfaceMuted }]}
          >
            <Ionicons name="bulb-outline" size={14} color="#D97706" />
            <Text style={[styles.hintBtnText, { color: colors.text }]}>
              {showHint ? q.formulaHint : 'Show Formula Hint'}
            </Text>
          </AnimatedPressable>
        )}
      </View>

      <View style={styles.optGrid}>
        {q.options.map((opt) => {
          const isPicked = selected === opt;
          const isRight = opt === q.correct;
          const bg = !selected
            ? colors.surface
            : isRight
              ? 'rgba(22,163,74,0.18)'
              : isPicked
                ? 'rgba(239,68,68,0.16)'
                : colors.surface;
          const border = !selected
            ? colors.border
            : isRight
              ? '#16A34A'
              : isPicked
                ? '#EF4444'
                : colors.border;

          return (
            <AnimatedPressable
              key={opt}
              onPress={() => handleSelect(opt)}
              style={[styles.optBtn, { backgroundColor: bg, borderColor: border }]}
            >
              <Text style={[styles.optText, { color: colors.text }]}>{opt}</Text>
            </AnimatedPressable>
          );
        })}
      </View>

      {selected && (
        <View
          style={[
            styles.explainCard,
            {
              backgroundColor:
                selected === q.correct
                  ? isDark
                    ? 'rgba(22,163,74,0.15)'
                    : '#F0FDF4'
                  : isDark
                    ? 'rgba(239,68,68,0.15)'
                    : '#FEF2F2',
              borderColor: selected === q.correct ? '#86EFAC' : '#FECACA',
            },
          ]}
        >
          <Text style={[styles.explainTitle, { color: selected === q.correct ? '#16A34A' : '#DC2626' }]}>
            {selected === q.correct ? 'Geometric Precision!' : `Correct Answer: ${q.correct}`}
          </Text>
          <Text style={[styles.explainBody, { color: colors.text }]}>{q.explanation}</Text>
          <AnimatedPressable
            onPress={handleNext}
            style={[styles.nextBtn, { backgroundColor: '#E11D48' }]}
          >
            <Text style={styles.nextBtnText}>
              {idx + 1 >= questions.length ? 'Finish Challenge' : 'Next Diagram'}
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
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  badge: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 99 },
  badgeText: { fontSize: 11.5, fontWeight: '900', color: '#E11D48' },
  meta: { fontSize: 12.5, fontWeight: '800' },
  diagramCard: { borderRadius: 20, borderWidth: 1, padding: 14, gap: 10 },
  prompt: { fontSize: 15.5, fontWeight: '900', lineHeight: 22 },
  hintBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 12,
  },
  hintBtnText: { flex: 1, fontSize: 12.5, fontWeight: '700' },
  optGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  optBtn: {
    width: '48.2%',
    paddingVertical: 15,
    borderRadius: 16,
    borderWidth: 1.5,
    alignItems: 'center',
  },
  optText: { fontSize: 16, fontWeight: '900' },
  explainCard: { borderRadius: 18, borderWidth: 1, padding: 14, gap: 6 },
  explainTitle: { fontSize: 15.5, fontWeight: '900' },
  explainBody: { fontSize: 13.5, lineHeight: 20, fontWeight: '600' },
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
