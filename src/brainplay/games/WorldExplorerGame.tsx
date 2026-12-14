import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path, Polygon, Rect, Text as SvgText } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import { useTheme } from '@/theme/ThemeContext';
import { GameComponentProps, GameDifficulty } from '../types';
import { playGameSound } from '../GameAudioService';

interface AfricaPin {
  id: string;
  name: string;
  capital: string;
  x: number;
  y: number;
  fact: string;
}

// Geographically accurate relative coordinates on stylized Africa SVG (viewBox 0 0 260 280)
const AFRICA_PINS: AfricaPin[] = [
  { id: 'morocco', name: 'Morocco', capital: 'Rabat', x: 74, y: 34, fact: 'Located in North-West Africa bordering both the Atlantic Ocean and Mediterranean Sea.' },
  { id: 'egypt', name: 'Egypt', capital: 'Cairo', x: 174, y: 42, fact: 'Home to the River Nile delta and ancient Pyramids of Giza in North-East Africa.' },
  { id: 'nigeria', name: 'Nigeria', capital: 'Abuja', x: 108, y: 122, fact: 'West Africa’s most populous nation, bordering Cameroon to the east.' },
  { id: 'cameroon', name: 'Cameroon', capital: 'Yaoundé', x: 126, y: 136, fact: 'Known as "Africa in Miniature", home to Mount Cameroon (4,040 m) and bilingual English-French heritage.' },
  { id: 'kenya', name: 'Kenya', capital: 'Nairobi', x: 196, y: 158, fact: 'East African nation crossed by the Equator, famous for the Great Rift Valley.' },
  { id: 'south_africa', name: 'South Africa', capital: 'Pretoria', x: 158, y: 248, fact: 'Southernmost country of Africa where the Atlantic and Indian Oceans meet.' },
];

type RoundType = 'map' | 'flag' | 'capital' | 'landmark';

interface ExplorerRound {
  type: RoundType;
  badge: string;
  prompt: string;
  targetPinId?: string;
  flagId?: 'cameroon' | 'nigeria' | 'ghana' | 'france' | 'japan';
  options?: string[];
  correct: string;
  fact: string;
}

const ROUNDS: Record<GameDifficulty, ExplorerRound[]> = {
  easy: [
    {
      type: 'map',
      badge: 'Africa Map Locator',
      prompt: 'Tap the pin on the map of Africa where CAMEROON is located:',
      targetPinId: 'cameroon',
      correct: 'Cameroon',
      fact: 'Cameroon sits at the hinge between West and Central Africa, bordering Nigeria, Chad, CAR, Congo, Gabon & Equatorial Guinea.',
    },
    {
      type: 'flag',
      badge: 'Flag Challenge',
      prompt: 'Which country does this flag represent?',
      flagId: 'cameroon',
      options: ['Senegal', 'Cameroon', 'Ghana', 'Mali'],
      correct: 'Cameroon',
      fact: 'Cameroon’s vertical green-red-yellow tricolour with a golden star in the centre represents unity.',
    },
    {
      type: 'capital',
      badge: 'Capital Cities',
      prompt: 'What is the capital city of Cameroon?',
      options: ['Douala', 'Yaoundé', 'Bamenda', 'Buea'],
      correct: 'Yaoundé',
      fact: 'Yaoundé is the political capital of Cameroon, while Douala is its largest economic port city.',
    },
    {
      type: 'map',
      badge: 'Africa Map Locator',
      prompt: 'Tap the pin on the map of Africa where EGYPT is located:',
      targetPinId: 'egypt',
      correct: 'Egypt',
      fact: 'Egypt is in North-East Africa along the lower Nile Valley and the Suez Canal.',
    },
  ],
  medium: [
    {
      type: 'map',
      badge: 'Africa Map Locator',
      prompt: 'Tap the pin on the map of Africa where KENYA is located:',
      targetPinId: 'kenya',
      correct: 'Kenya',
      fact: 'Kenya lies on the Indian Ocean coast of East Africa; its capital is Nairobi.',
    },
    {
      type: 'flag',
      badge: 'Flag Challenge',
      prompt: 'Identify this national flag:',
      flagId: 'ghana',
      options: ['Ghana', 'Ethiopia', 'Cameroon', 'Guinea'],
      correct: 'Ghana',
      fact: 'Ghana’s horizontal red-gold-green flag features the Black Star of African freedom.',
    },
    {
      type: 'capital',
      badge: 'African Capitals',
      prompt: 'What is the capital city of Nigeria?',
      options: ['Lagos', 'Abuja', 'Kano', 'Port Harcourt'],
      correct: 'Abuja',
      fact: 'Abuja replaced Lagos as Nigeria’s federal capital in 1991 due to its central location.',
    },
    {
      type: 'landmark',
      badge: 'World & Africa Facts',
      prompt: 'Which is the longest river in Africa?',
      options: ['Congo River', 'Niger River', 'Nile River', 'Zambezi River'],
      correct: 'Nile River',
      fact: 'The Nile flows ~6,650 km northward through 11 countries into the Mediterranean Sea.',
    },
  ],
  hard: [
    {
      type: 'map',
      badge: 'Africa Map Locator',
      prompt: 'Tap the pin on the map of Africa where MOROCCO is located:',
      targetPinId: 'morocco',
      correct: 'Morocco',
      fact: 'Morocco sits in the Maghreb (North-West Africa); its capital is Rabat.',
    },
    {
      type: 'flag',
      badge: 'World Flag Challenge',
      prompt: 'Identify this national flag:',
      flagId: 'japan',
      options: ['South Korea', 'Japan', 'Bangladesh', 'Switzerland'],
      correct: 'Japan',
      fact: 'Japan’s Hinomaru flag displays a crimson sun disc on a white field.',
    },
    {
      type: 'landmark',
      badge: 'Cameroon Geography',
      prompt: 'What is the highest peak in West & Central Africa?',
      options: ['Mount Kilimanjaro', 'Mount Cameroon', 'Mount Kenya', 'Mount Atlas'],
      correct: 'Mount Cameroon',
      fact: 'Mount Cameroon (Fako) rises to 4,040 metres — an active volcano in the South-West Region.',
    },
    {
      type: 'map',
      badge: 'Africa Map Locator',
      prompt: 'Tap the pin on the map of Africa where SOUTH AFRICA is located:',
      targetPinId: 'south_africa',
      correct: 'South Africa',
      fact: 'South Africa lies at the southern tip of the continent with three capitals (Pretoria, Cape Town, Bloemfontein).',
    },
  ],
};

