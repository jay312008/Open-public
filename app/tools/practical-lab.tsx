import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { AppBackground } from '@/components/AppBackground';
import { BrandHeader } from '@/components/BrandHeader';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import { HorizontalScrollHint } from '@/components/HorizontalScrollHint';
import { CompanionAvatar } from '@/components/CompanionAvatar';
import { playSound } from '@/services/sound/SoundManager';
import { ChatVisualWidget } from '@/components/chat/ChatVisualWidget';
import { Interactive3DPendulumSim } from '@/components/practical/Interactive3DPendulumSim';
import {
  PracticalDataWorkspace,
  PracticalMeasurementRow,
} from '@/components/practical/PracticalDataWorkspace';
import { planPracticalVisualization } from '@/services/practical/VisualizationPlanner';
import { YouTubeVideoSection } from '@/components/YouTubeVideoSection';
import { formatMathText } from '@/lib/formatMathText';
import { useRouter } from 'expo-router';
import { useTheme } from '@/theme/ThemeContext';
import { useApp } from '@/store/AppContext';
import { requireCoins } from '@/lib/coinGuard';

const STORAGE_KEY = '@learnymol_practical_lab_state_v1';

interface PracticalGuide {
  experimentTitle: string;
  subject: string;
  objective: string;
  apparatus: { name: string; purpose: string }[];
  procedure: string[];
  tableSpec: {
    mode: 'pendulum_t2_vs_l' | 'generic_y_vs_x';
    xLabel: string;
    yRawLabel: string;
    yPlotLabel: string;
  };
  precautions: string[];
  sourcesOfError: string[];
  guidedQuestions: { question: string; hint: string; modelGuidance: string }[];
  unclearWarning?: string;
}

const DEFAULT_PENDULUM_GUIDE: PracticalGuide = {
  experimentTitle: 'Simple Pendulum — Determination of Acceleration Due to Gravity (g)',
  subject: 'Physics',
  objective: 'Investigate how the period T of a simple pendulum depends on length L and determine g from a graph of T² against L.',
  apparatus: [
    { name: 'Retort stand, boss & clamp', purpose: 'Holds the split cork firmly to provide a fixed pivot point.' },
    { name: 'Inextensible string & spherical bob', purpose: 'Forms the oscillating simple pendulum of measurable length L.' },
    { name: 'Metre rule', purpose: 'Measures length L from the point of suspension to the center of mass of the bob.' },
    { name: 'Stopwatch', purpose: 'Times 20 complete oscillations to minimize human reaction-time error.' },
  ],
  procedure: [
    'Clamp the string between two halves of a split cork so the pivot point is sharp and fixed.',
    'Measure length L = 0.40 m from the bottom of the cork to the center of the bob using a metre rule.',
    'Displace the bob through a small angle (θ ≤ 15°) and release it smoothly without spin.',
    'Start the stopwatch as the bob passes the equilibrium mark and time 20 complete oscillations (t₂₀).',
    'Calculate T = t₂₀ / 20 and T². Repeat for L = 0.60, 0.80, 1.00, and 1.20 m.',
    'Plot a graph of T² (y-axis) against L (x-axis), find the gradient m, and calculate g = 4π² / m.',
  ],
  tableSpec: {
    mode: 'pendulum_t2_vs_l',
    xLabel: 'Length L (m)',
    yRawLabel: 'Time 20 osc (s)',
    yPlotLabel: 'T² (s²)',
  },
  precautions: [
    'Keep the angular displacement small (≤ 15°) so simple harmonic motion holds accurately.',
    'Time at least 20 oscillations and count from zero as the bob crosses the center equilibrium mark.',
    'Close windows or shield the setup from air draughts so the bob swings in a single vertical plane.',
  ],
  sourcesOfError: [
    'Human reaction time when starting and stopping the stopwatch.',
    'Conical (elliptical) motion instead of straight-plane oscillation.',
    'Parallax error when measuring length L on the metre rule.',
  ],
  guidedQuestions: [
    {
      question: 'Why do we time 20 oscillations instead of just 1 oscillation?',
      hint: 'Think about how human reaction time (~0.2 s) affects the percentage error.',
      modelGuidance: 'Timing 20 oscillations divides the stopwatch reaction-time error by 20, making the measured period T much more accurate.',
    },
    {
      question: 'What does the gradient of the T² against L graph represent?',
      hint: 'Square both sides of T = 2π√(L / g) and compare with y = mx.',
      modelGuidance: 'Squaring gives T² = (4π² / g) × L. Therefore the gradient m = 4π² / g, so g = 4π² / gradient.',
    },
  ],
};

