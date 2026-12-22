import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Svg, { Circle, Rect, Text as SvgText } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/theme/ThemeContext';

const ELEMENTS = [
  { z: 1, sym: 'H', name: 'Hydrogen', n: 0 },
  { z: 2, sym: 'He', name: 'Helium', n: 2 },
  { z: 3, sym: 'Li', name: 'Lithium', n: 4 },
  { z: 4, sym: 'Be', name: 'Beryllium', n: 5 },
  { z: 5, sym: 'B', name: 'Boron', n: 6 },
  { z: 6, sym: 'C', name: 'Carbon', n: 6 },
  { z: 7, sym: 'N', name: 'Nitrogen', n: 7 },
  { z: 8, sym: 'O', name: 'Oxygen', n: 8 },
  { z: 9, sym: 'F', name: 'Fluorine', n: 10 },
  { z: 10, sym: 'Ne', name: 'Neon', n: 10 },
  { z: 11, sym: 'Na', name: 'Sodium', n: 12 },
  { z: 12, sym: 'Mg', name: 'Magnesium', n: 12 },
  { z: 13, sym: 'Al', name: 'Aluminium', n: 14 },
  { z: 14, sym: 'Si', name: 'Silicon', n: 14 },
  { z: 15, sym: 'P', name: 'Phosphorus', n: 16 },
  { z: 16, sym: 'S', name: 'Sulfur', n: 16 },
  { z: 17, sym: 'Cl', name: 'Chlorine', n: 18 },
  { z: 18, sym: 'Ar', name: 'Argon', n: 22 },
];

export interface AtomBuilderSimProps {
  initialProtons?: number;
  initialNeutrons?: number;
  initialElectrons?: number;
  title?: string;
}

