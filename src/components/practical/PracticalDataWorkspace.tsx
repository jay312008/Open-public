import React, { useMemo } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import Svg, { Circle, Line, Text as SvgText } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import { useTheme } from '@/theme/ThemeContext';

export interface PracticalMeasurementRow {
  id: string;
  xVal: string; // e.g., Length L (m)
  yRawVal: string; // e.g., Time for 20 oscillations t20 (s)
  source: 'student' | 'illustrative_sample';
}

export interface LinearRegressionResult {
  slope: number;
  intercept: number;
  rSquared: number;
  derivedG: number | null;
  points: { x: number; y: number }[];
}

export function computeLinearRegression(
  rows: PracticalMeasurementRow[],
  mode: 'pendulum_t2_vs_l' | 'generic_y_vs_x'
): LinearRegressionResult | null {
  const points: { x: number; y: number }[] = [];
  for (const r of rows) {
    const x = parseFloat(r.xVal);
    const raw = parseFloat(r.yRawVal);
    if (!Number.isFinite(x) || !Number.isFinite(raw) || x <= 0 || raw <= 0) continue;
    if (mode === 'pendulum_t2_vs_l') {
      const T = raw / 20;
      points.push({ x, y: T * T });
    } else {
      points.push({ x, y: raw });
    }
  }
  if (points.length < 2) return null;

  const n = points.length;
  const sumX = points.reduce((a, p) => a + p.x, 0);
  const sumY = points.reduce((a, p) => a + p.y, 0);
  const sumXY = points.reduce((a, p) => a + p.x * p.y, 0);
  const sumX2 = points.reduce((a, p) => a + p.x * p.x, 0);
  const denom = n * sumX2 - sumX * sumX;
  if (Math.abs(denom) < 1e-9) return null;

  const slope = (n * sumXY - sumX * sumY) / denom;
  const intercept = (sumY - slope * sumX) / n;

  const meanY = sumY / n;
  let ssTot = 0;
  let ssRes = 0;
  for (const p of points) {
    const pred = slope * p.x + intercept;
    ssTot += Math.pow(p.y - meanY, 2);
    ssRes += Math.pow(p.y - pred, 2);
  }
  const rSquared = ssTot > 1e-9 ? Math.max(0, 1 - ssRes / ssTot) : 1;
  const derivedG = mode === 'pendulum_t2_vs_l' && slope > 0.01 ? (4 * Math.PI * Math.PI) / slope : null;

  return { slope, intercept, rSquared, derivedG, points };
}

interface PracticalDataWorkspaceProps {
  mode: 'pendulum_t2_vs_l' | 'generic_y_vs_x';
  xLabel: string;
  yRawLabel: string;
  yPlotLabel: string;
  rows: PracticalMeasurementRow[];
  onChangeRows: (next: PracticalMeasurementRow[]) => void;
  onLoadIllustrativeSample: () => void;
}