function SvgFlag({ flagId }: { flagId: NonNullable<ExplorerRound['flagId']> }) {
  return (
    <Svg width={210} height={132} viewBox="0 0 210 132">
      {flagId === 'cameroon' && (
        <>
          <Rect x="0" y="0" width="70" height="132" fill="#007A5E" />
          <Rect x="70" y="0" width="70" height="132" fill="#CE1126" />
          <Rect x="140" y="0" width="70" height="132" fill="#FCD116" />
          <Polygon points="105,46 110,61 126,61 113,70 118,85 105,76 92,85 97,70 84,61 100,61" fill="#FCD116" />
        </>
      )}
      {flagId === 'nigeria' && (
        <>
          <Rect x="0" y="0" width="70" height="132" fill="#008751" />
          <Rect x="70" y="0" width="70" height="132" fill="#FFFFFF" />
          <Rect x="140" y="0" width="70" height="132" fill="#008751" />
        </>
      )}
      {flagId === 'ghana' && (
        <>
          <Rect x="0" y="0" width="210" height="44" fill="#CE1126" />
          <Rect x="0" y="44" width="210" height="44" fill="#FCD116" />
          <Rect x="0" y="88" width="210" height="44" fill="#006B3F" />
          <Polygon points="105,49 109,61 122,61 112,69 116,81 105,73 94,81 98,69 88,61 101,61" fill="#111827" />
        </>
      )}
      {flagId === 'france' && (
        <>
          <Rect x="0" y="0" width="70" height="132" fill="#0055A4" />
          <Rect x="70" y="0" width="70" height="132" fill="#FFFFFF" />
          <Rect x="140" y="0" width="70" height="132" fill="#EF4135" />
        </>
      )}
      {flagId === 'japan' && (
        <>
          <Rect x="0" y="0" width="210" height="132" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="2" />
          <Circle cx="105" cy="66" r="36" fill="#BC002D" />
        </>
      )}
    </Svg>
  );
}