const QUICK_PRESETS = [
  { label: 'Pendulum 3D', subject: 'Physics', prompt: 'Simple Pendulum experiment to determine acceleration due to gravity g' },
  { label: 'Hooke Spring', subject: 'Physics', prompt: "Hooke's Law helical spring force vs extension practical" },
  { label: 'Titration Lab', subject: 'Chemistry', prompt: 'Acid-Base Titration using 50 cm³ burette and conical flask with phenolphthalein' },
  { label: 'Ohm Circuit', subject: 'Physics', prompt: "Ohm's Law DC circuit with ammeter, voltmeter, and resistor" },
  { label: 'Snell Optics', subject: 'Physics', prompt: "Refraction of light through a rectangular glass block (Snell's Law)" },
  { label: 'Food Tests', subject: 'Biology', prompt: 'Biochemical food tests for starch, reducing sugars, proteins, and lipids' },
];

type LabTab = 'demo' | 'procedure' | 'data' | 'qa';

function resolveGatewayBase(): string {
  const configured = process.env.EXPO_PUBLIC_AI_GATEWAY_URL ?? '';
  if (configured && !configured.includes('your-ai-gateway')) return configured.replace(/\/$/, '');
  if (typeof window !== 'undefined' && window.location?.hostname?.endsWith('.vercel.app')) return '/api/ai';
  return 'https://learny-nu.vercel.app/api/ai';
}

