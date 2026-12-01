import React, { useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { AppBackground } from '@/components/AppBackground';
import { BrandHeader } from '@/components/BrandHeader';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import { ChatVisualWidget, ChatWidgetSpec } from '@/components/chat/ChatVisualWidget';
import { CodeSandboxModal } from '@/components/visuals/CodeSandboxModal';
import { validateScene } from '@/services/visuals/SceneSpec';
import { useTheme } from '@/theme/ThemeContext';

const CANVAS_CAPABILITIES = [
  { name: 'Generative Interactive Simulation Engine (sim_scene)', items: 'Original AI-generated 2D simulations with student variable sliders, live derived scientific calculations, play/pause animation loops, and cause-and-effect state feedback for physics, optics, math, and chemistry' },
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
    id: 'optics_snell',
    label: 'Optics: Snell Law',
    widget: {
      type: 'sim_scene',
      title: "Snell's Law Ray Refraction (Air → Glass/Water)",
      caption: 'Adjust incidence angle θ₁ or refractive index n₂ to see the refracted ray bend toward the normal.',
      simScene: {
        title: "Snell's Law Ray Refraction",
        objective: 'Explore how light bends when entering a denser medium (n₁ sin θ₁ = n₂ sin θ₂).',
        view: { xMin: -10, xMax: 10, yMin: -6, yMax: 6 },
        variables: [
          { name: 'theta1', label: 'Incidence θ₁', min: 5, max: 80, value: 45, step: 5, unit: '°' },
          { name: 'n2', label: 'Index n₂', min: 1.0, max: 2.4, value: 1.5, step: 0.1 },
        ],
        derived: [
          { name: 'rad1', label: 'θ₁ (rad)', expr: 'theta1 * pi / 180', decimals: 2 },
          { name: 'theta2', label: 'Refracted θ₂', expr: 'asin(min(0.999, sin(theta1 * pi / 180) / n2)) * 180 / pi', unit: '°', decimals: 1 },
          { name: 'rad2', label: 'θ₂ (rad)', expr: 'asin(min(0.999, sin(theta1 * pi / 180) / n2))', decimals: 2 },
        ],
        elements: [
          { kind: 'rect', x: -10, y: 0, w: 20, h: 6, fill: '#DBEAFE', color: 'none' },
          { kind: 'line', x1: -10, y1: 0, x2: 10, y2: 0, color: '#2563EB', strokeWidth: 2 },
          { kind: 'line', x1: 0, y1: -5.5, x2: 0, y2: 5.5, color: '#64748B', dashed: true, strokeWidth: 1.5 },
          { kind: 'arrow', x1: '-5 * sin(rad1)', y1: '5 * cos(rad1)', x2: 0, y2: 0, color: '#EF4444', strokeWidth: 2.5 },
          { kind: 'arrow', x1: 0, y1: 0, x2: '5 * sin(rad2)', y2: '-5 * cos(rad2)', color: '#7C3AED', strokeWidth: 2.5 },
          { kind: 'text', x: -7, y: 4.6, text: 'Air (n₁ = 1.0)', color: '#334155', fontSize: 10 },
          { kind: 'text', x: -6.5, y: -4.8, text: 'Medium (n₂ = {n2})', color: '#1D4ED8', fontSize: 10 },
          { kind: 'text', x: 5.5, y: 4.5, text: 'θ₁ = {theta1}°', color: '#EF4444', fontSize: 11 },
          { kind: 'text', x: 5.5, y: -4.5, text: 'θ₂ = {theta2}°', color: '#7C3AED', fontSize: 11 },
        ],
      },
    },
  },
  {
    id: 'projectile_sim',
    label: 'Projectile Sim',
    widget: {
      type: 'sim_scene',
      title: 'Interactive Projectile Motion',
      caption: 'Adjust launch speed and angle to observe live Range, Max Height, and animated flight.',
      simScene: {
        title: 'Projectile Motion Lab',
        objective: 'See how launch speed v₀ and angle θ control trajectory range and peak height.',
        view: { xMin: -2, xMax: 65, yMin: -2, yMax: 35 },
        variables: [
          { name: 'v0', label: 'Speed v₀', min: 10, max: 25, value: 20, step: 2, unit: 'm/s' },
          { name: 'ang', label: 'Angle θ', min: 15, max: 75, value: 45, step: 5, unit: '°' },
        ],
        derived: [
          { name: 'rad', label: 'rad', expr: 'ang * pi / 180', decimals: 2 },
          { name: 'T', label: 'Flight Time', expr: '2 * v0 * sin(rad) / 9.81', unit: 's', decimals: 2 },
          { name: 'R', label: 'Range', expr: 'v0 * cos(rad) * T', unit: 'm', decimals: 1 },
          { name: 'H', label: 'Max Height', expr: '(v0 * sin(rad))^2 / (2 * 9.81)', unit: 'm', decimals: 1 },
        ],
        time: { duration: 3.2, loop: true },
        elements: [
          { kind: 'line', x1: -2, y1: 0, x2: 65, y2: 0, color: '#16A34A', strokeWidth: 2 },
          {
            kind: 'polyline',
            color: '#2563EB',
            strokeWidth: 2,
            dashed: true,
            param: { from: 0, to: 'T', steps: 36, x: 'v0 * cos(rad) * s', y: 'v0 * sin(rad) * s - 4.905 * s^2' },
          },
          {
            kind: 'circle',
            cx: 'v0 * cos(rad) * min(t, T)',
            cy: 'max(0, v0 * sin(rad) * min(t, T) - 4.905 * min(t, T)^2)',
            r: 6,
            fill: '#FF6B4A',
            color: '#C2410C',
          },
          { kind: 'text', x: 'R / 2', y: 'H + 2.5', text: 'Peak {H}m', color: '#7C3AED', fontSize: 10 },
        ],
      },
    },
  },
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
  const { sceneJson } = useLocalSearchParams<{ sceneJson?: string }>();

  const importedDemo = useMemo(() => {
    if (!sceneJson) return null;
    try {
      const parsed = JSON.parse(sceneJson);
      const valid = validateScene(parsed);
      if (valid.ok && valid.spec) {
        return {
          id: 'imported_chat_scene',
          label: 'From Chat',
          widget: {
            type: 'sim_scene' as const,
            title: valid.spec.title ?? 'Chat Simulation',
            caption: valid.spec.caption,
            simScene: valid.spec,
          },
        };
      }
    } catch {
      // ignore invalid route payload
    }
    return null;
  }, [sceneJson]);

  const allDemos = useMemo(
    () => (importedDemo ? [importedDemo, ...LIVE_DEMOS] : LIVE_DEMOS),
    [importedDemo]
  );

  const [selectedDemo, setSelectedDemo] = useState(
    importedDemo ? importedDemo.id : LIVE_DEMOS[0].id
  );
  const [sandboxOpen, setSandboxOpen] = useState(false);

  useEffect(() => {
    if (importedDemo) setSelectedDemo(importedDemo.id);
  }, [importedDemo]);

  const activeDemo = allDemos.find((d) => d.id === selectedDemo) ?? allDemos[0];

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
              Tap any engine module below to inspect how LearnyMol renders interactive simulations, diagrams, graphs, waves, logic gates, chemistry shells, 3D models, and tables.
            </Text>

            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 4 }}>
              {allDemos.map((d) => {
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