export function WorldExplorerGame({ difficulty, onScoreChange, onComplete }: GameComponentProps) {
  const { colors, isDark } = useTheme();
  const rounds = useMemo(() => ROUNDS[difficulty], [difficulty]);
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);

  const cur = rounds[idx];

  const handleAnswer = (answerLabel: string, isCorrect: boolean) => {
    if (picked) return;
    setPicked(answerLabel);
    if (isCorrect) {
      playGameSound('correct');
      const nextScore = score + 125 + streak * 15;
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
    if (idx + 1 >= rounds.length) {
      onComplete({
        score,
        maxScore: rounds.length * 140,
        correctCount,
        totalCount: rounds.length,
        completed: true,
        summaryNote: `Explored ${correctCount}/${rounds.length} Africa & World geography challenges!`,
      });
    } else {
      setIdx((i) => i + 1);
      setPicked(null);
    }
  };

  const isCorrectNow = picked === cur.correct;

  return (
    <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
      <View style={styles.topRow}>
        <View style={[styles.badge, { backgroundColor: 'rgba(37,99,235,0.14)' }]}>
          <Text style={styles.badgeText}>{cur.badge}</Text>
        </View>
        <Text style={[styles.meta, { color: colors.textSecondary }]}>
          Stop {idx + 1} / {rounds.length}
        </Text>
      </View>

      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Text style={[styles.prompt, { color: colors.text }]}>{cur.prompt}</Text>

        {/* Interactive Africa SVG Map */}
        {cur.type === 'map' && (
          <View style={styles.mapWrap}>
            <Svg width="100%" height={270} viewBox="0 0 260 280">
              {/* Accurate stylized Africa landmass silhouette */}
              <Path
                d="M 76 22 L 122 18 L 160 28 L 194 34 L 206 64 L 222 102 L 244 114 L 234 146 L 210 176 L 196 218 L 172 258 L 146 264 L 132 232 L 124 186 L 116 150 L 96 138 L 62 134 L 38 108 L 36 74 L 58 40 Z"
                fill={isDark ? '#1E3A2F' : '#DCFCE7'}
                stroke="#15803D"
                strokeWidth="2.5"
              />
              {/* Madagascar */}
              <Path d="M 222 196 L 234 192 L 236 226 L 222 232 Z" fill={isDark ? '#1E3A2F' : '#DCFCE7'} stroke="#15803D" strokeWidth="2" />

              {AFRICA_PINS.map((pin) => {
                const isTarget = pin.id === cur.targetPinId;
                const isSelected = picked === pin.name;
                const pinFill = !picked
                  ? '#2563EB'
                  : isTarget
                    ? '#16A34A'
                    : isSelected
                      ? '#EF4444'
                      : '#94A3B8';
                return (
                  <React.Fragment key={pin.id}>
                    <Circle
                      cx={pin.x}
                      cy={pin.y}
                      r={13}
                      fill={pinFill}
                      stroke="#FFFFFF"
                      strokeWidth="2.5"
                      onPress={() => handleAnswer(pin.name, isTarget)}
                    />
                    <SvgText
                      x={pin.x}
                      y={pin.y + 4}
                      textAnchor="middle"
                      fontSize="9"
                      fontWeight="bold"
                      fill="#FFFFFF"
                      onPress={() => handleAnswer(pin.name, isTarget)}
                    >
                      {picked ? pin.name.slice(0, 3).toUpperCase() : '?'}
                    </SvgText>
                  </React.Fragment>
                );
              })}
            </Svg>
            <Text style={[styles.mapHint, { color: colors.textMuted }]}>
              Tap a blue location pin directly on the map of Africa
            </Text>
          </View>
        )}

        {/* Crisp SVG Flag */}
        {cur.type === 'flag' && cur.flagId && (
          <View style={styles.flagWrap}>
            <SvgFlag flagId={cur.flagId} />
          </View>
        )}
      </View>

      {/* Options for Flag / Capital / Landmark */}
      {cur.options && (
        <View style={styles.optGrid}>
          {cur.options.map((opt) => {
            const isRight = opt === cur.correct;
            const isPicked = picked === opt;
            return (
              <AnimatedPressable
                key={opt}
                onPress={() => handleAnswer(opt, isRight)}
                style={[
                  styles.optBtn,
                  {
                    backgroundColor: !picked
                      ? colors.surface
                      : isRight
                        ? 'rgba(22,163,74,0.18)'
                        : isPicked
                          ? 'rgba(239,68,68,0.16)'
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
                <Text style={[styles.optText, { color: colors.text }]}>{opt}</Text>
              </AnimatedPressable>
            );
          })}
        </View>
      )}

      {picked && (
        <View
          style={[
            styles.factCard,
            {
              backgroundColor: isCorrectNow
                ? isDark
                  ? 'rgba(22,163,74,0.15)'
                  : '#F0FDF4'
                : isDark
                  ? 'rgba(239,68,68,0.15)'
                  : '#FEF2F2',
              borderColor: isCorrectNow ? '#86EFAC' : '#FECACA',
            },
          ]}
        >
          <Text style={[styles.factTitle, { color: isCorrectNow ? '#16A34A' : '#DC2626' }]}>
            {isCorrectNow ? `Correct — ${cur.correct}!` : `You selected ${picked}. Correct: ${cur.correct}`}
          </Text>
          <Text style={[styles.factText, { color: colors.text }]}>{cur.fact}</Text>
          <AnimatedPressable
            onPress={handleNext}
            style={[styles.nextBtn, { backgroundColor: '#2563EB' }]}
          >
            <Text style={styles.nextBtnText}>
              {idx + 1 >= rounds.length ? 'Finish Expedition' : 'Next Destination'}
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
  badgeText: { fontSize: 11.5, fontWeight: '900', color: '#2563EB' },
  meta: { fontSize: 12.5, fontWeight: '800' },
  card: { borderRadius: 20, borderWidth: 1, padding: 14, gap: 10 },
  prompt: { fontSize: 15.5, fontWeight: '900', lineHeight: 22 },
  mapWrap: { alignItems: 'center', gap: 4 },
  mapHint: { fontSize: 11.5, fontWeight: '600' },
  flagWrap: { alignItems: 'center', paddingVertical: 8 },
  optGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 9 },
  optBtn: {
    width: '48.2%',
    paddingVertical: 14,
    borderRadius: 15,
    borderWidth: 1.5,
    alignItems: 'center',
  },
  optText: { fontSize: 14.5, fontWeight: '800' },
  factCard: { borderRadius: 18, borderWidth: 1, padding: 14, gap: 6 },
  factTitle: { fontSize: 15, fontWeight: '900' },
  factText: { fontSize: 13.5, lineHeight: 20, fontWeight: '600' },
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
