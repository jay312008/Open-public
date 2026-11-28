import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { AppBackground } from '@/components/AppBackground';
import { BrandHeader } from '@/components/BrandHeader';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import { ChatVisualWidget, ChatWidgetSpec } from '@/components/chat/ChatVisualWidget';
import { CodeSandboxModal } from '@/components/visuals/CodeSandboxModal';
import { useTheme } from '@/theme/ThemeContext';

const CANVAS_CAPABILITIES = [
  { name: 'Scientific SVG Canvas (340×220)', items: 'Lines, Dashed Lines, Vector Arrows, Polygons/Triangles, Angle Arcs, 90° Right-Angle Markers, Circles, Rectangles, Curved Paths, Collision-Free Labels, Zoom, Fullscreen & Animations' },
  { name: 'Interactive Math Function Plotter', items: 'Live y = f(x) plotting (linear, quadratic, cubic, trig, exp, log), Zoom +/-, Editable Equation Input, Live Coordinate Tracer' },
  { name: 'Interactive Wave Simulator', items: 'Transverse Waves (Crest, Trough, Amplitude, Wavelength) & Longitudinal Waves (Compressions, Rarefactions) with live Frequency & Amplitude controls' },
  { name: 'Logic Gates & Digital Circuits', items: 'Parametric IEEE symbols for AND, OR, NOT, NAND, NOR, XOR gates + dynamic Truth Tables' },
  { name: 'Chemistry Molecule & Periodic Table', items: 'Custom Dot-and-Cross Electron Shells for ANY elements/ions, Covalent/Organic Atom-Bond Structures, Interactive 3D Molecules (H₂O, CH₄), Interactive Periodic Table' },
  { name: 'Excel-Style Data Tables & Charts', items: 'Scrollable structured Comparison Tables, Truth Tables, Bar Charts & Interactive Formula Calculators' },
  { name: 'Isolated Code Sandbox (HTML5 Canvas)', items: 'Live editable HTML/CSS/JS/Canvas simulations (e.g. Projectile Motion) running inside a strictly sandboxed iframe' },
];

const LIVE_DEMOS: { id: string; label: string; widget: ChatWidgetSpec }[] = [
  {
    id: 'circuit_scene',
    label: 'Scene Graph Circuit',
    widget: {
      type: 'scene_graph',
      title: 'Parallel Resistor Circuit (Universal 12×8 Scene Graph)',
      nodes: [
        { id: 'bat', symbol: 'battery', col: 2, row: 4, label: '12V Cell', color: '#334155' },
        { id: 'sw', symbol: 'switch_closed', col: 5, row: 2, label: 'Switch', color: '#16A34A' },
        { id: 'amp', symbol: 'ammeter', col: 8, row: 2, label: 'Ammeter', color: '#16A34A' },
        { id: 'r1', symbol: 'resistor', col: 10, row: 4, label: 'R1 = 6 Ω', color: '#7C3AED' },
        { id: 'r2', symbol: 'resistor', col: 10, row: 7, label: 'R2 = 12 Ω', color: '#2563EB' },
        { id: 'volt', symbol: 'voltmeter', col: 6, row: 6, label: 'Voltmeter', color: '#0284C7' },
      ],
      edges: [
        { from: 'bat', to: 'sw', style: 'wire', color: '#16A34A', animate: true, label: 'I' },
        { from: 'sw', to: 'amp', style: 'wire', color: '#16A34A', animate: true },
        { from: 'amp', to: 'r1', style: 'wire', color: '#7C3AED', animate: true },
        { from: 'amp', to: 'r2', style: 'wire', color: '#2563EB', animate: true },
        { from: 'r1', to: 'bat', style: 'wire', color: '#475569' },
        { from: 'r2', to: 'bat', style: 'wire', color: '#475569' },
        { from: 'volt', to: 'r1', style: 'dashed', color: '#0284C7', label: 'Parallel V' },
      ],
      caption: 'Composed dynamically from 34 universal symbols on the 12×8 grid with animated current flow.',
    },
  },
  {
    id: 'wave',
    label: 'Wave Simulator',
    widget: {
      type: 'wave',
      title: 'Interactive Transverse Wave',
      variant: 'transverse',
      frequency: 2,
      amplitude: 34,
      caption: 'Adjust frequency and amplitude live.',
    },
  },
  {
    id: 'gates',
    label: 'Logic Gates',
    widget: {
      type: 'logic_gates',
      title: 'Parametric IEEE Logic Gates (AND, OR, NOT)',
      gates: ['AND', 'OR', 'NOT'],
      caption: 'Exact parametric IEEE gate symbols rendered dynamically.',
    },
  },
  {
    id: 'plot',
    label: 'Function Plot',
    widget: {
      type: 'function_plot',
      title: 'Quadratic Graph: y = x² − 4',
      expression: 'x^2 - 4',
      xMin: -5,
      xMax: 5,
      points: [
        { x: -2, y: 0, label: '(-2,0)' },
        { x: 0, y: -4, label: 'Vertex' },
        { x: 2, y: 0, label: '(2,0)' },
      ],
      caption: 'Edit the equation or trace points live.',
    },
  },
  {
    id: 'molecule',
    label: 'Chemistry Shells',
    widget: {
      type: 'molecule',
      title: 'Ionic Bonding — Magnesium Oxide (Mg²⁺O²⁻)',
      shells: [
        { symbol: 'Mg', charge: '2+', rings: [2, 8], style: 'cross' },
        { symbol: 'O', charge: '2−', rings: [2, 8], style: 'dot' },
      ],
      caption: 'Parametric shell renderer works for ANY elements & charges.',
    },
  },
  {
    id: 'model3d',
    label: '3D Molecule',
    widget: {
      type: 'model_3d',
      preset3d: 'water_h2o',
      title: 'Interactive 3D Water Molecule (H₂O)',
    },
  },
  {
    id: 'table',
    label: 'Data Table',
    widget: {
      type: 'table',
      title: 'Logic Gates Truth Table',
      headers: ['A', 'B', 'AND', 'OR', 'XOR'],
      rows: [
        ['0', '0', '0', '0', '0'],
        ['0', '1', '0', '1', '1'],
        ['1', '0', '0', '1', '1'],
        ['1', '1', '1', '1', '0'],
      ],
      caption: 'Scrollable spreadsheet-style table.',
    },
  },
];

