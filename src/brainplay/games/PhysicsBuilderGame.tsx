import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/theme/ThemeContext';
import { GameComponentProps } from '../types';
import { ProjectileMotionSim, computeProjectileMetrics } from '@/components/visuals/ProjectileMotionSim';
import { PendulumSim } from '@/components/visuals/PendulumSim';

type PhysicsMode = 'projectile' | 'pendulum' | 'challenge';

const TARGETS = [24, 36, 48, 32, 55];

export function PhysicsBuilderGame({
  onScoreChange,
  onComplete,
}: GameComponentProps) {
  const { colors } = useTheme();
  const [mode, setMode] = useState<PhysicsMode>('projectile');
  const [round, setRound] = useState(0);
  const [score, setScore] = useState(0);
  const [angle, setAngle] = useState(40);
  const [velocity, setVelocity] = useState(18);
  const [feedback, setFeedback] = useState<string | null>(null);

  const targetDist = TARGETS[round % TARGETS.length];
  const challengeMetrics = useMemo(
    () => computeProjectileMetrics(angle, velocity, 0),
    [angle, velocity]
  );

  const handleFireChallenge = () => {
    const diff = Math.abs(challengeMetrics.range - targetDist);
    const hit = diff <= 3.5;
    const pts = hit ? 25 : diff <= 7 ? 10 : 0;
    const nextScore = score + pts;
    setScore(nextScore);
    onScoreChange(nextScore);

    if (hit) {
      setFeedback(
        `Direct hit! Range was ${challengeMetrics.range.toFixed(1)} m (Target: ${targetDist} m). +${pts} pts!`
      );
      if (round + 1 >= TARGETS.length) {
        onComplete({
          score: nextScore,
          maxScore: TARGETS.length * 25,
          correctCount: TARGETS.length,
          totalCount: TARGETS.length,
          completed: true,
          summaryNote: 'Completed all Physics Builder Target Range challenges!',
        });
      } else {
        setRound((r) => r + 1);
      }
    } else {
      const hint = challengeMetrics.range < targetDist ? 'undershot' : 'overshot';
      setFeedback(
        `You ${hint} at ${challengeMetrics.range.toFixed(1)} m (Target: ${targetDist} m). Adjust angle or velocity and fire again!`
      );
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
      {/* Mode Switcher */}
      <View style={styles.tabRow}>
        {[
          { id: 'projectile' as const, label: 'Projectile Lab', icon: 'rocket-outline' as const },
          { id: 'pendulum' as const, label: 'Pendulum Lab', icon: 'stopwatch-outline' as const },
          { id: 'challenge' as const, label: 'Target Challenge', icon: 'locate-outline' as const },
        ].map((tab) => {
          const active = mode === tab.id;
          return (
            <TouchableOpacity
              key={tab.id}
              onPress={() => setMode(tab.id)}
              style={[
                styles.tabBtn,
                {
                  backgroundColor: active ? colors.coral : colors.surface,
                  borderColor: active ? colors.coral : colors.border,
                },
              ]}
            >
              <Ionicons name={tab.icon} size={15} color={active ? '#FFFFFF' : colors.text} />
              <Text style={[styles.tabText, { color: active ? '#FFFFFF' : colors.text }]}>
                {tab.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {mode === 'projectile' && <ProjectileMotionSim title="Projectile Launcher Sandbox" />}

      {mode === 'pendulum' && <PendulumSim title="Pendulum & Gravity Sandbox" />}

      {mode === 'challenge' && (
        <View style={[styles.challengeCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={styles.challengeHeader}>
            <Text style={[styles.challengeTitle, { color: colors.text }]}>
              Target #{round + 1}: Land at {targetDist} m
            </Text>
            <Text style={[styles.challengeScore, { color: colors.coral }]}>Score: {score}</Text>
          </View>
          <Text style={[styles.challengeHint, { color: colors.textSecondary }]}>
            Use R = v² sin(2θ) / g (with g = 9.81 m/s²). Aim within ±3.5 m of {targetDist} m!
          </Text>

          <View style={[styles.readoutBox, { backgroundColor: colors.background, borderColor: colors.border }]}>
            <Text style={[styles.readoutText, { color: colors.text }]}>
              Predicted Range: {challengeMetrics.range.toFixed(1)} m  ·  Max H: {challengeMetrics.maxHeight.toFixed(1)} m
            </Text>
          </View>

          <View style={styles.ctrlRow}>
            <Text style={[styles.ctrlLabel, { color: colors.text }]}>Angle: {angle}°</Text>
            <View style={styles.ctrlBtns}>
              <TouchableOpacity
                onPress={() => setAngle((a) => Math.max(10, a - 5))}
                style={[styles.stepBtn, { borderColor: colors.border }]}
              >
                <Text style={{ color: colors.text, fontWeight: '700' }}>-5°</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setAngle((a) => Math.min(80, a + 5))}
                style={[styles.stepBtn, { borderColor: colors.border }]}
              >
                <Text style={{ color: colors.text, fontWeight: '700' }}>+5°</Text>
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.ctrlRow}>
            <Text style={[styles.ctrlLabel, { color: colors.text }]}>Velocity: {velocity} m/s</Text>
            <View style={styles.ctrlBtns}>
              <TouchableOpacity
                onPress={() => setVelocity((v) => Math.max(8, v - 2))}
                style={[styles.stepBtn, { borderColor: colors.border }]}
              >
                <Text style={{ color: colors.text, fontWeight: '700' }}>-2</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setVelocity((v) => Math.min(34, v + 2))}
                style={[styles.stepBtn, { borderColor: colors.border }]}
              >
                <Text style={{ color: colors.text, fontWeight: '700' }}>+2</Text>
              </TouchableOpacity>
            </View>
          </View>

          {feedback && (
            <View style={[styles.feedbackBox, { backgroundColor: colors.surfaceCoralSoft }]}>
              <Text style={[styles.feedbackText, { color: colors.text }]}>{feedback}</Text>
            </View>
          )}

          <TouchableOpacity
            onPress={handleFireChallenge}
            style={[styles.fireBtn, { backgroundColor: colors.coral }]}
          >
            <Ionicons name="rocket" size={16} color="#FFFFFF" />
            <Text style={styles.fireText}>Fire &amp; Check Target</Text>
          </TouchableOpacity>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 14, gap: 12, paddingBottom: 32 },
  tabRow: { flexDirection: 'row', gap: 8 },
  tabBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    borderWidth: 1,
    borderRadius: 10,
    paddingVertical: 9,
    paddingHorizontal: 6,
  },
  tabText: { fontSize: 12, fontWeight: '700' },
  challengeCard: { borderWidth: 1, borderRadius: 16, padding: 14, gap: 12 },
  challengeHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  challengeTitle: { fontSize: 16, fontWeight: '800' },
  challengeScore: { fontSize: 14, fontWeight: '800' },
  challengeHint: { fontSize: 12, lineHeight: 18 },
  readoutBox: { borderWidth: 1, borderRadius: 10, padding: 10, alignItems: 'center' },
  readoutText: { fontSize: 13, fontWeight: '700' },
  ctrlRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  ctrlLabel: { fontSize: 14, fontWeight: '700' },
  ctrlBtns: { flexDirection: 'row', gap: 8 },
  stepBtn: { borderWidth: 1, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 6 },
  feedbackBox: { borderRadius: 10, padding: 10 },
  feedbackText: { fontSize: 12, fontWeight: '600', lineHeight: 17 },
  fireBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 12,
    paddingVertical: 12,
  },
  fireText: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },
});
