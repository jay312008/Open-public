import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Ellipse, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import { useTheme } from '@/theme/ThemeContext';
import { GameComponentProps } from '../types';
import { playGameSound } from '../GameAudioService';

type StationId = 'circuit' | 'cell' | 'cylinder' | 'apparatus';

export function ScienceLabGame({ onScoreChange, onComplete }: GameComponentProps) {
  const { colors, isDark } = useTheme();
  const [stationIdx, setStationIdx] = useState(0);
  const stations: StationId[] = ['circuit', 'cell', 'cylinder', 'apparatus'];
  const station = stations[stationIdx];

  // Station 1: Interactive Circuit state
  const [batteryInserted, setBatteryInserted] = useState(true);
  const [switchClosed, setSwitchClosed] = useState(false);
  const [wireConnected, setWireConnected] = useState(false);

  // Station 2: Interactive Cell tap state
  const [tappedOrganelle, setTappedOrganelle] = useState<string | null>(null);

  // Station 3: Measuring Cylinder reading
  const [cylinderChoice, setCylinderChoice] = useState<string | null>(null);

  // Station 4: Apparatus match
  const [apparatusChoice, setApparatusChoice] = useState<string | null>(null);

  const [stationSolved, setStationSolved] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);

  const circuitComplete = batteryInserted && switchClosed && wireConnected;

  const markSolved = (pts: number, msg: string) => {
    if (stationSolved) return;
    playGameSound('correct');
    const nextScore = score + pts;
    setScore(nextScore);
    setCorrectCount((c) => c + 1);
    setStationSolved(true);
    setFeedback(msg);
    onScoreChange(nextScore, correctCount + 1);
  };

  const handleTestCircuit = () => {
    playGameSound('lab_effect');
    if (circuitComplete) {
      markSolved(
        130,
        'Circuit Closed! Current flows continuously from the battery through the closed switch and unbroken wire to light the bulb.'
      );
    } else {
      playGameSound('incorrect');
      const missing: string[] = [];
      if (!batteryInserted) missing.push('insert the battery');
      if (!wireConnected) missing.push('reconnect the broken bottom wire');
      if (!switchClosed) missing.push('close the switch');
      setFeedback(`Bulb stays OFF — open circuit! You still need to ${missing.join(' and ')}.`);
    }
  };

  const handleOrganelleTap = (name: string) => {
    if (stationSolved) return;
    setTappedOrganelle(name);
    if (name === 'Chloroplast') {
      markSolved(
        130,
        'Spot on! Chloroplasts contain green chlorophyll that traps sunlight for photosynthesis in plant cells.'
      );
    } else {
      playGameSound('incorrect');
      const info: Record<string, string> = {
        Nucleus: 'That is the Nucleus (controls cell activities & stores DNA). Look for the green oval organelle!',
        Vacuole: 'That is the Large Central Vacuole (stores cell sap). Look for the green photosynthesis organelle!',
        Mitochondria: 'That is the Mitochondria (releases energy via respiration). Look for the green organelle!',
      };
      setFeedback(info[name] ?? 'Try tapping the green organelle responsible for photosynthesis.');
    }
  };

  const handleCylinderPick = (val: string) => {
    if (stationSolved) return;
    setCylinderChoice(val);
    if (val === '36 mL') {
      markSolved(
        130,
        'Accurate reading! Always read the bottom of the curved water meniscus at eye level — it rests right at 36 mL.'
      );
    } else {
      playGameSound('incorrect');
      setFeedback('Look closely at the BOTTOM of the curved meniscus between 30 mL and 40 mL (each tick = 2 mL).');
    }
  };

  const handleApparatusPick = (val: string) => {
    if (stationSolved) return;
    setApparatusChoice(val);
    if (val === 'Burette') {
      markSolved(
        130,
        'Correct! A Burette has a precision stopcock tap and fine graduations (0.05 cm³) ideal for acid-base titrations.'
      );
    } else {
      playGameSound('incorrect');
      setFeedback('Not quite — think of the tall graduated glass tube with a tap at the bottom used in titrations.');
    }
  };

  const handleNextStation = () => {
    if (stationIdx + 1 >= stations.length) {
      onComplete({
        score,
        maxScore: 520,
        correctCount,
        totalCount: stations.length,
        completed: true,
        summaryNote: 'Completed all 4 Science Lab stations: Electricity, Microscope, Meniscus Reading & Apparatus!',
      });
    } else {
      setStationIdx((i) => i + 1);
      setStationSolved(false);
      setFeedback(null);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
      <View style={styles.topRow}>
        <View style={[styles.badge, { backgroundColor: 'rgba(13,148,136,0.15)' }]}>
          <Text style={styles.badgeText}>
            Station {stationIdx + 1} of {stations.length}
          </Text>
        </View>
        <Text style={[styles.stationName, { color: colors.textSecondary }]}>
          {station === 'circuit'
            ? 'Electricity Lab'
            : station === 'cell'
              ? 'Microscope Lab'
              : station === 'cylinder'
                ? 'Measurement Lab'
                : 'Lab Apparatus'}
        </Text>
      </View>

      {/* STATION 1: INTERACTIVE CIRCUIT */}
      {station === 'circuit' && (
        <View style={[styles.labCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.title, { color: colors.text }]}>
            Complete the Electric Circuit to Light the Bulb
          </Text>
          <Svg width="100%" height={180} viewBox="0 0 320 180">
            {/* Top wire */}
            <Line x1="60" y1="45" x2="145" y2="45" stroke="#0D9488" strokeWidth="4" />
            <Line x1="175" y1="45" x2="260" y2="45" stroke="#0D9488" strokeWidth="4" />
            {/* Left & Right vertical wires */}
            <Line x1="60" y1="45" x2="60" y2="140" stroke="#0D9488" strokeWidth="4" />
            <Line x1="260" y1="45" x2="260" y2="140" stroke="#0D9488" strokeWidth="4" />
            {/* Bottom wire (connectable gap) */}
            <Line x1="60" y1="140" x2="135" y2="140" stroke="#0D9488" strokeWidth="4" />
            <Line x1="185" y1="140" x2="260" y2="140" stroke="#0D9488" strokeWidth="4" />
            {wireConnected ? (
              <Line x1="135" y1="140" x2="185" y2="140" stroke="#16A34A" strokeWidth="5" />
            ) : (
              <SvgText x="160" y="160" textAnchor="middle" fontSize="11" fill="#EF4444" fontWeight="bold">
                Broken Wire Gap
              </SvgText>
            )}
            {/* Battery on left */}
            <Rect
              x="40"
              y="72"
              width="40"
              height="44"
              rx="6"
              fill={batteryInserted ? '#F59E0B' : '#94A3B8'}
              stroke="#B45309"
              strokeWidth="2"
            />
            <SvgText x="60" y="98" textAnchor="middle" fontSize="11" fontWeight="bold" fill="#FFFFFF">
              {batteryInserted ? '1.5V' : 'OFF'}
            </SvgText>
            {/* Switch on top */}
            <Circle cx="145" cy="45" r="5" fill="#0D9488" />
            <Circle cx="175" cy="45" r="5" fill="#0D9488" />
            <Line
              x1="145"
              y1="45"
              x2={switchClosed ? '175' : '170'}
              y2={switchClosed ? '45' : '24'}
              stroke="#EA580C"
              strokeWidth="4"
              strokeLinecap="round"
            />
            {/* Bulb on right */}
            {circuitComplete && <Circle cx="260" cy="92" r="32" fill="rgba(250,204,21,0.34)" />}
            <Circle
              cx="260"
              cy="92"
              r="20"
              fill={circuitComplete ? '#FACC15' : isDark ? '#334155' : '#E2E8F0'}
              stroke={circuitComplete ? '#CA8A04' : '#64748B'}
              strokeWidth="2.5"
            />
            <SvgText x="260" y="96" textAnchor="middle" fontSize="10" fontWeight="bold" fill="#1E293B">
              {circuitComplete ? 'ON' : 'OFF'}
            </SvgText>
          </Svg>

          <View style={styles.toggleRow}>
            <AnimatedPressable
              onPress={() => {
                playGameSound('tap');
                setSwitchClosed((v) => !v);
              }}
              style={[
                styles.toggleChip,
                { backgroundColor: switchClosed ? '#0D9488' : colors.surfaceMuted },
              ]}
            >
              <Text style={[styles.toggleText, { color: switchClosed ? '#FFFFFF' : colors.text }]}>
                Switch: {switchClosed ? 'Closed' : 'Open'}
              </Text>
            </AnimatedPressable>
            <AnimatedPressable
              onPress={() => {
                playGameSound('tap');
                setWireConnected((v) => !v);
              }}
              style={[
                styles.toggleChip,
                { backgroundColor: wireConnected ? '#16A34A' : colors.surfaceMuted },
              ]}
            >
              <Text style={[styles.toggleText, { color: wireConnected ? '#FFFFFF' : colors.text }]}>
                Wire: {wireConnected ? 'Connected' : 'Broken'}
              </Text>
            </AnimatedPressable>
            <AnimatedPressable
              onPress={() => {
                playGameSound('tap');
                setBatteryInserted((v) => !v);
              }}
              style={[
                styles.toggleChip,
                { backgroundColor: batteryInserted ? '#F59E0B' : colors.surfaceMuted },
              ]}
            >
              <Text style={[styles.toggleText, { color: batteryInserted ? '#FFFFFF' : colors.text }]}>
                Cell: {batteryInserted ? 'In' : 'Out'}
              </Text>
            </AnimatedPressable>
          </View>

          {!stationSolved && (
            <AnimatedPressable
              onPress={handleTestCircuit}
              style={[styles.actionBtn, { backgroundColor: '#0D9488' }]}
            >
              <Ionicons name="flash-outline" size={17} color="#FFFFFF" />
              <Text style={styles.actionBtnText}>Test Circuit</Text>
            </AnimatedPressable>
          )}
        </View>
      )}

      {/* STATION 2: INTERACTIVE PLANT CELL */}
      {station === 'cell' && (
        <View style={[styles.labCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.title, { color: colors.text }]}>
            Tap the organelle where photosynthesis happens:
          </Text>
          <Svg width="100%" height={185} viewBox="0 0 320 185">
            {/* Cell Wall & Membrane */}
            <Rect x="24" y="16" width="272" height="152" rx="28" fill={isDark ? '#142B24' : '#ECFDF5'} stroke="#15803D" strokeWidth="6" />
            {/* Large Vacuole */}
            <Ellipse cx="178" cy="96" rx="64" ry="42" fill="#BAE6FD" stroke="#0284C7" strokeWidth="2.5" />
            <SvgText x="178" y="100" textAnchor="middle" fontSize="11" fontWeight="bold" fill="#0369A1">Vacuole</SvgText>
            {/* Nucleus */}
            <Circle cx="86" cy="70" r="24" fill="#DDD6FE" stroke="#7C3AED" strokeWidth="2.5" />
            <SvgText x="86" y="74" textAnchor="middle" fontSize="10.5" fontWeight="bold" fill="#5B21B6">Nucleus</SvgText>
            {/* Chloroplast */}
            <Ellipse cx="88" cy="130" rx="26" ry="13" fill="#4ADE80" stroke="#15803D" strokeWidth="2.5" />
            <SvgText x="88" y="134" textAnchor="middle" fontSize="9.5" fontWeight="bold" fill="#052E16">Green Oval</SvgText>
            {/* Mitochondria */}
            <Ellipse cx="242" cy="48" rx="22" ry="11" fill="#FDBA74" stroke="#C2410C" strokeWidth="2" />
          </Svg>

          <View style={styles.optRow}>
            {['Nucleus', 'Vacuole', 'Chloroplast', 'Mitochondria'].map((org) => (
              <AnimatedPressable
                key={org}
                onPress={() => handleOrganelleTap(org)}
                style={[
                  styles.optChip,
                  {
                    backgroundColor:
                      tappedOrganelle === org
                        ? org === 'Chloroplast'
                          ? 'rgba(22,163,74,0.18)'
                          : 'rgba(239,68,68,0.15)'
                        : colors.surfaceMuted,
                    borderColor:
                      tappedOrganelle === org
                        ? org === 'Chloroplast'
                          ? '#16A34A'
                          : '#EF4444'
                        : colors.border,
                  },
                ]}
              >
                <Text style={[styles.optChipText, { color: colors.text }]}>{org}</Text>
              </AnimatedPressable>
            ))}
          </View>
        </View>
      )}

      {/* STATION 3: GRADUATED CYLINDER MENISCUS READING */}
      {station === 'cylinder' && (
        <View style={[styles.labCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.title, { color: colors.text }]}>
            Read the exact liquid volume at the bottom of the meniscus:
          </Text>
          <Svg width="100%" height={185} viewBox="0 0 300 185">
            {/* Glass Cylinder */}
            <Rect x="115" y="15" width="70" height="155" rx="6" fill={isDark ? '#1E293B' : '#F8FAFC'} stroke="#64748B" strokeWidth="3" />
            {/* Liquid fill up to 36 mL (y=74 is 36 mL) */}
            <Path d="M 117 70 Q 150 82 183 70 L 183 168 L 117 168 Z" fill="rgba(14,165,233,0.42)" />
            {/* Scale lines: 40 at y=50, 30 at y=110 (6px per mL -> 36 mL = y=74) */}
            {[40, 38, 36, 34, 32, 30, 28, 26].map((ml, i) => {
              const y = 50 + i * 12;
              const major = ml % 10 === 0;
              return (
                <React.Fragment key={ml}>
                  <Line x1="115" y1={y} x2={major ? 142 : 132} y2={y} stroke={isDark ? '#CBD5E1' : '#334155'} strokeWidth={major ? 2.5 : 1.5} />
                  {major && (
                    <SvgText x="92" y={y + 4} fontSize="12" fontWeight="bold" fill={isDark ? '#E2E8F0' : '#1E293B'}>
                      {ml} mL
                    </SvgText>
                  )}
                </React.Fragment>
              );
            })}
            {/* Eye level dashed guide at 36 mL (y=74) */}
            <Line x1="186" y1="74" x2="232" y2="74" stroke="#0D9488" strokeWidth="2" strokeDasharray="4,3" />
            <SvgText x="236" y="78" fontSize="11" fontWeight="bold" fill="#0D9488">Eye level</SvgText>
          </Svg>

          <View style={styles.optRow}>
            {['34 mL', '36 mL', '38 mL', '35 mL'].map((val) => (
              <AnimatedPressable
                key={val}
                onPress={() => handleCylinderPick(val)}
                style={[
                  styles.optChip,
                  {
                    backgroundColor:
                      cylinderChoice === val
                        ? val === '36 mL'
                          ? 'rgba(22,163,74,0.18)'
                          : 'rgba(239,68,68,0.15)'
                        : colors.surfaceMuted,
                    borderColor:
                      cylinderChoice === val
                        ? val === '36 mL'
                          ? '#16A34A'
                          : '#EF4444'
                        : colors.border,
                  },
                ]}
              >
                <Text style={[styles.optChipText, { color: colors.text }]}>{val}</Text>
              </AnimatedPressable>
            ))}
          </View>
        </View>
      )}

      {/* STATION 4: LAB APPARATUS SELECTION */}
      {station === 'apparatus' && (
        <View style={[styles.labCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.title, { color: colors.text }]}>
            Mission: Deliver an exact, variable volume of acid drop-by-drop during a titration. Which apparatus do you choose?
          </Text>
          <View style={styles.optRow}>
            {['Beaker', 'Burette', 'Test Tube', 'Evaporating Dish'].map((item) => (
              <AnimatedPressable
                key={item}
                onPress={() => handleApparatusPick(item)}
                style={[
                  styles.optChip,
                  {
                    backgroundColor:
                      apparatusChoice === item
                        ? item === 'Burette'
                          ? 'rgba(22,163,74,0.18)'
                          : 'rgba(239,68,68,0.15)'
                        : colors.surfaceMuted,
                    borderColor:
                      apparatusChoice === item
                        ? item === 'Burette'
                          ? '#16A34A'
                          : '#EF4444'
                        : colors.border,
                  },
                ]}
              >
                <Text style={[styles.optChipText, { color: colors.text }]}>{item}</Text>
              </AnimatedPressable>
            ))}
          </View>
        </View>
      )}

      {/* Feedback & Next Station */}
      {feedback && (
        <View
          style={[
            styles.feedbackBox,
            {
              backgroundColor: stationSolved
                ? isDark
                  ? 'rgba(22,163,74,0.15)'
                  : '#F0FDF4'
                : isDark
                  ? 'rgba(245,158,11,0.15)'
                  : '#FFFBEB',
              borderColor: stationSolved ? '#86EFAC' : '#FCD34D',
            },
          ]}
        >
          <Text style={[styles.feedbackText, { color: colors.text }]}>{feedback}</Text>
          {stationSolved && (
            <AnimatedPressable
              onPress={handleNextStation}
              style={[styles.actionBtn, { backgroundColor: '#0D9488', marginTop: 6 }]}
            >
              <Text style={styles.actionBtnText}>
                {stationIdx + 1 >= stations.length ? 'Finish Science Lab' : 'Next Lab Station'}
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
  badge: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 99 },
  badgeText: { fontSize: 11.5, fontWeight: '900', color: '#0D9488' },
  stationName: { fontSize: 12.5, fontWeight: '800' },
  labCard: { borderRadius: 20, borderWidth: 1, padding: 14, gap: 12 },
  title: { fontSize: 15.5, fontWeight: '900', lineHeight: 22 },
  toggleRow: { flexDirection: 'row', gap: 7, flexWrap: 'wrap' },
  toggleChip: { flex: 1, minWidth: 94, paddingVertical: 10, borderRadius: 12, alignItems: 'center' },
  toggleText: { fontSize: 12, fontWeight: '800' },
  optRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 9 },
  optChip: {
    width: '48.2%',
    paddingVertical: 13,
    borderRadius: 14,
    borderWidth: 1.5,
    alignItems: 'center',
  },
  optChipText: { fontSize: 14, fontWeight: '800' },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingVertical: 13,
    borderRadius: 14,
  },
  actionBtnText: { color: '#FFFFFF', fontSize: 14.5, fontWeight: '900' },
  feedbackBox: { borderRadius: 18, borderWidth: 1, padding: 14, gap: 6 },
  feedbackText: { fontSize: 13.5, lineHeight: 20, fontWeight: '600' },
});