export default function CanvasStudioScreen() {
  const { colors } = useTheme();
  const [selectedDemo, setSelectedDemo] = useState(LIVE_DEMOS[0].id);
  const [sandboxOpen, setSandboxOpen] = useState(false);

  const activeDemo = LIVE_DEMOS.find((d) => d.id === selectedDemo) ?? LIVE_DEMOS[0];

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe} edges={['top']}>
        <BrandHeader showBack title="LearnyMol Canvas Studio" />
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.heading, { color: colors.text }]}>
              Live Interactive Canvas Preview
            </Text>
            <Text style={{ color: colors.textSecondary, fontSize: 13.5, lineHeight: 20 }}>
              Tap any engine module below to inspect how LearnyMol renders diagrams, graphs, waves, logic gates, chemistry shells, 3D models, and tables.
            </Text>

            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 4 }}>
              {LIVE_DEMOS.map((d) => {
                const active = d.id === selectedDemo;
                return (
                  <AnimatedPressable
                    key={d.id}
                    onPress={() => setSelectedDemo(d.id)}
                    style={[
                      styles.pill,
                      {
                        backgroundColor: active ? colors.coral : colors.surfaceMuted,
                      },
                    ]}
                  >
                    <Text style={{ color: active ? '#FFFFFF' : colors.text, fontWeight: '800', fontSize: 12.5 }}>
                      {d.label}
                    </Text>
                  </AnimatedPressable>
                );
              })}
            </ScrollView>

            <ChatVisualWidget widget={activeDemo.widget} />

            <AnimatedPressable
              onPress={() => setSandboxOpen(true)}
              style={[styles.ctaBtn, { backgroundColor: colors.purple }]}
            >
              <Ionicons name="code-slash" size={16} color="#FFFFFF" />
              <Text style={{ color: '#FFFFFF', fontWeight: '800', fontSize: 13.5 }}>
                Open Live HTML5 Code Sandbox
              </Text>
            </AnimatedPressable>
          </View>

          <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.heading, { color: colors.text }]}>
              Complete Canvas Capabilities
            </Text>
            {CANVAS_CAPABILITIES.map((cap) => (
              <View key={cap.name} style={[styles.capRow, { borderTopColor: colors.border }]}>
                <Text style={{ color: colors.text, fontSize: 14, fontWeight: '800' }}>{cap.name}</Text>
                <Text style={{ color: colors.textSecondary, fontSize: 13, lineHeight: 19 }}>{cap.items}</Text>
              </View>
            ))}
          </View>
        </ScrollView>

        <CodeSandboxModal
          visible={sandboxOpen}
          onClose={() => setSandboxOpen(false)}
          initialTitle="LearnyMol Canvas Studio — Live Code Sandbox"
        />
      </SafeAreaView>
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { paddingHorizontal: 16, paddingBottom: 40, gap: 14 },
  card: { borderRadius: 20, borderWidth: 1, padding: 15, gap: 10 },
  heading: { fontSize: 17, fontWeight: '900' },
  pill: { paddingHorizontal: 13, paddingVertical: 8, borderRadius: 999 },
  ctaBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    borderRadius: 999,
    marginTop: 4,
  },
  capRow: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 10,
    gap: 3,
  },
});
