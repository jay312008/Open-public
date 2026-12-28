import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import { Ionicons } from '@expo/vector-icons';
import { AppBackground } from '@/components/AppBackground';
import { BrandHeader } from '@/components/BrandHeader';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import { StepIndicator } from '@/components/ui/UXPrimitives';
import { CompanionAvatar } from '@/components/CompanionAvatar';
import { HorizontalScrollHint } from '@/components/HorizontalScrollHint';
import { Interactive3DPendulumSim } from '@/components/practical/Interactive3DPendulumSim';
import { ChatVisualWidget, ChatWidgetSpec } from '@/components/chat/ChatVisualWidget';
import { PracticalDataWorkspace } from '@/components/practical/PracticalDataWorkspace';
import { YouTubeVideoSection } from '@/components/YouTubeVideoSection';
import { planPracticalVisualization } from '@/services/practical/VisualizationPlanner';
import {
  DEFAULT_PENDULUM_GUIDE_V2,
  deletePracticalSession,
  loadPracticalSessions,
  PracticalChatTurn,
  PracticalGuide,
  PracticalMeasurementRow,
  PracticalSectionKey,
  PracticalSession,
  PracticalStage,
  PracticalSubjectCategory,
  savePracticalSession,
  UncertainExtractionItem,
  UploadedManualPage,
} from '@/services/practical/PracticalEngine';
import { askMollyAI } from '@/lib/aiGateway';
import { exportDocumentAsPdf } from '@/lib/pdfExport';
import { formatMathText } from '@/lib/formatMathText';
import { requireCoins } from '@/lib/coinGuard';
import { CoinCostHint } from '@/components/ui/CoinIndicators';
import {
  resolveDisplayImageUrl,
  saveGeneratedImageRecord,
} from '@/services/visuals/GeneratedImagesStore';
import { playSound } from '@/services/sound/SoundManager';
import { useTheme } from '@/theme/ThemeContext';
import { useApp } from '@/store/AppContext';

const SUBJECTS: PracticalSubjectCategory[] = [
  'Physics',
  'Chemistry',
  'Biology',
  'ICT / Computer Science',
  'Food & Nutrition',
];

const QUICK_PRESETS: { label: string; subject: PracticalSubjectCategory; prompt: string }[] = [
  { label: 'Simple Pendulum (g)', subject: 'Physics', prompt: 'Simple Pendulum practical to determine acceleration due to gravity g' },
  { label: "Ohm's Law Circuit", subject: 'Physics', prompt: "Ohm's Law DC circuit practical to determine unknown resistance R from V against I graph" },
  { label: 'Convex Lens (f)', subject: 'Physics', prompt: 'Determine focal length f of a converging convex lens using 1/f = 1/u + 1/v' },
  { label: "Hooke's Law Spring", subject: 'Physics', prompt: "Hooke's Law helical spring extension practical to find spring constant k" },
  { label: 'Acid-Base Titration', subject: 'Chemistry', prompt: 'Acid-base volumetric titration of 0.1 mol/dm³ HCl against NaOH using phenolphthalein indicator' },
  { label: 'Salt Qualitative Analysis', subject: 'Chemistry', prompt: 'Qualitative analysis to identify unknown cations (Fe²⁺, Cu²⁺, Zn²⁺) and anions (SO₄²⁻, Cl⁻, CO₃²⁻)' },
  { label: 'Food Tests (Biology)', subject: 'Biology', prompt: 'Biochemical food tests for starch (iodine), reducing sugars (Benedict), proteins (Biuret), and lipids' },
  { label: 'Spreadsheet & SQL', subject: 'ICT / Computer Science', prompt: 'ICT practical: Design a student marks spreadsheet with SUM, AVERAGE, IF grade formulas and SQL query' },
  { label: 'Meal Plan & Nutrition', subject: 'Food & Nutrition', prompt: 'Plan and evaluate a balanced high-iron meal for an adolescent student and calculate energy (kcal)' },
];

const STAGES: { id: PracticalStage; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { id: 'upload', label: '1. Manual', icon: 'document-text-outline' },
  { id: 'explain', label: '2. Explain', icon: 'school-outline' },
  { id: 'visual', label: '3. Visual', icon: 'cube-outline' },
  { id: 'workspace', label: '4. Data', icon: 'stats-chart-outline' },
  { id: 'report', label: '5. Report', icon: 'checkmark-done-outline' },
];

function resolveGatewayBase(): string {
  const configured = process.env.EXPO_PUBLIC_AI_GATEWAY_URL ?? '';
  if (configured && !configured.includes('your-ai-gateway')) return configured.replace(/\/$/, '');
  if (typeof window !== 'undefined' && window.location?.hostname?.endsWith('.vercel.app')) return '/api/ai';
  return 'https://learny-nu.vercel.app/api/ai';
}

