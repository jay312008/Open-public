import React, { useEffect, useMemo, useState } from 'react';
import { Modal, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle, Line, Path, Polygon, Rect, Text as SvgText } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import { useTheme } from '@/theme/ThemeContext';

export type SceneSymbolKind =
  // Electrical & Electronics
  | 'battery'
  | 'resistor'
  | 'capacitor'
  | 'lamp'
  | 'switch_open'
  | 'switch_closed'
  | 'ammeter'
  | 'voltmeter'
  | 'diode'
  | 'ground'
  | 'gate_and'
  | 'gate_or'
  | 'gate_not'
  | 'gate_nand'
  | 'gate_nor'
  | 'gate_xor'
  // Physics & Mechanics & Optics
  | 'block'
  | 'spring'
  | 'pulley'
  | 'mirror'
  | 'lens_convex'
  | 'lens_concave'
  | 'prism'
  | 'magnet'
  // Chemistry & Lab
  | 'beaker'
  | 'flask'
  | 'burner'
  | 'atom'
  // Biology & Geography
  | 'cell'
  | 'cloud'
  | 'sun'
  | 'mountain'
  // General / Math / CS
  | 'box'
  | 'circle'
  | 'diamond'
  | 'triangle'
  | 'label';

export interface SceneNode {
  id: string;
  symbol: SceneSymbolKind | string;
  col: number; // 1..12
  row: number; // 1..8
  label?: string;
  sublabel?: string;
  color?: string;
  pulse?: boolean;
}

export interface SceneEdge {
  from: string;
  to: string;
  style?: 'wire' | 'arrow' | 'double_arrow' | 'dashed' | 'ray' | 'bond';
  label?: string;
  color?: string;
  animate?: boolean;
}

export interface SceneGraphSpec {
  title?: string;
  caption?: string;
  nodes: SceneNode[];
  edges?: SceneEdge[];
}

const W = 360;
const H = 240;

function gridToPx(col: number, row: number) {
  const c = Math.max(1, Math.min(12, Number(col) || 6));
  const r = Math.max(1, Math.min(8, Number(row) || 4));
  return {
    x: 22 + ((c - 1) / 11) * (W - 44),
    y: 26 + ((r - 1) / 7) * (H - 52),
  };
}

