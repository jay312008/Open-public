import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Svg, { Circle, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/theme/ThemeContext';

export interface QuadraticPlotterSimProps {
  initialA?: number;
  initialB?: number;
  initialC?: number;
  title?: string;
  onReset?: () => void;
}

export function QuadraticPlotterSim({
  initialA = 1,
  initialB = -2,
  initialC = -3,
  title = 'Quadratic Graph Explorer',
  onReset,
}: QuadraticPlotterSimProps) {
  const { colors } = useTheme();
  const [a, setA] = useState(initialA);
  const [b, setB] = useState(initialB);
  const [c, setC] = useState(initialC);

  const analysis = useMemo(() => {
    const isLinear = Math.abs(a) < 0.001;
    const vx = isLinear ? 0 : -b / (2 * a);
    const vy = isLinear ? c : a * vx * vx + b * vx + c;
    const disc = b * b - 4 * a * c;
    let rootsLabel = 'None (complex)';
    const roots: number[] = [];
    if (isLinear) {
      if (Math.abs(b) > 0.001) {
        const r = -c / b;
        roots.push(r);
        rootsLabel = `x = ${r.toFixed(2)}`;
      } else {
        rootsLabel = c === 0 ? 'All x' : 'None';
      }
    } else if (disc > 0.001) {
      const r1 = (-b - Math.sqrt(disc)) / (2 * a);
      const r2 = (-b + Math.sqrt(disc)) / (2 * a);
      roots.push(r1, r2);
      rootsLabel = `${r1.toFixed(1)}, ${r2.toFixed(1)}`;
    } else if (Math.abs(disc) <= 0.001) {
      roots.push(vx);
      rootsLabel = `${vx.toFixed(1)} (double)`;
    }
    return { isLinear, vx, vy, disc, roots, rootsLabel };
  }, [a, b, c]);

  const W = 320;
  const H = 190;
  const xMin = -8;
  const xMax = 8;
  const yMin = -8;
  const yMax = 8;
  const toX = (x: number) => ((x - xMin) / (xMax - xMin)) * W;
  const toY = (y: number) => H - ((y - yMin) / (yMax - yMin)) * H;

  const pathD = useMemo(() => {
    const pts: string[] = [];
    const steps = 80;
    let started = false;
    for (let i = 0; i <= steps; i++) {
      const x = xMin + ((xMax - xMin) * i) / steps;
      const y = a * x * x + b * x + c;
      if (y < yMin - 4 || y > yMax + 4) {
        started = false;
        continue;
      }
      const px = toX(x).toFixed(1);
      const py = toY(y).toFixed(1);
      pts.push(`${started ? 'L' : 'M'} ${px} ${py}`);
      started = true;
    }
    return pts.join(' ');
  }, [a, b, c]);

  const formatEq = () => {
    const bSign = b >= 0 ? `+ ${b}` : `- ${Math.abs(b)}`;
    const cSign = c >= 0 ? `+ ${c}` : `- ${Math.abs(c)}`;
    return `y = ${a}x² ${bSign}x ${cSign}`;
  };

  const handleReset = () => {
    setA(initialA);
    setB(initialB);
    setC(initialC);
    onReset?.();
  };

  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <Ionicons name="analytics-outline" size={18} color={colors.coral} />
          <Text style={[styles.title, { color: colors.text }]}>{title}</Text>
        </View>
        <Text style={[styles.eqBadge, { color: colors.coral }]}>{formatEq()}</Text>
      </View>

      <Svg width="100%" height={H} viewBox={`0 0 ${W} ${H}`}>
        <Rect x={0} y={0} width={W} height={H} rx={10} fill={colors.background} />
        {/* Grid lines */}
        {[-6, -4, -2, 2, 4, 6].map((g) => (
          <React.Fragment key={g}>
            <Line x1={toX(g)} y1={0} x2={toX(g)} y2={H} stroke={colors.borderSubtle} strokeWidth={1} />
            <Line x1={0} y1={toY(g)} x2={W} y2={toY(g)} stroke={colors.borderSubtle} strokeWidth={1} />
          </React.Fragment>
        ))}
        {/* Axes */}
        <Line x1={0} y1={toY(0)} x2={W} y2={toY(0)} stroke={colors.textMuted} strokeWidth={1.4} />
        <Line x1={toX(0)} y1={0} x2={toX(0)} y2={H} stroke={colors.textMuted} strokeWidth={1.4} />
        {/* Axis of symmetry */}
        {!analysis.isLinear && analysis.vx >= xMin && analysis.vx <= xMax && (
          <Line
            x1={toX(analysis.vx)}
            y1={0}
            x2={toX(analysis.vx)}
            y2={H}
            stroke={colors.purple}
            strokeWidth={1.2}
            strokeDasharray="4,4"
          />
        )}
        {/* Curve */}
        {pathD ? <Path d={pathD} fill="none" stroke={colors.coral} strokeWidth={2.4} /> : null}
        {/* Vertex */}
        {!analysis.isLinear && analysis.vy >= yMin && analysis.vy <= yMax && (
          <Circle cx={toX(analysis.vx)} cy={toY(analysis.vy)} r={5} fill={colors.purple} />
        )}
        {/* Roots */}
        {analysis.roots
          .filter((r) => r >= xMin && r <= xMax)
          .map((r, idx) => (
            <Circle key={idx} cx={toX(r)} cy={toY(0)} r={4.5} fill={colors.mintDark} />
          ))}
        <SvgText x={W - 6} y={toY(0) - 5} fontSize={9} fill={colors.textMuted} textAnchor="end">
          x
        </SvgText>
        <SvgText x={toX(0) + 6} y={12} fontSize={9} fill={colors.textMuted}>
          y
        </SvgText>
      </Svg>

      <View style={[styles.metricsRow, { borderColor: colors.border }]}>
        <View style={styles.metricCell}>
          <Text style={[styles.metricLabel, { color: colors.textMuted }]}>Vertex</Text>
          <Text style={[styles.metricVal, { color: colors.text }]}>
            {analysis.isLinear ? 'Linear' : `(${analysis.vx.toFixed(1)}, ${analysis.vy.toFixed(1)})`}
          </Text>
        </View>
        <View style={styles.metricCell}>
          <Text style={[styles.metricLabel, { color: colors.textMuted }]}>Discriminant</Text>
          <Text style={[styles.metricVal, { color: colors.text }]}>{analysis.disc.toFixed(1)}</Text>
        </View>
        <View style={styles.metricCell}>
          <Text style={[styles.metricLabel, { color: colors.textMuted }]}>Roots</Text>
          <Text style={[styles.metricVal, { color: colors.text }]} numberOfLines={1}>
            {analysis.rootsLabel}
          </Text>
        </View>
      </View>

      {[
        { label: 'a (curvature)', val: a, set: setA, min: -3, max: 3, step: 0.5 },
        { label: 'b (slope shift)', val: b, set: setB, min: -6, max: 6, step: 1 },
        { label: 'c (y-intercept)', val: c, set: setC, min: -6, max: 6, step: 1 },
      ].map((ctrl) => (
        <View key={ctrl.label} style={styles.controlRow}>
          <Text style={[styles.controlLabel, { color: colors.textSecondary }]}>{ctrl.label}</Text>
          <View style={styles.controlBtns}>
            <TouchableOpacity
              onPress={() => ctrl.set((v) => Math.max(ctrl.min, Number((v - ctrl.step).toFixed(1))))}
              style={[styles.stepBtn, { borderColor: colors.border }]}
            >
              <Text style={[styles.stepText, { color: colors.text }]}>-</Text>
            </TouchableOpacity>
            <Text style={[styles.controlVal, { color: colors.text }]}>{ctrl.val}</Text>
            <TouchableOpacity
              onPress={() => ctrl.set((v) => Math.min(ctrl.max, Number((v + ctrl.step).toFixed(1))))}
              style={[styles.stepBtn, { borderColor: colors.border }]}
            >
              <Text style={[styles.stepText, { color: colors.text }]}>+</Text>
            </TouchableOpacity>
          </View>
        </View>
      ))}

      <TouchableOpacity onPress={handleReset} style={[styles.resetBtn, { borderColor: colors.border }]}>
        <Ionicons name="refresh" size={16} color={colors.text} />
        <Text style={[styles.resetText, { color: colors.text }]}>Reset Parabola</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 16, padding: 14, gap: 10 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { fontSize: 15, fontWeight: '700' },
  eqBadge: { fontSize: 13, fontWeight: '800' },
  metricsRow: { flexDirection: 'row', borderTopWidth: 1, borderBottomWidth: 1, paddingVertical: 8 },
  metricCell: { flex: 1, alignItems: 'center' },
  metricLabel: { fontSize: 11 },
  metricVal: { fontSize: 12, fontWeight: '700' },
  controlRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  controlLabel: { fontSize: 13, fontWeight: '600' },
  controlBtns: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  stepBtn: { width: 30, height: 30, borderRadius: 8, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  stepText: { fontSize: 16, fontWeight: '700' },
  controlVal: { minWidth: 44, textAlign: 'center', fontSize: 13, fontWeight: '700' },
  resetBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderWidth: 1, borderRadius: 10, paddingVertical: 9, marginTop: 2 },
  resetText: { fontSize: 13, fontWeight: '600' },
});