export default function PracticalLabScreen() {
  const { colors, isDark } = useTheme();
  const router = useRouter();
  const { profile, logStudyActivity, consumeCredits } = useApp();

  const [activeTab, setActiveTab] = useState<LabTab>('demo');
  const [promptText, setPromptText] = useState('');
  const [subject, setSubject] = useState('Physics');
  const [uploadedImages, setUploadedImages] = useState<{ uri: string; base64?: string }[]>([]);
  const [analyzing, setAnalyzing] = useState(false);
  const [guide, setGuide] = useState<PracticalGuide>(DEFAULT_PENDULUM_GUIDE);
  const [generatedSimWidget, setGeneratedSimWidget] = useState<import('@/components/chat/ChatVisualWidget').ChatWidgetSpec | null>(null);
  const [generatingSim, setGeneratingSim] = useState(false);
  const [simFallbackNote, setSimFallbackNote] = useState<string | null>(null);
  const [labDiagramWidget, setLabDiagramWidget] = useState<import('@/components/chat/ChatVisualWidget').ChatWidgetSpec | null>(null);
  const [generatingDiagram, setGeneratingDiagram] = useState(false);
  const [revealedHints, setRevealedHints] = useState<Record<number, boolean>>({});
  const [rows, setRows] = useState<PracticalMeasurementRow[]>([
    { id: 'r-1', xVal: '', yRawVal: '', source: 'student' },
    { id: 'r-2', xVal: '', yRawVal: '', source: 'student' },
    { id: 'r-3', xVal: '', yRawVal: '', source: 'student' },
  ]);

  // Restore saved practical progress on mount
  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (!raw) return;
        const parsed = JSON.parse(raw);
        if (parsed?.guide?.experimentTitle) setGuide(parsed.guide);
        if (Array.isArray(parsed?.rows) && parsed.rows.length > 0) setRows(parsed.rows);
      })
      .catch(() => {});
  }, []);

  // Persist practical progress automatically
  useEffect(() => {
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify({ guide, rows })).catch(() => {});
  }, [guide, rows]);

  const vizPlan = useMemo(
    () =>
      planPracticalVisualization({
        experimentTitle: guide.experimentTitle,
        subject: guide.subject,
        objective: guide.objective,
      }),
    [guide]
  );

  const generateCustomSimulation = async (targetGuide: PracticalGuide, manual = false) => {
    if (manual && !requireCoins(consumeCredits, 2, 'Practical Lab Interactive Simulation', 'analyzer', router)) return;
    setGeneratingSim(true);
    setSimFallbackNote(null);
    setGeneratedSimWidget(null);
    try {
      const res = await fetch(`${resolveGatewayBase()}?route=${encodeURIComponent('practical-lab/generate-sim')}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          experimentTitle: targetGuide.experimentTitle,
          subject: targetGuide.subject,
          objective: targetGuide.objective,
          apparatus: targetGuide.apparatus.map((a) => a.name),
        }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data?.simScene) {
          setGeneratedSimWidget({
            type: 'sim_scene',
            title: formatMathText(data.simScene.title || targetGuide.experimentTitle),
            caption: formatMathText(data.simScene.caption || targetGuide.objective),
            simScene: data.simScene,
          });
          return;
        }
      }
      setSimFallbackNote('Custom simulation validation did not pass for this topic — tap Retry or follow the step-by-step apparatus guide below.');
    } catch {
      setSimFallbackNote('Could not reach Engine B simulation server right now. Check your connection and tap Retry.');
    } finally {
      setGeneratingSim(false);
    }
  };

  const generateLabDiagram = async () => {
    if (generatingDiagram) return;
    if (!requireCoins(consumeCredits, 2, 'Practical Lab Apparatus Illustration', 'analyzer', router)) return;
    setGeneratingDiagram(true);
    try {
      const apparatusList = guide.apparatus.map((a) => a.name).slice(0, 6).join(', ');
      const res = await fetch(`${resolveGatewayBase()}?route=${encodeURIComponent('generate-image')}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subject: guide.subject,
          topic: guide.experimentTitle,
          prompt: `Labeled ${profile.educationLevel || 'O-Level'} ${guide.subject} laboratory apparatus setup diagram for: ${guide.experimentTitle}. Include clearly labeled: ${apparatusList}.`,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data?.imageUrl) {
          setLabDiagramWidget({
            type: 'generated_image',
            title: `${guide.experimentTitle} — Apparatus Diagram`,
            imageUrl: data.imageUrl,
            caption: `Labeled laboratory setup for ${guide.subject}. Tap to zoom.`,
          });
          return;
        }
      }
      Alert.alert('Diagram Unavailable', 'Could not generate the lab diagram right now. Please try again.');
    } catch {
      Alert.alert('Connection Error', 'Could not reach the diagram generator right now.');
    } finally {
      setGeneratingDiagram(false);
    }
  };

  // Automatically invoke Engine B Code-Generation whenever no prebuilt visual matches!
  useEffect(() => {
    setLabDiagramWidget(null);
    if (vizPlan.needsCodeGeneration) {
      generateCustomSimulation(guide);
    } else {
      setGeneratedSimWidget(null);
      setSimFallbackNote(null);
    }
  }, [vizPlan.needsCodeGeneration, guide.experimentTitle]);

  const pickImage = async (fromCamera: boolean) => {
    const perm = fromCamera
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Permission Needed', 'Allow camera or photo library access to upload your practical manual page.');
      return;
    }
    const result = fromCamera
      ? await ImagePicker.launchCameraAsync({ quality: 0.55, base64: true })
      : await ImagePicker.launchImageLibraryAsync({ quality: 0.55, base64: true });
    if (!result.canceled && result.assets?.[0]?.uri) {
      setUploadedImages((prev) => [
        ...prev.slice(-3),
        { uri: result.assets[0].uri, base64: result.assets[0].base64 ?? undefined },
      ]);
    }
  };

  const runAnalysis = async (overridePrompt?: string, overrideSubject?: string) => {
    const q = (overridePrompt ?? promptText).trim();
    const sub = overrideSubject ?? subject;
    if (!q && uploadedImages.length === 0) {
      Alert.alert('Upload or Describe Practical', 'Take a photo of your practical manual page or type the experiment name.');
      return;
    }

    if (!requireCoins(consumeCredits, 3, `Practical Lab: ${q || 'Manual OCR'}`, 'analyzer', router)) return;
    setAnalyzing(true);
    logStudyActivity(`Practical Lab: ${q || 'Uploaded practical manual'}`);
    try {
      const base = resolveGatewayBase();
      const latestImg = uploadedImages[uploadedImages.length - 1]?.base64;
      const res = await fetch(`${base}?route=${encodeURIComponent('practical-lab/analyze')}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subject: sub,
          level: profile.educationLevel || 'O-Level',
          promptText: q,
          imageBase64: latestImg,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as Partial<PracticalGuide>;
        if (data.experimentTitle && Array.isArray(data.procedure)) {
          setGuide({
            experimentTitle: formatMathText(data.experimentTitle),
            subject: data.subject || sub,
            objective: formatMathText(data.objective || ''),
            apparatus: Array.isArray(data.apparatus)
              ? data.apparatus.map((a) => ({
                  name: formatMathText(a.name),
                  purpose: formatMathText(a.purpose),
                }))
              : [],
            procedure: data.procedure.map((p) => formatMathText(p)),
            tableSpec: data.tableSpec || {
              mode: /pendulum/i.test(data.experimentTitle) ? 'pendulum_t2_vs_l' : 'generic_y_vs_x',
              xLabel: 'Independent Variable (x)',
              yRawLabel: 'Measured Reading (y)',
              yPlotLabel: 'Plotted Variable (y)',
            },
            precautions: Array.isArray(data.precautions) ? data.precautions.map((p) => formatMathText(p)) : [],
            sourcesOfError: Array.isArray(data.sourcesOfError) ? data.sourcesOfError.map((p) => formatMathText(p)) : [],
            guidedQuestions: Array.isArray(data.guidedQuestions)
              ? data.guidedQuestions.map((gq) => ({
                  question: formatMathText(gq.question),
                  hint: formatMathText(gq.hint),
                  modelGuidance: formatMathText(gq.modelGuidance),
                }))
              : [],
            unclearWarning: data.unclearWarning ? formatMathText(data.unclearWarning) : undefined,
          });
          setActiveTab('demo');
          return;
        }
      }
      const errMsg = !res.ok ? `Server returned ${res.status}` : 'Could not parse experiment guide';
      Alert.alert('Analysis Unavailable', `${errMsg}. Tap Analyze again to retry.`);
      setGuide({
        experimentTitle: q || `${sub} Practical Experiment`,
        subject: sub,
        objective: `Investigate ${q || 'this practical experiment'} step by step and record accurate readings.`,
        apparatus: [
          { name: `${sub} Lab Apparatus`, purpose: 'Tap Analyze again when online to load the full AI apparatus list.' },
        ],
        procedure: [
          `Set up the apparatus for ${q || 'your experiment'} cleanly and check zero-errors before taking readings.`,
          'Vary the independent variable systematically and record at least 5 repeated measurements.',
          'Enter your readings in the Data & Graph tab to plot the curve and compute the gradient.',
        ],
        tableSpec: {
          mode: 'generic_y_vs_x',
          xLabel: 'Independent Variable (x)',
          yRawLabel: 'Measured Reading (y)',
          yPlotLabel: 'Plotted Variable (y)',
        },
        precautions: ['Avoid parallax error by reading scales at eye level.', 'Repeat each reading and take the average.'],
        sourcesOfError: ['Instrument zero error or human reaction/reading uncertainty.'],
        guidedQuestions: [],
      });
    } catch {
      Alert.alert('Offline Mode', 'Loaded deterministic Practical Lab workspace. Connect online for AI manual OCR.');
    } finally {
      setAnalyzing(false);
    }
  };

  const loadIllustrativeSample = () => {
    if (guide.tableSpec.mode === 'pendulum_t2_vs_l') {
      setRows([
        { id: 's-1', xVal: '0.40', yRawVal: '25.4', source: 'illustrative_sample' },
        { id: 's-2', xVal: '0.60', yRawVal: '31.1', source: 'illustrative_sample' },
        { id: 's-3', xVal: '0.80', yRawVal: '35.9', source: 'illustrative_sample' },
        { id: 's-4', xVal: '1.00', yRawVal: '40.1', source: 'illustrative_sample' },
        { id: 's-5', xVal: '1.20', yRawVal: '44.0', source: 'illustrative_sample' },
      ]);
    } else {
      setRows([
        { id: 's-1', xVal: '1.0', yRawVal: '2.1', source: 'illustrative_sample' },
        { id: 's-2', xVal: '2.0', yRawVal: '4.0', source: 'illustrative_sample' },
        { id: 's-3', xVal: '3.0', yRawVal: '6.2', source: 'illustrative_sample' },
        { id: 's-4', xVal: '4.0', yRawVal: '8.1', source: 'illustrative_sample' },
      ]);
    }
  };

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe} edges={['top']}>
        <BrandHeader showBack title="Molly Practical Lab" />

        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          {/* Compact Molly Assistant Header + Manual Upload Entry */}
          <View style={[styles.uploadCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <CompanionAvatar companionId={profile.companionId} size={40} />
              <View style={{ flex: 1 }}>
                <Text style={{ color: colors.text, fontSize: 15, fontWeight: '900' }}>
                  Practical Manual Assistant
                </Text>
                <Text style={{ color: colors.textSecondary, fontSize: 12, fontWeight: '600' }}>
                  Snap your lab manual page or type an experiment to launch live 2D/3D demonstrations
                </Text>
              </View>
            </View>

            <View style={{ flexDirection: 'row', gap: 8 }}>
              <AnimatedPressable
                onPress={() => pickImage(true)}
                style={[styles.uploadBtn, { backgroundColor: colors.surfaceCoralSoft }]}
              >
                <Ionicons name="camera-outline" size={16} color={colors.coral} />
                <Text style={{ color: colors.coral, fontSize: 12.5, fontWeight: '800' }}>Camera</Text>
              </AnimatedPressable>
              <AnimatedPressable
                onPress={() => pickImage(false)}
                style={[styles.uploadBtn, { backgroundColor: colors.surfacePurpleSoft }]}
              >
                <Ionicons name="images-outline" size={16} color={colors.purple} />
                <Text style={{ color: colors.purple, fontSize: 12.5, fontWeight: '800' }}>Gallery / Pages</Text>
              </AnimatedPressable>
            </View>

            {uploadedImages.length > 0 && (
              <HorizontalScrollHint fadeColor={colors.surface} contentContainerStyle={{ gap: 8 }}>
                {uploadedImages.map((img, i) => (
                  <View key={i} style={{ position: 'relative' }}>
                    <Image source={{ uri: img.uri }} style={styles.thumb} />
                    <AnimatedPressable
                      onPress={() => setUploadedImages((p) => p.filter((_, idx) => idx !== i))}
                      style={styles.removeThumb}
                    >
                      <Ionicons name="close" size={12} color="#FFFFFF" />
                    </AnimatedPressable>
                  </View>
                ))}
              </HorizontalScrollHint>
            )}

            <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
              <TextInput
                value={promptText}
                onChangeText={setPromptText}
                placeholder="e.g. Simple pendulum g, Titration, Hooke's law..."
                placeholderTextColor={colors.textMuted}
                style={[
                  styles.input,
                  { backgroundColor: colors.surfaceMuted, color: colors.text, borderColor: colors.border },
                ]}
              />
              <AnimatedPressable
                onPress={() => {
                  playSound('experiment_start');
                  runAnalysis();
                }}
                style={[styles.goBtn, { backgroundColor: colors.coral }]}
              >
                {analyzing ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Ionicons name="flask-outline" size={18} color="#FFFFFF" />
                )}
              </AnimatedPressable>
            </View>

            {/* Quick Verified Practical Presets */}
            <HorizontalScrollHint fadeColor={colors.surface} contentContainerStyle={{ gap: 6 }}>
              {QUICK_PRESETS.map((p) => (
                <AnimatedPressable
                  key={p.label}
                  onPress={() => {
                    playSound('experiment_start');
                    setSubject(p.subject);
                    setPromptText(p.prompt);
                    runAnalysis(p.prompt, p.subject);
                  }}
                  style={[styles.presetChip, { backgroundColor: colors.surfaceMuted, borderColor: colors.border }]}
                >
                  <Text style={{ color: colors.text, fontSize: 11.5, fontWeight: '800' }}>{p.label}</Text>
                </AnimatedPressable>
              ))}
            </HorizontalScrollHint>
          </View>

          {guide.unclearWarning ? (
            <View style={[styles.warnBox, { backgroundColor: isDark ? 'rgba(245,158,11,0.18)' : '#FFFBEB', borderColor: '#F59E0B' }]}>
              <Ionicons name="warning-outline" size={17} color="#B45309" />
              <Text style={{ flex: 1, color: colors.text, fontSize: 12.5, fontWeight: '700' }}>
                {guide.unclearWarning}
              </Text>
            </View>
          ) : null}

          {/* Experiment Banner + Engine Selection Badge */}
          <View style={{ gap: 6 }}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              <View style={[styles.badge, { backgroundColor: colors.surfaceMint }]}>
                <Text style={{ color: colors.mintDark, fontSize: 11, fontWeight: '800' }}>{guide.subject}</Text>
              </View>
              <View style={[styles.badge, { backgroundColor: colors.surfacePurpleSoft }]}>
                <Text style={{ color: colors.purple, fontSize: 11, fontWeight: '800' }}>{vizPlan.engineLabel}</Text>
              </View>
            </View>
            <Text style={{ color: colors.text, fontSize: 18, fontWeight: '900', lineHeight: 24 }}>
              {guide.experimentTitle}
            </Text>
            <Text style={{ color: colors.textSecondary, fontSize: 13, lineHeight: 19 }}>
              {guide.objective}
            </Text>
          </View>

          {/* 4-Tab Practical Workspace */}
          <View style={styles.tabRow}>
            {(
              [
                { id: 'demo', label: 'Demo & Sim', icon: 'cube-outline' },
                { id: 'procedure', label: 'Procedure', icon: 'list-outline' },
                { id: 'data', label: 'Table & Graph', icon: 'stats-chart-outline' },
                { id: 'qa', label: 'Manual Q&A', icon: 'help-circle-outline' },
              ] as const
            ).map((t) => {
              const active = activeTab === t.id;
              return (
                <AnimatedPressable
                  key={t.id}
                  onPress={() => setActiveTab(t.id)}
                  style={[
                    styles.tabBtn,
                    {
                      backgroundColor: active ? colors.purple : colors.surface,
                      borderColor: active ? colors.purple : colors.border,
                    },
                  ]}
                >
                  <Ionicons name={t.icon} size={13} color={active ? '#FFFFFF' : colors.text} />
                  <Text style={{ color: active ? '#FFFFFF' : colors.text, fontSize: 11, fontWeight: '800' }} numberOfLines={1}>
                    {t.label}
                  </Text>
                </AnimatedPressable>
              );
            })}
          </View>

          {/* TAB 1: DUAL VISUALIZATION ENGINE (ENGINE A / ENGINE B / AUTO AI CODE-GEN) + APPARATUS */}
          {activeTab === 'demo' && (
            <View style={{ gap: 14 }}>
              {vizPlan.simType === 'pendulum_3d' ? (
                <Interactive3DPendulumSim
                  onRecordTiming={(lenM, periodS) => {
                    setRows((prev) => [
                      ...prev.filter((r) => r.xVal.trim() || r.yRawVal.trim()),
                      {
                        id: `sim-${Date.now()}`,
                        xVal: lenM.toFixed(2),
                        yRawVal: (periodS * 20).toFixed(2),
                        source: 'illustrative_sample',
                      },
                    ]);
                    setActiveTab('data');
                  }}
                />
              ) : vizPlan.simWidget ? (
                <ChatVisualWidget widget={vizPlan.simWidget} />
              ) : generatedSimWidget ? (
                <ChatVisualWidget widget={generatedSimWidget} />
              ) : generatingSim ? (
                <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.purple, alignItems: 'center', paddingVertical: 22 }]}>
                  <ActivityIndicator size="large" color={colors.purple} />
                  <Text style={{ color: colors.text, fontSize: 14, fontWeight: '900', marginTop: 6 }}>
                    Building Custom Interactive Simulation...
                  </Text>
                  <Text style={{ color: colors.textSecondary, fontSize: 12, textAlign: 'center' }}>
                    Engine B is validating the scientific model & interactive controls for {guide.experimentTitle}
                  </Text>
                </View>
              ) : vizPlan.assetWidget ? (
                <ChatVisualWidget widget={vizPlan.assetWidget} />
              ) : (
                <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                  <Text style={{ color: colors.textSecondary, fontSize: 12.5, lineHeight: 19 }}>
                    {simFallbackNote || 'Generate a custom interactive simulation for this practical experiment.'}
                  </Text>
                  <AnimatedPressable
                    onPress={() => generateCustomSimulation(guide, true)}
                    style={[styles.revealBtn, { backgroundColor: colors.purple }]}
                  >
                    <Text style={{ color: '#FFFFFF', fontSize: 12.5, fontWeight: '800' }}>
                      Generate Custom Simulation
                    </Text>
                  </AnimatedPressable>
                </View>
              )}

              {/* Atlas Cloud Illustrated Apparatus Diagram Generator */}
              {labDiagramWidget ? (
                <ChatVisualWidget widget={labDiagramWidget} />
              ) : (
                <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }]}>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={{ color: colors.text, fontSize: 13, fontWeight: '800' }}>
                      Labeled Lab Apparatus Illustration
                    </Text>
                    <Text style={{ color: colors.textSecondary, fontSize: 11.5, lineHeight: 16 }}>
                      Generate a clean textbook-style diagram showing how to arrange the apparatus for {guide.experimentTitle}.
                    </Text>
                  </View>
                  <AnimatedPressable
                    onPress={generateLabDiagram}
                    style={[styles.revealBtn, { backgroundColor: colors.mintDark, flexDirection: 'row', alignItems: 'center', gap: 5 }]}
                  >
                    {generatingDiagram ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <Ionicons name="image-outline" size={14} color="#FFFFFF" />
                    )}
                    <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '800' }}>
                      {generatingDiagram ? 'Drawing...' : 'Generate'}
                    </Text>
                  </AnimatedPressable>
                </View>
              )}

              {/* Real Lab Demonstration Videos from YouTube */}
              <YouTubeVideoSection
                topic={guide.experimentTitle}
                subject={guide.subject}
                level={profile.educationLevel || 'O-Level'}
                mode="practical"
              />

              {/* Apparatus & Materials Card */}
              <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <Text style={{ color: colors.purple, fontSize: 13, fontWeight: '900' }}>
                  APPARATUS & PURPOSE
                </Text>
                {guide.apparatus.map((a, idx) => (
                  <View key={idx} style={{ flexDirection: 'row', gap: 8 }}>
                    <Text style={{ color: colors.coral, fontWeight: '900' }}>•</Text>
                    <Text style={{ flex: 1, color: colors.text, fontSize: 13.5, lineHeight: 20 }}>
                      <Text style={{ fontWeight: '800' }}>{a.name}: </Text>
                      {a.purpose}
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          )}

          {/* TAB 2: STEP-BY-STEP PROCEDURE, PRECAUTIONS & ERRORS */}
          {activeTab === 'procedure' && (
            <View style={{ gap: 12 }}>
              <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <Text style={{ color: colors.purple, fontSize: 13, fontWeight: '900' }}>
                  STEP-BY-STEP PROCEDURE
                </Text>
                {guide.procedure.map((step, idx) => (
                  <View key={idx} style={{ flexDirection: 'row', gap: 9, alignItems: 'flex-start' }}>
                    <View style={[styles.numCircle, { backgroundColor: colors.surfaceCoralSoft }]}>
                      <Text style={{ color: colors.coral, fontSize: 11.5, fontWeight: '900' }}>{idx + 1}</Text>
                    </View>
                    <Text style={{ flex: 1, color: colors.text, fontSize: 14, lineHeight: 21 }}>{step}</Text>
                  </View>
                ))}
              </View>

              {guide.precautions.length > 0 && (
                <View style={[styles.card, { backgroundColor: colors.surfaceMint, borderColor: colors.mintDark }]}>
                  <Text style={{ color: colors.mintDark, fontSize: 12.5, fontWeight: '900' }}>
                    KEY LABORATORY PRECAUTIONS
                  </Text>
                  {guide.precautions.map((p, idx) => (
                    <Text key={idx} style={{ color: colors.text, fontSize: 13.5, lineHeight: 20 }}>
                      ✓ {p}
                    </Text>
                  ))}
                </View>
              )}

              {guide.sourcesOfError.length > 0 && (
                <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                  <Text style={{ color: colors.coral, fontSize: 12.5, fontWeight: '900' }}>
                    SOURCES OF EXPERIMENTAL ERROR
                  </Text>
                  {guide.sourcesOfError.map((e, idx) => (
                    <Text key={idx} style={{ color: colors.text, fontSize: 13.5, lineHeight: 20 }}>
                      • {e}
                    </Text>
                  ))}
                </View>
              )}
            </View>
          )}

          {/* TAB 3: PRACTICAL TABLE & BEST-FIT GRAPH */}
          {activeTab === 'data' && (
            <PracticalDataWorkspace
              mode={guide.tableSpec.mode}
              xLabel={guide.tableSpec.xLabel}
              yRawLabel={guide.tableSpec.yRawLabel}
              yPlotLabel={guide.tableSpec.yPlotLabel}
              rows={rows}
              onChangeRows={setRows}
              onLoadIllustrativeSample={loadIllustrativeSample}
            />
          )}

          {/* TAB 4: GUIDED PRACTICAL MANUAL QUESTIONS */}
          {activeTab === 'qa' && (
            <View style={{ gap: 10 }}>
              {guide.guidedQuestions.map((gq, idx) => {
                const open = Boolean(revealedHints[idx]);
                return (
                  <View key={idx} style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                    <Text style={{ color: colors.text, fontSize: 14.5, fontWeight: '800', lineHeight: 21 }}>
                      Q{idx + 1}. {gq.question}
                    </Text>
                    <Text style={{ color: colors.purple, fontSize: 12.5, fontWeight: '700' }}>
                      Hint: {gq.hint}
                    </Text>
                    <AnimatedPressable
                      onPress={() => setRevealedHints((p) => ({ ...p, [idx]: !p[idx] }))}
                      style={[styles.revealBtn, { backgroundColor: colors.surfaceMint }]}
                    >
                      <Text style={{ color: colors.mintDark, fontSize: 12, fontWeight: '800' }}>
                        {open ? 'Hide Teacher Guidance' : 'Show How to Answer'}
                      </Text>
                    </AnimatedPressable>
                    {open && (
                      <Text style={{ color: colors.text, fontSize: 13.5, lineHeight: 20 }}>
                        {gq.modelGuidance}
                      </Text>
                    )}
                  </View>
                );
              })}
            </View>
          )}
        </ScrollView>
      </SafeAreaView>
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { paddingHorizontal: 16, paddingBottom: 44, gap: 14 },
  uploadCard: { borderRadius: 18, borderWidth: 1, padding: 14, gap: 10 },
  uploadBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 38,
    borderRadius: 11,
  },
  thumb: { width: 64, height: 64, borderRadius: 10 },
  removeThumb: {
    position: 'absolute',
    top: -4,
    right: -4,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#DC2626',
    alignItems: 'center',
    justifyContent: 'center',
  },
  input: {
    flex: 1,
    height: 42,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontSize: 13.5,
    fontWeight: '600',
  },
  goBtn: { width: 42, height: 42, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  presetChip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 99, borderWidth: 1 },
  warnBox: { flexDirection: 'row', gap: 8, padding: 11, borderRadius: 12, borderWidth: 1, alignItems: 'center' },
  badge: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: 99 },
  tabRow: { flexDirection: 'row', gap: 6 },
  tabBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    height: 36,
    borderRadius: 11,
    borderWidth: 1,
    paddingHorizontal: 4,
  },
  card: { borderRadius: 16, borderWidth: 1, padding: 14, gap: 8 },
  numCircle: { width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  revealBtn: { alignSelf: 'flex-start', paddingHorizontal: 11, paddingVertical: 6, borderRadius: 9 },
});