function emptyRows(): PracticalMeasurementRow[] {
  return [
    { id: 'r-1', xVal: '', yRawVal: '', yTrial2: '', source: 'student' },
    { id: 'r-2', xVal: '', yRawVal: '', yTrial2: '', source: 'student' },
    { id: 'r-3', xVal: '', yRawVal: '', yTrial2: '', source: 'student' },
  ];
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export default function PracticalLabScreen() {
  const { colors, isDark } = useTheme();
  const router = useRouter();
  const { profile, logStudyActivity, consumeCredits } = useApp();
  const userId = profile.email || profile.username || 'guest';

  const [sessions, setSessions] = useState<PracticalSession[]>([]);
  const [sessionId, setSessionId] = useState<string>(() => `prac-${Date.now()}`);
  const [stage, setStage] = useState<PracticalStage>('upload');
  const [subject, setSubject] = useState<PracticalSubjectCategory>('Physics');
  const [promptText, setPromptText] = useState('');
  const [manualPages, setManualPages] = useState<UploadedManualPage[]>([]);
  const [analyzing, setAnalyzing] = useState(false);

  const [guide, setGuide] = useState<PracticalGuide>(DEFAULT_PENDULUM_GUIDE_V2);
  const [rows, setRows] = useState<PracticalMeasurementRow[]>(emptyRows);
  const [studentObservations, setStudentObservations] = useState('');
  const [studentConclusion, setStudentConclusion] = useState('');
  const [studentEvaluation, setStudentEvaluation] = useState('');
  const [completedSections, setCompletedSections] = useState<PracticalSectionKey[]>([]);

  // Visual Engine state
  const [generatedSimWidget, setGeneratedSimWidget] = useState<ChatWidgetSpec | null>(null);
  const [generatingSim, setGeneratingSim] = useState(false);
  const [simFallbackNote, setSimFallbackNote] = useState<string | null>(null);
  const [labDiagramWidget, setLabDiagramWidget] = useState<ChatWidgetSpec | null>(null);
  const [generatingDiagram, setGeneratingDiagram] = useState(false);

  // Molly Contextual Practical Chat state (reuses existing askMollyAI)
  const [mollyChat, setMollyChat] = useState<PracticalChatTurn[]>([]);
  const [mollyInput, setMollyInput] = useState('');
  const [mollySending, setMollySending] = useState(false);

  // Report & Q&A state
  const [revealedHints, setRevealedHints] = useState<Record<number, boolean>>({});
  const [reviewingReport, setReviewingReport] = useState(false);
  const [reportFeedback, setReportFeedback] = useState<string | null>(null);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  // Restore saved practical sessions for current user
  useEffect(() => {
    let active = true;
    loadPracticalSessions(userId).then((list) => {
      if (!active) return;
      setSessions(list);
      if (list.length > 0) {
        const latest = list[0];
        setSessionId(latest.id);
        setStage(latest.currentStage || 'upload');
        setSubject(latest.subject || 'Physics');
        setPromptText(latest.promptText || '');
        setManualPages(latest.manualPages || []);
        setGuide(latest.guide || DEFAULT_PENDULUM_GUIDE_V2);
        setRows(latest.rows?.length ? latest.rows : emptyRows());
        setStudentObservations(latest.studentObservations || '');
        setStudentConclusion(latest.studentConclusion || '');
        setStudentEvaluation(latest.studentEvaluation || '');
        setMollyChat(latest.mollyChat || []);
        setCompletedSections(latest.completedSections || []);
      }
      setHydrated(true);
    });
    return () => {
      active = false;
    };
  }, [userId]);

  // Auto-save active session (debounced 500ms) so students never lose progress
  useEffect(() => {
    if (!hydrated) return;
    const t = setTimeout(() => {
      const currentSession: PracticalSession = {
        id: sessionId,
        userId,
        updatedAt: Date.now(),
        currentStage: stage,
        completedSections,
        promptText,
        subject,
        manualPages: manualPages.map(({ base64: _b, ...rest }) => rest),
        guide,
        rows,
        studentObservations,
        studentConclusion,
        studentEvaluation,
        mollyChat: mollyChat.slice(-20),
      };
      void savePracticalSession(currentSession).then((updated) => setSessions(updated));
    }, 500);
    return () => clearTimeout(t);
  }, [
    hydrated,
    sessionId,
    userId,
    stage,
    completedSections,
    promptText,
    subject,
    manualPages,
    guide,
    rows,
    studentObservations,
    studentConclusion,
    studentEvaluation,
    mollyChat,
  ]);

  const vizPlan = useMemo(
    () =>
      planPracticalVisualization({
        experimentTitle: guide.experimentTitle,
        subject: String(guide.subject),
        objective: guide.objective,
      }),
    [guide.experimentTitle, guide.subject, guide.objective]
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
      setSimFallbackNote('Custom simulation validation did not pass for this topic — tap Retry or use the Labeled Apparatus Illustration below.');
    } catch {
      setSimFallbackNote('Could not reach simulation engine right now. Check your connection and tap Retry.');
    } finally {
      setGeneratingSim(false);
    }
  };

  useEffect(() => {
    setLabDiagramWidget(null);
    if (vizPlan.needsCodeGeneration) {
      void generateCustomSimulation(guide);
    } else {
      setGeneratedSimWidget(null);
      setSimFallbackNote(null);
    }
  }, [vizPlan.needsCodeGeneration, guide.experimentTitle]);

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
          const proxiedUrl = resolveDisplayImageUrl(String(data.imageUrl));
          setLabDiagramWidget({
            type: 'generated_image',
            title: `${guide.experimentTitle} — Apparatus Diagram`,
            imageUrl: proxiedUrl,
            caption: `Illustrative apparatus setup for ${guide.subject} (for visual guidance; use calibrated instruments for exact measurements).`,
          });
          await saveGeneratedImageRecord({
            id: `practical_${sessionId}_${Date.now()}`,
            title: `${guide.experimentTitle} — Apparatus Diagram`,
            description: `Illustrative apparatus setup for ${guide.subject}`,
            imageUrl: String(data.imageUrl),
            subject: guide.subject,
            feature: 'practical',
            sourceId: sessionId,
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

  // Upload handlers: Camera, Multi-Page Gallery, and PDF
  const pickImage = async (fromCamera: boolean) => {
    const perm = fromCamera
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Permission Needed', 'Allow camera or photo library access to upload your practical manual pages.');
      return;
    }
    const result = fromCamera
      ? await ImagePicker.launchCameraAsync({ quality: 0.55, base64: true })
      : await ImagePicker.launchImageLibraryAsync({
          quality: 0.55,
          base64: true,
          allowsMultipleSelection: true,
          selectionLimit: 4,
        });
    if (!result.canceled && result.assets?.length) {
      setManualPages((prev) => {
        const baseNum = prev.length;
        const added: UploadedManualPage[] = result.assets.slice(0, 4 - prev.length).map((a, idx) => ({
          id: `pg-${Date.now()}-${idx}`,
          pageNumber: baseNum + idx + 1,
          name: a.fileName || `Page ${baseNum + idx + 1}`,
          kind: 'image',
          uri: a.uri,
          base64: a.base64 ?? undefined,
        }));
        return [...prev, ...added].slice(0, 4);
      });
    }
  };

  const pickPdfManual = async () => {
    try {
      const res = await DocumentPicker.getDocumentAsync({
        type: ['application/pdf', 'text/plain'],
        copyToCacheDirectory: true,
      });
      if (res.canceled || !res.assets?.[0]) return;
      const file = res.assets[0];
      let extractedText = `Uploaded PDF manual: ${file.name}.`;
      try {
        if (Platform.OS === 'web' && file.file) {
          const raw = await file.file.text();
          // Extract readable ASCII/UTF-8 text runs from PDF/text
          const readable = raw
            .replace(/[^\x20-\x7E\n\r]/g, ' ')
            .replace(/\s{3,}/g, ' ')
            .trim();
          if (readable.length > 40) extractedText = readable.slice(0, 3800);
        }
      } catch {
        // Keep filename metadata if binary PDF stream cannot be decoded client-side
      }
      setManualPages((prev) => [
        ...prev.slice(0, 3),
        {
          id: `pdf-${Date.now()}`,
          pageNumber: prev.length + 1,
          name: file.name || `Manual PDF ${prev.length + 1}`,
          kind: 'pdf',
          uri: file.uri,
          extractedText,
        },
      ]);
      Alert.alert(
        'PDF Attached',
        `"${file.name}" attached as Page ${manualPages.length + 1}. You can also snap photos of any diagram/table pages for best visual OCR, then tap Analyze Practical.`
      );
    } catch {
      Alert.alert('Upload Failed', 'Could not open the PDF picker on this device.');
    }
  };

  const runAnalysis = async (overridePrompt?: string, overrideSubject?: PracticalSubjectCategory) => {
    const q = (overridePrompt ?? promptText).trim();
    const sub = overrideSubject ?? subject;
    if (!q && manualPages.length === 0) {
      Alert.alert('Upload or Describe Practical', 'Upload a manual photo/PDF or type the experiment name first.');
      return;
    }

    if (!requireCoins(consumeCredits, 3, `Practical Helper: ${q || 'Manual Analysis'}`, 'analyzer', router)) return;
    setAnalyzing(true);
    logStudyActivity(`Practical Helper (${sub}): ${q || 'Uploaded practical manual'}`);

    try {
      const res = await fetch(`${resolveGatewayBase()}?route=${encodeURIComponent('practical-lab/analyze')}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subject: sub,
          level: profile.educationLevel || 'O-Level',
          promptText: q,
          pages: manualPages.map((p) => ({
            pageNumber: p.pageNumber,
            name: p.name,
            imageBase64: p.base64,
            textContent: p.extractedText,
          })),
        }),
      });

      if (res.ok) {
        const data = (await res.json()) as Partial<PracticalGuide> & { procedure?: unknown[] };
        if (data.experimentTitle && Array.isArray(data.procedure)) {
          const normalizedProcedure = data.procedure.map((p: unknown, idx: number) => {
            if (typeof p === 'string') {
              return { step: formatMathText(p), pageRef: `Page ${Math.min(manualPages.length || 1, idx + 1)}` };
            }
            const obj = p as { step?: string; whyItMatters?: string; pageRef?: string };
            return {
              step: formatMathText(obj.step || ''),
              whyItMatters: obj.whyItMatters ? formatMathText(obj.whyItMatters) : undefined,
              pageRef: obj.pageRef || 'Page 1',
            };
          });

          const normalizedGuide: PracticalGuide = {
            experimentTitle: formatMathText(data.experimentTitle),
            subject: (data.subject as PracticalSubjectCategory) || sub,
            academicLevel: data.academicLevel || profile.educationLevel || 'O-Level',
            objective: formatMathText(data.objective || ''),
            scientificPrinciples: Array.isArray(data.scientificPrinciples)
              ? data.scientificPrinciples.map((s) => formatMathText(String(s)))
              : [],
            variables: data.variables || {
              independent: 'Controlled input variable',
              dependent: 'Measured output reading',
              controlled: ['Keep ambient conditions constant'],
            },
            safetyWarning: data.safetyWarning,
            requiredSections: Array.isArray(data.requiredSections) && data.requiredSections.length > 0
              ? (data.requiredSections as PracticalSectionKey[])
              : ['aim', 'principle', 'apparatus', 'procedure', 'table', 'calculations', 'graph', 'questions', 'precautions', 'conclusion', 'evaluation'],
            apparatus: Array.isArray(data.apparatus)
              ? data.apparatus.map((a) => ({
                  name: formatMathText(a.name),
                  purpose: formatMathText(a.purpose),
                  pageRef: a.pageRef || 'Page 1',
                }))
              : [],
            procedure: normalizedProcedure,
            expectedObservations: Array.isArray(data.expectedObservations)
              ? data.expectedObservations.map((s) => formatMathText(String(s)))
              : [],
            measurementsToRecord: Array.isArray(data.measurementsToRecord)
              ? data.measurementsToRecord.map((s) => formatMathText(String(s)))
              : [],
            howResultsAreUsed: data.howResultsAreUsed ? formatMathText(data.howResultsAreUsed) : '',
            tableSpec: data.tableSpec || {
              mode:
                sub === 'Chemistry' && /titrat/i.test(data.experimentTitle)
                  ? 'titration_burette'
                  : sub === 'Biology' || sub === 'ICT / Computer Science' || sub === 'Food & Nutrition'
                    ? 'qualitative_observation'
                    : /pendulum/i.test(data.experimentTitle)
                      ? 'pendulum_t2_vs_l'
                      : 'repeated_trials',
              xLabel: 'Independent Variable (x)',
              yRawLabel: 'Measured Reading (y)',
              yPlotLabel: 'Plotted Variable (y)',
            },
            formulas: Array.isArray(data.formulas) ? data.formulas : [],
            graphRequirement: data.graphRequirement,
            precautions: Array.isArray(data.precautions) ? data.precautions.map((p) => formatMathText(p)) : [],
            sourcesOfError: Array.isArray(data.sourcesOfError) ? data.sourcesOfError.map((p) => formatMathText(p)) : [],
            commonMistakes: Array.isArray(data.commonMistakes) ? data.commonMistakes.map((p) => formatMathText(p)) : [],
            guidedQuestions: Array.isArray(data.guidedQuestions)
              ? data.guidedQuestions.map((gq) => ({
                  question: formatMathText(gq.question),
                  hint: formatMathText(gq.hint),
                  modelGuidance: formatMathText(gq.modelGuidance),
                  pageRef: gq.pageRef || 'Page 1',
                }))
              : [],
            conclusionGuidance: data.conclusionGuidance ? formatMathText(data.conclusionGuidance) : '',
            evaluationGuidance: data.evaluationGuidance ? formatMathText(data.evaluationGuidance) : '',
            uncertainItems: Array.isArray(data.uncertainItems) ? data.uncertainItems : [],
            unclearWarning: data.unclearWarning ? formatMathText(data.unclearWarning) : undefined,
          };

          setGuide(normalizedGuide);
          setRows(emptyRows());
          setReportFeedback(null);
          setCompletedSections(['aim']);
          setStage(normalizedGuide.uncertainItems && normalizedGuide.uncertainItems.length > 0 ? 'upload' : 'explain');
          playSound('experiment_start');
          return;
        }
      }
      Alert.alert('Analysis Unavailable', 'Could not parse the practical right now. Please tap Analyze again.');
    } catch {
      Alert.alert('Connection Issue', 'Could not reach the Practical Helper AI server right now. Check your connection.');
    } finally {
      setAnalyzing(false);
    }
  };

  // Contextual Molly Chat (reuses existing askMollyAI conversation system)
  const askMollyAboutPractical = async (customQ?: string) => {
    const q = (customQ ?? mollyInput).trim();
    if (!q || mollySending) return;
    if (!requireCoins(consumeCredits, 1, 'Practical Helper: Ask Molly', 'ai-chat', router)) return;

    const userTurn: PracticalChatTurn = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: q,
      timestamp: new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }),
    };
    setMollyChat((prev) => [...prev, userTurn]);
    if (!customQ) setMollyInput('');
    setMollySending(true);

    try {
      const studentReadingsSummary = rows
        .filter((r) => r.xVal.trim() || r.yRawVal.trim())
        .map((r, i) => `Row ${i + 1} (${r.source}): ${r.xVal || '?'} | ${r.yRawVal || '?'} | ${r.yTrial2 || '-'}`)
        .join('; ');

      const learningContext = [
        `Active Practical Experiment: ${guide.experimentTitle} (${guide.subject}, ${guide.academicLevel}).`,
        `Aim: ${guide.objective}`,
        `Principles: ${guide.scientificPrinciples.join(' ')}`,
        `Student Entered Readings: ${studentReadingsSummary || 'None entered yet (DO NOT invent measurements!).'}`,
        studentObservations ? `Student Observations: ${studentObservations}` : '',
        'IMPORTANT: Never fabricate real lab measurements. If a measurement is missing, tell the student what to measure.',
      ]
        .filter(Boolean)
        .join('\n');

      const res = await askMollyAI(
        q,
        String(guide.subject),
        learningContext,
        mollyChat.slice(-6).map((m) => ({ role: m.role, content: m.text })),
        'Molly',
        profile.educationLevel || 'O-Level'
      );
      const reply = res.data;

      const formattedReply = [
        reply.heading,
        reply.text,
        reply.equation ? `Formula: ${reply.equation}` : '',
        ...(reply.steps?.map((s, i) => `${i + 1}. ${s.title}: ${s.detail}`) ?? []),
        reply.tip ? `Tip: ${reply.tip}` : '',
      ]
        .filter(Boolean)
        .join('\n\n');

      setMollyChat((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: formattedReply || 'Let me walk you through that part of the practical step by step.',
          timestamp: new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }),
        },
      ]);
    } catch {
      setMollyChat((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'assistant',
          text: 'Could not reach Molly right now. Please check your connection and try again.',
          timestamp: new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }),
        },
      ]);
    } finally {
      setMollySending(false);
    }
  };

  const reviewConclusionWithMolly = async () => {
    if (!studentObservations.trim() && !studentConclusion.trim() && !studentEvaluation.trim()) {
      Alert.alert('Write Your Findings First', 'Enter your observations, conclusion, or evaluation so Molly can give specific feedback.');
      return;
    }
    if (!requireCoins(consumeCredits, 2, 'Practical Report Review', 'ai-chat', router)) return;
    setReviewingReport(true);
    try {
      const res = await askMollyAI(
        `Please review my practical report for "${guide.experimentTitle}" (${guide.subject}). Separate feedback on: (1) My actual observations, (2) Whether my conclusion matches the scientific principle, (3) Sources of error & precautions, and (4) Concrete improvements.\n\nMy Observations: ${studentObservations || '(none)'}\nMy Conclusion: ${studentConclusion || '(none)'}\nMy Evaluation: ${studentEvaluation || '(none)'}`,
        String(guide.subject),
        undefined,
        undefined,
        'Molly',
        profile.educationLevel || 'O-Level'
      );
      const reply = res.data;
      setReportFeedback(
        [reply.heading, reply.text, ...(reply.steps?.map((s) => `• ${s.title}: ${s.detail}`) ?? []), reply.tip]
          .filter(Boolean)
          .join('\n\n')
      );
      setCompletedSections((prev) => Array.from(new Set([...prev, 'observation', 'conclusion', 'evaluation'])));
    } catch {
      Alert.alert('Review Unavailable', 'Could not reach Molly right now.');
    } finally {
      setReviewingReport(false);
    }
  };

  const exportPracticalReportPdf = async () => {
    if (exportingPdf) return;
    setExportingPdf(true);
    try {
      const tableText = rows
        .map(
          (r, i) =>
            `Row ${i + 1} (${r.source === 'illustrative_sample' ? 'Sample - Learning Only' : 'Student'}): ${guide.tableSpec.xLabel} = ${r.xVal || '—'} | ${guide.tableSpec.yRawLabel} = ${r.yRawVal || '—'}${r.yTrial2 ? ` | Trial 2/Final = ${r.yTrial2}` : ''}`
        )
        .join('\n');

      await exportDocumentAsPdf({
        title: guide.experimentTitle,
        subtitle: `Practical Laboratory Report · Student: ${profile.displayName}`,
        subject: String(guide.subject),
        level: guide.academicLevel,
        sections: [
          { heading: '1. Aim / Objective', body: guide.objective },
          {
            heading: '2. Apparatus & Materials',
            body: guide.apparatus.map((a) => `• ${a.name}: ${a.purpose}`).join('\n') || 'See manual.',
          },
          {
            heading: '3. Procedure',
            body: guide.procedure.map((p, i) => `${i + 1}. ${p.step}`).join('\n'),
          },
          { heading: '4. Recorded Table', body: tableText || 'No readings entered.' },
          { heading: '5. Observations', body: studentObservations || 'Not entered yet.' },
          { heading: '6. Conclusion', body: studentConclusion || 'Not entered yet.' },
          {
            heading: '7. Evaluation & Precautions',
            body: studentEvaluation || guide.precautions.map((p) => `• ${p}`).join('\n'),
          },
        ],
        footerNote: 'Generated by LearnyMol Practical Helper',
      });
    } catch {
      Alert.alert('PDF Export Failed', 'Could not export the practical report PDF right now.');
    } finally {
      setExportingPdf(false);
    }
  };

  const loadIllustrativeSample = () => {
    if (guide.tableSpec.mode === 'pendulum_t2_vs_l') {
      setRows([
        { id: 's-1', xVal: '0.40', yRawVal: '25.4', yTrial2: '25.6', source: 'illustrative_sample' },
        { id: 's-2', xVal: '0.60', yRawVal: '31.1', yTrial2: '31.3', source: 'illustrative_sample' },
        { id: 's-3', xVal: '0.80', yRawVal: '35.9', yTrial2: '36.1', source: 'illustrative_sample' },
        { id: 's-4', xVal: '1.00', yRawVal: '40.1', yTrial2: '40.3', source: 'illustrative_sample' },
        { id: 's-5', xVal: '1.20', yRawVal: '44.0', yTrial2: '44.2', source: 'illustrative_sample' },
      ]);
    } else if (guide.tableSpec.mode === 'titration_burette') {
      setRows([
        { id: 's-1', xVal: 'Rough', yRawVal: '0.00', yTrial2: '24.80', source: 'illustrative_sample' },
        { id: 's-2', xVal: 'Run 1', yRawVal: '0.00', yTrial2: '24.30', source: 'illustrative_sample' },
        { id: 's-3', xVal: 'Run 2', yRawVal: '0.00', yTrial2: '24.25', source: 'illustrative_sample' },
        { id: 's-4', xVal: 'Run 3', yRawVal: '0.00', yTrial2: '24.30', source: 'illustrative_sample' },
      ]);
    } else if (guide.tableSpec.mode === 'qualitative_observation') {
      setRows([
        { id: 's-1', xVal: 'Iodine solution', yRawVal: 'Blue-black colour', yTrial2: 'Starch present', source: 'illustrative_sample' },
        { id: 's-2', xVal: "Benedict's + heat", yRawVal: 'Brick-red precipitate', yTrial2: 'Reducing sugar present', source: 'illustrative_sample' },
        { id: 's-3', xVal: 'Biuret reagent', yRawVal: 'Purple / violet colour', yTrial2: 'Protein present', source: 'illustrative_sample' },
      ]);
    } else {
      setRows([
        { id: 's-1', xVal: '1.0', yRawVal: '2.0', yTrial2: '2.1', source: 'illustrative_sample' },
        { id: 's-2', xVal: '2.0', yRawVal: '4.1', yTrial2: '4.0', source: 'illustrative_sample' },
        { id: 's-3', xVal: '3.0', yRawVal: '6.0', yTrial2: '6.2', source: 'illustrative_sample' },
        { id: 's-4', xVal: '4.0', yRawVal: '8.1', yTrial2: '8.0', source: 'illustrative_sample' },
      ]);
    }
  };

  const startNewPractical = () => {
    setSessionId(`prac-${Date.now()}`);
    setStage('upload');
    setPromptText('');
    setManualPages([]);
    setRows(emptyRows());
    setStudentObservations('');
    setStudentConclusion('');
    setStudentEvaluation('');
    setMollyChat([]);
    setReportFeedback(null);
    setCompletedSections([]);
  };

  const openSavedSession = (s: PracticalSession) => {
    setSessionId(s.id);
    setStage(s.currentStage || 'explain');
    setSubject(s.subject || 'Physics');
    setPromptText(s.promptText || '');
    setManualPages(s.manualPages || []);
    setGuide(s.guide || DEFAULT_PENDULUM_GUIDE_V2);
    setRows(s.rows?.length ? s.rows : emptyRows());
    setStudentObservations(s.studentObservations || '');
    setStudentConclusion(s.studentConclusion || '');
    setStudentEvaluation(s.studentEvaluation || '');
    setMollyChat(s.mollyChat || []);
    setCompletedSections(s.completedSections || []);
    setReportFeedback(null);
  };

  const confirmUncertainItem = (id: string, editedText: string) => {
    setGuide((prev) => ({
      ...prev,
      uncertainItems: (prev.uncertainItems ?? []).map((u) =>
        u.id === id ? { ...u, extractedText: editedText, confirmed: true } : u
      ),
    }));
  };

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe} edges={['top']}>
        <BrandHeader showBack title="Practical Helper" />
        <View style={{ paddingHorizontal: 16, paddingBottom: 4 }}>
          <CoinCostHint
            cost="3"
            label={`coins / manual analysis · 2 / diagram or sim · 1 / follow-up · ${profile.credits} left`}
            align="left"
          />
        </View>

        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          {/* Saved Practicals Switcher (Save & Continue) */}
          {sessions.length > 0 && (
            <View style={{ gap: 6 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <Text style={{ color: colors.textSecondary, fontSize: 11.5, fontWeight: '800' }}>
                  SAVED PRACTICALS ({sessions.length})
                </Text>
                <AnimatedPressable
                  onPress={startNewPractical}
                  style={[styles.miniPill, { backgroundColor: colors.surfaceCoralSoft }]}
                >
                  <Ionicons name="add" size={13} color={colors.coral} />
                  <Text style={{ color: colors.coral, fontSize: 11, fontWeight: '800' }}>New Practical</Text>
                </AnimatedPressable>
              </View>
              <HorizontalScrollHint fadeColor={colors.background} contentContainerStyle={{ gap: 8 }}>
                {sessions.slice(0, 8).map((s) => {
                  const active = s.id === sessionId;
                  return (
                    <AnimatedPressable
                      key={s.id}
                      onPress={() => openSavedSession(s)}
                      onLongPress={() => {
                        Alert.alert('Delete Saved Practical?', s.guide.experimentTitle, [
                          { text: 'Cancel', style: 'cancel' },
                          {
                            text: 'Delete',
                            style: 'destructive',
                            onPress: () => void deletePracticalSession(userId, s.id).then(setSessions),
                          },
                        ]);
                      }}
                      style={[
                        styles.sessionChip,
                        {
                          backgroundColor: active ? colors.purple : colors.surface,
                          borderColor: active ? colors.purple : colors.border,
                        },
                      ]}
                    >
                      <Text
                        numberOfLines={1}
                        style={{
                          color: active ? '#FFFFFF' : colors.text,
                          fontSize: 11.5,
                          fontWeight: '800',
                          maxWidth: 160,
                        }}
                      >
                        {s.guide.experimentTitle}
                      </Text>
                      <Text style={{ color: active ? 'rgba(255,255,255,0.85)' : colors.textSecondary, fontSize: 10, fontWeight: '700' }}>
                        {s.subject}
                      </Text>
                    </AnimatedPressable>
                  );
                })}
              </HorizontalScrollHint>
            </View>
          )}

          {/* Visual 5-Step Progress Indicator */}
          <View style={{ marginBottom: 4 }}>
            <StepIndicator
              steps={['Manual', 'Explain', 'Visual', 'Data', 'Report']}
              currentIndex={Math.max(0, STAGES.findIndex((s) => s.id === stage))}
            />
          </View>

          {/* Active Experiment Banner + Safety Warning */}
          <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            {guide === DEFAULT_PENDULUM_GUIDE_V2 && sessions.length === 0 && stage === 'upload' ? (
              <>
                <Text style={{ color: colors.text, fontSize: 16, fontWeight: '900' }}>
                  Start a Practical in 3 Easy Steps
                </Text>
                <Text style={{ color: colors.textSecondary, fontSize: 12.5, lineHeight: 19 }}>
                  1. Pick your subject below (Physics, Chemistry, Biology, ICT).{'\n'}
                  2. Snap a photo of your lab manual, upload a PDF, or type the experiment.{'\n'}
                  3. Tap Analyze — Molly guides you through apparatus, steps, tables & graphs.
                </Text>
              </>
            ) : (
              <>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
                  <View style={[styles.badge, { backgroundColor: colors.surfaceMint }]}>
                    <Text style={{ color: colors.mintDark, fontSize: 11, fontWeight: '800' }}>{guide.subject}</Text>
                  </View>
                  <View style={[styles.badge, { backgroundColor: colors.surfacePurpleSoft }]}>
                    <Text style={{ color: colors.purple, fontSize: 11, fontWeight: '800' }}>{guide.academicLevel}</Text>
                  </View>
                  {manualPages.length > 0 && (
                    <View style={[styles.badge, { backgroundColor: colors.surfaceCoralSoft }]}>
                      <Text style={{ color: colors.coral, fontSize: 11, fontWeight: '800' }}>
                        {manualPages.length} Manual Page(s)
                      </Text>
                    </View>
                  )}
                </View>
                <Text style={{ color: colors.text, fontSize: 17, fontWeight: '900', lineHeight: 23 }}>
                  {guide.experimentTitle}
                </Text>
                <Text style={{ color: colors.textSecondary, fontSize: 12.5, lineHeight: 18 }}>
                  {guide.objective}
                </Text>
              </>
            )}

            {guide.safetyWarning?.isHazardous && (
              <View
                style={[
                  styles.warnBox,
                  {
                    backgroundColor: isDark ? 'rgba(239,68,68,0.16)' : '#FEF2F2',
                    borderColor: '#DC2626',
                  },
                ]}
              >
                <Ionicons name="shield-half-outline" size={18} color="#DC2626" />
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={{ color: '#DC2626', fontSize: 11.5, fontWeight: '900' }}>
                    LABORATORY SAFETY WARNING{guide.safetyWarning.requiresSupervision ? ' · TEACHER SUPERVISION REQUIRED' : ''}
                  </Text>
                  <Text style={{ color: colors.text, fontSize: 12, lineHeight: 17 }}>
                    {guide.safetyWarning.message}
                  </Text>
                </View>
              </View>
            )}
          </View>

          {/* Progressive 5-Stage Navigation Bar */}
          <HorizontalScrollHint fadeColor={colors.background} contentContainerStyle={{ gap: 6 }}>
            {STAGES.map((st) => {
              const active = stage === st.id;
              return (
                <AnimatedPressable
                  key={st.id}
                  onPress={() => setStage(st.id)}
                  style={[
                    styles.stageBtn,
                    {
                      backgroundColor: active ? colors.coral : colors.surface,
                      borderColor: active ? colors.coral : colors.border,
                    },
                  ]}
                >
                  <Ionicons name={st.icon} size={14} color={active ? '#FFFFFF' : colors.text} />
                  <Text style={{ color: active ? '#FFFFFF' : colors.text, fontSize: 12, fontWeight: '800' }}>
                    {st.label}
                  </Text>
                </AnimatedPressable>
              );
            })}
          </HorizontalScrollHint>

          {/* ==================== STAGE 1: MANUAL UPLOAD & CONFIRMATION ==================== */}
          {stage === 'upload' && (
            <View style={{ gap: 12 }}>
              <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <CompanionAvatar companionId={profile.companionId} size={40} />
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: colors.text, fontSize: 15, fontWeight: '900' }}>
                      Upload Practical Manual or Describe Task
                    </Text>
                    <Text style={{ color: colors.textSecondary, fontSize: 12 }}>
                      Snap photos, upload multiple pages or a PDF — Molly reads tables, diagrams & handwritten readings.
                    </Text>
                  </View>
                </View>

                {/* Subject Selector (All 5 Practical Categories) */}
                <HorizontalScrollHint fadeColor={colors.surface} contentContainerStyle={{ gap: 6 }}>
                  {SUBJECTS.map((sub) => {
                    const active = subject === sub;
                    return (
                      <AnimatedPressable
                        key={sub}
                        onPress={() => setSubject(sub)}
                        style={[
                          styles.presetChip,
                          {
                            backgroundColor: active ? colors.purple : colors.surfaceMuted,
                            borderColor: active ? colors.purple : colors.border,
                          },
                        ]}
                      >
                        <Text style={{ color: active ? '#FFFFFF' : colors.text, fontSize: 11.5, fontWeight: '800' }}>
                          {sub}
                        </Text>
                      </AnimatedPressable>
                    );
                  })}
                </HorizontalScrollHint>

                {/* 3 Upload Actions: Camera, Multi-Page Gallery, PDF */}
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <AnimatedPressable
                    onPress={() => pickImage(true)}
                    style={[styles.uploadBtn, { backgroundColor: colors.surfaceCoralSoft }]}
                  >
                    <Ionicons name="camera-outline" size={16} color={colors.coral} />
                    <Text style={{ color: colors.coral, fontSize: 12, fontWeight: '800' }}>Camera</Text>
                  </AnimatedPressable>
                  <AnimatedPressable
                    onPress={() => pickImage(false)}
                    style={[styles.uploadBtn, { backgroundColor: colors.surfacePurpleSoft }]}
                  >
                    <Ionicons name="images-outline" size={16} color={colors.purple} />
                    <Text style={{ color: colors.purple, fontSize: 12, fontWeight: '800' }}>Pages</Text>
                  </AnimatedPressable>
                  <AnimatedPressable
                    onPress={pickPdfManual}
                    style={[styles.uploadBtn, { backgroundColor: colors.surfaceMint }]}
                  >
                    <Ionicons name="document-attach-outline" size={16} color={colors.mintDark} />
                    <Text style={{ color: colors.mintDark, fontSize: 12, fontWeight: '800' }}>PDF</Text>
                  </AnimatedPressable>
                </View>

                {/* Uploaded Pages Strip with Page Numbers */}
                {manualPages.length > 0 && (
                  <HorizontalScrollHint fadeColor={colors.surface} contentContainerStyle={{ gap: 8 }}>
                    {manualPages.map((pg, idx) => (
                      <View key={pg.id} style={{ position: 'relative', alignItems: 'center', gap: 3 }}>
                        {pg.kind === 'image' ? (
                          <Image source={{ uri: pg.uri }} style={styles.thumb} />
                        ) : (
                          <View style={[styles.thumb, { backgroundColor: colors.surfaceMint, alignItems: 'center', justifyContent: 'center' }]}>
                            <Ionicons name="document-text" size={24} color={colors.mintDark} />
                          </View>
                        )}
                        <Text style={{ color: colors.textSecondary, fontSize: 10, fontWeight: '800' }}>
                          Page {pg.pageNumber}
                        </Text>
                        <AnimatedPressable
                          onPress={() =>
                            setManualPages((prev) =>
                              prev.filter((_, i) => i !== idx).map((p, n) => ({ ...p, pageNumber: n + 1 }))
                            )
                          }
                          style={styles.removeThumb}
                        >
                          <Ionicons name="close" size={11} color="#FFFFFF" />
                        </AnimatedPressable>
                      </View>
                    ))}
                  </HorizontalScrollHint>
                )}

                {/* Experiment Prompt + Analyze Button */}
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <TextInput
                    value={promptText}
                    onChangeText={setPromptText}
                    placeholder="Type experiment title, instructions, or paste manual text..."
                    placeholderTextColor={colors.textMuted}
                    style={[
                      styles.input,
                      { color: colors.text, backgroundColor: colors.surfaceMuted, borderColor: colors.border },
                    ]}
                  />
                  <AnimatedPressable
                    onPress={() => runAnalysis()}
                    style={[styles.analyzeBtn, { backgroundColor: colors.coral }]}
                  >
                    {analyzing ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <Text style={{ color: '#FFFFFF', fontSize: 12.5, fontWeight: '900' }}>Analyze</Text>
                    )}
                  </AnimatedPressable>
                </View>

                {/* Curriculum Quick Presets (All 5 Subjects) */}
                <Text style={{ color: colors.textSecondary, fontSize: 11, fontWeight: '800' }}>
                  QUICK GCE PRACTICAL EXAMPLES
                </Text>
                <HorizontalScrollHint fadeColor={colors.surface} contentContainerStyle={{ gap: 6 }}>
                  {QUICK_PRESETS.map((p) => (
                    <AnimatedPressable
                      key={p.label}
                      onPress={() => {
                        setSubject(p.subject);
                        setPromptText(p.prompt);
                        void runAnalysis(p.prompt, p.subject);
                      }}
                      style={[styles.presetChip, { backgroundColor: colors.surfaceMuted, borderColor: colors.border }]}
                    >
                      <Text style={{ color: colors.text, fontSize: 11.5, fontWeight: '800' }}>{p.label}</Text>
                    </AnimatedPressable>
                  ))}
                </HorizontalScrollHint>
              </View>

              {/* Blurry / Uncertain Information Confirmation Card */}
              {(guide.unclearWarning || (guide.uncertainItems && guide.uncertainItems.length > 0)) && (
                <View
                  style={[
                    styles.card,
                    {
                      backgroundColor: isDark ? 'rgba(245,158,11,0.15)' : '#FFFBEB',
                      borderColor: '#F59E0B',
                    },
                  ]}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Ionicons name="warning-outline" size={17} color="#B45309" />
                    <Text style={{ color: '#B45309', fontSize: 12.5, fontWeight: '900' }}>
                      PLEASE CONFIRM BLURRY / UNCERTAIN ITEMS
                    </Text>
                  </View>
                  {guide.unclearWarning ? (
                    <Text style={{ color: colors.text, fontSize: 12.5, lineHeight: 18 }}>{guide.unclearWarning}</Text>
                  ) : null}
                  {(guide.uncertainItems ?? []).map((u: UncertainExtractionItem) => (
                    <View key={u.id} style={{ gap: 4, paddingTop: 6, borderTopWidth: 1, borderTopColor: colors.border }}>
                      <Text style={{ color: colors.text, fontSize: 12, fontWeight: '800' }}>
                        {u.field} {u.pageRef ? `(${u.pageRef})` : ''} — {u.reason}
                      </Text>
                      <View style={{ flexDirection: 'row', gap: 6 }}>
                        <TextInput
                          value={u.extractedText}
                          onChangeText={(txt) => confirmUncertainItem(u.id, txt)}
                          style={[styles.input, { height: 36, color: colors.text, backgroundColor: colors.surface, borderColor: colors.border }]}
                        />
                        <View style={[styles.badge, { backgroundColor: u.confirmed ? colors.surfaceMint : colors.surfaceMuted, justifyContent: 'center' }]}>
                          <Text style={{ color: u.confirmed ? colors.mintDark : colors.textSecondary, fontSize: 11, fontWeight: '800' }}>
                            {u.confirmed ? 'Confirmed' : 'Edit'}
                          </Text>
                        </View>
                      </View>
                    </View>
                  ))}
                </View>
              )}

              <AnimatedPressable
                onPress={() => setStage('explain')}
                style={[styles.nextStageBtn, { backgroundColor: colors.purple }]}
              >
                <Text style={{ color: '#FFFFFF', fontSize: 13.5, fontWeight: '900' }}>
                  Continue to Stage 2: Molly Explains
                </Text>
                <Ionicons name="arrow-forward" size={16} color="#FFFFFF" />
              </AnimatedPressable>
            </View>
          )}

          {/* ==================== STAGE 2: MOLLY PRACTICAL TEACHER EXPLANATION + CONTEXTUAL CHAT ==================== */}
          {stage === 'explain' && (
            <View style={{ gap: 12 }}>
              {/* Scientific Principles & Variables */}
              {guide.scientificPrinciples.length > 0 && (
                <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                  <Text style={{ color: colors.purple, fontSize: 12.5, fontWeight: '900' }}>
                    SCIENTIFIC PRINCIPLE BEHIND THIS PRACTICAL
                  </Text>
                  {guide.scientificPrinciples.map((p, i) => (
                    <Text key={i} style={{ color: colors.text, fontSize: 13.5, lineHeight: 20 }}>
                      • {p}
                    </Text>
                  ))}
                  <View style={{ paddingTop: 6, borderTopWidth: 1, borderTopColor: colors.border, gap: 4 }}>
                    <Text style={{ color: colors.mintDark, fontSize: 12, fontWeight: '900' }}>VARIABLES</Text>
                    <Text style={{ color: colors.text, fontSize: 12.5, lineHeight: 19 }}>
                      • <Text style={{ fontWeight: '800' }}>Independent (Changed):</Text> {guide.variables.independent}
                      {'\n'}• <Text style={{ fontWeight: '800' }}>Dependent (Measured):</Text> {guide.variables.dependent}
                      {guide.variables.controlled.length > 0
                        ? `\n• Controlled (Kept Constant): ${guide.variables.controlled.join('; ')}`
                        : ''}
                    </Text>
                  </View>
                </View>
              )}

              {/* Apparatus & Purpose */}
              <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <Text style={{ color: colors.purple, fontSize: 12.5, fontWeight: '900' }}>
                  APPARATUS & WHAT EACH PIECE DOES
                </Text>
                {guide.apparatus.map((a, idx) => (
                  <View key={idx} style={{ flexDirection: 'row', gap: 8 }}>
                    <Text style={{ color: colors.coral, fontWeight: '900' }}>•</Text>
                    <Text style={{ flex: 1, color: colors.text, fontSize: 13.5, lineHeight: 20 }}>
                      <Text style={{ fontWeight: '800' }}>{a.name}: </Text>
                      {a.purpose}
                      {a.pageRef ? <Text style={{ color: colors.textSecondary, fontSize: 11 }}> [{a.pageRef}]</Text> : null}
                    </Text>
                  </View>
                ))}
              </View>

              {/* Step-by-Step Procedure + WHY Each Step Matters */}
              <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <Text style={{ color: colors.purple, fontSize: 12.5, fontWeight: '900' }}>
                  PROCEDURE & WHY EACH STEP MATTERS
                </Text>
                {guide.procedure.map((item, idx) => (
                  <View key={idx} style={{ flexDirection: 'row', gap: 9, alignItems: 'flex-start' }}>
                    <View style={[styles.numCircle, { backgroundColor: colors.surfaceCoralSoft }]}>
                      <Text style={{ color: colors.coral, fontSize: 11.5, fontWeight: '900' }}>{idx + 1}</Text>
                    </View>
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text style={{ color: colors.text, fontSize: 13.5, lineHeight: 20, fontWeight: '700' }}>
                        {item.step}
                        {item.pageRef ? <Text style={{ color: colors.textSecondary, fontSize: 11 }}> [{item.pageRef}]</Text> : null}
                      </Text>
                      {item.whyItMatters ? (
                        <Text style={{ color: colors.mintDark, fontSize: 12, lineHeight: 17 }}>
                          Why it matters: {item.whyItMatters}
                        </Text>
                      ) : null}
                    </View>
                  </View>
                ))}
              </View>

              {/* Observations, Measurements & Common Mistakes */}
              {(guide.expectedObservations.length > 0 || guide.commonMistakes.length > 0) && (
                <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                  {guide.expectedObservations.length > 0 && (
                    <>
                      <Text style={{ color: colors.mintDark, fontSize: 12, fontWeight: '900' }}>WHAT TO OBSERVE & RECORD</Text>
                      {guide.expectedObservations.map((o, i) => (
                        <Text key={i} style={{ color: colors.text, fontSize: 13, lineHeight: 19 }}>• {o}</Text>
                      ))}
                    </>
                  )}
                  {guide.howResultsAreUsed ? (
                    <Text style={{ color: colors.textSecondary, fontSize: 12.5, lineHeight: 18 }}>
                      <Text style={{ fontWeight: '800', color: colors.text }}>How results are used: </Text>
                      {guide.howResultsAreUsed}
                    </Text>
                  ) : null}
                  {guide.commonMistakes.length > 0 && (
                    <View style={{ paddingTop: 6, borderTopWidth: 1, borderTopColor: colors.border, gap: 3 }}>
                      <Text style={{ color: colors.coral, fontSize: 12, fontWeight: '900' }}>COMMON EXAM MISTAKES TO AVOID</Text>
                      {guide.commonMistakes.map((m, i) => (
                        <Text key={i} style={{ color: colors.text, fontSize: 12.5, lineHeight: 18 }}>• {m}</Text>
                      ))}
                    </View>
                  )}
                </View>
              )}

              {/* Contextual Follow-Up Chat with Molly (Reuses Existing Molly AI) */}
              <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.purple }]}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <CompanionAvatar companionId={profile.companionId} size={32} />
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: colors.text, fontSize: 14, fontWeight: '900' }}>
                      Ask Molly About This Practical
                    </Text>
                    <Text style={{ color: colors.textSecondary, fontSize: 11.5 }}>
                      Molly remembers your experiment, apparatus & actual readings.
                    </Text>
                  </View>
                </View>

                <HorizontalScrollHint fadeColor={colors.surface} contentContainerStyle={{ gap: 6 }}>
                  {[
                    'Explain the scientific principle simply',
                    'How do I calculate the gradient?',
                    'What precautions earn full GCE marks?',
                  ].map((q) => (
                    <AnimatedPressable
                      key={q}
                      onPress={() => void askMollyAboutPractical(q)}
                      style={[styles.presetChip, { backgroundColor: colors.surfacePurpleSoft, borderColor: colors.purple + '44' }]}
                    >
                      <Text style={{ color: colors.purple, fontSize: 11, fontWeight: '800' }}>{q}</Text>
                    </AnimatedPressable>
                  ))}
                </HorizontalScrollHint>

                {mollyChat.map((m) => (
                  <View
                    key={m.id}
                    style={{
                      padding: 10,
                      borderRadius: 12,
                      backgroundColor: m.role === 'user' ? colors.surfaceCoralSoft : colors.surfaceMuted,
                      alignSelf: m.role === 'user' ? 'flex-end' : 'stretch',
                      maxWidth: m.role === 'user' ? '88%' : '100%',
                    }}
                  >
                    <Text style={{ color: colors.text, fontSize: 13, lineHeight: 19 }}>{m.text}</Text>
                  </View>
                ))}

                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <TextInput
                    value={mollyInput}
                    onChangeText={setMollyInput}
                    placeholder="Ask Molly any follow-up question..."
                    placeholderTextColor={colors.textMuted}
                    style={[styles.input, { color: colors.text, backgroundColor: colors.surfaceMuted, borderColor: colors.border }]}
                  />
                  <AnimatedPressable
                    onPress={() => void askMollyAboutPractical()}
                    style={[styles.analyzeBtn, { backgroundColor: colors.purple }]}
                  >
                    {mollySending ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <Ionicons name="send" size={16} color="#FFFFFF" />
                    )}
                  </AnimatedPressable>
                </View>
              </View>

              <AnimatedPressable
                onPress={() => setStage('visual')}
                style={[styles.nextStageBtn, { backgroundColor: colors.coral }]}
              >
                <Text style={{ color: '#FFFFFF', fontSize: 13.5, fontWeight: '900' }}>
                  Continue to Stage 3: Interactive Visual & Sim
                </Text>
                <Ionicons name="arrow-forward" size={16} color="#FFFFFF" />
              </AnimatedPressable>
            </View>
          )}

          {/* ==================== STAGE 3: INTERACTIVE VISUALIZATION (ENGINE A + ENGINE B) ==================== */}
          {stage === 'visual' && (
            <View style={{ gap: 12 }}>
              <View style={[styles.badge, { backgroundColor: colors.surfacePurpleSoft, alignSelf: 'flex-start' }]}>
                <Text style={{ color: colors.purple, fontSize: 11.5, fontWeight: '800' }}>{vizPlan.engineLabel}</Text>
              </View>

              {vizPlan.simType === 'pendulum_3d' ? (
                <Interactive3DPendulumSim
                  onRecordTiming={(lenM, periodS) => {
                    setRows((prev) => [
                      ...prev.filter((r) => r.xVal.trim() || r.yRawVal.trim()),
                      {
                        id: `sim-${Date.now()}`,
                        xVal: lenM.toFixed(2),
                        yRawVal: (periodS * 20).toFixed(2),
                        yTrial2: (periodS * 20).toFixed(2),
                        source: 'illustrative_sample',
                      },
                    ]);
                    setStage('workspace');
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
                    Building Validated Interactive Simulation...
                  </Text>
                  <Text style={{ color: colors.textSecondary, fontSize: 12, textAlign: 'center' }}>
                    Preparing safe interactive controls for {guide.experimentTitle}
                  </Text>
                </View>
              ) : vizPlan.assetWidget ? (
                <ChatVisualWidget widget={vizPlan.assetWidget} />
              ) : (
                <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                  <Text style={{ color: colors.textSecondary, fontSize: 12.5, lineHeight: 19 }}>
                    {simFallbackNote || 'Generate a custom validated 2D simulation for this experiment.'}
                  </Text>
                  <AnimatedPressable
                    onPress={() => void generateCustomSimulation(guide, true)}
                    style={[styles.revealBtn, { backgroundColor: colors.purple }]}
                  >
                    <Text style={{ color: '#FFFFFF', fontSize: 12.5, fontWeight: '800' }}>
                      Generate Interactive Simulation
                    </Text>
                  </AnimatedPressable>
                </View>
              )}

              {/* Optional Atlas Cloud Illustrated Apparatus Diagram */}
              {labDiagramWidget ? (
                <ChatVisualWidget widget={labDiagramWidget} />
              ) : (
                <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }]}>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={{ color: colors.text, fontSize: 13, fontWeight: '800' }}>
                      Labeled Lab Apparatus Illustration
                    </Text>
                    <Text style={{ color: colors.textSecondary, fontSize: 11.5, lineHeight: 16 }}>
                      Generate a textbook-style setup illustration for {guide.experimentTitle}.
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

              <YouTubeVideoSection
                topic={guide.experimentTitle}
                subject={String(guide.subject)}
                level={profile.educationLevel || 'O-Level'}
                mode="practical"
              />

              <AnimatedPressable
                onPress={() => setStage('workspace')}
                style={[styles.nextStageBtn, { backgroundColor: colors.coral }]}
              >
                <Text style={{ color: '#FFFFFF', fontSize: 13.5, fontWeight: '900' }}>
                  Continue to Stage 4: Data Table, Calculations & Graph
                </Text>
                <Ionicons name="arrow-forward" size={16} color="#FFFFFF" />
              </AnimatedPressable>
            </View>
          )}

          {/* ==================== STAGE 4: DATA TABLE, DETERMINISTIC CALCULATIONS & GRAPH ==================== */}
          {stage === 'workspace' && (
            <View style={{ gap: 12 }}>
              <PracticalDataWorkspace
                tableSpec={guide.tableSpec}
                formulas={guide.formulas}
                graphRequirement={guide.graphRequirement}
                rows={rows}
                onChangeRows={setRows}
                onLoadIllustrativeSample={loadIllustrativeSample}
              />

              <AnimatedPressable
                onPress={() => setStage('report')}
                style={[styles.nextStageBtn, { backgroundColor: colors.purple }]}
              >
                <Text style={{ color: '#FFFFFF', fontSize: 13.5, fontWeight: '900' }}>
                  Continue to Stage 5: Conclusion, Q&A & PDF Export
                </Text>
                <Ionicons name="arrow-forward" size={16} color="#FFFFFF" />
              </AnimatedPressable>
            </View>
          )}

          {/* ==================== STAGE 5: CONCLUSION, EVALUATION, GUIDED Q&A & PDF EXPORT ==================== */}
          {stage === 'report' && (
            <View style={{ gap: 12 }}>
              {/* Student Observations, Conclusion & Evaluation Editor */}
              <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <Text style={{ color: colors.purple, fontSize: 13, fontWeight: '900' }}>
                  YOUR OBSERVATIONS, CONCLUSION & EVALUATION
                </Text>

                <Text style={{ color: colors.text, fontSize: 12, fontWeight: '800' }}>
                  1. Actual Observations (What you directly saw / measured)
                </Text>
                <TextInput
                  value={studentObservations}
                  onChangeText={setStudentObservations}
                  multiline
                  placeholder="Write what you actually observed (e.g. colour change, trend in readings)..."
                  placeholderTextColor={colors.textMuted}
                  style={[styles.textArea, { color: colors.text, backgroundColor: colors.surfaceMuted, borderColor: colors.border }]}
                />

                <Text style={{ color: colors.text, fontSize: 12, fontWeight: '800' }}>
                  2. Conclusion (What your results prove)
                </Text>
                {guide.conclusionGuidance ? (
                  <Text style={{ color: colors.textSecondary, fontSize: 11.5 }}>Guide: {guide.conclusionGuidance}</Text>
                ) : null}
                <TextInput
                  value={studentConclusion}
                  onChangeText={setStudentConclusion}
                  multiline
                  placeholder="State your calculated value with units and whether it supports the expected relationship..."
                  placeholderTextColor={colors.textMuted}
                  style={[styles.textArea, { color: colors.text, backgroundColor: colors.surfaceMuted, borderColor: colors.border }]}
                />

                <Text style={{ color: colors.text, fontSize: 12, fontWeight: '800' }}>
                  3. Evaluation, Errors & Improvements
                </Text>
                {guide.evaluationGuidance ? (
                  <Text style={{ color: colors.textSecondary, fontSize: 11.5 }}>Guide: {guide.evaluationGuidance}</Text>
                ) : null}
                <TextInput
                  value={studentEvaluation}
                  onChangeText={setStudentEvaluation}
                  multiline
                  placeholder="List key sources of error, precautions you took, and how to improve accuracy..."
                  placeholderTextColor={colors.textMuted}
                  style={[styles.textArea, { color: colors.text, backgroundColor: colors.surfaceMuted, borderColor: colors.border }]}
                />

                <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
                  <AnimatedPressable
                    onPress={reviewConclusionWithMolly}
                    style={[styles.revealBtn, { backgroundColor: colors.purple, flexDirection: 'row', alignItems: 'center', gap: 6 }]}
                  >
                    {reviewingReport ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <Ionicons name="checkmark-circle-outline" size={15} color="#FFFFFF" />
                    )}
                    <Text style={{ color: '#FFFFFF', fontSize: 12.5, fontWeight: '800' }}>
                      {reviewingReport ? 'Reviewing...' : 'Check Report with Molly'}
                    </Text>
                  </AnimatedPressable>

                  <AnimatedPressable
                    onPress={exportPracticalReportPdf}
                    style={[styles.revealBtn, { backgroundColor: colors.mintDark, flexDirection: 'row', alignItems: 'center', gap: 6 }]}
                  >
                    {exportingPdf ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <Ionicons name="document-outline" size={15} color="#FFFFFF" />
                    )}
                    <Text style={{ color: '#FFFFFF', fontSize: 12.5, fontWeight: '800' }}>
                      {exportingPdf ? 'Exporting...' : 'Export PDF Report'}
                    </Text>
                  </AnimatedPressable>
                </View>

                {reportFeedback ? (
                  <View style={{ padding: 10, borderRadius: 12, backgroundColor: colors.surfaceMint, gap: 4 }}>
                    <Text style={{ color: colors.mintDark, fontSize: 12, fontWeight: '900' }}>MOLLY'S FEEDBACK</Text>
                    <Text style={{ color: colors.text, fontSize: 13, lineHeight: 19 }}>{reportFeedback}</Text>
                  </View>
                ) : null}
              </View>

              {/* Precautions & Sources of Error Reference */}
              {guide.precautions.length > 0 && (
                <View style={[styles.card, { backgroundColor: colors.surfaceMint, borderColor: colors.mintDark }]}>
                  <Text style={{ color: colors.mintDark, fontSize: 12.5, fontWeight: '900' }}>
                    KEY PRECAUTIONS & SOURCES OF ERROR
                  </Text>
                  {guide.precautions.map((p, idx) => (
                    <Text key={`p-${idx}`} style={{ color: colors.text, fontSize: 13, lineHeight: 19 }}>• {p}</Text>
                  ))}
                  {guide.sourcesOfError.map((e, idx) => (
                    <Text key={`e-${idx}`} style={{ color: colors.textSecondary, fontSize: 12.5, lineHeight: 18 }}>
                      Error: {e}
                    </Text>
                  ))}
                </View>
              )}

              {/* Guided Practical Manual Questions */}
              {guide.guidedQuestions.map((gq, idx) => {
                const open = Boolean(revealedHints[idx]);
                return (
                  <View key={idx} style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                    <Text style={{ color: colors.text, fontSize: 14, fontWeight: '800', lineHeight: 20 }}>
                      Q{idx + 1}. {gq.question}
                      {gq.pageRef ? <Text style={{ color: colors.textSecondary, fontSize: 11 }}> [{gq.pageRef}]</Text> : null}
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
  scroll: { paddingHorizontal: 16, paddingBottom: 48, gap: 12 },
  card: { borderRadius: 16, borderWidth: 1, padding: 14, gap: 10 },
  badge: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: 999 },
  miniPill: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999 },
  sessionChip: { paddingHorizontal: 11, paddingVertical: 7, borderRadius: 12, borderWidth: 1, gap: 2 },
  stageBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 9, borderRadius: 12, borderWidth: 1 },
  uploadBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, height: 38, borderRadius: 11 },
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
  input: { flex: 1, height: 42, borderRadius: 12, borderWidth: 1, paddingHorizontal: 12, fontSize: 13 },
  textArea: { minHeight: 74, borderRadius: 12, borderWidth: 1, padding: 10, fontSize: 13, textAlignVertical: 'top' },
  analyzeBtn: { paddingHorizontal: 15, height: 42, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  presetChip: { paddingHorizontal: 11, paddingVertical: 7, borderRadius: 10, borderWidth: 1 },
  warnBox: { flexDirection: 'row', gap: 8, padding: 10, borderRadius: 12, borderWidth: 1, alignItems: 'flex-start' },
  numCircle: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginTop: 2 },
  revealBtn: { alignSelf: 'flex-start', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10 },
  nextStageBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
    paddingHorizontal: 16,
    borderRadius: 14,
  },
});
