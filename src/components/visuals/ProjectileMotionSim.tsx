import React, { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Svg, { Circle, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/theme/ThemeContext';

const G = 9.81; // m/s^2

export interface ProjectileMotionSimProps {
  initialAngle?: number;
  initialVelocity?: number;
  initialHeight?: number;
  title?: string;
  onReset?: () => void;
}

export function computeProjectileMetrics(angleDeg: number, velocity: number, height: number) {
  const rad = (angleDeg * Math.PI) / 180;
  const vx = velocity * Math.cos(rad);
  const vy = velocity * Math.sin(rad);
  const disc = vy * vy + 2 * G * height;
  const flightTime = (vy + Math.sqrt(Math.max(0, disc))) / G;
  const maxHeight = height + (vy * vy) / (2 * G);
  const range = vx * flightTime;
  return { vx, vy, flightTime, maxHeight, range };
}

export function ProjectileMotionSim({
  initialAngle = 45,
  initialVelocity = 20,
  initialHeight = 0,
  title = 'Projectile Motion Lab',
  onReset,
}: ProjectileMotionSimProps) {
  const { colors } = useTheme();
  const [angle, setAngle] = useState(initialAngle);
  const [velocity, setVelocity] = useState(initialVelocity);
  const [height, setHeight] = useState(initialHeight);
  const [animTime, setAnimTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [showPredict, setShowPredict] = useState(false);
  const [prediction, setPrediction] = useState<'higher' | 'lower' | 'same' | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastTsRef = useRef<number | null>(null);

  const metrics = useMemo(
    () => computeProjectileMetrics(angle, velocity, height),
    [angle, velocity, height]
  );

  // Stop animation when parameters change
  useEffect(() => {
    setIsPlaying(false);
    setAnimTime(0);
    if (rafRef.current != null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    lastTsRef.current = null;
  }, [angle, velocity, height]);

  // Frame-accurate animation loop (zero AI calls)
  useEffect(() => {
    if (!isPlaying) return;
    const tick = (ts: number) => {
      if (lastTsRef.current == null) lastTsRef.current = ts;
      const dt = (ts - lastTsRef.current) / 1000;
      lastTsRef.current = ts;
      setAnimTime((prev) => {
        const next = prev + dt;
        if (next >= metrics.flightTime) {
          setIsPlaying(false);
          lastTsRef.current = null;
          return metrics.flightTime;
        }
        return next;
      });
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current != null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      lastTsRef.current = null;
    };
  }, [isPlaying, metrics.flightTime]);

  // SVG coordinate mapping
  const W = 320;
  const H = 180;
  const padL = 28;
  const padR = 16;
  const padT = 18;
  const padB = 26;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const maxX = Math.max(40, Math.ceil(metrics.range / 10) * 10);
  const maxY = Math.max(20, Math.ceil(metrics.maxHeight / 10) * 10);
  const toX = (x: number) => padL + (x / maxX) * plotW;
  const toY = (y: number) => H - padB - (y / maxY) * plotH;

  const pathD = useMemo(() => {
    const steps = 40;
    const pts: string[] = [];
    for (let i = 0; i <= steps; i++) {
      const t = (metrics.flightTime * i) / steps;
      const x = metrics.vx * t;
      const y = height + metrics.vy * t - 0.5 * G * t * t;
      pts.push(`${i === 0 ? 'M' : 'L'} ${toX(x).toFixed(1)} ${toY(Math.max(0, y)).toFixed(1)}`);
    }
    return pts.join(' ');
  }, [metrics, height, maxX, maxY]);

  const ballX = metrics.vx * animTime;
  const ballY = Math.max(0, height + metrics.vy * animTime - 0.5 * G * animTime * animTime);

  const handleLaunch = () => {
    setAnimTime(0);
    lastTsRef.current = null;
    setIsPlaying(true);
  };

  const handleReset = () => {
    setAngle(initialAngle);
    setVelocity(initialVelocity);
    setHeight(initialHeight);
    setAnimTime(0);
    setIsPlaying(false);
    setPrediction(null);
    onReset?.();
  };

  const stepVal = (
    setter: React.Dispatch<React.SetStateAction<number>>,
    delta: number,
    min: number,
    max: number
  ) => {
    setter((prev) => Math.max(min, Math.min(max, prev + delta)));
  };

  return (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <Ionicons name="rocket-outline" size={18} color={colors.primary} />
          <Text style={[styles.title, { color: colors.text }]}>{title}</Text>
        </View>
        <TouchableOpacity onPress={() => setShowPredict((v) => !v)} hitSlop={8}>
          <Text style={[styles.badge, { color: colors.primary }]}>
            {showPredict ? 'Hide Predict' : 'Predict'}
          </Text>
        </TouchableOpacity>
      </View>

      <Svg width="100%" height={H} viewBox={`0 0 ${W} ${H}`}>
        <Rect x={padL} y={padT} width={plotW} height={plotH} rx={8} fill={colors.background} />
        {/* Ground line */}
        <Line
          x1={padL}
          y1={H - padB}
          x2={W - padR}
          y2={H - padB}
          stroke={colors.textMuted}
          strokeWidth={1.5}
        />
        {/* Launch pedestal when height > 0 */}
        {height > 0 && (
          <Rect
            x={toX(0) - 6}
            y={toY(height)}
            width={12}
            height={H - padB - toY(height)}
            fill={colors.border}
          />
        )}
        {/* Trajectory */}
        <Path
          d={pathD}
          fill="none"
          stroke={colors.primary}
          strokeWidth={2.2}
          strokeDasharray="5,4"
        />
        {/* Projectile */}
        <Circle cx={toX(ballX)} cy={toY(ballY)} r={6} fill="#F59E0B" />
        {/* Axis Labels */}
        <SvgText x={padL} y={H - 8} fontSize={9} fill={colors.textMuted}>
          0m
        </SvgText>
        <SvgText
          x={W - padR}
          y={H - 8}
          fontSize={9}
          fill={colors.textMuted}
          textAnchor="end"
        >
          {maxX}m
        </SvgText>
        <SvgText x={padL - 4} y={padT + 8} fontSize={9} fill={colors.textMuted} textAnchor="end">
          {maxY}m
        </SvgText>
      </Svg>

      {/* Metrics Bar */}
      <View style={[styles.metricsRow, { borderColor: colors.border }]}>
        <MetricCell label="Range (R)" value={`${metrics.range.toFixed(1)} m`} colors={colors} />
        <MetricCell label="Max H" value={`${metrics.maxHeight.toFixed(1)} m`} colors={colors} />
        <MetricCell label="Time (T)" value={`${metrics.flightTime.toFixed(2)} s`} colors={colors} />
      </View>

      {/* Optional Predict-Before-Revealing */}
      {showPredict && (
        <View style={[styles.predictBox, { backgroundColor: colors.background, borderColor: colors.border }]}>
          <Text style={[styles.predictText, { color: colors.text }]}>
            If you increase the launch angle above 45° (with h = 0), what happens to the range?
          </Text>
          <View style={styles.predictActions}>
            {(['higher', 'lower', 'same'] as const).map((opt) => (
              <TouchableOpacity
                key={opt}
                onPress={() => setPrediction(opt)}
                style={[
                  styles.predictBtn,
                  {
                    borderColor: prediction === opt ? colors.primary : colors.border,
                    backgroundColor: prediction === opt ? `${colors.primary}20` : 'transparent',
                  },
                ]}
              >
                <Text style={{ color: colors.text, fontSize: 12, fontWeight: '600' }}>
                  {opt === 'higher' ? 'Increases' : opt === 'lower' ? 'Decreases' : 'Same'}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
          {prediction && (
            <Text style={[styles.predictFeedback, { color: colors.textMuted }]}>
              {prediction === 'lower'
                ? 'Correct! On level ground, 45° maximizes sin(2θ), so higher angles decrease range.'
                : 'Not quite — try launching at 45° vs 65°! On level ground, R = v²sin(2θ)/g peaks at 45°.'}
            </Text>
          )}
        </View>
      )}

      {/* Controls */}
      <ControlRow
        label="Angle"
        value={`${angle}°`}
        onDec={() => stepVal(setAngle, -5, 5, 85)}
        onInc={() => stepVal(setAngle, 5, 5, 85)}
        colors={colors}
      />
      <ControlRow
        label="Velocity"
        value={`${velocity} m/s`}
        onDec={() => stepVal(setVelocity, -2, 6, 40)}
        onInc={() => stepVal(setVelocity, 2, 6, 40)}
        colors={colors}
      />
      <ControlRow
        label="Height"
        value={`${height} m`}
        onDec={() => stepVal(setHeight, -2, 0, 20)}
        onInc={() => stepVal(setHeight, 2, 0, 20)}
        colors={colors}
      />

      {/* Action Buttons */}
      <View style={styles.actions}>
        <TouchableOpacity
          onPress={handleLaunch}
          style={[styles.launchBtn, { backgroundColor: colors.primary }]}
        >
          <Ionicons name="play" size={16} color="#FFFFFF" />
          <Text style={styles.launchText}>{isPlaying ? 'Launching…' : 'Launch'}</Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={handleReset}
          style={[styles.resetBtn, { borderColor: colors.border }]}
        >
          <Ionicons name="refresh" size={16} color={colors.text} />
          <Text style={[styles.resetText, { color: colors.text }]}>Reset</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

function MetricCell({
  label,
  value,
  colors,
}: {
  label: string;
  value: string;
  colors: { text: string; textMuted: string };
}) {
  return (
    <View style={styles.metricCell}>
      <Text style={[styles.metricLabel, { color: colors.textMuted }]}>{label}</Text>
      <Text style={[styles.metricValue, { color: colors.text }]}>{value}</Text>
    </View>
  );
}

function ControlRow({
  label,
  value,
  onDec,
  onInc,
  colors,
}: {
  label: string;
  value: string;
  onDec: () => void;
  onInc: () => void;
  colors: { text: string; textMuted: string; border: string; background: string };
}) {
  return (
    <View style={styles.controlRow}>
      <Text style={[styles.controlLabel, { color: colors.textMuted }]}>{label}</Text>
      <View style={styles.stepper}>
        <TouchableOpacity
          onPress={onDec}
          style={[styles.stepBtn, { borderColor: colors.border, backgroundColor: colors.background }]}
        >
          <Text style={[styles.stepText, { color: colors.text }]}>−</Text>
        </TouchableOpacity>
        <Text style={[styles.controlValue, { color: colors.text }]}>{value}</Text>
        <TouchableOpacity
          onPress={onInc}
          style={[styles.stepBtn, { borderColor: colors.border, backgroundColor: colors.background }]}
        >
          <Text style={[styles.stepText, { color: colors.text }]}>+</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    gap: 10,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  title: {
    fontSize: 15,
    fontWeight: '700',
  },
  badge: {
    fontSize: 12,
    fontWeight: '600',
  },
  metricsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingVertical: 8,
  },
  metricCell: {
    alignItems: 'center',
  },
  metricLabel: {
    fontSize: 11,
  },
  metricValue: {
    fontSize: 13,
    fontWeight: '700',
  },
  predictBox: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 10,
    gap: 8,
  },
  predictText: {
    fontSize: 12,
    lineHeight: 17,
  },
  predictActions: {
    flexDirection: 'row',
    gap: 8,
  },
  predictBtn: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 8,
    paddingVertical: 6,
    alignItems: 'center',
  },
  predictFeedback: {
    fontSize: 11,
    lineHeight: 16,
  },
  controlRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  controlLabel: {
    fontSize: 13,
    fontWeight: '500',
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  stepBtn: {
    width: 30,
    height: 30,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepText: {
    fontSize: 16,
    fontWeight: '700',
  },
  controlValue: {
    minWidth: 56,
    textAlign: 'center',
    fontSize: 13,
    fontWeight: '700',
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 2,
  },
  launchBtn: {
    flex: 1,
    borderRadius: 10,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  launchText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 14,
  },
  resetBtn: {
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  resetText: {
    fontWeight: '600',
    fontSize: 13,
  },
});