export function AtomBuilderSim({
  initialProtons = 6,
  initialNeutrons = 6,
  initialElectrons = 6,
  title = 'Interactive Atom Builder',
}: AtomBuilderSimProps) {
  const { colors } = useTheme();
  const [protons, setProtons] = useState(Math.max(1, Math.min(18, initialProtons)));
  const [neutrons, setNeutrons] = useState(Math.max(0, Math.min(24, initialNeutrons)));
  const [electrons, setElectrons] = useState(Math.max(0, Math.min(18, initialElectrons)));

  const info = useMemo(() => {
    const elem = ELEMENTS[protons - 1] ?? ELEMENTS[0];
    const mass = protons + neutrons;
    const charge = protons - electrons;
    const chargeStr = charge === 0 ? '0 (Neutral)' : charge > 0 ? `+${charge} (Cation)` : `${charge} (Anion)`;
    const s1 = Math.min(2, electrons);
    const s2 = Math.min(8, Math.max(0, electrons - 2));
    const s3 = Math.min(8, Math.max(0, electrons - 10));
    const shells = [s1, s2, s3].filter((n, idx) => n > 0 || idx === 0);
    return { elem, mass, chargeStr, shells };
  }, [protons, neutrons, electrons]);

  const W = 300;
  const H = 185;
  const cx = W / 2;
  const cy = H / 2;
  const radii = [32, 54, 76];

  const handleReset = () => {
    setProtons(6);
    setNeutrons(6);
    setElectrons(6);
  };

  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <Ionicons name="nuclear-outline" size={18} color={colors.coral} />
          <Text style={[styles.title, { color: colors.text }]}>{title}</Text>
        </View>
        <Text style={[styles.symBadge, { color: colors.coral }]}>
          {info.elem.name} ({info.elem.sym})
        </Text>
      </View>

      <Svg width="100%" height={H} viewBox={`0 0 ${W} ${H}`}>
        <Rect x={0} y={0} width={W} height={H} rx={10} fill={colors.background} />
        {radii.map((r, idx) => (
          <Circle
            key={r}
            cx={cx}
            cy={cy}
            r={r}
            fill="none"
            stroke={idx < info.shells.length ? colors.border : 'transparent'}
            strokeWidth={1.3}
            strokeDasharray="4,3"
          />
        ))}
        {/* Nucleus */}
        <Circle cx={cx} cy={cy} r={14} fill={colors.coral} />
        <SvgText x={cx} y={cy + 4} fontSize={11} fontWeight="bold" fill="#FFFFFF" textAnchor="middle">
          {info.elem.sym}
        </SvgText>
        {/* Electrons */}
        {info.shells.map((count, sIdx) => {
          const r = radii[sIdx];
          return Array.from({ length: count }).map((_, eIdx) => {
            const angle = (2 * Math.PI * eIdx) / Math.max(1, count) - Math.PI / 2;
            const ex = cx + r * Math.cos(angle);
            const ey = cy + r * Math.sin(angle);
            return <Circle key={`${sIdx}-${eIdx}`} cx={ex} cy={ey} r={4.5} fill={colors.blue} />;
          });
        })}
        <SvgText x={10} y={18} fontSize={10} fill={colors.textMuted}>
          Config: {info.shells.join(', ')}
        </SvgText>
        <SvgText x={W - 10} y={18} fontSize={10} fill={colors.textMuted} textAnchor="end">
          Mass A = {info.mass}
        </SvgText>
      </Svg>

      <View style={[styles.metricsRow, { borderColor: colors.border }]}>
        <View style={styles.metricCell}>
          <Text style={[styles.metricLabel, { color: colors.textMuted }]}>Atomic # (Z)</Text>
          <Text style={[styles.metricVal, { color: colors.text }]}>{protons}</Text>
        </View>
        <View style={styles.metricCell}>
          <Text style={[styles.metricLabel, { color: colors.textMuted }]}>Mass # (A)</Text>
          <Text style={[styles.metricVal, { color: colors.text }]}>{info.mass}</Text>
        </View>
        <View style={styles.metricCell}>
          <Text style={[styles.metricLabel, { color: colors.textMuted }]}>Net Charge</Text>
          <Text style={[styles.metricVal, { color: colors.text }]} numberOfLines={1}>
            {info.chargeStr}
          </Text>
        </View>
      </View>

      {[
        { label: 'Protons (+)', val: protons, set: setProtons, min: 1, max: 18 },
        { label: 'Neutrons (0)', val: neutrons, set: setNeutrons, min: 0, max: 24 },
        { label: 'Electrons (-)', val: electrons, set: setElectrons, min: 0, max: 18 },
      ].map((c) => (
        <View key={c.label} style={styles.controlRow}>
          <Text style={[styles.controlLabel, { color: colors.textSecondary }]}>{c.label}</Text>
          <View style={styles.controlBtns}>
            <TouchableOpacity
              onPress={() => c.set((v) => Math.max(c.min, v - 1))}
              style={[styles.stepBtn, { borderColor: colors.border }]}
            >
              <Text style={[styles.stepText, { color: colors.text }]}>-</Text>
            </TouchableOpacity>
            <Text style={[styles.controlVal, { color: colors.text }]}>{c.val}</Text>
            <TouchableOpacity
              onPress={() => c.set((v) => Math.min(c.max, v + 1))}
              style={[styles.stepBtn, { borderColor: colors.border }]}
            >
              <Text style={[styles.stepText, { color: colors.text }]}>+</Text>
            </TouchableOpacity>
          </View>
        </View>
      ))}

      <TouchableOpacity onPress={handleReset} style={[styles.resetBtn, { borderColor: colors.border }]}>
        <Ionicons name="refresh" size={16} color={colors.text} />
        <Text style={[styles.resetText, { color: colors.text }]}>Reset to Carbon-12</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 16, padding: 14, gap: 10 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { fontSize: 15, fontWeight: '700' },
  symBadge: { fontSize: 13, fontWeight: '800' },
  metricsRow: { flexDirection: 'row', borderTopWidth: 1, borderBottomWidth: 1, paddingVertical: 8 },
  metricCell: { flex: 1, alignItems: 'center' },
  metricLabel: { fontSize: 11 },
  metricVal: { fontSize: 12, fontWeight: '700' },
  controlRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  controlLabel: { fontSize: 13, fontWeight: '600' },
  controlBtns: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  stepBtn: { width: 30, height: 30, borderRadius: 8, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  stepText: { fontSize: 16, fontWeight: '700' },
  controlVal: { minWidth: 36, textAlign: 'center', fontSize: 13, fontWeight: '700' },
  resetBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderWidth: 1, borderRadius: 10, paddingVertical: 9 },
  resetText: { fontSize: 13, fontWeight: '600' },
});
