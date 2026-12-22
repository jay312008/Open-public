import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Svg, { Circle, Ellipse, Line, Rect, Text as SvgText } from 'react-native-svg';
import { useTheme } from '@/theme/ThemeContext';
import { GameComponentProps } from '../types';

interface BodyOrgan {
  id: string;
  name: string;
  system: string;
  role: string;
  cx: number;
  cy: number;
  r: number;
  color: string;
  clue: string;
}

const ORGANS: BodyOrgan[] = [
  {
    id: 'brain',
    name: 'Brain',
    system: 'Nervous System',
    role: 'Coordinates thoughts, voluntary movement, memory, and sensory signals via neurons.',
    cx: 150,
    cy: 34,
    r: 15,
    color: '#8B5CF6',
    clue: 'Tap the control center of the Nervous System that processes sensory impulses.',
  },
  {
    id: 'lungs',
    name: 'Lungs',
    system: 'Respiratory System',
    role: 'Site of gaseous exchange: oxygen diffuses into blood alveoli and CO₂ diffuses out.',
    cx: 126,
    cy: 86,
    r: 16,
    color: '#0EA5E9',
    clue: 'Tap the paired organs where oxygen enters the bloodstream via alveoli.',
  },
  {
    id: 'heart',
    name: 'Heart',
    system: 'Circulatory System',
    role: 'Muscular 4-chambered pump driving oxygenated and deoxygenated blood through vessels.',
    cx: 162,
    cy: 90,
    r: 13,
    color: '#EF4444',
    clue: 'Tap the muscular 4-chambered organ that pumps blood around the body.',
  },
  {
    id: 'liver',
    name: 'Liver',
    system: 'Digestive & Excretory',
    role: 'Produces bile to emulsify fats, detoxifies blood, and deaminates excess amino acids.',
    cx: 132,
    cy: 124,
    r: 13,
    color: '#B45309',
    clue: 'Tap the large gland that produces bile and detoxifies harmful substances.',
  },
  {
    id: 'stomach',
    name: 'Stomach',
    system: 'Digestive System',
    role: 'Secretes HCl and pepsin to churn food and begin protein digestion.',
    cx: 166,
    cy: 128,
    r: 13,
    color: '#F59E0B',
    clue: 'Tap the acidic muscular organ that churns food and digests proteins with pepsin.',
  },
  {
    id: 'kidneys',
    name: 'Kidneys',
    system: 'Excretory System',
    role: 'Filter urea, excess salts, and water from blood via nephrons to form urine.',
    cx: 150,
    cy: 158,
    r: 12,
    color: '#10B981',
    clue: 'Tap the bean-shaped organs that filter urea and regulate water balance.',
  },
];

