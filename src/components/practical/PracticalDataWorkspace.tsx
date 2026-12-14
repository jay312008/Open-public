import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Svg, { Circle, Line, Text as SvgText } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import { useTheme } from '@/theme/ThemeContext';
import {
  computeLinearRegressionFromMetrics,
  computeRowMetrics,
  computeTitrationSummary,
  PracticalFormulaSpec,
  PracticalMeasurementRow,
  PracticalTableSpec,
} from '@/services/practical/PracticalEngine';

export type { PracticalMeasurementRow };

interface PracticalDataWorkspaceProps {
  tableSpec: PracticalTableSpec;
  formulas?: PracticalFormulaSpec[];
  graphRequirement?: {
    required: boolean;
    xAxis: string;
    yAxis: string;
    expectedShape: 'straight_line' | 'curve' | 'none';
    gradientMeaning?: string;
    interceptMeaning?: string;
  };
  rows: PracticalMeasurementRow[];
  onChangeRows: (next: PracticalMeasurementRow[]) => void;
  onLoadIllustrativeSample: () => void;
}

export function PracticalDataWorkspace({
  tableSpec,
  formulas = [],
  graphRequirement,
  rows,
  onChangeRows,
  onLoadIllustrativeSample,
}: PracticalDataWorkspaceProps) {
  const { colors, isDark } = useTheme();
  const [swapAxes, setSwapAxes] = useState(false);

  const hasSampleData = rows.some((r) => r.source === 'illustrative_sample');
  const hasStudentData = rows.some(
    (r) => r.source === 'student' && (r.xVal.trim().length > 0 || r.yRawVal.trim().length > 0)
  );

  const metrics = useMemo(() => computeRowMetrics(rows, tableSpec), [rows, tableSpec]);
  const titration = useMemo(
    () => (tableSpec.mode === 'titration_burette' ? computeTitrationSummary(metrics) : null),
    [metrics, tableSpec.mode]
  );

  const plotMetrics = useMemo(() => {
    if (!swapAxes) return metrics;
    return metrics.map((m) => ({ ...m, x: m.plottedY, plottedY: m.x }));
  }, [metrics, swapAxes]);

  const reg = useMemo(
    () =>
      tableSpec.mode === 'qualitative_observation' || tableSpec.mode === 'titration_burette'
        ? null
        : computeLinearRegressionFromMetrics(plotMetrics, swapAxes ? 'generic_y_vs_x' : tableSpec.mode),
    [plotMetrics, swapAxes, tableSpec.mode]
  );

  const warnings = useMemo(() => {
    const list: string[] = [];
    metrics.forEach((m) => {
      if (m.warning) list.push(m.warning);
    });
    const partialRows = metrics.filter((m) => m.missingFields.length > 0 && m.missingFields.length < 2);
    if (partialRows.length > 0) {
      list.push(
        `${partialRows.length} row(s) have missing values (${partialRows[0].missingFields.join(', ')}). Enter the missing measurement — LearnyMol will never invent it for you.`
      );
    }
    return list;
  }, [metrics]);

  const updateRow = (
    id: string,
    field: 'xVal' | 'yRawVal' | 'yTrial2' | 'yTrial3',
    val: string
  ) => {
    onChangeRows(
      rows.map((r) => (r.id === id ? { ...r, [field]: val, source: 'student' } : r))
    );
  };

  const addRow = () => {
    onChangeRows([
      ...rows,
      { id: `r-${Date.now()}`, xVal: '', yRawVal: '', yTrial2: '', yTrial3: '', source: 'student' },
    ]);
  };

  const removeRow = (id: string) => {
    if (rows.length <= 1) return;
    onChangeRows(rows.filter((r) => r.id !== id));
  };

  const clearRows = () => {
    onChangeRows([
      { id: 'r-1', xVal: '', yRawVal: '', yTrial2: '', yTrial3: '', source: 'student' },
      { id: 'r-2', xVal: '', yRawVal: '', yTrial2: '', yTrial3: '', source: 'student' },
      { id: 'r-3', xVal: '', yRawVal: '', yTrial2: '', yTrial3: '', source: 'student' },
    ]);
  };

  const showRepeatedTrials =
    tableSpec.mode === 'pendulum_t2_vs_l' ||
    tableSpec.mode === 'repeated_trials' ||
    Boolean(tableSpec.supportsRepeatedTrials);

  const isQualitative = tableSpec.mode === 'qualitative_observation';
  const isTitration = tableSpec.mode === 'titration_burette';
  const showGraph = !isQualitative && !isTitration && graphRequirement?.required !== false;

  // Graph SVG dimensions
  const GW = 320;
  const GH = 210;
  const padL = 46;
  const padR = 16;
  const padT = 18;
  const padB = 36;

  const xMax = reg ? Math.max(...reg.points.map((p) => Math.abs(p.x)), 0.1) * 1.15 : 1.2;
  const yMax = reg ? Math.max(...reg.points.map((p) => Math.abs(p.y)), 0.1) * 1.15 : 5;
  const mapX = (x: number) => padL + (Math.max(0, x) / Math.max(0.001, xMax)) * (GW - padL - padR);
  const mapY = (y: number) => GH - padB - (Math.max(0, y) / Math.max(0.001, yMax)) * (GH - padT - padB);

  const activeXAxis = swapAxes ? tableSpec.yPlotLabel : tableSpec.xLabel;
  const activeYAxis = swapAxes ? tableSpec.xLabel : tableSpec.yPlotLabel;

  return (
    <View style={{ gap: 12 }}>
      {/* Strict 3-Category Data Provenance Banner */}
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
          name={hasSampleData ? 'flask-outline' : 'checkmark-circle-outline'}
          size={17}
          color={hasSampleData ? '#B45309' : colors.mintDark}
        />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={{ fontSize: 11.5, fontWeight: '900', color: hasSampleData ? '#B45309' : colors.mintDark }}>
            {hasSampleData
              ? 'SAMPLE / SIMULATED READINGS (FOR LEARNING ONLY)'
              : hasStudentData
                ? 'ACTUAL STUDENT READINGS RECORDED'
                : 'STUDENT OBSERVATION MODE'}
          </Text>
          <Text style={{ fontSize: 11.5, fontWeight: '600', color: colors.text, lineHeight: 16 }}>
            {hasSampleData
              ? 'These sample readings demonstrate how calculations & graphs work. Replace them with your own lab measurements before submitting.'
              : 'Enter the exact readings you observed in your practical. Calculated columns & graphs update automatically from your actual values.'}
          </Text>
        </View>
      </View>

      {/* Unit & Missing Measurement Alerts */}
      {warnings.length > 0 && (
        <View
          style={[
            styles.notice,
            {
              backgroundColor: isDark ? 'rgba(239,68,68,0.14)' : '#FEF2F2',
              borderColor: '#EF4444',
              alignItems: 'flex-start',
            },
          ]}
        >
          <Ionicons name="alert-circle-outline" size={17} color="#DC2626" />
          <View style={{ flex: 1, gap: 3 }}>
            {warnings.slice(0, 3).map((w, i) => (
              <Text key={i} style={{ fontSize: 11.5, fontWeight: '700', color: colors.text, lineHeight: 16 }}>
                • {w}
              </Text>
            ))}
          </View>
        </View>
      )}

      {/* Editable Results Table */}
      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Text style={{ color: colors.purple, fontSize: 12.5, fontWeight: '900' }}>
            {isTitration
              ? 'BURETTE TITRATION TABLE (cm³)'
              : isQualitative
                ? 'OBSERVATION & INFERENCE TABLE'
                : 'RESULTS & MEASUREMENTS TABLE'}
          </Text>
          <Text style={{ color: colors.textSecondary, fontSize: 11, fontWeight: '700' }}>
            {rows.length} row(s)
          </Text>
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View style={{ minWidth: 310, gap: 4 }}>
            {/* Header Row */}
            <View style={styles.tableHeaderRow}>
              {isTitration ? (
                <>
                  <Text style={[styles.th, { color: colors.purple, width: 46 }]}>Run</Text>
                  <Text style={[styles.th, { color: colors.purple, width: 86 }]}>Initial (cm³)</Text>
                  <Text style={[styles.th, { color: colors.purple, width: 86 }]}>Final (cm³)</Text>
                  <Text style={[styles.th, { color: colors.mintDark, width: 78, textAlign: 'center' }]}>
                    Titre (cm³)
                  </Text>
                </>
              ) : isQualitative ? (
                <>
                  <Text style={[styles.th, { color: colors.purple, width: 108 }]}>{tableSpec.xLabel || 'Test / Step'}</Text>
                  <Text style={[styles.th, { color: colors.purple, width: 124 }]}>{tableSpec.yRawLabel || 'Observation'}</Text>
                  <Text style={[styles.th, { color: colors.mintDark, width: 116 }]}>Inference / Check</Text>
                </>
              ) : (
                <>
                  <Text style={[styles.th, { color: colors.purple, width: 78 }]}>{tableSpec.xLabel}</Text>
                  <Text style={[styles.th, { color: colors.purple, width: 74 }]}>
                    {showRepeatedTrials ? 'Trial 1' : tableSpec.yRawLabel}
                  </Text>
                  {showRepeatedTrials && (
                    <Text style={[styles.th, { color: colors.purple, width: 74 }]}>Trial 2</Text>
                  )}
                  {showRepeatedTrials && (
                    <Text style={[styles.th, { color: colors.mintDark, width: 58, textAlign: 'center' }]}>Mean</Text>
                  )}
                  {tableSpec.mode === 'pendulum_t2_vs_l' && (
                    <>
                      <Text style={[styles.th, { color: colors.mintDark, width: 52, textAlign: 'center' }]}>T (s)</Text>
                      <Text style={[styles.th, { color: colors.mintDark, width: 56, textAlign: 'center' }]}>T² (s²)</Text>
                    </>
                  )}
                  {tableSpec.mode !== 'pendulum_t2_vs_l' && tableSpec.calculatedColLabel ? (
                    <Text style={[styles.th, { color: colors.mintDark, width: 68, textAlign: 'center' }]}>
                      {tableSpec.calculatedColLabel}
                    </Text>
                  ) : null}
                </>
              )}
              <View style={{ width: 26 }} />
            </View>

            {/* Data Rows */}
            {rows.map((r, idx) => {
              const m = metrics[idx];
              return (
                <View key={r.id} style={[styles.tr, { borderTopColor: colors.border }]}>
                  {isTitration ? (
                    <>
                      <Text style={[styles.calcCell, { color: colors.textSecondary, width: 46 }]}>
                        {idx === 0 ? 'Rough' : `#${idx}`}
                      </Text>
                      <TextInput
                        value={r.yRawVal}
                        onChangeText={(v) => updateRow(r.id, 'yRawVal', v)}
                        keyboardType="decimal-pad"
                        placeholder="0.00"
                        placeholderTextColor={colors.textMuted}
                        style={[styles.cellInput, { width: 86, color: colors.text, backgroundColor: colors.surfaceMuted }]}
                      />
                      <TextInput
                        value={r.yTrial2 ?? ''}
                        onChangeText={(v) => updateRow(r.id, 'yTrial2', v)}
                        keyboardType="decimal-pad"
                        placeholder="24.50"
                        placeholderTextColor={colors.textMuted}
                        style={[styles.cellInput, { width: 86, color: colors.text, backgroundColor: colors.surfaceMuted }]}
                      />
                      <Text style={[styles.calcCell, { color: colors.purple, width: 78, fontWeight: '900' }]}>
                        {m.titreCm3 !== null ? m.titreCm3.toFixed(2) : '—'}
                      </Text>
                    </>
                  ) : isQualitative ? (
                    <>
                      <TextInput
                        value={r.xVal}
                        onChangeText={(v) => updateRow(r.id, 'xVal', v)}
                        placeholder="Reagent / step"
                        placeholderTextColor={colors.textMuted}
                        style={[styles.cellInput, { width: 108, color: colors.text, backgroundColor: colors.surfaceMuted }]}
                      />
                      <TextInput
                        value={r.yRawVal}
                        onChangeText={(v) => updateRow(r.id, 'yRawVal', v)}
                        placeholder="Colour / output"
                        placeholderTextColor={colors.textMuted}
                        style={[styles.cellInput, { width: 124, color: colors.text, backgroundColor: colors.surfaceMuted }]}
                      />
                      <TextInput
                        value={r.yTrial2 ?? ''}
                        onChangeText={(v) => updateRow(r.id, 'yTrial2', v)}
                        placeholder="Inference"
                        placeholderTextColor={colors.textMuted}
                        style={[styles.cellInput, { width: 116, color: colors.text, backgroundColor: colors.surfaceMuted }]}
                      />
                    </>
                  ) : (
                    <>
                      <TextInput
                        value={r.xVal}
                        onChangeText={(v) => updateRow(r.id, 'xVal', v)}
                        keyboardType="decimal-pad"
                        placeholder="0.40"
                        placeholderTextColor={colors.textMuted}
                        style={[styles.cellInput, { width: 78, color: colors.text, backgroundColor: colors.surfaceMuted }]}
                      />
                      <TextInput
                        value={r.yRawVal}
                        onChangeText={(v) => updateRow(r.id, 'yRawVal', v)}
                        keyboardType="decimal-pad"
                        placeholder="25.4"
                        placeholderTextColor={colors.textMuted}
                        style={[styles.cellInput, { width: 74, color: colors.text, backgroundColor: colors.surfaceMuted }]}
                      />
                      {showRepeatedTrials && (
                        <TextInput
                          value={r.yTrial2 ?? ''}
                          onChangeText={(v) => updateRow(r.id, 'yTrial2', v)}
                          keyboardType="decimal-pad"
                          placeholder="25.6"
                          placeholderTextColor={colors.textMuted}
                          style={[styles.cellInput, { width: 74, color: colors.text, backgroundColor: colors.surfaceMuted }]}
                        />
                      )}
                      {showRepeatedTrials && (
                        <Text style={[styles.calcCell, { color: colors.text, width: 58 }]}>
                          {m.meanY !== null ? m.meanY.toFixed(2) : '—'}
                        </Text>
                      )}
                      {tableSpec.mode === 'pendulum_t2_vs_l' && (
                        <>
                          <Text style={[styles.calcCell, { color: colors.text, width: 52 }]}>
                            {m.periodT !== null ? m.periodT.toFixed(2) : '—'}
                          </Text>
                          <Text style={[styles.calcCell, { color: colors.purple, width: 56, fontWeight: '900' }]}>
                            {m.plottedY !== null ? m.plottedY.toFixed(2) : '—'}
                          </Text>
                        </>
                      )}
                      {tableSpec.mode !== 'pendulum_t2_vs_l' && tableSpec.calculatedColLabel ? (
                        <Text style={[styles.calcCell, { color: colors.purple, width: 68, fontWeight: '900' }]}>
                          {m.plottedY !== null ? m.plottedY.toFixed(2) : '—'}
                        </Text>
                      ) : null}
                    </>
                  )}
                  <AnimatedPressable onPress={() => removeRow(r.id)} style={{ width: 26, alignItems: 'center' }}>
                    <Ionicons name="trash-outline" size={14} color={colors.textMuted} />
                  </AnimatedPressable>
                </View>
              );
            })}
          </View>
        </ScrollView>

        <View style={styles.tableActions}>
          <AnimatedPressable onPress={addRow} style={[styles.smallBtn, { backgroundColor: colors.surfacePurpleSoft }]}>
            <Ionicons name="add" size={14} color={colors.purple} />
            <Text style={{ color: colors.purple, fontSize: 12, fontWeight: '800' }}>Add Row</Text>
          </AnimatedPressable>
          <AnimatedPressable onPress={onLoadIllustrativeSample} style={[styles.smallBtn, { backgroundColor: colors.surfaceMint }]}>
            <Ionicons name="flask-outline" size={14} color={colors.mintDark} />
            <Text style={{ color: colors.mintDark, fontSize: 12, fontWeight: '800' }}>Sample Data</Text>
          </AnimatedPressable>
          <AnimatedPressable onPress={clearRows} style={[styles.smallBtn, { backgroundColor: colors.surfaceMuted }]}>
            <Text style={{ color: colors.textSecondary, fontSize: 12, fontWeight: '800' }}>Clear</Text>
          </AnimatedPressable>
        </View>
      </View>

      {/* Titration Deterministic Summary */}
      {isTitration && titration && (
        <View style={[styles.card, { backgroundColor: colors.surfacePurpleSoft, borderColor: colors.purple }]}>
          <Text style={{ color: colors.purple, fontSize: 12.5, fontWeight: '900' }}>
            DETERMINISTIC TITRATION CALCULATION
          </Text>
          <Text style={{ color: colors.text, fontSize: 13, lineHeight: 20 }}>
            {titration.note}
          </Text>
          {titration.meanTitreCm3 !== null && (
            <Text style={{ color: colors.textSecondary, fontSize: 12, lineHeight: 18 }}>
              • Volume in dm³ = {titration.meanTitreCm3.toFixed(2)} ÷ 1000 = {(titration.meanTitreCm3 / 1000).toFixed(5)} dm³
              {'\n'}• Next step: Moles = Concentration (mol/dm³) × {(titration.meanTitreCm3 / 1000).toFixed(5)} dm³
            </Text>
          )}
        </View>
      )}

      {/* Deterministic Step-by-Step Formula & Calculation Card */}
      {formulas.length > 0 && (
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={{ color: colors.purple, fontSize: 12.5, fontWeight: '900' }}>
            KEY FORMULAS & STEP-BY-STEP CALCULATIONS
          </Text>
          {formulas.map((f) => (
            <View
              key={f.id}
              style={{
                padding: 10,
                borderRadius: 12,
                backgroundColor: colors.surfaceMuted,
                gap: 4,
              }}
            >
              <Text style={{ color: colors.text, fontSize: 13, fontWeight: '900' }}>
                {f.name}: <Text style={{ color: colors.coral }}>{f.formula}</Text>
              </Text>
              <Text style={{ color: colors.textSecondary, fontSize: 11.5, lineHeight: 17 }}>
                Symbols: {f.symbols}
              </Text>
              <Text style={{ color: colors.text, fontSize: 12, lineHeight: 18 }}>{f.explanation}</Text>
            </View>
          ))}
        </View>
      )}

      {/* Interactive Best-Fit Line Graph & Gradient Engine */}
      {showGraph && (
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <Text style={[styles.graphTitle, { color: colors.text, flex: 1 }]}>
              Graph: {activeYAxis} vs {activeXAxis}
            </Text>
            <AnimatedPressable
              onPress={() => setSwapAxes((s) => !s)}
              style={[styles.smallBtn, { backgroundColor: colors.surfaceMuted }]}
            >
              <Ionicons name="swap-horizontal-outline" size={13} color={colors.text} />
              <Text style={{ color: colors.text, fontSize: 11, fontWeight: '800' }}>Swap Axes</Text>
            </AnimatedPressable>
          </View>

          {reg ? (
            <>
              <View style={[styles.graphWrap, { backgroundColor: isDark ? '#0F172A' : '#F8FAFC' }]}>
                <Svg width="100%" height={GH} viewBox={`0 0 ${GW} ${GH}`}>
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

                  <Line x1={padL} y1={padT} x2={padL} y2={GH - padB} stroke={isDark ? '#CBD5E1' : '#334155'} strokeWidth={1.8} />
                  <Line x1={padL} y1={GH - padB} x2={GW - padR} y2={GH - padB} stroke={isDark ? '#CBD5E1' : '#334155'} strokeWidth={1.8} />

                  <Line
                    x1={mapX(0)}
                    y1={mapY(Math.max(0, reg.intercept))}
                    x2={mapX(xMax * 0.96)}
                    y2={mapY(reg.slope * (xMax * 0.96) + reg.intercept)}
                    stroke="#7C3AED"
                    strokeWidth={2.4}
                  />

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

                  <SvgText x={GW / 2 + 12} y={GH - 5} fontSize={10} fontWeight="800" textAnchor="middle" fill={isDark ? '#E2E8F0' : '#1E293B'}>
                    {activeXAxis}
                  </SvgText>
                  <SvgText x={14} y={padT + 8} fontSize={10} fontWeight="800" fill="#7C3AED">
                    {activeYAxis}
                  </SvgText>
                </Svg>
              </View>

              {/* Deterministic Calculated Results */}
              <View style={[styles.calcSummary, { backgroundColor: colors.surfacePurpleSoft }]}>
                <Text style={{ color: colors.purple, fontSize: 12, fontWeight: '900' }}>
                  CALCULATED VALUES (DERIVED FROM YOUR ENTERED READINGS)
                </Text>
                <Text style={{ color: colors.text, fontSize: 13, lineHeight: 20 }}>
                  • Gradient (m) = Δy / Δx = <Text style={{ fontWeight: '900' }}>{reg.slope.toFixed(3)}</Text>
                  {'\n'}• Y-Intercept (c) = <Text style={{ fontWeight: '900' }}>{reg.intercept.toFixed(3)}</Text> · Fit R² = <Text style={{ fontWeight: '900' }}>{reg.rSquared.toFixed(4)}</Text>
                  {reg.derivedG !== null
                    ? `\n• Acceleration due to gravity: g = 4π² / gradient = 39.478 / ${reg.slope.toFixed(3)} = ${reg.derivedG.toFixed(2)} m/s²`
                    : ''}
                  {'\n'}• Trend: {reg.trendDescription}
                </Text>
                {graphRequirement?.gradientMeaning ? (
                  <Text style={{ color: colors.textSecondary, fontSize: 11.5, lineHeight: 17 }}>
                    Meaning of Gradient: {graphRequirement.gradientMeaning}
                  </Text>
                ) : null}
                {graphRequirement?.interceptMeaning ? (
                  <Text style={{ color: colors.textSecondary, fontSize: 11.5, lineHeight: 17 }}>
                    Intercept Interpretation: {graphRequirement.interceptMeaning}
                  </Text>
                ) : null}
              </View>
            </>
          ) : (
            <Text style={{ color: colors.textSecondary, fontSize: 12.5, lineHeight: 19 }}>
              Enter at least 2 complete numeric rows above to plot your actual experiment graph (or tap{' '}
              <Text style={{ fontWeight: '800' }}>Sample Data</Text> to preview with clearly labelled learning data).
            </Text>
          )}
        </View>
      )}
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
  th: { fontSize: 11, fontWeight: '900' },
  tr: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingTop: 6, borderTopWidth: 1 },
  cellInput: {
    height: 36,
    borderRadius: 9,
    paddingHorizontal: 8,
    fontSize: 12.5,
    fontWeight: '700',
  },
  calcCell: { fontSize: 12, fontWeight: '700', textAlign: 'center' },
  tableActions: { flexDirection: 'row', gap: 8, marginTop: 4, flexWrap: 'wrap' },
  smallBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
  },
  graphTitle: { fontSize: 13.5, fontWeight: '900' },
  graphWrap: { borderRadius: 12, overflow: 'hidden' },
  calcSummary: { borderRadius: 12, padding: 10, gap: 4 },
});
