import React, { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Svg, { Circle, Ellipse, Path, Rect, Text as SvgText } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/theme/ThemeContext';

interface OrganelleInfo {
  id: string;
  name: string;
  plantOnly?: boolean;
  functionText: string;
  cx: number;
  cy: number;
  r: number;
  color: string;
}

const ORGANELLES: OrganelleInfo[] = [
  {
    id: 'nucleus',
    name: 'Nucleus',
    functionText: 'Contains DNA/chromosomes and controls cell activities, growth, and division.',
    cx: 150,
    cy: 95,
    r: 22,
    color: '#7C5CFA',
  },
  {
    id: 'mitochondrion',
    name: 'Mitochondrion',
    functionText: 'Site of aerobic respiration — releases energy (ATP) from glucose for cell work.',
    cx: 92,
    cy: 122,
    r: 13,
    color: '#FF6B4A',
  },
  {
    id: 'ribosome',
    name: 'Ribosomes',
    functionText: 'Tiny organelles where amino acids are assembled into proteins (protein synthesis).',
    cx: 112,
    cy: 64,
    r: 8,
    color: '#F59E0B',
  },
  {
    id: 'membrane',
    name: 'Cell Membrane',
    functionText: 'Selectively permeable barrier controlling what enters and leaves the cell.',
    cx: 56,
    cy: 92,
    r: 10,
    color: '#3B82F6',
  },
  {
    id: 'chloroplast',
    name: 'Chloroplast',
    plantOnly: true,
    functionText: 'Contains chlorophyll to absorb light energy for photosynthesis (Plant cells only).',
    cx: 214,
    cy: 66,
    r: 13,
    color: '#2E8B35',
  },
  {
    id: 'vacuole',
    name: 'Permanent Vacuole',
    plantOnly: true,
    functionText: 'Filled with cell sap to maintain turgor pressure and store solutes (Plant cells only).',
    cx: 212,
    cy: 122,
    r: 18,
    color: '#0EA5E9',
  },
];

export function CellExplorerSim({ title = 'Plant & Animal Cell Explorer' }: { title?: string }) {
  const { colors } = useTheme();
  const [cellType, setCellType] = useState<'plant' | 'animal'>('plant');
  const [selectedId, setSelectedId] = useState<string>('nucleus');

  const visibleOrganelles = ORGANELLES.filter((o) => cellType === 'plant' || !o.plantOnly);
  const active = visibleOrganelles.find((o) => o.id === selectedId) ?? visibleOrganelles[0];

  const W = 300;
  const H = 185;

  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <Ionicons name="leaf-outline" size={18} color={colors.mintDark} />
          <Text style={[styles.title, { color: colors.text }]}>{title}</Text>
        </View>
        <View style={styles.toggleRow}>
          {(['plant', 'animal'] as const).map((t) => {
            const on = cellType === t;
            return (
              <TouchableOpacity
                key={t}
                onPress={() => setCellType(t)}
                style={[
                  styles.toggleBtn,
                  {
                    backgroundColor: on ? colors.mintDark : colors.background,
                    borderColor: on ? colors.mintDark : colors.border,
                  },
                ]}
              >
                <Text style={{ color: on ? '#FFFFFF' : colors.text, fontSize: 11, fontWeight: '700' }}>
                  {t === 'plant' ? 'Plant' : 'Animal'}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      <Svg width="100%" height={H} viewBox={`0 0 ${W} ${H}`}>
        <Rect x={0} y={0} width={W} height={H} rx={10} fill={colors.background} />
        {cellType === 'plant' ? (
          <>
            {/* Rigid Cell Wall */}
            <Rect x={34} y={22} width={232} height={140} rx={18} fill="#EAF7E7" stroke="#2E8B35" strokeWidth={4} />
            {/* Cell Membrane */}
            <Rect x={42} y={30} width={216} height={124} rx={14} fill="#F7FCF6" stroke="#3B82F6" strokeWidth={2} />
          </>
        ) : (
          <Ellipse cx={150} cy={92} rx={112} ry={66} fill="#FFF6F5" stroke="#3B82F6" strokeWidth={2.5} />
        )}

        {visibleOrganelles.map((org) => {
          const isSel = active.id === org.id;
          return (
            <React.Fragment key={org.id}>
              <Circle
                cx={org.cx}
                cy={org.cy}
                r={org.r}
                fill={org.color}
                opacity={isSel ? 0.95 : 0.65}
                stroke={isSel ? colors.text : '#FFFFFF'}
                strokeWidth={isSel ? 2.5 : 1}
              />
              <SvgText
                x={org.cx}
                y={org.cy + org.r + 11}
                fontSize={8.5}
                fontWeight="bold"
                fill={colors.text}
                textAnchor="middle"
              >
                {org.name}
              </SvgText>
            </React.Fragment>
          );
        })}
        <Path d="M 0 0" fill="none" />
      </Svg>

      <View style={styles.chipWrap}>
        {visibleOrganelles.map((org) => {
          const isSel = active.id === org.id;
          return (
            <TouchableOpacity
              key={org.id}
              onPress={() => setSelectedId(org.id)}
              style={[
                styles.chip,
                {
                  borderColor: isSel ? org.color : colors.border,
                  backgroundColor: isSel ? `${org.color}18` : colors.background,
                },
              ]}
            >
              <Text style={{ color: isSel ? org.color : colors.text, fontSize: 11.5, fontWeight: '700' }}>
                {org.name}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <View style={[styles.infoBox, { backgroundColor: colors.surfaceMint, borderColor: colors.border }]}>
        <Text style={[styles.infoTitle, { color: colors.text }]}>{active.name}</Text>
        <Text style={[styles.infoBody, { color: colors.textSecondary }]}>{active.functionText}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 16, padding: 14, gap: 10 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 },
  title: { fontSize: 14.5, fontWeight: '700' },
  toggleRow: { flexDirection: 'row', gap: 6 },
  toggleBtn: { borderWidth: 1, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 5 },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 },
  infoBox: { borderWidth: 1, borderRadius: 12, padding: 10, gap: 3 },
  infoTitle: { fontSize: 13, fontWeight: '800' },
  infoBody: { fontSize: 12, lineHeight: 17 },
});