export function BodyExplorerGame({ onScoreChange, onComplete }: GameComponentProps) {
  const { colors } = useTheme();
  const [mode, setMode] = useState<'explore' | 'identify'>('explore');
  const [selectedId, setSelectedId] = useState<string>('heart');
  const [round, setRound] = useState(0);
  const [score, setScore] = useState(0);
  const [feedback, setFeedback] = useState<string | null>(null);

  const activeOrgan = ORGANS.find((o) => o.id === selectedId) ?? ORGANS[0];
  const targetOrgan = ORGANS[round % ORGANS.length];

  const handleOrganPress = (org: BodyOrgan) => {
    setSelectedId(org.id);
    if (mode !== 'identify') return;

    if (org.id === targetOrgan.id) {
      const nextScore = score + 20;
      setScore(nextScore);
      onScoreChange(nextScore);
      setFeedback(`Correct! That is the ${org.name} (${org.system}). +20 pts!`);
      if (round + 1 >= ORGANS.length) {
        onComplete({
          score: nextScore,
          maxScore: ORGANS.length * 20,
          correctCount: ORGANS.length,
          totalCount: ORGANS.length,
          completed: true,
          summaryNote: 'Identified all 6 major human organs!',
        });
      } else {
        setRound((r) => r + 1);
      }
    } else {
      setFeedback(`You tapped ${org.name} (${org.system}). Try again for: ${targetOrgan.clue}`);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
      <View style={styles.tabRow}>
        {[
          { id: 'explore' as const, label: 'Explore Anatomy' },
          { id: 'identify' as const, label: `Identify Challenge (${score} pts)` },
        ].map((t) => {
          const on = mode === t.id;
          return (
            <TouchableOpacity
              key={t.id}
              onPress={() => {
                setMode(t.id);
                setFeedback(null);
              }}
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

      {mode === 'identify' && (
        <View style={[styles.promptBox, { backgroundColor: colors.surfaceCoralSoft, borderColor: colors.coral }]}>
          <Text style={[styles.promptTitle, { color: colors.coral }]}>
            Target {round + 1}/{ORGANS.length}
          </Text>
          <Text style={[styles.promptText, { color: colors.text }]}>{targetOrgan.clue}</Text>
        </View>
      )}

      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Svg width="100%" height={205} viewBox="0 0 300 205">
          <Rect x={0} y={0} width={300} height={205} rx={12} fill={colors.background} />
          {/* Simple human silhouette */}
          <Circle cx={150} cy={34} r={24} fill={colors.surfaceMuted} stroke={colors.border} strokeWidth={1.5} />
          <Ellipse cx={150} cy={126} rx={54} ry={66} fill={colors.surfaceMuted} stroke={colors.border} strokeWidth={1.5} />
          <Line x1={150} y1={58} x2={150} y2={166} stroke={colors.border} strokeWidth={1.2} strokeDasharray="3,3" />
          {ORGANS.map((org) => {
            const isSel = org.id === selectedId;
            return (
              <React.Fragment key={org.id}>
                <Circle
                  cx={org.cx}
                  cy={org.cy}
                  r={org.r}
                  fill={org.color}
                  opacity={isSel ? 1 : 0.72}
                  stroke={isSel ? colors.text : '#FFFFFF'}
                  strokeWidth={isSel ? 2.5 : 1}
                  onPress={() => handleOrganPress(org)}
                />
                {mode === 'explore' && (
                  <SvgText
                    x={org.cx}
                    y={org.cy + org.r + 10}
                    fontSize={8.5}
                    fontWeight="bold"
                    fill={colors.text}
                    textAnchor="middle"
                  >
                    {org.name}
                  </SvgText>
                )}
              </React.Fragment>
            );
          })}
        </Svg>

        <View style={styles.chipWrap}>
          {ORGANS.map((org) => {
            const isSel = org.id === selectedId;
            return (
              <TouchableOpacity
                key={org.id}
                onPress={() => handleOrganPress(org)}
                style={[
                  styles.chip,
                  {
                    borderColor: isSel ? org.color : colors.border,
                    backgroundColor: isSel ? `${org.color}18` : colors.background,
                  },
                ]}
              >
                <Text style={{ color: isSel ? org.color : colors.text, fontSize: 12, fontWeight: '700' }}>
                  {mode === 'explore' ? org.name : `Select ${org.name}`}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {feedback && (
        <View style={[styles.infoBox, { backgroundColor: colors.surfaceMint, borderColor: colors.border }]}>
          <Text style={{ color: colors.text, fontSize: 12.5, fontWeight: '700' }}>{feedback}</Text>
        </View>
      )}

      {mode === 'explore' && (
        <View style={[styles.infoBox, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.infoTitle, { color: colors.text }]}>
            {activeOrgan.name} · {activeOrgan.system}
          </Text>
          <Text style={[styles.infoBody, { color: colors.textSecondary }]}>{activeOrgan.role}</Text>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 14, gap: 12, paddingBottom: 32 },
  tabRow: { flexDirection: 'row', gap: 8 },
  tabBtn: { flex: 1, borderWidth: 1, borderRadius: 10, paddingVertical: 9, alignItems: 'center' },
  promptBox: { borderWidth: 1, borderRadius: 12, padding: 12, gap: 4 },
  promptTitle: { fontSize: 12, fontWeight: '800', textTransform: 'uppercase' },
  promptText: { fontSize: 13.5, fontWeight: '700', lineHeight: 19 },
  card: { borderWidth: 1, borderRadius: 16, padding: 12, gap: 10 },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 },
  infoBox: { borderWidth: 1, borderRadius: 14, padding: 12, gap: 4 },
  infoTitle: { fontSize: 14, fontWeight: '800' },
  infoBody: { fontSize: 12.5, lineHeight: 18 },
});