export function PracticalDataWorkspace({
  mode,
  xLabel,
  yRawLabel,
  yPlotLabel,
  rows,
  onChangeRows,
  onLoadIllustrativeSample,
}: PracticalDataWorkspaceProps) {
  const { colors, isDark } = useTheme();
  const hasSampleData = rows.some((r) => r.source === 'illustrative_sample');

  const reg = useMemo(() => computeLinearRegression(rows, mode), [rows, mode]);

  const updateRow = (id: string, field: 'xVal' | 'yRawVal', val: string) => {
    onChangeRows(
      rows.map((r) => (r.id === id ? { ...r, [field]: val, source: 'student' } : r))
    );
  };

  const addRow = () => {
    onChangeRows([
      ...rows,
      { id: `r-${Date.now()}`, xVal: '', yRawVal: '', source: 'student' },
    ]);
  };

  const clearRows = () => {
    onChangeRows([
      { id: 'r-1', xVal: '', yRawVal: '', source: 'student' },
      { id: 'r-2', xVal: '', yRawVal: '', source: 'student' },
      { id: 'r-3', xVal: '', yRawVal: '', source: 'student' },
    ]);
  };

  // Graph SVG dimensions
  const GW = 320;
  const GH = 200;
  const padL = 44;
  const padR = 16;
  const padT = 16;
  const padB = 34;

  const xMax = reg ? Math.max(...reg.points.map((p) => p.x)) * 1.15 : 1.2;
  const yMax = reg ? Math.max(...reg.points.map((p) => p.y)) * 1.15 : 5;
  const mapX = (x: number) => padL + (x / Math.max(0.001, xMax)) * (GW - padL - padR);
  const mapY = (y: number) => GH - padB - (y / Math.max(0.001, yMax)) * (GH - padT - padB);

  return (
    <View style={{ gap: 12 }}>
      {/* Clear Data Provenance Banner — NEVER confuse sample data with real student observations */}
      <View
        style={[
          styles.notice,
          {
            backgroundColor: hasSampleData
              ? isDark
                ? 'rgba(245,158,11,0.16)'
                : '#FFFBEB'
              : isDark
                ? 'rgba(16,185,129,0.14)'
                : '#ECFDF5',
            borderColor: hasSampleData ? '#F59E0B' : colors.mintDark,
          },
        ]}
      >
        <Ionicons
          name={hasSampleData ? 'information-circle-outline' : 'checkmark-circle-outline'}
          size={16}
          color={hasSampleData ? '#B45309' : colors.mintDark}
        />
        <Text style={{ flex: 1, fontSize: 11.5, fontWeight: '700', color: colors.text, lineHeight: 16 }}>
          {hasSampleData
            ? 'Illustrative Sample Data Loaded (For Learning Only) — replace with your own measured lab values before submitting your manual.'
            : 'Student Observation Mode — enter the actual readings you measured in the laboratory.'}
        </Text>
      </View>

      {/* Measurement Table */}
      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <View style={styles.tableHeaderRow}>
          <Text style={[styles.th, { color: colors.purple, flex: 1 }]}>{xLabel}</Text>
          <Text style={[styles.th, { color: colors.purple, flex: 1 }]}>{yRawLabel}</Text>
          {mode === 'pendulum_t2_vs_l' && (
            <>
              <Text style={[styles.th, { color: colors.mintDark, width: 54, textAlign: 'center' }]}>T (s)</Text>
              <Text style={[styles.th, { color: colors.mintDark, width: 58, textAlign: 'center' }]}>T² (s²)</Text>
            </>
          )}
        </View>

        {rows.map((r) => {
          const rawNum = parseFloat(r.yRawVal);
          const T = Number.isFinite(rawNum) && rawNum > 0 ? rawNum / 20 : null;
          const T2 = T !== null ? T * T : null;
          return (
            <View key={r.id} style={[styles.tr, { borderTopColor: colors.border }]}>
              <TextInput
                value={r.xVal}
                onChangeText={(v) => updateRow(r.id, 'xVal', v)}
                keyboardType="decimal-pad"
                placeholder="0.40"
                placeholderTextColor={colors.textMuted}
                style={[styles.cellInput, { color: colors.text, backgroundColor: colors.surfaceMuted }]}
              />
              <TextInput
                value={r.yRawVal}
                onChangeText={(v) => updateRow(r.id, 'yRawVal', v)}
                keyboardType="decimal-pad"
                placeholder="25.4"
                placeholderTextColor={colors.textMuted}
                style={[styles.cellInput, { color: colors.text, backgroundColor: colors.surfaceMuted }]}
              />
              {mode === 'pendulum_t2_vs_l' && (
                <>
                  <Text style={[styles.calcCell, { color: colors.text, width: 54 }]}>
                    {T !== null ? T.toFixed(2) : '—'}
                  </Text>
                  <Text style={[styles.calcCell, { color: colors.purple, width: 58, fontWeight: '900' }]}>
                    {T2 !== null ? T2.toFixed(2) : '—'}
                  </Text>
                </>
              )}
            </View>
          );
        })}

        <View style={styles.tableActions}>
          <AnimatedPressable onPress={addRow} style={[styles.smallBtn, { backgroundColor: colors.surfacePurpleSoft }]}>
            <Ionicons name="add" size={14} color={colors.purple} />
            <Text style={{ color: colors.purple, fontSize: 12, fontWeight: '800' }}>Add Row</Text>
          </AnimatedPressable>
          <AnimatedPressable onPress={onLoadIllustrativeSample} style={[styles.smallBtn, { backgroundColor: colors.surfaceMint }]}>
            <Ionicons name="sparkles-outline" size={14} color={colors.mintDark} />
            <Text style={{ color: colors.mintDark, fontSize: 12, fontWeight: '800' }}>Sample Data</Text>
          </AnimatedPressable>
          <AnimatedPressable onPress={clearRows} style={[styles.smallBtn, { backgroundColor: colors.surfaceMuted }]}>
            <Text style={{ color: colors.textSecondary, fontSize: 12, fontWeight: '800' }}>Clear</Text>
          </AnimatedPressable>
        </View>
      </View>

      {/* Interactive Best-Fit Line Graph & Gradient Calculator */}
      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Text style={[styles.graphTitle, { color: colors.text }]}>
          Graph: {yPlotLabel} against {xLabel}
        </Text>

        {reg ? (
          <>
            <View style={[styles.graphWrap, { backgroundColor: isDark ? '#0F172A' : '#F8FAFC' }]}>
              <Svg width="100%" height={GH} viewBox={`0 0 ${GW} ${GH}`}>
                {/* Gridlines */}
                {[0.25, 0.5, 0.75, 1].map((frac) => (
                  <React.Fragment key={frac}>
                    <Line
                      x1={padL}
                      y1={mapY(yMax * frac)}
                      x2={GW - padR}
                      y2={mapY(yMax * frac)}
                      stroke={isDark ? 'rgba(148,163,184,0.16)' : 'rgba(148,163,184,0.32)'}
                      strokeWidth={1}
                    />
                    <SvgText
                      x={padL - 6}
                      y={mapY(yMax * frac) + 3}
                      fontSize={9}
                      textAnchor="end"
                      fill={isDark ? '#94A3B8' : '#64748B'}
                    >
                      {(yMax * frac).toFixed(1)}
                    </SvgText>
                    <Line
                      x1={mapX(xMax * frac)}
                      y1={padT}
                      x2={mapX(xMax * frac)}
                      y2={GH - padB}
                      stroke={isDark ? 'rgba(148,163,184,0.16)' : 'rgba(148,163,184,0.32)'}
                      strokeWidth={1}
                    />
                    <SvgText
                      x={mapX(xMax * frac)}
                      y={GH - padB + 12}
                      fontSize={9}
                      textAnchor="middle"
                      fill={isDark ? '#94A3B8' : '#64748B'}
                    >
                      {(xMax * frac).toFixed(2)}
                    </SvgText>
                  </React.Fragment>
                ))}

                {/* Axes */}
                <Line x1={padL} y1={padT} x2={padL} y2={GH - padB} stroke={isDark ? '#CBD5E1' : '#334155'} strokeWidth={1.8} />
                <Line x1={padL} y1={GH - padB} x2={GW - padR} y2={GH - padB} stroke={isDark ? '#CBD5E1' : '#334155'} strokeWidth={1.8} />

                {/* Best-fit line */}
                <Line
                  x1={mapX(0)}
                  y1={mapY(Math.max(0, reg.intercept))}
                  x2={mapX(xMax * 0.96)}
                  y2={mapY(reg.slope * (xMax * 0.96) + reg.intercept)}
                  stroke="#7C3AED"
                  strokeWidth={2.4}
                />

                {/* Measured Data Points */}
                {reg.points.map((pt, idx) => (
                  <Circle
                    key={idx}
                    cx={mapX(pt.x)}
                    cy={mapY(pt.y)}
                    r={4.5}
                    fill="#FF6B4A"
                    stroke="#FFFFFF"
                    strokeWidth={1.5}
                  />
                ))}

                {/* Axis Titles */}
                <SvgText x={GW / 2 + 12} y={GH - 5} fontSize={10} fontWeight="800" textAnchor="middle" fill={isDark ? '#E2E8F0' : '#1E293B'}>
                  {xLabel}
                </SvgText>
                <SvgText x={14} y={padT + 8} fontSize={10} fontWeight="800" fill="#7C3AED">
                  {yPlotLabel}
                </SvgText>
              </Svg>
            </View>

            {/* Step-by-Step Gradient & Constant Calculation */}
            <View style={[styles.calcSummary, { backgroundColor: colors.surfacePurpleSoft }]}>
              <Text style={{ color: colors.purple, fontSize: 12, fontWeight: '900' }}>
                CALCULATED GRAPH RESULTS
              </Text>
              <Text style={{ color: colors.text, fontSize: 13, lineHeight: 20 }}>
                • Gradient (m) = Δy / Δx = <Text style={{ fontWeight: '900' }}>{reg.slope.toFixed(3)}</Text>
                {'\n'}• Y-Intercept (c) = <Text style={{ fontWeight: '900' }}>{reg.intercept.toFixed(3)}</Text> · Fit R² = <Text style={{ fontWeight: '900' }}>{reg.rSquared.toFixed(4)}</Text>
                {reg.derivedG !== null
                  ? `\n• Acceleration due to gravity: g = 4π² / gradient = 39.478 / ${reg.slope.toFixed(3)} = ${reg.derivedG.toFixed(2)} m/s²`
                  : ''}
              </Text>
            </View>
          </>
        ) : (
          <Text style={{ color: colors.textSecondary, fontSize: 12.5, lineHeight: 19 }}>
            Enter at least 2 valid rows above (or tap <Text style={{ fontWeight: '800' }}>Sample Data</Text> to preview how the graph & gradient work).
          </Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  notice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: 12,
    borderWidth: 1,
  },
  card: { borderRadius: 16, borderWidth: 1, padding: 12, gap: 8 },
  tableHeaderRow: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingBottom: 4 },
  th: { fontSize: 11.5, fontWeight: '900' },
  tr: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingTop: 6, borderTopWidth: 1 },
  cellInput: {
    flex: 1,
    height: 36,
    borderRadius: 9,
    paddingHorizontal: 9,
    fontSize: 13,
    fontWeight: '700',
  },
  calcCell: { fontSize: 12.5, fontWeight: '700', textAlign: 'center' },
  tableActions: { flexDirection: 'row', gap: 8, marginTop: 4 },
  smallBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
  },
  graphTitle: { fontSize: 14, fontWeight: '900' },
  graphWrap: { borderRadius: 12, overflow: 'hidden' },
  calcSummary: { borderRadius: 12, padding: 10, gap: 4 },
});