function renderSymbol(sym: string, x: number, y: number, color: string, isDark: boolean) {
  const s = String(sym || 'box').toLowerCase().trim();
  const fillSoft = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(124,92,250,0.10)';

  switch (s) {
    case 'battery':
      return (
        <>
          <Line x1={x - 16} y1={y - 5} x2={x + 16} y2={y - 5} stroke="#EF4444" strokeWidth={3} />
          <Line x1={x - 9} y1={y + 5} x2={x + 9} y2={y + 5} stroke={color} strokeWidth={3} />
          <SvgText x={x + 18} y={y - 6} fontSize={9} fontWeight="bold" fill="#EF4444">+</SvgText>
          <SvgText x={x + 14} y={y + 10} fontSize={9} fontWeight="bold" fill={color}>−</SvgText>
        </>
      );
    case 'resistor':
      return (
        <Path
          d={`M ${x - 20} ${y} L ${x - 14} ${y} L ${x - 10} ${y - 8} L ${x - 4} ${y + 8} L ${x + 2} ${y - 8} L ${x + 8} ${y + 8} L ${x + 14} ${y} L ${x + 20} ${y}`}
          stroke={color}
          strokeWidth={2.4}
          fill="none"
          strokeLinejoin="round"
        />
      );
    case 'capacitor':
      return (
        <>
          <Line x1={x - 18} y1={y} x2={x - 4} y2={y} stroke={color} strokeWidth={2.2} />
          <Line x1={x - 4} y1={y - 12} x2={x - 4} y2={y + 12} stroke={color} strokeWidth={2.8} />
          <Line x1={x + 4} y1={y - 12} x2={x + 4} y2={y + 12} stroke={color} strokeWidth={2.8} />
          <Line x1={x + 4} y1={y} x2={x + 18} y2={y} stroke={color} strokeWidth={2.2} />
        </>
      );
    case 'lamp':
      return (
        <>
          <Circle cx={x} cy={y} r={14} stroke="#D97706" strokeWidth={2.2} fill="rgba(251,191,36,0.22)" />
          <Line x1={x - 9} y1={y - 9} x2={x + 9} y2={y + 9} stroke="#D97706" strokeWidth={2} />
          <Line x1={x - 9} y1={y + 9} x2={x + 9} y2={y - 9} stroke="#D97706" strokeWidth={2} />
        </>
      );
    case 'switch_open':
      return (
        <>
          <Circle cx={x - 12} cy={y} r={3} fill={color} />
          <Circle cx={x + 12} cy={y} r={3} fill={color} />
          <Line x1={x - 12} y1={y} x2={x + 10} y2={y - 13} stroke="#EF4444" strokeWidth={2.5} strokeLinecap="round" />
        </>
      );
    case 'switch_closed':
      return (
        <>
          <Circle cx={x - 12} cy={y} r={3} fill="#16A34A" />
          <Circle cx={x + 12} cy={y} r={3} fill="#16A34A" />
          <Line x1={x - 12} y1={y} x2={x + 12} y2={y} stroke="#16A34A" strokeWidth={2.8} />
        </>
      );
    case 'ammeter':
      return (
        <>
          <Circle cx={x} cy={y} r={14} stroke="#16A34A" strokeWidth={2.3} fill="rgba(34,197,94,0.16)" />
          <SvgText x={x} y={y + 4} fontSize={11} fontWeight="bold" textAnchor="middle" fill="#15803D">A</SvgText>
        </>
      );
    case 'voltmeter':
      return (
        <>
          <Circle cx={x} cy={y} r={14} stroke="#0284C7" strokeWidth={2.3} fill="rgba(14,165,233,0.16)" />
          <SvgText x={x} y={y + 4} fontSize={11} fontWeight="bold" textAnchor="middle" fill="#0369A1">V</SvgText>
        </>
      );
    case 'diode':
      return (
        <>
          <Polygon points={`${x - 11},${y - 10} ${x - 11},${y + 10} ${x + 8},${y}`} stroke={color} strokeWidth={2.2} fill={fillSoft} />
          <Line x1={x + 8} y1={y - 11} x2={x + 8} y2={y + 11} stroke={color} strokeWidth={2.6} />
        </>
      );
    case 'ground':
      return (
        <>
          <Line x1={x} y1={y - 10} x2={x} y2={y} stroke={color} strokeWidth={2.2} />
          <Line x1={x - 12} y1={y} x2={x + 12} y2={y} stroke={color} strokeWidth={2.4} />
          <Line x1={x - 8} y1={y + 5} x2={x + 8} y2={y + 5} stroke={color} strokeWidth={2.2} />
          <Line x1={x - 4} y1={y + 10} x2={x + 4} y2={y + 10} stroke={color} strokeWidth={2} />
        </>
      );
    case 'gate_and':
    case 'gate_nand':
      return (
        <>
          <Path d={`M ${x - 16} ${y - 14} L ${x - 2} ${y - 14} A 14 14 0 0 1 ${x - 2} ${y + 14} L ${x - 16} ${y + 14} Z`} stroke={color} strokeWidth={2.2} fill={fillSoft} />
          {s === 'gate_nand' && <Circle cx={x + 16} cy={y} r={3.5} stroke={color} strokeWidth={2} fill="#FFFFFF" />}
        </>
      );
    case 'gate_or':
    case 'gate_nor':
    case 'gate_xor':
      return (
        <>
          {s === 'gate_xor' && <Path d={`M ${x - 21} ${y - 14} Q ${x - 13} ${y} ${x - 21} ${y + 14}`} stroke={color} strokeWidth={2} fill="none" />}
          <Path d={`M ${x - 16} ${y - 14} Q ${x - 8} ${y} ${x - 16} ${y + 14} Q ${x + 6} ${y + 14} ${x + 16} ${y} Q ${x + 6} ${y - 14} ${x - 16} ${y - 14} Z`} stroke={color} strokeWidth={2.2} fill={fillSoft} />
          {(s === 'gate_nor') && <Circle cx={x + 19} cy={y} r={3.5} stroke={color} strokeWidth={2} fill="#FFFFFF" />}
        </>
      );
    case 'gate_not':
      return (
        <>
          <Polygon points={`${x - 14},${y - 13} ${x - 14},${y + 13} ${x + 11},${y}`} stroke={color} strokeWidth={2.2} fill={fillSoft} />
          <Circle cx={x + 15} cy={y} r={3.5} stroke={color} strokeWidth={2} fill="#FFFFFF" />
        </>
      );
    case 'block':
      return <Rect x={x - 22} y={y - 14} width={44} height={28} rx={4} stroke={color} strokeWidth={2.4} fill={fillSoft} />;
    case 'spring':
      return (
        <Path
          d={`M ${x - 22} ${y} L ${x - 15} ${y - 8} L ${x - 9} ${y + 8} L ${x - 3} ${y - 8} L ${x + 3} ${y + 8} L ${x + 9} ${y - 8} L ${x + 15} ${y + 8} L ${x + 22} ${y}`}
          stroke={color}
          strokeWidth={2.2}
          fill="none"
        />
      );
    case 'pulley':
      return (
        <>
          <Circle cx={x} cy={y} r={14} stroke={color} strokeWidth={2.4} fill={fillSoft} />
          <Circle cx={x} cy={y} r={3.5} fill={color} />
        </>
      );
    case 'mirror':
      return <Rect x={x - 4} y={y - 24} width={8} height={48} rx={2} stroke="#475569" strokeWidth={2} fill="rgba(148,163,184,0.35)" />;
    case 'lens_convex':
      return <Path d={`M ${x} ${y - 26} Q ${x + 14} ${y} ${x} ${y + 26} Q ${x - 14} ${y} ${x} ${y - 26} Z`} stroke="#0284C7" strokeWidth={2.2} fill="rgba(56,189,248,0.22)" />;
    case 'lens_concave':
      return <Path d={`M ${x - 10} ${y - 24} L ${x + 10} ${y - 24} Q ${x + 2} ${y} ${x + 10} ${y + 24} L ${x - 10} ${y + 24} Q ${x - 2} ${y} ${x - 10} ${y - 24} Z`} stroke="#0284C7" strokeWidth={2.2} fill="rgba(56,189,248,0.22)" />;
    case 'prism':
      return <Polygon points={`${x},${y - 22} ${x - 22},${y + 18} ${x + 22},${y + 18}`} stroke="#0284C7" strokeWidth={2.2} fill="rgba(56,189,248,0.18)" />;
    case 'magnet':
      return (
        <>
          <Rect x={x - 22} y={y - 10} width={22} height={20} stroke="#EF4444" strokeWidth={2} fill="rgba(239,68,68,0.25)" />
          <Rect x={x} y={y - 10} width={22} height={20} stroke="#2563EB" strokeWidth={2} fill="rgba(37,99,235,0.25)" />
          <SvgText x={x - 11} y={y + 4} fontSize={9.5} fontWeight="bold" textAnchor="middle" fill="#B91C1C">N</SvgText>
          <SvgText x={x + 11} y={y + 4} fontSize={9.5} fontWeight="bold" textAnchor="middle" fill="#1D4ED8">S</SvgText>
        </>
      );
    case 'beaker':
      return (
        <>
          <Path d={`M ${x - 16} ${y - 18} L ${x - 16} ${y + 14} Q ${x - 16} ${y + 18} ${x - 12} ${y + 18} L ${x + 12} ${y + 18} Q ${x + 16} ${y + 18} ${x + 16} ${y + 14} L ${x + 16} ${y - 18}`} stroke="#0284C7" strokeWidth={2.2} fill="rgba(56,189,248,0.16)" />
          <Line x1={x - 16} y1={y + 2} x2={x + 16} y2={y + 2} stroke="#0EA5E9" strokeWidth={1.6} />
        </>
      );
    case 'flask':
      return <Path d={`M ${x - 6} ${y - 20} L ${x - 6} ${y - 8} L ${x - 18} ${y + 16} L ${x + 18} ${y + 16} L ${x + 6} ${y - 8} L ${x + 6} ${y - 20}`} stroke="#7C3AED" strokeWidth={2.2} fill="rgba(124,92,250,0.16)" />;
    case 'burner':
      return (
        <>
          <Path d={`M ${x} ${y - 16} Q ${x + 8} ${y - 4} ${x} ${y + 2} Q ${x - 8} ${y - 4} ${x} ${y - 16} Z`} fill="#F97316" />
          <Rect x={x - 8} y={y + 2} width={16} height={14} rx={2} stroke="#475569" strokeWidth={2} fill="#CBD5E1" />
        </>
      );
    case 'atom':
      return (
        <>
          <Circle cx={x} cy={y} r={16} stroke={color} strokeWidth={1.6} strokeDasharray="3,3" fill="none" />
          <Circle cx={x} cy={y} r={6} fill={color} />
          <Circle cx={x + 16} cy={y} r={2.8} fill="#0EA5E9" />
          <Circle cx={x - 16} cy={y} r={2.8} fill="#0EA5E9" />
        </>
      );
    case 'cell':
      return (
        <>
          <Circle cx={x} cy={y} r={18} stroke="#16A34A" strokeWidth={2.4} fill="rgba(34,197,94,0.16)" />
          <Circle cx={x - 4} cy={y - 2} r={6} stroke="#7C3AED" strokeWidth={1.8} fill="rgba(124,92,250,0.28)" />
        </>
      );
    case 'cloud':
      return <Path d={`M ${x - 16} ${y + 8} Q ${x - 22} ${y + 8} ${x - 22} ${y + 2} Q ${x - 22} ${y - 6} ${x - 12} ${y - 6} Q ${x - 8} ${y - 16} ${x + 4} ${y - 14} Q ${x + 16} ${y - 14} ${x + 18} ${y - 4} Q ${x + 24} ${y - 2} ${x + 22} ${y + 6} Q ${x + 20} ${y + 8} ${x + 14} ${y + 8} Z`} stroke="#0284C7" strokeWidth={2} fill="rgba(186,230,253,0.45)" />;
    case 'sun':
      return <Circle cx={x} cy={y} r={14} stroke="#F59E0B" strokeWidth={2.4} fill="rgba(251,191,36,0.45)" />;
    case 'mountain':
      return <Polygon points={`${x - 24},${y + 16} ${x - 4},${y - 16} ${x + 12},${y + 4} ${x + 20},${y - 8} ${x + 28},${y + 16}`} stroke="#64748B" strokeWidth={2.2} fill="rgba(148,163,184,0.25)" />;
    case 'circle':
      return <Circle cx={x} cy={y} r={16} stroke={color} strokeWidth={2.2} fill={fillSoft} />;
    case 'diamond':
      return <Polygon points={`${x},${y - 16} ${x + 22},${y} ${x},${y + 16} ${x - 22},${y}`} stroke={color} strokeWidth={2.2} fill={fillSoft} />;
    case 'triangle':
      return <Polygon points={`${x},${y - 16} ${x - 20},${y + 15} ${x + 20},${y + 15}`} stroke={color} strokeWidth={2.2} fill={fillSoft} />;
    case 'label':
      return null;
    default: // 'box'
      return <Rect x={x - 30} y={y - 15} width={60} height={30} rx={8} stroke={color} strokeWidth={2.2} fill={fillSoft} />;
  }
}

