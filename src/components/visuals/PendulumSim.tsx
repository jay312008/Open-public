import React, { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Svg, { Circle, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/theme/ThemeContext';

export interface PendulumSimProps {
  initialLength?: number;
  initialGravity?: number;
  initialAngle?: number;
  title?: string;
  onReset?: () => void;
}

export function computePendulumMetrics(lengthM: number, gravity: number) {
  const period = 2 * Math.PI * Math.sqrt(Math.max(0.1, lengthM) / Math.max(0.5, gravity));
  const frequency = 1 / period;
  return { period, frequency };
}

export function PendulumSim({
  initialLength = 1.5,
  initialGravity = 9.81,
  initialAngle = 20,
  title = 'Simple Pendulum Lab',
  onReset,
}: PendulumSimProps) {
  const { colors } = useTheme();
  const [length, setLength] = useState(initialLength);
  const [gravity, setGravity] = useState(initialGravity);
  const [maxAngle, setMaxAngle] = useState(initialAngle);
  const [isPlaying, setIsPlaying] = useState(true);
  const [elapsed, setElapsed] = useState(0);
  const [showPredict, setShowPredict] = useState(false);
  const [prediction, setPrediction] = useState<'longer' | 'shorter' | 'same' | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastTsRef = useRef<number | null>(null);

  const metrics = useMemo(() => computePendulumMetrics(length, gravity), [length, gravity]);

  useEffect(() => {
    if (!isPlaying) {
      if (rafRef.current != null) cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
      lastTsRef.current = null;
      return;
    }
    const tick = (ts: number) => {
      if (lastTsRef.current == null) lastTsRef.current = ts;
      const dt = (ts - lastTsRef.current) / 1000;
      lastTsRef.current = ts;
      setElapsed((prev) => prev + dt);
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current != null) cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
      lastTsRef.current = null;
    };
  }, [isPlaying]);

  const omega = (2 * Math.PI) / metrics.period;
  const currentAngleDeg = maxAngle * Math.cos(omega * elapsed);
  const currentRad = (currentAngleDeg * Math.PI) / 180;

  const W = 320;
  const H = 180;
  const pivotX = W / 2;
  const pivotY = 22;
  const pxLen = 42 + (length / 3.0) * 86;
  const bobX = pivotX + pxLen * Math.sin(currentRad);
  const bobY = pivotY + pxLen * Math.cos(currentRad);

  const arcLeftX = pivotX + pxLen * Math.sin((-maxAngle * Math.PI) / 180);
  const arcLeftY = pivotY + pxLen * Math.cos((-maxAngle * Math.PI) / 180);
  const arcRightX = pivotX + pxLen * Math.sin((maxAngle * Math.PI) / 180);
  const arcRightY = pivotY + pxLen * Math.cos((maxAngle * Math.PI) / 180);
  const sweepPath = `M ${arcLeftX.toFixed(1)} ${arcLeftY.toFixed(1)} Q ${pivotX} ${(pivotY + pxLen + 8).toFixed(1)} ${arcRightX.toFixed(1)} ${arcRightY.toFixed(1)}`;

  const handleReset = () => {
    setLength(initialLength);
    setGravity(initialGravity);
    setMaxAngle(initialAngle);
    setElapsed(0);
    setIsPlaying(true);
    setPrediction(null);
    onReset?.();
  };

  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <Ionicons name="stopwatch-outline" size={18} color={colors.coral} />
          <Text style={[styles.title, { color: colors.text }]}>{title}</Text>
        </View>
        <TouchableOpacity onPress={() => setShowPredict((v) => !v)} hitSlop={8}>
          <Text style={[styles.badge, { color: colors.coral }]}>
            {showPredict ? 'Hide Predict' : 'Predict'}
          </Text>
        </TouchableOpacity>
      </View>

      <Svg width="100%" height={H} viewBox={`0 0 ${W} ${H}`}>
        <Rect x={12} y={8} width={W - 24} height={H - 16} rx={10} fill={colors.background} />
        <Line x1={pivotX - 48} y1={pivotY} x2={pivotX + 48} y2={pivotY} stroke={colors.textMuted} strokeWidth={3} />
        <Line
          x1={pivotX}
          y1={pivotY}
          x2={pivotX}
          y2={pivotY + pxLen + 14}
          stroke={colors.border}
          strokeWidth={1.2}
          strokeDasharray="4,4"
        />
        <Path d={sweepPath} fill="none" stroke={colors.coral} strokeWidth={1.5} strokeDasharray="3,3" />
        <Line x1={pivotX} y1={pivotY} x2={bobX} y2={bobY} stroke={colors.text} strokeWidth={2} />
        <Circle cx={pivotX} cy={pivotY} r={4} fill={colors.textMuted} />
        <Circle cx={bobX} cy={bobY} r={11} fill={colors.coral} />
        <SvgText x={22} y={H - 16} fontSize={10} fill={colors.textMuted}>
          T = 2pi * sqrt(L / g)
        </SvgText>
        <SvgText x={W - 22} y={H - 16} fontSize={10} fill={colors.textMuted} textAnchor="end">
          theta = {currentAngleDeg.toFixed(1)} deg
        </SvgText>
      </Svg>

      <View style={[styles.metricsRow, { borderColor: colors.border }]}>
        <View style={styles.metricCell}>
          <Text style={[styles.metricLabel, { color: colors.textMuted }]}>Period (T)</Text>
          <Text style={[styles.metricVal, { color: colors.text }]}>{metrics.period.toFixed(2)} s</Text>
        </View>
        <View style={styles.metricCell}>
          <Text style={[styles.metricLabel, { color: colors.textMuted }]}>Freq (f)</Text>
          <Text style={[styles.metricVal, { color: colors.text }]}>{metrics.frequency.toFixed(2)} Hz</Text>
        </View>
        <View style={styles.metricCell}>
          <Text style={[styles.metricLabel, { color: colors.textMuted }]}>Gravity (g)</Text>
          <Text style={[styles.metricVal, { color: colors.text }]}>{gravity.toFixed(2)} m/s²</Text>
        </View>
      </View>

      {showPredict && (
        <View style={[styles.predictBox, { backgroundColor: colors.background, borderColor: colors.border }]}>
          <Text style={[styles.predictText, { color: colors.text }]}>
            If you double the pendulum length L, what happens to the period T?
          </Text>
          <View style={styles.predictActions}>
            {(['longer', 'shorter', 'same'] as const).map((opt) => (
              <TouchableOpacity
                key={opt}
                onPress={() => setPrediction(opt)}
                style={[
                  styles.predictBtn,
                  {
                    borderColor: prediction === opt ? colors.coral : colors.border,
                    backgroundColor: prediction === opt ? `${colors.coral}20` : 'transparent',
                  },
                ]}
              >
                <Text style={{ color: colors.text, fontSize: 12, fontWeight: '600' }}>
                  {opt === 'longer' ? 'Longer T' : opt === 'shorter' ? 'Shorter T' : 'Same T'}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
          {prediction && (
            <Text style={[styles.predictFeedback, { color: colors.textMuted }]}>
              {prediction === 'longer'
                ? 'Correct! Since T is proportional to sqrt(L), increasing L increases the period T.'
                : 'Try increasing L above! Because T = 2pi*sqrt(L/g), a longer string swings more slowly (larger T).'}
            </Text>
          )}
        </View>
      )}

      <View style={styles.controlRow}>
        <Text style={[styles.controlLabel, { color: colors.textSecondary }]}>Length (L)</Text>
        <View style={styles.controlBtns}>
          <TouchableOpacity
            onPress={() => setLength((v) => Math.max(0.5, Number((v - 0.25).toFixed(2))))}
            style={[styles.stepBtn, { borderColor: colors.border }]}
          >
            <Text style={[styles.stepText, { color: colors.text }]}>-</Text>
          </TouchableOpacity>
          <Text style={[styles.controlVal, { color: colors.text }]}>{length.toFixed(2)} m</Text>
          <TouchableOpacity
            onPress={() => setLength((v) => Math.min(3.0, Number((v + 0.25).toFixed(2))))}
            style={[styles.stepBtn, { borderColor: colors.border }]}
          >
            <Text style={[styles.stepText, { color: colors.text }]}>+</Text>
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.controlRow}>
        <Text style={[styles.controlLabel, { color: colors.textSecondary }]}>Release Angle</Text>
        <View style={styles.controlBtns}>
          <TouchableOpacity
            onPress={() => setMaxAngle((v) => Math.max(5, v - 5))}
            style={[styles.stepBtn, { borderColor: colors.border }]}
          >
            <Text style={[styles.stepText, { color: colors.text }]}>-</Text>
          </TouchableOpacity>
          <Text style={[styles.controlVal, { color: colors.text }]}>{maxAngle}°</Text>
          <TouchableOpacity
            onPress={() => setMaxAngle((v) => Math.min(35, v + 5))}
            style={[styles.stepBtn, { borderColor: colors.border }]}
          >
            <Text style={[styles.stepText, { color: colors.text }]}>+</Text>
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.gravityRow}>
        {[
          { label: 'Moon (1.62)', g: 1.62 },
          { label: 'Earth (9.81)', g: 9.81 },
          { label: 'Jupiter (24.8)', g: 24.8 },
        ].map((preset) => {
          const active = Math.abs(gravity - preset.g) < 0.05;
          return (
            <TouchableOpacity
              key={preset.label}
              onPress={() => setGravity(preset.g)}
              style={[
                styles.presetBtn,
                {
                  borderColor: active ? colors.coral : colors.border,
                  backgroundColor: active ? `${colors.coral}18` : 'transparent',
                },
              ]}
            >
              <Text style={{ color: active ? colors.coral : colors.textSecondary, fontSize: 11, fontWeight: '700' }}>
                {preset.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <View style={styles.actions}>
        <TouchableOpacity
          onPress={() => setIsPlaying((p) => !p)}
          style={[styles.launchBtn, { backgroundColor: colors.coral }]}
        >
          <Ionicons name={isPlaying ? 'pause' : 'play'} size={16} color="#FFFFFF" />
          <Text style={styles.launchText}>{isPlaying ? 'Pause' : 'Swing'}</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={handleReset} style={[styles.resetBtn, { borderColor: colors.border }]}>
          <Ionicons name="refresh" size={16} color={colors.text} />
          <Text style={[styles.resetText, { color: colors.text }]}>Reset</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 16, padding: 14, gap: 10 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { fontSize: 15, fontWeight: '700' },
  badge: { fontSize: 12, fontWeight: '700' },
  metricsRow: { flexDirection: 'row', borderTopWidth: 1, borderBottomWidth: 1, paddingVertical: 8 },
  metricCell: { flex: 1, alignItems: 'center' },
  metricLabel: { fontSize: 11 },
  metricVal: { fontSize: 13, fontWeight: '700' },
  predictBox: { borderWidth: 1, borderRadius: 10, padding: 10, gap: 8 },
  predictText: { fontSize: 12, fontWeight: '600' },
  predictActions: { flexDirection: 'row', gap: 8 },
  predictBtn: { flex: 1, borderWidth: 1, borderRadius: 8, paddingVertical: 6, alignItems: 'center' },
  predictFeedback: { fontSize: 11, lineHeight: 16 },
  controlRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  controlLabel: { fontSize: 13, fontWeight: '600' },
  controlBtns: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  stepBtn: { width: 30, height: 30, borderRadius: 8, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  stepText: { fontSize: 16, fontWeight: '700' },
  controlVal: { minWidth: 64, textAlign: 'center', fontSize: 13, fontWeight: '700' },
  gravityRow: { flexDirection: 'row', gap: 8 },
  presetBtn: { flex: 1, borderWidth: 1, borderRadius: 8, paddingVertical: 6, alignItems: 'center' },
  actions: { flexDirection: 'row', gap: 10, marginTop: 4 },
  launchBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderRadius: 10, paddingVertical: 10 },
  launchText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  resetBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderWidth: 1, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 10 },
  resetText: { fontSize: 14, fontWeight: '600' },
});