export function UniversalSceneGraphWidget({ spec }: { spec: SceneGraphSpec }) {
  const { colors, isDark } = useTheme();
  const nodes = Array.isArray(spec.nodes) ? spec.nodes : [];
  const edges = Array.isArray(spec.edges) ? spec.edges : [];

  const hasAnim = edges.some((e) => e.animate) || nodes.some((n) => n.pulse);
  const [showLabels, setShowLabels] = useState(true);
  const [fullscreen, setFullscreen] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [playing, setPlaying] = useState(hasAnim);
  const [speed, setSpeed] = useState<0.5 | 1 | 2>(1);
  const [animT, setAnimT] = useState(0);

  useEffect(() => {
    if (!hasAnim || !playing) return;
    const id = setInterval(() => {
      setAnimT((prev) => (prev + 0.025 * speed) % 1);
    }, 45);
    return () => clearInterval(id);
  }, [hasAnim, playing, speed]);

  const nodePositions = useMemo(() => {
    const map = new Map<string, { node: SceneNode; x: number; y: number }>();
    for (const n of nodes) {
      const pos = gridToPx(n.col, n.row);
      map.set(n.id, { node: n, x: pos.x, y: pos.y });
    }
    return map;
  }, [nodes]);

  if (nodes.length === 0) return null;

  const gridColor = isDark ? 'rgba(255,255,255,0.045)' : 'rgba(15,23,42,0.05)';

  const renderSvg = (heightVal: number) => {
    const vbW = W / zoom;
    const vbH = H / zoom;
    const vbX = (W - vbW) / 2;
    const vbY = (H - vbH) / 2;

    return (
      <Svg width="100%" height={heightVal} viewBox={`${vbX.toFixed(1)} ${vbY.toFixed(1)} ${vbW.toFixed(1)} ${vbH.toFixed(1)}`}>
        {/* Blueprint grid */}
        {Array.from({ length: 11 }, (_, i) => (
          <Line key={`gx-${i}`} x1={(i + 1) * 30} y1={0} x2={(i + 1) * 30} y2={H} stroke={gridColor} strokeWidth={1} />
        ))}
        {Array.from({ length: 7 }, (_, i) => (
          <Line key={`gy-${i}`} x1={0} y1={(i + 1) * 30} x2={W} y2={(i + 1) * 30} stroke={gridColor} strokeWidth={1} />
        ))}

        {/* Connectors / Edges */}
        {edges.map((e, idx) => {
          const a = nodePositions.get(e.from);
          const b = nodePositions.get(e.to);
          if (!a || !b) return null;
          const color = e.color || '#64748B';
          const isWire = e.style === 'wire';
          const isDashed = e.style === 'dashed';
          const hasHead = e.style === 'arrow' || e.style === 'double_arrow' || e.style === 'ray';

          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const dist = Math.max(1, Math.hypot(dx, dy));
          const pad = 20;
          const sx = a.x + (dx / dist) * Math.min(pad, dist * 0.3);
          const sy = a.y + (dy / dist) * Math.min(pad, dist * 0.3);
          const ex = b.x - (dx / dist) * Math.min(pad, dist * 0.3);
          const ey = b.y - (dy / dist) * Math.min(pad, dist * 0.3);

          const angle = Math.atan2(ey - sy, ex - sx);
          const headLen = 8;
          const p1x = ex - headLen * Math.cos(angle - Math.PI / 6);
          const p1y = ey - headLen * Math.sin(angle - Math.PI / 6);
          const p2x = ex - headLen * Math.cos(angle + Math.PI / 6);
          const p2y = ey - headLen * Math.sin(angle + Math.PI / 6);

          // Animated dot position
          const t = (animT + idx * 0.18) % 1;
          const ax = isWire
            ? t < 0.5
              ? a.x + (b.x - a.x) * (t * 2)
              : b.x
            : sx + (ex - sx) * t;
          const ay = isWire
            ? t < 0.5
              ? a.y
              : a.y + (b.y - a.y) * ((t - 0.5) * 2)
            : sy + (ey - sy) * t;

          return (
            <React.Fragment key={`edge-${idx}`}>
              {isWire ? (
                <Path
                  d={`M ${a.x} ${a.y} L ${b.x} ${a.y} L ${b.x} ${b.y}`}
                  stroke={color}
                  strokeWidth={2.2}
                  fill="none"
                  strokeLinejoin="round"
                />
              ) : (
                <Line
                  x1={sx}
                  y1={sy}
                  x2={ex}
                  y2={ey}
                  stroke={color}
                  strokeWidth={2.2}
                  strokeDasharray={isDashed ? '5,4' : undefined}
                  strokeLinecap="round"
                />
              )}
              {hasHead && (
                <Polygon
                  points={`${ex.toFixed(1)},${ey.toFixed(1)} ${p1x.toFixed(1)},${p1y.toFixed(1)} ${p2x.toFixed(1)},${p2y.toFixed(1)}`}
                  fill={color}
                />
              )}
              {e.animate && (
                <>
                  <Circle cx={ax} cy={ay} r={6.5} fill={e.color || '#FF6B4A'} opacity={0.28} />
                  <Circle cx={ax} cy={ay} r={3.6} fill={e.color || '#FF6B4A'} stroke="#FFFFFF" strokeWidth={1.2} />
                </>
              )}
              {showLabels && e.label && (() => {
                const isVertical = !isWire && Math.abs(ex - sx) < Math.abs(ey - sy);
                const lx = isWire
                  ? (a.x + b.x) / 2
                  : isVertical
                    ? (sx + ex) / 2 + 16
                    : (sx + ex) / 2;
                const ly = isWire
                  ? a.y - 6
                  : isVertical
                    ? (sy + ey) / 2 + 3
                    : (sy + ey) / 2 - 6;
                return (
                  <SvgText
                    x={lx}
                    y={ly}
                    fontSize={9}
                    fontWeight="bold"
                    textAnchor={isVertical ? 'start' : 'middle'}
                    fill={color}
                  >
                    {e.label}
                  </SvgText>
                );
              })()}
            </React.Fragment>
          );
        })}

        {/* Nodes / Scientific Symbols */}
        {Array.from(nodePositions.values()).map(({ node, x, y }) => {
          const color = node.color || '#7C3AED';
          const sym = String(node.symbol || 'box').toLowerCase().trim();
          const iconSymbols = new Set([
            'battery',
            'resistor',
            'capacitor',
            'lamp',
            'switch_open',
            'switch_closed',
            'ammeter',
            'voltmeter',
            'diode',
            'earth',
            'sun',
            'moon',
            'cell',
            'nucleus',
            'atom',
            'beaker',
            'flask',
            'magnet',
            'prism',
            'lens',
            'pulley',
            'spring',
            'wave',
            'person',
            'heart',
            'lung',
            'leaf',
          ]);
          const isBoxOrLabel = !iconSymbols.has(sym);
          return (
            <React.Fragment key={node.id}>
              {renderSymbol(node.symbol, x, y, color, isDark)}
              {showLabels && node.label && (
                <SvgText
                  x={x}
                  y={isBoxOrLabel ? y + 4 : y + 27}
                  fontSize={9.5}
                  fontWeight="bold"
                  textAnchor="middle"
                  fill={colors.text}
                >
                  {node.label}
                </SvgText>
              )}
              {showLabels && node.sublabel && (
                <SvgText
                  x={x}
                  y={isBoxOrLabel ? y + 25 : y + 38}
                  fontSize={8.5}
                  fontWeight="600"
                  textAnchor="middle"
                  fill={colors.textMuted}
                >
                  {node.sublabel}
                </SvgText>
              )}
            </React.Fragment>
          );
        })}
      </Svg>
    );
  };

  return (
    <View style={[styles.wrap, { backgroundColor: isDark ? '#16201C' : '#F8FBFF', borderColor: colors.border }]}>
      <View style={styles.topRow}>
        <Text style={[styles.title, { color: colors.text }]} numberOfLines={2}>
          {spec.title ?? 'Interactive Scientific Diagram'}
        </Text>
        <View style={{ flexDirection: 'row', gap: 4 }}>
          <AnimatedPressable onPress={() => setShowLabels((v) => !v)} style={[styles.miniPill, { backgroundColor: colors.surfaceMuted }]}>
            <Text style={{ fontSize: 10, fontWeight: '800', color: colors.text }}>{showLabels ? 'Labels' : 'Hidden'}</Text>
          </AnimatedPressable>
          <AnimatedPressable onPress={() => setZoom((z) => (z >= 1.4 ? 1 : Number((z + 0.2).toFixed(1))))} style={[styles.miniPill, { backgroundColor: colors.surfaceMuted }]}>
            <Ionicons name="search-outline" size={12} color={colors.text} />
          </AnimatedPressable>
          <AnimatedPressable onPress={() => setFullscreen(true)} style={[styles.miniPill, { backgroundColor: colors.surfaceMuted }]}>
            <Ionicons name="expand-outline" size={12} color={colors.text} />
          </AnimatedPressable>
        </View>
      </View>

      {renderSvg(244)}

      {hasAnim && (
        <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 6 }}>
          <AnimatedPressable
            onPress={() => setPlaying((p) => !p)}
            style={[styles.miniPill, { backgroundColor: playing ? colors.coral : colors.surfaceMuted, flexDirection: 'row', alignItems: 'center', gap: 4 }]}
          >
            <Ionicons name={playing ? 'pause' : 'play'} size={12} color={playing ? '#FFFFFF' : colors.text} />
            <Text style={{ fontSize: 10.5, fontWeight: '800', color: playing ? '#FFFFFF' : colors.text }}>
              {playing ? 'Pause' : 'Play'}
            </Text>
          </AnimatedPressable>
          <AnimatedPressable onPress={() => { setAnimT(0); setPlaying(true); }} style={[styles.miniPill, { backgroundColor: colors.surfaceMuted, flexDirection: 'row', alignItems: 'center', gap: 3 }]}>
            <Ionicons name="refresh" size={12} color={colors.text} />
            <Text style={{ fontSize: 10.5, fontWeight: '700', color: colors.text }}>Replay</Text>
          </AnimatedPressable>
          <AnimatedPressable onPress={() => setSpeed((s) => (s === 0.5 ? 1 : s === 1 ? 2 : 0.5))} style={[styles.miniPill, { backgroundColor: colors.surfaceMuted }]}>
            <Text style={{ fontSize: 10.5, fontWeight: '800', color: colors.purple }}>{speed}x</Text>
          </AnimatedPressable>
        </View>
      )}

      {spec.caption && <Text style={[styles.caption, { color: colors.purple }]}>{spec.caption}</Text>}

      <Modal visible={fullscreen} animationType="fade" onRequestClose={() => setFullscreen(false)}>
        <SafeAreaView style={{ flex: 1, backgroundColor: isDark ? '#111815' : '#F8FBFF', padding: 16, justifyContent: 'center', gap: 14 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Text style={{ color: colors.text, fontSize: 17, fontWeight: '900', flex: 1 }}>{spec.title ?? 'Interactive Diagram'}</Text>
            <AnimatedPressable onPress={() => setFullscreen(false)} style={[styles.miniPill, { backgroundColor: colors.coral, paddingHorizontal: 14, paddingVertical: 7 }]}>
              <Text style={{ color: '#FFFFFF', fontWeight: '800', fontSize: 13 }}>Close</Text>
            </AnimatedPressable>
          </View>
          {renderSvg(360)}
          {spec.caption && <Text style={{ color: colors.textSecondary, fontSize: 14, textAlign: 'center', lineHeight: 20 }}>{spec.caption}</Text>}
        </SafeAreaView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 12,
    marginTop: 8,
    gap: 8,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  title: { flex: 1, fontSize: 13.5, fontWeight: '800' },
  miniPill: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
  },
  caption: {
    fontSize: 11.5,
    fontWeight: '700',
    textAlign: 'center',
    lineHeight: 16,
  },
});
