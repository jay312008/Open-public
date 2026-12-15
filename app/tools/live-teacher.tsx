import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Animated,
  Image,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import * as ScreenOrientation from 'expo-screen-orientation';
import Svg, { Line } from 'react-native-svg';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import { CompanionAvatar } from '@/components/CompanionAvatar';
import { ChatWidgetSpec } from '@/components/chat/ChatVisualWidget';
import { CodeSandboxModal } from '@/components/visuals/CodeSandboxModal';
import { PracticeWorkspaceModal } from '@/components/teaching/PracticeWorkspaceModal';
import { TeacherPersonaPickerModal } from '@/components/teaching/TeacherPersonaPickerModal';
import { ScientificCalculatorModal } from '@/components/FloatingCalculator';
import { BoardStepSkeleton, LiveBoardSkeleton } from '@/components/SkeletonLoader';
import { useTheme } from '@/theme/ThemeContext';
import { useApp } from '@/store/AppContext';
import { requireCoins } from '@/lib/coinGuard';
import { CoinCostHint } from '@/components/ui/CoinIndicators';
import { askMollyAI, clarifyLiveLessonStep, generateLiveLessonSteps } from '@/lib/aiGateway';
import { formatMathText } from '@/lib/formatMathText';
import { MathTextWithMatrices } from '@/components/MathMatrixBlock';
import { SubscriptSafeText } from '@/components/MathExpressionText';
import { getCompanionById } from '@/constants/assets';
import { LiveBoardElement, LiveLessonStep } from '@/types/models';
import { LessonStateManager } from '@/services/teaching/LessonStateManager';
import {
  CLARIFICATION_ACTIONS,
  ClarificationAction,
  classifyStudentIntent,
  EXPLANATION_LEVEL_META,
  ExplanationLevel,
} from '@/services/teaching/AdaptiveTeachingEngine';
import {
  buildNotePromptBlock,
  loadActiveMollyNoteContext,
  SharedNoteSourceContext,
} from '@/services/teaching/SharedNotesContext';
import {
  buildPersonalityPromptContext,
  getPersonalityById,
  getVoiceById,
} from '@/services/teaching/TeacherPersonalityConfig';
import {
  prefetchSpeechEngine,
  speakTextEngine,
  stopSpeechEngine,
  unlockSpeechEngine,
} from '@/services/voice/WebAudioSpeech';
import { QwenRealtimeClient } from '@/services/voice/QwenRealtimeClient';
import {
  InworldRealtimeClient,
  InworldRealtimeState,
} from '@/services/voice/InworldRealtimeClient';
import { buildMollyRealtimeInstructions } from '@/services/teaching/MollyRealtimePrompt';
import { useKeepScreenAwake } from '@/hooks/useKeepScreenAwake';
import {
  EducationalDiagramAsset,
  fetchOrGenerateDiagramAsync,
} from '@/services/teaching/VisualDiagramAgent';
import { startVoiceInput } from '@/services/voice/NativeVoiceInput';
import { playSound, setSpeechActive } from '@/services/sound/SoundManager';
import { buildStepAnnotationPlan } from '@/services/teaching/annotation/planner';
import { BoardAnnotation, StructuredVisual } from '@/services/teaching/annotation/types';
import { MatrixMultiplicationBoard } from '@/components/whiteboard/MatrixMultiplicationBoard';
import { SemanticRegistryProvider, SemanticTarget } from '@/components/whiteboard/SemanticRegistry';
import { AnnotationLayer } from '@/components/whiteboard/AnnotationLayer';
import {
  DrawToolMode,
  FreehandDrawLayer,
  useFreehandDraw,
} from '@/components/whiteboard/FreehandDrawLayer';

type SemanticRole = 'question' | 'explanation' | 'formula' | 'example' | 'tip' | 'solution';

interface BoardVisualItem {
  id: string;
  role: SemanticRole;
  label: string;
  content: string;
  explanation: string;
  highlight?: string[];
  widgets?: ChatWidgetSpec[];
  visual?: StructuredVisual;
  annotations?: BoardAnnotation[];
}

function VoiceWaveIndicator({ active, color }: { active: boolean; color: string }) {
  const bars = useRef([0, 1, 2, 3].map(() => new Animated.Value(0.3))).current;

  useEffect(() => {
    if (!active) {
      bars.forEach((b) => b.setValue(0.25));
      return;
    }
    const loops = bars.map((bar, idx) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(idx * 85),
          Animated.timing(bar, { toValue: 1, duration: 260 + idx * 40, useNativeDriver: false }),
          Animated.timing(bar, { toValue: 0.25, duration: 260 + idx * 40, useNativeDriver: false }),
        ])
      )
    );
    loops.forEach((l) => l.start());
    return () => loops.forEach((l) => l.stop());
  }, [active, bars]);

  if (!active) return null;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2.5, height: 14 }}>
      {bars.map((val, i) => (
        <Animated.View
          key={i}
          style={{
            width: 2.5,
            borderRadius: 2,
            backgroundColor: color,
            height: val.interpolate({ inputRange: [0, 1], outputRange: [4, 13] }),
          }}
        />
      ))}
    </View>
  );
}

function GraphPaperGrid({ isDark }: { isDark: boolean }) {
  const stroke = isDark ? 'rgba(255,255,255,0.06)' : 'rgba(180,150,130,0.16)';
  const cols = Array.from({ length: 70 }, (_, i) => i * 24);
  const rows = Array.from({ length: 70 }, (_, i) => i * 24);
  return (
    <Svg width="100%" height="100%" style={StyleSheet.absoluteFill} pointerEvents="none">
      {cols.map((x) => (
        <Line key={`v-${x}`} x1={x} y1={0} x2={x} y2={1680} stroke={stroke} strokeWidth={1} />
      ))}
      {rows.map((y) => (
        <Line key={`h-${y}`} x1={0} y1={y} x2={1680} y2={y} stroke={stroke} strokeWidth={1} />
      ))}
    </Svg>
  );
}

function mapElementTypeToRole(el?: LiveBoardElement): SemanticRole {
  const lbl = String(el?.label ?? '').toLowerCase();
  if (lbl.includes('question') || lbl.includes('check')) return 'question';
  if (el?.type === 'equation' || lbl.includes('formula') || lbl.includes('form')) return 'formula';
  if (lbl.includes('example') || el?.type === 'step') return 'example';
  if (lbl.includes('tip') || el?.type === 'note') return 'tip';
  if (lbl.includes('root') || lbl.includes('answer') || lbl.includes('solution')) return 'solution';
  return 'explanation';
}

function getBadgeColors(role: SemanticRole, isDark: boolean) {
  const map: Record<SemanticRole, { accent: string; bg: string; icon: keyof typeof Ionicons.glyphMap }> = {
    question: { accent: '#2563EB', bg: isDark ? 'rgba(37,99,235,0.18)' : '#EFF6FF', icon: 'help-circle' },
    explanation: { accent: '#475569', bg: isDark ? 'rgba(255,255,255,0.07)' : '#F8FAFC', icon: 'bulb-outline' },
    formula: { accent: '#7C3AED', bg: isDark ? 'rgba(124,58,237,0.2)' : '#F5F3FF', icon: 'calculator-outline' },
    example: { accent: '#D97706', bg: isDark ? 'rgba(217,119,6,0.18)' : '#FFFBEB', icon: 'create-outline' },
    tip: { accent: '#16A34A', bg: isDark ? 'rgba(22,163,74,0.18)' : '#F0FDF4', icon: 'sparkles-outline' },
    solution: { accent: '#15803D', bg: isDark ? 'rgba(22,163,74,0.24)' : '#DCFCE7', icon: 'checkmark-circle' },
  };
  return map[role];
}

function firstShortSentence(text?: unknown): string {
  const clean = String(text ?? '').replace(/\s+/g, ' ').trim();
  const match = clean.match(/^[^.!?]+[.!?]/);
  const sentence = match ? match[0] : clean;
  return sentence.length > 115 ? `${sentence.slice(0, 112)}...` : sentence;
}

export default function LiveTeacherScreen() {
  const { colors, isDark } = useTheme();
  const router = useRouter();
  const { width, height } = useWindowDimensions();
  const [tiltMode, setTiltMode] = useState(false);

  // On web portrait screens, tiltMode rotates the entire container 90deg so effective width = height
  const isWebRotated = Platform.OS === 'web' && tiltMode && height > width;
  const effectiveWidth = isWebRotated ? height : width;
  const effectiveHeight = isWebRotated ? width : height;
  // Only switch to side-by-side landscape board when the viewport is genuinely wide (never squish a portrait screen!)
  const isLandscape = effectiveWidth > effectiveHeight && effectiveWidth >= 560;

  const {
    hydrated,
    profile,
    teacherConfig,
    updateTeacherConfig,
    updateProfile,
    saveConversation,
    conversations,
    consumeCredits,
  } = useApp();
  const {
    replayId,
    topic: paramTopic,
    subject: paramSubject,
    level: paramLevel,
    lessonContext,
    autoStart,
  } = useLocalSearchParams<{
    replayId?: string;
    topic?: string;
    subject?: string;
    level?: string;
    lessonContext?: string;
    autoStart?: string;
  }>();

  const activeCompanionId = teacherConfig.characterId || profile.companionId;
  const companion = getCompanionById(activeCompanionId);
  const personality = getPersonalityById(teacherConfig.personalityId);
  const voice = getVoiceById(teacherConfig.voiceId);
  const [personaPickerOpen, setPersonaPickerOpen] = useState(false);

  const defaultLevel: 'O-Level' | 'A-Level' | 'University' = (paramLevel || profile.educationLevel)
    .toLowerCase()
    .includes('university')
    ? 'University'
    : (paramLevel || profile.educationLevel).toLowerCase().includes('a-level')
      ? 'A-Level'
      : 'O-Level';
  const [selectedLevel, setSelectedLevel] = useState<'O-Level' | 'A-Level' | 'University'>(defaultLevel);
  const [explanationLevel, setExplanationLevel] = useState<ExplanationLevel>('medium');
  const [activeSubject, setActiveSubject] = useState<string>(paramSubject ? String(paramSubject) : '');
  const [activeNoteCtx, setActiveNoteCtx] = useState<SharedNoteSourceContext | null>(null);
  const [clarifyTarget, setClarifyTarget] = useState<{ item: BoardVisualItem; idx: number } | null>(null);
  const [clarifyingStep, setClarifyingStep] = useState(false);
  const [clarifyCustomInput, setClarifyCustomInput] = useState('');

  useEffect(() => {
    void loadActiveMollyNoteContext().then((ctx) => {
      if (!ctx) return;
      if (!paramTopic || ctx.topic.toLowerCase().includes(String(paramTopic).toLowerCase().slice(0, 12))) {
        setActiveNoteCtx(ctx);
        if (!activeSubject && ctx.subject) setActiveSubject(ctx.subject);
      }
    });
  }, [paramTopic]);
  const [uploadedImages, setUploadedImages] = useState<{ uri: string; dataUrl?: string }[]>([]);
  const [boardDiagram, setBoardDiagram] = useState<EducationalDiagramAsset | null>(null);
  const [topic, setTopic] = useState(paramTopic ? String(paramTopic) : '');
  const [topicEditorOpen, setTopicEditorOpen] = useState(true);
  const [codeSandboxOpen, setCodeSandboxOpen] = useState(false);
  const [practiceOpen, setPracticeOpen] = useState(false);
  const [practiceQuestion, setPracticeQuestion] = useState('');
  const [practiceReady, setPracticeReady] = useState(false);

  const [loadingPlan, setLoadingPlan] = useState(false);
  const [steps, setSteps] = useState<LiveLessonStep[]>([]);
  const [boardItems, setBoardItems] = useState<BoardVisualItem[]>([]);
  const [currentStepIdx, setCurrentStepIdx] = useState(-1);
  const boardScrollRef = useRef<any>(null);
  const boardWrapY = useRef(0);
  const boardItemY = useRef<Record<string, number>>({});
  const [isPlaying, setIsPlaying] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [speechBubbleText, setSpeechBubbleText] = useState(
    paramTopic
      ? `Loading your lesson on "${paramTopic}" — get ready!`
      : 'Type any topic name below and tap Teach Me, or tap the mic to ask!'
  );
  const [transcript, setTranscript] = useState<string[]>([]);
  const [speed, setSpeed] = useState<number>(teacherConfig.speakingSpeed || 1.0);
  const speedRef = useRef<number>(teacherConfig.speakingSpeed || 1.0);
  const [highlightedId, setHighlightedId] = useState<string | null>(null);
  // Follow the active step: whenever the teacher moves to a new step, scroll the board to it.
  // (Manual scrolling in between is untouched; it only re-follows when the highlight changes.)
  useEffect(() => {
    if (!highlightedId) return;
    const t = setTimeout(() => {
      const y = boardItemY.current[highlightedId];
      if (typeof y !== 'number') return;
      boardScrollRef.current?.scrollTo?.({ y: Math.max(0, boardWrapY.current + y - 12), animated: true });
    }, 250);
    return () => clearTimeout(t);
  }, [highlightedId]);
  const lessonManagerRef = useRef<LessonStateManager | null>(null);
  const autoStartedTopicRef = useRef<string | null>(null);

  // Live voice & interruption controls
  const [liveInput, setLiveInput] = useState('');
  const [landscapeAskOpen, setLandscapeAskOpen] = useState(false);
  const [landscapeCalcOpen, setLandscapeCalcOpen] = useState(false);
  const [answeringLive, setAnsweringLive] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [handsFree, setHandsFree] = useState(false);
  const handsFreeRecRef = useRef<{ stop: () => void; abort: () => void } | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const beatTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const [annotationBeats, setAnnotationBeats] = useState<Record<string, number>>({});
  const [drawMode, setDrawMode] = useState(false);
  const [drawTool, setDrawTool] = useState<DrawToolMode>('pen');
  const [drawColor, setDrawColor] = useState('#EA580C');
  const freehand = useFreehandDraw();

  const toggleTiltMode = async () => {
    const next = !tiltMode;
    setTiltMode(next);
    if (Platform.OS !== 'web') {
      try {
        await ScreenOrientation.lockAsync(
          next ? ScreenOrientation.OrientationLock.LANDSCAPE : ScreenOrientation.OrientationLock.PORTRAIT_UP
        );
      } catch {
        // Fallback silently if device restricts orientation lock
      }
    } else if (typeof window !== 'undefined' && (window.screen as any)?.orientation?.lock) {
      try {
        if (next) {
          await (window.screen as any).orientation.lock('landscape');
        } else if ((window.screen as any)?.orientation?.unlock) {
          (window.screen as any).orientation.unlock();
        }
      } catch {
        // Browser requires fullscreen for orientation.lock; CSS 90deg rotation handles it automatically
      }
    }
  };

  // Hydrate saved whiteboard replay if opened via replayId
  useEffect(() => {
    if (!replayId) return;
    const saved = conversations.find((c) => c.id === replayId && c.boardReplay);
    if (!saved?.boardReplay) return;
    setTopic(saved.subject || saved.title.replace(/^Live Board:\s*/i, ''));
    setTopicEditorOpen(false);
    setSpeed(saved.boardReplay.speed || 1.0);
    speedRef.current = saved.boardReplay.speed || 1.0;
    setSteps(saved.boardReplay.steps || []);
    setBoardItems(
      (saved.boardReplay.cards || []).map((c) => ({
        id: c.id,
        role: (c.role as SemanticRole) || 'explanation',
        label: c.label,
        content: c.content,
        explanation: c.explanation,
        widgets: c.widgets as ChatWidgetSpec[] | undefined,
      }))
    );
    setTranscript(saved.messages.map((m) => m.text));
    setSpeechBubbleText('Loaded your saved Live Board! Tap any step or press Play to review.');
    setIsPaused(true);
    setCurrentStepIdx(Math.max(0, (saved.boardReplay.steps?.length ?? 1) - 1));
  }, [replayId, conversations]);

  const activeSessionIdRef = useRef<string>(`live-session-${Date.now()}`);
  const restoredSessionRef = useRef(false);
  const currentSpokenTextRef = useRef('');

  // Auto-resume previous Live Teacher session unless opening a replay or auto-starting a lesson handoff
  useEffect(() => {
    if (!hydrated || replayId || (paramTopic && autoStart === '1') || restoredSessionRef.current) return;
    restoredSessionRef.current = true;
    AsyncStorage.getItem('@learnymol_live_session_v1')
      .then((raw) => {
        if (!raw) return;
        const saved = JSON.parse(raw);
        if (Array.isArray(saved.boardItems) && saved.boardItems.length > 0) {
          if (saved.sessionId) activeSessionIdRef.current = saved.sessionId;
          setTopic(saved.topic || '');
          setTopicEditorOpen(false);
          if (saved.selectedLevel) setSelectedLevel(saved.selectedLevel);
          setSteps(saved.steps || []);
          setBoardItems(saved.boardItems || []);
          setTranscript(saved.transcript || []);
          if (saved.practiceQuestion) {
            setPracticeQuestion(saved.practiceQuestion);
            setPracticeReady(true);
          }
          setCurrentStepIdx(typeof saved.currentStepIdx === 'number' ? saved.currentStepIdx : Math.max(0, (saved.steps?.length ?? 1) - 1));
          setIsPaused(true);
          setSpeechBubbleText(`Welcome back! Continuing "${saved.topic || 'your last lesson'}" right where we left off.`);
        }
      })
      .catch(() => {});
  }, [hydrated, replayId, paramTopic, autoStart]);

  // Auto-save active Live Session to AsyncStorage AND History whenever the board/chat updates
  useEffect(() => {
    if (!hydrated || boardItems.length === 0) return;
    const payload = {
      sessionId: activeSessionIdRef.current,
      topic,
      selectedLevel,
      steps,
      boardItems,
      transcript,
      practiceQuestion,
      currentStepIdx,
      updatedAt: Date.now(),
    };
    AsyncStorage.setItem('@learnymol_live_session_v1', JSON.stringify(payload)).catch(() => {});
    saveConversation({
      id: activeSessionIdRef.current,
      tool: 'live-teacher',
      title: `Live Board: ${topic.trim() || 'Lesson'}`,
      subject: topic.trim() || 'General',
      updatedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      messages: transcript.slice(-20).map((t, i) => ({
        id: `live-msg-${i}`,
        role: t.startsWith('You:') ? 'user' : 'assistant',
        text: t,
        createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      })),
      boardReplay: {
        version: 1,
        steps,
        cards: boardItems.map((b) => ({
          id: b.id,
          role: b.role,
          label: b.label,
          content: b.content,
          explanation: b.explanation,
          widgets: b.widgets,
        })),
        speed: speedRef.current,
      },
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated, topic, boardItems, transcript, practiceQuestion]);

  const stopBeatTimer = () => {
    if (beatTimerRef.current) {
      clearInterval(beatTimerRef.current);
      beatTimerRef.current = null;
    }
  };

  const startBeatSequence = (item: BoardVisualItem, fromBeat = 0) => {
    stopBeatTimer();
    const plan = buildStepAnnotationPlan(item);
    if (!plan || plan.totalBeats <= 1) {
      setAnnotationBeats((prev) => ({ ...prev, [item.id]: 0 }));
      return;
    }
    const start = Math.max(0, Math.min(plan.totalBeats - 1, fromBeat));
    setAnnotationBeats((prev) => ({ ...prev, [item.id]: start }));
    if (start === 0) playSound('highlight');

    let cur = start;
    const intervalMs = Math.max(650, Math.round(1350 / Math.max(0.5, speedRef.current)));
    beatTimerRef.current = setInterval(() => {
      cur += 1;
      if (cur >= plan.totalBeats) {
        stopBeatTimer();
        return;
      }
      setAnnotationBeats((prev) => ({ ...prev, [item.id]: cur }));
      if (plan.matrixMeta?.cellSteps.some((cs) => cs.revealBeat === cur)) {
        playSound('reveal');
      }
    }, intervalMs);
  };

  const screenAwake = useKeepScreenAwake(true, 'learnly-live-teacher');
  const sessionVersionRef = useRef(0);
  const qwenClientRef = useRef<QwenRealtimeClient | null>(null);
  const inworldRealtimeRef = useRef<InworldRealtimeClient | null>(null);
  const [inworldState, setInworldState] = useState<InworldRealtimeState>('idle');
  const [inworldMuted, setInworldMuted] = useState(false);
  const [inworldError, setInworldError] = useState<string | null>(null);

  const disconnectQwenSession = () => {
    if (qwenClientRef.current) {
      qwenClientRef.current.disconnect();
      qwenClientRef.current = null;
    }
  };

  const disconnectInworldRealtimeSession = () => {
    if (inworldRealtimeRef.current) {
      inworldRealtimeRef.current.disconnect().catch(() => {});
      inworldRealtimeRef.current = null;
    }
    setInworldState('idle');
    setInworldMuted(false);
  };

  const handleExitLiveTeacher = () => {
    sessionVersionRef.current += 1;
    disconnectInworldRealtimeSession();
    disconnectQwenSession();
    stopTeacherSpeech();
    stopBeatTimer();
    try {
      handsFreeRecRef.current?.abort();
    } catch {}
    handsFreeRecRef.current = null;
    setHandsFree(false);
    setIsListening(false);
    if (timerRef.current) clearTimeout(timerRef.current);
    router.replace('/(tabs)' as never);
  };

  const handleNewSession = () => {
    sessionVersionRef.current += 1;
    disconnectInworldRealtimeSession();
    disconnectQwenSession();
    stopTeacherSpeech();
    stopBeatTimer();
    try {
      handsFreeRecRef.current?.abort();
    } catch {}
    handsFreeRecRef.current = null;
    setHandsFree(false);
    setIsListening(false);
    if (timerRef.current) clearTimeout(timerRef.current);
    activeSessionIdRef.current = `live-session-${Date.now()}`;
    AsyncStorage.removeItem('@learnymol_live_session_v1').catch(() => {});
    setTopic('');
    setTopicEditorOpen(true);
    setSteps([]);
    setBoardItems([]);
    setAnnotationBeats({});
    freehand.clear();
    setDrawMode(false);
    setTranscript([]);
    setPracticeQuestion('');
    setPracticeReady(false);
    setBoardDiagram(null);
    setCurrentStepIdx(-1);
    setHighlightedId(null);
    setIsPlaying(false);
    setIsPaused(false);
    setLoadingPlan(false);
    setAnsweringLive(false);
    setSpeechBubbleText('Started a fresh Live Board! Type a new topic or tap the mic to begin.');
  };

  useEffect(() => {
    return () => {
      sessionVersionRef.current += 1;
      disconnectQwenSession();
      stopSpeechEngine();
      setSpeechActive(false);
      stopBeatTimer();
      try {
        handsFreeRecRef.current?.abort();
      } catch {}
      if (timerRef.current) clearTimeout(timerRef.current);
      if (Platform.OS !== 'web') {
        ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP).catch(() => {});
      }
    };
  }, []);

  const stopTeacherSpeech = () => {
    stopSpeechEngine();
    setSpeechActive(false);
    setIsSpeaking(false);
  };

  const speakTeacherText = (
    rawText: string,
    opts?: { rateMultiplier?: number; onDone?: () => void; onError?: () => void }
  ) => {
    const activeSpeed = opts?.rateMultiplier ?? speedRef.current;
    currentSpokenTextRef.current = rawText;
    setIsSpeaking(true);
    setSpeechActive(true);
    speakTextEngine(rawText, {
      language: teacherConfig.language || voice.language,
      pitch: Math.max(
        0.75,
        Math.min(1.35, ((voice.pitch + personality.defaultPitch) / 2) * (teacherConfig.voicePitch ?? 1.0))
      ),
      rate: Math.min(1.5, Math.max(0.6, (personality.defaultRate + voice.rateOffset) * activeSpeed)),
      deviceVoiceIdentifier: teacherConfig.deviceVoiceIdentifier,
      naturalStudioVoice: Boolean(teacherConfig.naturalStudioVoice),
      inworldVoiceEnabled: teacherConfig.inworldVoiceEnabled !== false,
      inworldVoiceId: teacherConfig.inworldVoiceId || 'Sarah',
      onStart: () => {
        setIsSpeaking(true);
        setSpeechActive(true);
      },
      onSentence: (sentence) => setSpeechBubbleText(sentence.length > 115 ? `${sentence.slice(0, 112)}...` : sentence),
      onDone: () => {
        setIsSpeaking(false);
        setSpeechActive(false);
        opts?.onDone?.();
      },
      onError: () => {
        setIsSpeaking(false);
        setSpeechActive(false);
        opts?.onError?.();
      },
    });
  };

  const handleSpeedChange = (nextSpeed: number) => {
    unlockSpeechEngine();
    setSpeed(nextSpeed);
    speedRef.current = nextSpeed;
    lessonManagerRef.current?.setSpeed(nextSpeed);
    updateTeacherConfig({ speakingSpeed: nextSpeed });
    if (isSpeaking && currentSpokenTextRef.current) {
      stopSpeechEngine();
      speakTeacherText(currentSpokenTextRef.current, { rateMultiplier: nextSpeed });
    } else {
      setSpeechBubbleText(`Voice speed set to ${nextSpeed}x.`);
    }
  };

  const speakStep = (stepList: LiveLessonStep[], idx: number, topicName: string) => {
    if (idx >= stepList.length) {
      stopBeatTimer();
      setIsPlaying(false);
      setIsPaused(false);
      setIsSpeaking(false);
      setHighlightedId(null);
      if (teacherConfig.autoPracticeQuestion) {
        const foundPracticeStep = stepList.find((st) => {
          const lbl = String(st?.boardElement?.label ?? '').toLowerCase();
          return lbl.includes('practice') || lbl.includes('question') || lbl.includes('exercise');
        });
        const realQuestion =
          foundPracticeStep?.boardElement?.content?.trim() ||
          practiceQuestion ||
          `Try a practice problem on "${topicName}": write down the formula, substitute your values step by step, and submit to ${companion.name} for marking!`;
        setPracticeQuestion(realQuestion);
        setPracticeReady(true);
        setSpeechBubbleText(
          'Great work! Tap the + button on the board to solve the practice question yourself.'
        );
      }
      return;
    }
    const step = stepList[idx];
    if (!step || !step.boardElement) {
      speakStep(stepList, idx + 1, topicName);
      return;
    }
    if (idx === 0) playSound('lesson_start');
    else playSound('step_complete');

    setCurrentStepIdx(idx);
    setHighlightedId(step.boardElement.id ?? `el-${idx + 1}`);
    setTranscript((prev) => [...prev, `${companion.name}: ${step.speechText ?? step.boardElement.explanation ?? step.boardElement.content ?? ''}`]);
    const role = mapElementTypeToRole(step.boardElement);
    const item: BoardVisualItem = {
      id: step.boardElement.id ?? `el-${idx + 1}`,
      role,
      label: step.boardElement.label ?? `Step ${idx + 1}`,
      content: step.boardElement.content ?? '',
      explanation: step.boardElement.explanation ?? step.speechText ?? '',
      highlight: step.boardElement.highlight,
      widgets: step.boardElement.widgets,
      visual: step.boardElement.visual,
      annotations: step.boardElement.annotations,
    };
    if (
      role === 'question' ||
      /practice|question|exercise|try\s+this/i.test(item.label)
    ) {
      setPracticeQuestion(item.content || item.explanation);
      setPracticeReady(true);
    }
    setBoardItems((prev) => (prev.some((c) => c.id === item.id) ? prev : [...prev, item]));
    startBeatSequence(item, 0);

    const mySession = sessionVersionRef.current;
    const activeSpeed = speedRef.current;

    // Prefetch next step's Atlas Cloud audio ONLY when Natural Studio Voice is explicitly ON
    const nextStep = stepList[idx + 1];
    if (teacherConfig.naturalStudioVoice && nextStep?.boardElement) {
      const nextText =
        nextStep.speechText ?? nextStep.boardElement.explanation ?? nextStep.boardElement.content ?? '';
      if (nextText) {
        prefetchSpeechEngine(nextText, {
          language: teacherConfig.language || voice.language,
          rate: activeSpeed,
          naturalStudioVoice: true,
        });
      }
    }

    speakTeacherText(step.speechText ?? step.boardElement.explanation ?? item.content, {
      rateMultiplier: activeSpeed,
      onDone: () => {
        if (sessionVersionRef.current !== mySession) return;
        timerRef.current = setTimeout(() => {
          if (sessionVersionRef.current !== mySession) return;
          speakStep(stepList, idx + 1, topicName);
        }, Math.max(200, 450 / activeSpeed));
      },
      onError: () => {
        if (sessionVersionRef.current !== mySession) return;
        timerRef.current = setTimeout(() => {
          if (sessionVersionRef.current !== mySession) return;
          speakStep(stepList, idx + 1, topicName);
        }, Math.max(500, (step.durationMs || 3000) / activeSpeed));
      },
    });
  };

  const buildBoardMemory = () => {
    const boardLines = boardItems
      .map((b, i) => `Step ${i + 1} [${b.label}]: ${b.content}${b.explanation && b.explanation !== b.content ? ` — (${b.explanation})` : ''}`)
      .join('\n');
    const recentChat = transcript.slice(-14).join('\n');
    return [
      practiceQuestion
        ? `[ACTIVE PRACTICE QUESTION YOU GAVE THE STUDENT]\n"${practiceQuestion}"\nCRITICAL: You ALREADY gave this exact practice question above. NEVER deny giving it — reference it directly when the student asks for help or answers it!`
        : '',
      boardLines ? `[CURRENT WHITEBOARD CONTENT]\n${boardLines}` : '',
      recentChat ? `[RECENT CONVERSATION]\n${recentChat}` : '',
    ]
      .filter(Boolean)
      .join('\n\n');
  };

  const handlePickClassImages = async () => {
    try {
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsMultipleSelection: true,
        selectionLimit: 4,
        base64: true,
        quality: 0.65,
      });
      if (res.canceled || !res.assets?.length) return;
      const picked = res.assets.slice(0, 4).map((a) => ({
        uri: a.uri,
        dataUrl: a.base64 ? `data:image/jpeg;base64,${a.base64}` : undefined,
      }));
      setUploadedImages((prev) => [...prev, ...picked].slice(0, 4));
      setSpeechBubbleText(
        `Got ${picked.length} class photo${picked.length > 1 ? 's' : ''}! Tap Teach or ask what part you want me to explain.`
      );
    } catch {
      Alert.alert('Upload Photo', 'Could not open image picker on this device.');
    }
  };

  // Agent 2: Non-blocking background visual diagram fetcher (PubChem + Wikimedia + Wikipedia — never delays speech!)
  const dispatchAgent2Visual = (topicName: string) => {
    const needsVisualDiagram =
      /\b(heart|brain|eye|kidney|lung|digestive|cell|plant|flower|volcano|water\s+cycle|carbon\s+cycle|atom|dna|mitosis|meiosis|skeleton|nervous\s+system|photosynthesis|respiration|circuit|prism|lens|magnet|wave|glucose|ethanol|benzene|methane|ethane|ethene|ammonia|sulfuric|sulphuric|hydrochloric|acetic|ethanoic|aspirin|caffeine|urea|molecule|alkane|alkene|alcohol|polymer|osmosis|diffusion|enzyme|bacteria|virus|triangle|circle|parabola|vector|pendulum|pulley|transformer|motor|generator)\b/i.test(
        topicName
      );
    if (!needsVisualDiagram) {
      setBoardDiagram(null);
      return;
    }
    fetchOrGenerateDiagramAsync({
      query: topicName,
      title: `${topicName} — Visual Diagram`,
      subject: paramSubject ? String(paramSubject) : undefined,
      imageGenPrompt: `Clean educational textbook diagram of ${topicName} for ${selectedLevel} students`,
    })
      .then((asset) => {
        if (asset) setBoardDiagram(asset);
      })
      .catch(() => {});
  };

  const startProgressiveTopic = async (
    targetRequest: string,
    opts?: { isContinuation?: boolean; displayTitle?: string }
  ) => {
    unlockSpeechEngine();
    stopTeacherSpeech();
    if (timerRef.current) clearTimeout(timerRef.current);
    const prevTopic = topic.trim();
    const prevMemory = buildBoardMemory();
    const isContinuation = Boolean(opts?.isContinuation);
    const isFollowUp =
      isContinuation ||
      (/\b(another\s+example|more\s+example|explain\s+(it\s+)?again|one\s+more|exercise|practice|test\s+me|in\s+words)\b/i.test(
        targetRequest
      ) && Boolean(prevTopic));
    const displayTopic =
      opts?.displayTitle?.trim() ||
      (isFollowUp && prevTopic
        ? prevTopic
        : targetRequest
            .replace(
              /^(please\s+)?(bring\s+me|give\s+me|show\s+me|teach\s+me|explain|solve|calculate|create)\s+(a\s+)?(question\s+(in|on|about)\s+)?/i,
              ''
            )
            .trim() || targetRequest);

    setTopic(displayTopic);
    setBoardItems([]);
    setBoardDiagram(null);
    setPracticeReady(false);
    setLoadingPlan(true);
    setTopicEditorOpen(false);
    setTranscript((prev) => [
      ...prev,
      `You: ${isContinuation ? 'Yes, continue to the next part' : targetRequest}`,
    ]);
    setSpeechBubbleText(
      isContinuation
        ? `Great! Continuing "${displayTopic}" — let's dive into the next part...`
        : `Got it! Breaking down ${displayTopic} for ${selectedLevel}...`
    );

    // Agent 2 runs in parallel in the background while Agent 1 prepares the lesson!
    dispatchAgent2Visual(displayTopic);

    try {
      const pendingImg = uploadedImages[0]?.dataUrl;
      if (pendingImg) {
        const personalityPrompt = buildPersonalityPromptContext(teacherConfig);
        const imgRes = await askMollyAI(
          targetRequest || `Explain the topic and steps shown in this ${selectedLevel} class photo clearly.`,
          displayTopic || undefined,
          `${personalityPrompt}\nStudent class level: ${selectedLevel}. Explain what is in the uploaded class photo clearly and cleanly step by step.`,
          undefined,
          companion.name,
          selectedLevel,
          pendingImg
        );
        const builtSteps: LiveLessonStep[] =
          imgRes.data.steps && imgRes.data.steps.length > 0
            ? imgRes.data.steps.map((s, i) => ({
                id: `img-s-${i + 1}`,
                speechText: s.detail,
                durationMs: 4500,
                boardElement: {
                  id: `img-el-${i + 1}`,
                  type: 'step',
                  label: s.title,
                  content: s.detail,
                  explanation: s.detail,
                },
              }))
            : [
                {
                  id: 'img-s-1',
                  speechText: imgRes.data.text,
                  durationMs: 5000,
                  boardElement: {
                    id: 'img-el-1',
                    type: 'step',
                    label: imgRes.data.heading ?? 'From Your Class Photo',
                    content: imgRes.data.equation || imgRes.data.text,
                    explanation: imgRes.data.text,
                  },
                },
              ];
        setUploadedImages([]);
        setSteps(builtSteps);
        lessonManagerRef.current = new LessonStateManager(`live-${Date.now()}`, displayTopic || 'Class Photo');
        setIsPlaying(true);
        setIsPaused(false);
        speakStep(builtSteps, 0, displayTopic || 'Class Photo');
        return;
      }

      const studentProfileCtx = `[Student Profile: Name=${profile.displayName}, Level=${selectedLevel}, Stream=${profile.academicStream || 'General'}, My Subjects=${(profile.selectedSubjects || []).join(', ') || 'General'}]`;
      const combinedContext = [studentProfileCtx, prevMemory].filter(Boolean).join('\n');
      const notePrompt = buildNotePromptBlock(activeNoteCtx);
      const startNum = isContinuation ? steps.length + 1 : 1;

      const res = await generateLiveLessonSteps(isContinuation ? displayTopic : targetRequest, {
        subject: activeSubject || undefined,
        currentTopic: prevTopic || displayTopic || undefined,
        recentContext: combinedContext || undefined,
        sourceNotes: notePrompt || undefined,
        isContinuation,
        startStepNumber: startNum,
        explanationLevel,
        educationLevel: selectedLevel,
        teacherName: companion.name,
        personalityName: personality.name,
        personalityDirective: personality.systemDirective,
        language: voice.language,
        detail: teacherConfig.explanationDetail,
      });
      if (Array.isArray(res.data) && res.data.length > 0) {
        if (isContinuation && steps.length > 0) {
          const prevCount = steps.length;
          const merged = [...steps, ...res.data];
          setSteps(merged);
          setIsPlaying(true);
          setIsPaused(false);
          speakStep(merged, prevCount, displayTopic);
        } else {
          setSteps(res.data);
          lessonManagerRef.current = new LessonStateManager(`live-${Date.now()}`, displayTopic);
          setIsPlaying(true);
          setIsPaused(false);
          speakStep(res.data, 0, displayTopic);
        }
      } else {
        setSpeechBubbleText(
          res.error || `Couldn't load steps for "${displayTopic}" right now. Tap Replay to try again!`
        );
      }
    } catch {
      setSpeechBubbleText(`Hit a brief snag preparing "${displayTopic}". Tap Replay or ask again below!`);
    } finally {
      setLoadingPlan(false);
    }
  };

  const handleStartLesson = async () => {
    const lessonCoinCost = teacherConfig.inworldVoiceEnabled !== false ? 6 : 2;
    if (!requireCoins(consumeCredits, lessonCoinCost, `Live Teacher Board (${lessonCoinCost === 6 ? 'Studio Voice' : 'Device Voice'})`, 'ai-chat', router)) return;
    const clean = topic.trim();
    if (!clean) {
      setTopicEditorOpen(true);
      setSpeechBubbleText('Type any topic or question you want to learn, then tap Teach Me!');
      return;
    }
    setTopicEditorOpen(false);
    await startProgressiveTopic(clean);
  };

  // Auto-start when sent from a Subject / Topic Lesson ("Send to AI Live Teacher")
  useEffect(() => {
    if (!hydrated || !paramTopic || autoStart !== '1') return;
    const cleanTopic = String(paramTopic).trim();
    if (!cleanTopic || autoStartedTopicRef.current === cleanTopic) return;
    autoStartedTopicRef.current = cleanTopic;
    setTopic(cleanTopic);
    setTopicEditorOpen(false);
    const enrichedPrompt = [
      `Teach me "${cleanTopic}"${paramSubject ? ` (${paramSubject})` : ''} in full, clear, step-by-step detail.`,
      lessonContext ? `Key lesson context to build on and expand: ${String(lessonContext).slice(0, 1000)}` : '',
    ]
      .filter(Boolean)
      .join(' ');
    startProgressiveTopic(enrichedPrompt);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated, paramTopic, autoStart]);

  const handlePauseOrInterrupt = () => {
    stopTeacherSpeech();
    stopBeatTimer();
    if (timerRef.current) clearTimeout(timerRef.current);
    setIsPlaying(false);
    setIsPaused(true);
  };

  const handleResume = () => {
    unlockSpeechEngine();
    if (steps.length === 0) return;
    setIsPlaying(true);
    setIsPaused(false);
    // Resume from current step if paused mid-step, otherwise advance
    const resumeIdx = Math.max(0, Math.min(currentStepIdx >= 0 ? currentStepIdx : 0, steps.length - 1));
    const currentItem = boardItems.find((b) => b.id === steps[resumeIdx]?.boardElement?.id);
    if (currentItem) {
      const savedBeat = annotationBeats[currentItem.id] ?? 0;
      startBeatSequence(currentItem, savedBeat);
    }
    speakStep(steps, resumeIdx, topic.trim() || 'Lesson');
  };

  const handleStepNav = (delta: number) => {
    unlockSpeechEngine();
    if (steps.length === 0) return;
    handlePauseOrInterrupt();
    const target = Math.max(0, Math.min(steps.length - 1, currentStepIdx + delta));
    setIsPlaying(true);
    setIsPaused(false);
    speakStep(steps, target, topic.trim() || 'Lesson');
  };

  // NORMAL TAP: PURE REPLAY MODE — plays existing recorded explanation, NEVER calls AI or alters lesson progress
  const handleTapBoardItem = (item: BoardVisualItem) => {
    unlockSpeechEngine();
    handlePauseOrInterrupt();
    setHighlightedId(item.id);
    speakTeacherText(item.explanation, { rateMultiplier: speedRef.current });
  };

  // TRUE CLARIFICATION MODE: Generates a brand-new, genuinely DIFFERENT explanation for the selected step
  const runStepClarification = async (
    item: BoardVisualItem,
    idx: number,
    action: ClarificationAction | 'voice_question',
    studentRequest: string
  ) => {
    const qCost = teacherConfig.inworldVoiceEnabled !== false ? 2 : 1;
    if (!requireCoins(consumeCredits, qCost, `Clarify Step ${idx + 1}`, 'ai-chat', router)) return;

    unlockSpeechEngine();
    handlePauseOrInterrupt();
    sessionVersionRef.current += 1;
    const mySession = sessionVersionRef.current;

    setClarifyTarget(null);
    setClarifyCustomInput('');
    setClarifyingStep(true);
    setCurrentStepIdx(idx);
    setHighlightedId(item.id);
    setIsPlaying(false);
    setIsPaused(true);
    setSpeechBubbleText(`Let me explain Step ${idx + 1} ("${item.label}") in a clearer way...`);

    try {
      const precedingSteps = boardItems
        .slice(Math.max(0, idx - 4), idx)
        .map((b, i) => `Step ${Math.max(0, idx - 4) + i + 1} (${b.label}): ${b.content}`)
        .join('\n');
      const nextStepPreview =
        idx + 1 < steps.length
          ? `Step ${idx + 2} (${steps[idx + 1].boardElement.label}): ${steps[idx + 1].boardElement.content}`
          : '';

      const targetDepth: ExplanationLevel =
        action === 'easier' || action === 'breakdown' ? 'easy' : explanationLevel;

      const reply = await clarifyLiveLessonStep({
        stepLabel: item.label,
        stepIndex: idx,
        stepContent: item.content,
        stepExplanation: item.explanation,
        precedingSteps,
        nextStepPreview,
        studentRequest,
        clarificationAction: action,
        explanationLevel: targetDepth,
        subject: activeSubject || undefined,
        topic: topic || undefined,
        educationLevel: selectedLevel,
        teacherName: companion.name,
        personalityName: personality.name,
        personalityDirective: personality.systemDirective,
        sourceNotes: buildNotePromptBlock(activeNoteCtx, 3200) || undefined,
      });

      if (sessionVersionRef.current !== mySession) return;

      if (reply) {
        const clarCardId = `clar-${item.id}-${Date.now()}`;
        const clarCard: BoardVisualItem = {
          id: clarCardId,
          role: 'explanation',
          label: reply.clarificationTitle || `Clarifying Step ${idx + 1}`,
          content: [
            reply.prerequisiteNote ? `Key Idea: ${reply.prerequisiteNote}` : '',
            reply.boardContent,
            reply.bridgeToNextStep ? `Connection: ${reply.bridgeToNextStep}` : '',
          ]
            .filter(Boolean)
            .join('\n'),
          explanation: reply.speechText,
        };

        // Insert non-destructively right after the selected step (preserving entire original lesson!)
        setBoardItems((prev) => {
          const pos = prev.findIndex((b) => b.id === item.id);
          if (pos < 0) return [...prev, clarCard];
          const copy = [...prev];
          copy.splice(pos + 1, 0, clarCard);
          return copy;
        });
        setHighlightedId(clarCardId);
        setTranscript((prev) => [
          ...prev,
          `You (Step ${idx + 1}): ${studentRequest}`,
          `${companion.name} (Clarification): ${reply.speechText}`,
        ]);
        const spokenFull = [reply.speechText, reply.checkQuestion].filter(Boolean).join(' ');
        setSpeechBubbleText(spokenFull);
        speakTeacherText(spokenFull, { rateMultiplier: speedRef.current });
      } else {
        setSpeechBubbleText(`Could not clarify Step ${idx + 1} right now — tap Retry or try typing your question.`);
      }
    } catch {
      if (sessionVersionRef.current === mySession) {
        setSpeechBubbleText(`Connection hiccup while clarifying Step ${idx + 1}. Please try again.`);
      }
    } finally {
      if (sessionVersionRef.current === mySession) {
        setClarifyingStep(false);
      }
    }
  };

  // LONG-PRESS (~550ms): Enters CLARIFICATION MODE on the exact selected step — pauses playback & opens adaptive clarification options
  const handleLongPressBoardItem = (item: BoardVisualItem, idx: number) => {
    unlockSpeechEngine();
    handlePauseOrInterrupt();
    sessionVersionRef.current += 1;
    setCurrentStepIdx(idx);
    setHighlightedId(item.id);
    setIsPlaying(false);
    setIsPaused(true);
    setClarifyTarget({ item, idx });
    setSpeechBubbleText(`Paused on Step ${idx + 1} ("${item.label}"). Choose how you want me to explain it, or ask by voice!`);
  };

  const startVoiceClarificationForTarget = async (item: BoardVisualItem, idx: number) => {
    unlockSpeechEngine();
    handlePauseOrInterrupt();
    setClarifyTarget(null);
    setIsListening(true);
    setSpeechBubbleText(`Listening about Step ${idx + 1} ("${item.label}") — tell me what confused you...`);
    const session = await startVoiceInput({
      lang: voice.language,
      onResult: (spoken) => {
        setIsListening(false);
        const cleanSpoken = spoken.trim();
        if (cleanSpoken) {
          void runStepClarification(item, idx, 'voice_question', cleanSpoken);
        } else {
          setSpeechBubbleText(`I didn't catch that clearly — please repeat your question about Step ${idx + 1}.`);
        }
      },
      onError: () => {
        setIsListening(false);
        setSpeechBubbleText(`Long-press Step ${idx + 1} again or type your question below.`);
      },
      onEnd: () => setIsListening(false),
    });
    if (!session) setIsListening(false);
    else handsFreeRecRef.current = session;
  };

  const handleAskLiveQuestion = async (promptOverride?: string) => {
    unlockSpeechEngine();
    const q = (promptOverride ?? liveInput).trim();
    if (!q || answeringLive || clarifyingStep) return;
    handlePauseOrInterrupt();
    setLiveInput('');

    const awaitingCheckpoint = !isPlaying && steps.length > 0 && currentStepIdx >= steps.length - 1;
    const intent = classifyStudentIntent(q, awaitingCheckpoint);

    // 1. Voice/text confusion or clarification request ALWAYS enters Clarification Mode on the active step!
    if (
      boardItems.length > 0 &&
      (intent.kind === 'clarify_confusion' ||
        intent.kind === 'explain_easier' ||
        intent.kind === 'explain_differently' ||
        intent.kind === 'give_example' ||
        intent.kind === 'explain_why')
    ) {
      const targetIdx = Math.max(0, Math.min(boardItems.length - 1, currentStepIdx >= 0 ? currentStepIdx : boardItems.length - 1));
      const targetItem = boardItems[targetIdx];
      const actionMap: Record<string, ClarificationAction> = {
        clarify_confusion: 'easier',
        explain_easier: 'easier',
        explain_differently: 'differently',
        give_example: 'example',
        explain_why: 'why',
      };
      await runStepClarification(targetItem, targetIdx, actionMap[intent.kind] || 'easier', q);
      return;
    }

    if (intent.kind === 'slower') {
      const nextSpeed = Math.max(0.75, +(speedRef.current - 0.25).toFixed(2));
      setSpeed(nextSpeed);
      speedRef.current = nextSpeed;
      lessonManagerRef.current?.setSpeed(nextSpeed);
      speakTeacherText(`Slowing down to ${nextSpeed}x for you.`, { rateMultiplier: nextSpeed });
      return;
    }
    if (intent.kind === 'go_back') {
      handleStepNav(-1);
      return;
    }
    if (intent.kind === 'restart') {
      lessonManagerRef.current?.restart();
      setCurrentStepIdx(0);
      setBoardItems([]);
      setIsPlaying(true);
      setIsPaused(false);
      speakStep(steps, 0, topic);
      return;
    }

    // Only jump/replay a step number if the student explicitly asked to "replay step N" or "go to step N"
    const stepRef = LessonStateManager.parseStepReference(q);
    if (
      stepRef !== undefined &&
      stepRef >= 0 &&
      stepRef < steps.length &&
      /^(replay|go\s+to|jump\s+to|play)\s+step/i.test(q)
    ) {
      setCurrentStepIdx(stepRef);
      setHighlightedId(steps[stepRef].boardElement.id);
      speakTeacherText(steps[stepRef].boardElement.explanation, { rateMultiplier: speedRef.current });
      return;
    }

    // 2. Affirmative continue — ONLY advance if student confirmed understanding
    if (intent.kind === 'confirm_continue' && boardItems.length > 0) {
      if (currentStepIdx >= 0 && currentStepIdx < steps.length - 1) {
        setIsPlaying(true);
        setIsPaused(false);
        speakStep(steps, currentStepIdx + 1, topic || 'Lesson');
        return;
      }
      await startProgressiveTopic(topic || 'this topic', {
        isContinuation: true,
        displayTitle: topic || 'Lesson',
      });
      return;
    }

    const qCost = teacherConfig.inworldVoiceEnabled !== false ? 2 : 1;
    if (!requireCoins(consumeCredits, qCost, `Live Board Follow-up (${qCost === 2 ? 'Studio Voice' : 'Device Voice'})`, 'ai-chat', router)) return;

    // 3. Explicit new lesson request when board is empty or student asks for a brand-new topic
    const isExplicitNewBoardRequest =
      boardItems.length === 0 ||
      /^(please\s+)?(teach\s+me|solve|calculate|work\s+out|new\s+topic)/i.test(q);

    if (isExplicitNewBoardRequest) {
      await startProgressiveTopic(q);
      return;
    }

    // Otherwise: student is answering Molly's question OR asking a follow-up — KEEP FULL BOARD & CONVERSATION MEMORY!
    const mySession = sessionVersionRef.current;
    setAnsweringLive(true);
    setSpeechBubbleText(`Let me check that for you...`);
    try {
      const personalityPrompt = buildPersonalityPromptContext(teacherConfig);
      const boardMemory = buildBoardMemory();
      const historyPayload = transcript.slice(-10).map((line) => ({
        role: (line.startsWith('You:') ? 'user' : 'assistant') as 'user' | 'assistant',
        content: line.replace(/^(You:|[^:]+:)\s*/, ''),
      }));
      const memCtx = `${personalityPrompt}\n${boardMemory}\nCRITICAL: Stay strictly in the current lesson context above. Keep your spoken response concise (2-4 clear sentences) so live conversation feels fast and natural. If the student is giving an answer to a question you just asked on the board, CHECK THEIR ANSWER directly, clearly say whether they are RIGHT or WRONG in your ${personality.name} persona, explain why, and show the short verification or correction. Never start an unrelated problem!`;

      const res = await askMollyAI(
        q,
        topic || undefined,
        memCtx,
        historyPayload,
        companion.name,
        profile.educationLevel
      );
      if (sessionVersionRef.current !== mySession) return;
      const conciseBoardText = res.data.equation || firstShortSentence(res.data.text);

      const ansItem: BoardVisualItem = {
        id: `ans-${Date.now()}`,
        role: res.data.equation ? 'formula' : 'explanation',
        label: res.data.heading ?? `${companion.name}'s Feedback`,
        content: conciseBoardText,
        explanation: res.data.text,
      };
      setBoardItems((prev) => [...prev, ansItem]);
      setHighlightedId(ansItem.id);
      setTranscript((prev) => [...prev, `You: ${q}`, `${companion.name}: ${res.data.text}`]);
      speakTeacherText(res.data.text, { rateMultiplier: speedRef.current });
    } catch {
      if (sessionVersionRef.current === mySession) {
        setSpeechBubbleText('I missed that for a second — could you send your answer again?');
      }
    } finally {
      if (sessionVersionRef.current === mySession) {
        setAnsweringLive(false);
      }
    }
  };

  const toggleHandsFree = async () => {
    unlockSpeechEngine();
    if (handsFree) {
      disconnectInworldRealtimeSession();
      disconnectQwenSession();
      try {
        handsFreeRecRef.current?.abort();
      } catch {}
      handsFreeRecRef.current = null;
      setHandsFree(false);
      setIsListening(false);
      return;
    }
    // Instant Barge-In: silence the AI teacher immediately the moment the user taps the mic
    handlePauseOrInterrupt();
    stopTeacherSpeech();

    // Primary Default: Inworld Realtime full-duplex WebRTC conversation with whiteboard tool calling
    if (!teacherConfig.qwenRealtimeEnabled && InworldRealtimeClient.isSupported()) {
      setSpeechBubbleText('Connecting to Molly Live Realtime...');
      const apiBaseUrl =
        (process.env.EXPO_PUBLIC_API_URL || '').trim() ||
        (typeof window !== 'undefined' && window.location?.origin?.startsWith('http')
          ? window.location.origin
          : 'https://learny-nu.vercel.app');
      const lang: 'en' | 'fr' =
        (teacherConfig.language || voice.language || 'en').toLowerCase().startsWith('fr') ? 'fr' : 'en';

      let liveBubble = '';
      const client = new InworldRealtimeClient({
        onStateChange: (st) => {
          setInworldState(st);
          setIsListening(st === 'listening');
          setIsSpeaking(st === 'speaking');
          setSpeechActive(st === 'speaking');
          if (st === 'listening') {
            setSpeechBubbleText('Molly is listening — speak naturally or interrupt anytime.');
          } else if (st === 'thinking') {
            setSpeechBubbleText('Molly is thinking...');
          } else if (st === 'muted') {
            setSpeechBubbleText('Microphone muted.');
          }
        },
        onUserTranscript: (text, isFinal) => {
          if (isFinal && text.trim()) {
            setTranscript((prev) => [...prev, `You: ${text.trim()}`]);
          }
        },
        onAssistantTextDelta: (delta) => {
          liveBubble += delta;
          setSpeechBubbleText(liveBubble.length > 130 ? liveBubble.slice(-127) : liveBubble);
        },
        onAssistantTextDone: (fullText) => {
          liveBubble = '';
          if (fullText.trim()) {
            setTranscript((prev) => [...prev, `${companion.name}: ${fullText.trim()}`]);
          }
        },
        onWhiteboardToolCall: (args) => {
          const itemId = `inworld-wb-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
          const newItem: BoardVisualItem = {
            id: itemId,
            role: args.role || 'explanation',
            label: args.label,
            content: args.content,
            explanation: args.explanation || '',
            highlight: Array.isArray(args.highlight) ? args.highlight : undefined,
          };
          setBoardItems((prev) => [...prev, newItem]);
          if (args.diagramPrompt) {
            fetchOrGenerateDiagramAsync({
              query: args.label,
              title: args.label,
              subject: selectedLevel,
              imageGenPrompt: args.diagramPrompt,
            })
              .then((asset) => {
                if (asset) {
                  setBoardDiagram(asset);
                }
              })
              .catch(() => {});
          }
        },
        onError: (errMsg) => {
          setInworldError(errMsg);
          setSpeechBubbleText(errMsg);
        },
      });

      try {
        setInworldError(null);
        const instructions = buildMollyRealtimeInstructions({
          subject: selectedLevel,
          topic: topic || 'Interactive Study Session',
          studentLevel: selectedLevel,
          studentName: profile.displayName,
          language: lang,
          personalityContext: buildPersonalityPromptContext(teacherConfig),
        });
        await client.connect({
          apiBaseUrl,
          instructions,
          voiceId: teacherConfig.inworldVoiceId || 'Sarah',
          language: lang,
          speakingRate: speedRef.current,
          initialPrompt: topic
            ? `Greet ${profile.displayName || 'the student'} briefly and introduce the first concept of "${topic}" in 2 to 3 natural sentences.`
            : `Greet ${profile.displayName || 'the student'} warmly in 1 to 2 sentences and ask what topic they want to learn today.`,
        });
        inworldRealtimeRef.current = client;
        setHandsFree(true);
        setIsListening(true);
        return;
      } catch (err: any) {
        disconnectInworldRealtimeSession();
        const errText = err?.message || 'Inworld Realtime unavailable';
        setInworldError(errText);
        setSpeechBubbleText('Listening — speak your question now...');
      }
    }

    // Optional QwenCloud Real-Time Speech-to-Speech (Singapore ap-southeast-1)
    if (teacherConfig.qwenRealtimeEnabled) {
      setSpeechBubbleText('Connecting to QwenCloud Real-Time Voice...');
      const client = new QwenRealtimeClient({
        onStateChange: (st) => {
          setIsListening(st === 'listening' || st === 'connected');
          setIsSpeaking(st === 'speaking');
          setSpeechActive(st === 'speaking');
        },
        onTranscriptDelta: (_delta, full) => {
          setSpeechBubbleText(full.length > 115 ? `${full.slice(-112)}` : full);
        },
        onTranscriptDone: (full) => {
          if (full.trim()) {
            setTranscript((prev) => [...prev, `${companion.name}: ${full.trim()}`]);
          }
        },
        onVisualToolCall: (tool) => {
          const item: BoardVisualItem = {
            id: `qwen-vis-${tool.callId}`,
            role: tool.formula ? 'formula' : 'explanation',
            label: tool.title,
            content: tool.formula || tool.explanation,
            explanation: tool.explanation,
          };
          setBoardItems((prev) => [...prev, item]);
          setHighlightedId(item.id);
        },
        onError: (msg) => {
          setSpeechBubbleText(msg);
          disconnectQwenSession();
          setHandsFree(false);
          setIsListening(false);
        },
      });
      const instructions = [
        `You are ${companion.name}, Learnly's live AI teacher for ${profile.displayName} (${selectedLevel}).`,
        topic ? `Current lesson topic: ${topic}.` : '',
        buildPersonalityPromptContext(teacherConfig),
        'Teach naturally in spoken English or French matching the student. Call render_whiteboard_visual ONLY when a formula, diagram, or structured steps genuinely help.',
      ]
        .filter(Boolean)
        .join(' ');
      const ok = await client.connect({
        instructions,
        voice: teacherConfig.qwenRealtimeVoice || 'Cherry',
        language: (teacherConfig.language || voice.language || 'en').slice(0, 2),
      });
      if (ok) {
        qwenClientRef.current = client;
        const micOk = await client.startMicCapture();
        if (micOk) {
          setHandsFree(true);
          setIsListening(true);
          setSpeechBubbleText('QwenCloud Live Voice active — speak naturally or interrupt anytime.');
          return;
        }
        disconnectQwenSession();
      }
      // Graceful fallback to fast local device STT/TTS if QwenCloud is unavailable or billing is pending
      setSpeechBubbleText('QwenCloud unavailable — using fast device voice instead.');
    }

    setSpeechBubbleText('Listening — speak your question now...');
    const session = await startVoiceInput({
      lang: voice.language,
      continuous: true,
      onStart: () => {
        setHandsFree(true);
        setIsListening(true);
      },
      onResult: (spoken) => {
        handlePauseOrInterrupt();
        stopTeacherSpeech();
        handleAskLiveQuestion(spoken);
      },
      onEnd: () => {
        setHandsFree(false);
        setIsListening(false);
      },
      onError: (msg) => {
        setHandsFree(false);
        setIsListening(false);
        Alert.alert('Hands-Free Voice', msg);
      },
    });
    handsFreeRecRef.current = session;
  };

  const handleVoiceMic = async () => {
    if (isListening && !handsFree) {
      try {
        handsFreeRecRef.current?.stop();
      } catch {}
      setIsListening(false);
      return;
    }
    handlePauseOrInterrupt();
    const session = await startVoiceInput({
      lang: voice.language,
      continuous: false,
      onStart: () => setIsListening(true),
      onResult: (spoken) => {
        setIsListening(false);
        handleAskLiveQuestion(spoken);
      },
      onEnd: () => setIsListening(false),
      onError: (msg) => {
        setIsListening(false);
        Alert.alert('Voice Input', msg);
      },
    });
    handsFreeRecRef.current = session;
  };

  const handleSaveSession = () => {
    if (boardItems.length === 0) return;
    const snap = lessonManagerRef.current?.state;
    saveConversation({
      id: `live-${Date.now()}`,
      title: `Live Board: ${topic}`,
      tool: 'live-teacher',
      subject: topic,
      updatedAt: new Date().toLocaleDateString(),
      messages: transcript.map((t, i) => ({
        id: `m-${i}`,
        role: t.startsWith('You:') ? 'user' : 'assistant',
        text: t,
        widgets: boardItems[i]?.widgets,
        createdAt: `Step ${i + 1}`,
      })),
      boardReplay: {
        version: (snap?.versions?.length ?? 0) + 1,
        speed: speedRef.current,
        cards: boardItems.map((c) => ({
          id: c.id,
          role: c.role,
          label: c.label,
          content: c.content,
          explanation: c.explanation,
          widgets: c.widgets,
        })),
        steps,
      },
    });
    Alert.alert('Saved', 'Live Board lesson saved to Saved & History for replay.');
  };

  if (!hydrated) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: isDark ? colors.background : '#FBE4E1' }}>
        <LiveBoardSkeleton />
      </SafeAreaView>
    );
  }

  const totalSteps = Math.max(steps.length, 1);
  const displayStepNum = currentStepIdx >= 0 ? currentStepIdx + 1 : 0;
  const activeStepLabel =
    currentStepIdx >= 0 && steps[currentStepIdx]?.boardElement?.label
      ? steps[currentStepIdx].boardElement.label
      : topic;
  const progressPct = steps.length > 0 ? Math.min(100, Math.round((displayStepNum / totalSteps) * 100)) : 0;

  const pageBg = isDark ? colors.background : '#FBE4E1';
  const boardBg = isDark ? '#1B202C' : '#FFFBF5';
  const boardBorder = isDark ? '#2E3648' : '#EFE1D6';

  const SpeechLayer = (
    <View style={isLandscape ? styles.speechLayerLandscape : styles.speechLayerPortrait}>
      <View
        style={[
          styles.speechBubble,
          {
            backgroundColor: isDark ? colors.surface : '#FFFFFF',
            borderColor: isDark ? '#3B4256' : '#F1D9D5',
          },
        ]}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
          <Text style={{ fontSize: 10.5, fontWeight: '800', color: colors.coral }}>
            {companion.name} · {personality.name.replace(' Teacher', '')}
          </Text>
          <VoiceWaveIndicator active={isSpeaking} color={colors.coral} />
        </View>
        <Text style={[styles.speechText, { color: colors.text }]} numberOfLines={3}>
          {formatMathText(speechBubbleText)}
        </Text>
      </View>
      <AnimatedPressable
        onPress={() => router.push('/tools/teacher-settings' as never)}
        accessibilityLabel="Teacher settings"
      >
        <CompanionAvatar
          companionId={activeCompanionId}
          mood={isSpeaking ? 'happy' : loadingPlan ? 'thinking' : 'default'}
          size={50}
        />
      </AnimatedPressable>
    </View>
  );

  const BoardLayer = (
    <View style={[styles.boardShell, { backgroundColor: boardBg, borderColor: boardBorder }]}>
      <GraphPaperGrid isDark={isDark} />

      {/* Clean Non-Overflowing Board Top Strip */}
      <View style={[styles.boardTopStrip, { flexDirection: 'column', alignItems: 'stretch', gap: 6 }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <AnimatedPressable
            onPress={() => setTopicEditorOpen((v) => !v)}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1, minWidth: 0 }}
          >
            <Text style={[styles.boardTitle, { color: isDark ? '#F8FAFC' : '#1E1B18', flexShrink: 1 }]} numberOfLines={1}>
              {topic || 'New Live Session'}
            </Text>
            <Ionicons name="pencil" size={13} color={colors.textMuted} />
          </AnimatedPressable>

          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            {boardItems.length > 0 && (
              <>
                <AnimatedPressable
                  onPress={handleNewSession}
                  style={[styles.boardMiniBtn, { backgroundColor: colors.surfaceMint }]}
                  accessibilityLabel="Start new conversation"
                >
                  <Ionicons name="add-circle-outline" size={15} color={colors.mintDark} />
                </AnimatedPressable>
                <AnimatedPressable
                  onPress={handleSaveSession}
                  style={[styles.boardMiniBtn, { backgroundColor: colors.surfacePurpleSoft }]}
                  accessibilityLabel="Save to History"
                >
                  <Ionicons name="bookmark" size={13} color={colors.purple} />
                </AnimatedPressable>
              </>
            )}
          </View>
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
          {steps.length > 0 && (
            <>
              <AnimatedPressable onPress={() => handleStepNav(-1)} style={[styles.boardMiniBtn, { backgroundColor: colors.surfaceMuted }]}>
                <Ionicons name="play-skip-back" size={12} color={colors.text} />
              </AnimatedPressable>
              <AnimatedPressable
                onPress={isPlaying ? handlePauseOrInterrupt : handleResume}
                style={[styles.boardMiniBtn, { backgroundColor: colors.coral }]}
              >
                <Ionicons name={isPlaying ? 'pause' : 'play'} size={12} color="#FFFFFF" />
              </AnimatedPressable>
              <AnimatedPressable onPress={() => handleStepNav(1)} style={[styles.boardMiniBtn, { backgroundColor: colors.surfaceMuted }]}>
                <Ionicons name="play-skip-forward" size={12} color={colors.text} />
              </AnimatedPressable>
            </>
          )}
          <AnimatedPressable
            onPress={handleStartLesson}
            disabled={loadingPlan}
            style={[styles.teachChip, { backgroundColor: colors.coral }]}
          >
            <Ionicons name="play" size={11} color="#FFFFFF" />
            <Text style={{ color: '#FFFFFF', fontSize: 11, fontWeight: '800' }}>
              {loadingPlan ? '...' : steps.length > 0 ? 'Replay' : 'Teach'}
            </Text>
          </AnimatedPressable>
          {boardItems.length > 0 && !isPlaying && (
            <AnimatedPressable
              onPress={() => handleAskLiveQuestion('Yes, I understand — continue to the next part!')}
              disabled={loadingPlan}
              style={[styles.teachChip, { backgroundColor: colors.mintDark }]}
            >
              <Ionicons name="arrow-forward-circle-outline" size={12} color="#FFFFFF" />
              <Text style={{ color: '#FFFFFF', fontSize: 11, fontWeight: '800' }}>Next Part</Text>
            </AnimatedPressable>
          )}
          <AnimatedPressable
            onPress={() => {
              playSound('tap');
              setDrawMode((v) => !v);
            }}
            style={[
              styles.teachChip,
              { backgroundColor: drawMode ? colors.purple : colors.surfaceMuted },
            ]}
            accessibilityLabel="Toggle whiteboard drawing pen"
          >
            <Ionicons name="brush-outline" size={12} color={drawMode ? '#FFFFFF' : colors.text} />
            <Text style={{ color: drawMode ? '#FFFFFF' : colors.text, fontSize: 11, fontWeight: '800' }}>
              {drawMode ? 'Drawing' : 'Draw'}
            </Text>
          </AnimatedPressable>
        </View>
        <CoinCostHint
          cost="3–6"
          label={`coins / live lesson · 1–2 / follow-up · ${profile.credits} left`}
          align="left"
        />

        {drawMode && (
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 6,
              paddingTop: 4,
            }}
          >
            {(
              [
                { id: 'pen' as const, icon: 'pencil' as const, label: 'Pen' },
                { id: 'highlighter' as const, icon: 'color-wand-outline' as const, label: 'Highlight' },
                { id: 'eraser' as const, icon: 'backspace-outline' as const, label: 'Eraser' },
              ] as const
            ).map((t) => (
              <AnimatedPressable
                key={t.id}
                onPress={() => setDrawTool(t.id)}
                style={[
                  styles.boardMiniBtn,
                  {
                    paddingHorizontal: 8,
                    width: undefined,
                    flexDirection: 'row',
                    gap: 4,
                    backgroundColor: drawTool === t.id ? colors.purple : colors.surfaceMuted,
                  },
                ]}
              >
                <Ionicons name={t.icon} size={12} color={drawTool === t.id ? '#FFFFFF' : colors.text} />
                <Text style={{ fontSize: 10.5, fontWeight: '800', color: drawTool === t.id ? '#FFFFFF' : colors.text }}>
                  {t.label}
                </Text>
              </AnimatedPressable>
            ))}

            {(['#EA580C', '#0284C7', '#16A34A', '#1E293B'] as const).map((c) => (
              <AnimatedPressable
                key={c}
                onPress={() => {
                  setDrawColor(c);
                  if (drawTool === 'eraser') setDrawTool('pen');
                }}
                style={{
                  width: 20,
                  height: 20,
                  borderRadius: 10,
                  backgroundColor: c,
                  borderWidth: drawColor === c ? 2.5 : 1,
                  borderColor: drawColor === c ? '#FFFFFF' : colors.border,
                }}
                accessibilityLabel={`Select pen color ${c}`}
              >
                <View />
              </AnimatedPressable>
            ))}

            <AnimatedPressable
              onPress={freehand.undo}
              disabled={!freehand.canUndo}
              style={[styles.boardMiniBtn, { backgroundColor: colors.surfaceMuted, opacity: freehand.canUndo ? 1 : 0.4 }]}
              accessibilityLabel="Undo stroke"
            >
              <Ionicons name="arrow-undo" size={12} color={colors.text} />
            </AnimatedPressable>
            <AnimatedPressable
              onPress={freehand.redo}
              disabled={!freehand.canRedo}
              style={[styles.boardMiniBtn, { backgroundColor: colors.surfaceMuted, opacity: freehand.canRedo ? 1 : 0.4 }]}
              accessibilityLabel="Redo stroke"
            >
              <Ionicons name="arrow-redo" size={12} color={colors.text} />
            </AnimatedPressable>
            <AnimatedPressable
              onPress={freehand.clear}
              disabled={!freehand.canUndo}
              style={[styles.boardMiniBtn, { backgroundColor: colors.surfaceCoralSoft, opacity: freehand.canUndo ? 1 : 0.4 }]}
              accessibilityLabel="Clear drawing"
            >
              <Ionicons name="trash-outline" size={12} color={colors.coral} />
            </AnimatedPressable>
          </View>
        )}
      </View>

      {topicEditorOpen && (
        <View style={[styles.topicEditorRow, { backgroundColor: colors.surface, borderColor: colors.coral, borderWidth: 1.5, flexDirection: 'column', alignItems: 'stretch', gap: 8 }]}>
          <Text style={{ fontSize: 11.5, fontWeight: '900', color: colors.coral, letterSpacing: 0.3 }}>
            ENTER TOPIC NAME TO LEARN
          </Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <TextInput
              value={topic}
              onChangeText={setTopic}
              placeholder="e.g. Photosynthesis, Quadratic Equations, Newton's Laws..."
              placeholderTextColor={colors.textMuted}
              style={{
                flex: 1,
                fontSize: 14,
                fontWeight: '700',
                color: colors.text,
                backgroundColor: colors.surfaceMuted,
                borderRadius: 10,
                paddingHorizontal: 10,
                paddingVertical: 8,
              }}
              onSubmitEditing={handleStartLesson}
            />
            <AnimatedPressable onPress={handlePickClassImages} style={[styles.boardMiniBtn, { backgroundColor: colors.surfaceMint, width: 34, height: 34 }]}>
              <Ionicons name="images-outline" size={16} color={colors.mintDark} />
            </AnimatedPressable>
            <AnimatedPressable
              onPress={handleStartLesson}
              disabled={loadingPlan}
              style={[styles.teachChip, { backgroundColor: colors.coral, paddingHorizontal: 12, paddingVertical: 8 }]}
            >
              <Ionicons name="play" size={12} color="#FFFFFF" />
              <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '900' }}>
                {loadingPlan ? '...' : 'Teach Me'}
              </Text>
            </AnimatedPressable>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <Text style={{ fontSize: 11, fontWeight: '800', color: colors.textSecondary }}>Class Level:</Text>
            {(['O-Level', 'A-Level', 'University'] as const).map((lvl) => {
              const active = selectedLevel === lvl;
              return (
                <AnimatedPressable
                  key={lvl}
                  onPress={() => setSelectedLevel(lvl)}
                  style={{
                    paddingHorizontal: 9,
                    paddingVertical: 4,
                    borderRadius: 999,
                    backgroundColor: active ? colors.coral : colors.surfaceMuted,
                  }}
                >
                  <Text style={{ fontSize: 11, fontWeight: '800', color: active ? '#FFFFFF' : colors.text }}>
                    {lvl}
                  </Text>
                </AnimatedPressable>
              );
            })}
          </View>
        </View>
      )}

      {/* Uploaded Class Photo Thumbnails */}
      {uploadedImages.length > 0 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 14, paddingTop: 8, gap: 8 }}
          style={{ maxHeight: 72 }}
        >
          {uploadedImages.map((img, i) => (
            <View key={`${img.uri}-${i}`} style={{ position: 'relative' }}>
              <Image source={{ uri: img.uri }} style={{ width: 56, height: 56, borderRadius: 10 }} />
              <AnimatedPressable
                onPress={() => setUploadedImages((prev) => prev.filter((_, idx) => idx !== i))}
                style={{
                  position: 'absolute',
                  top: -4,
                  right: -4,
                  width: 18,
                  height: 18,
                  borderRadius: 9,
                  backgroundColor: '#EF4444',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Ionicons name="close" size={11} color="#FFFFFF" />
              </AnimatedPressable>
            </View>
          ))}
        </ScrollView>
      )}

      {/* Visual Teaching Elements on the Graph-Paper Board (Left-Aligned, 2-Column in Wide Mode) */}
      <ScrollView
        ref={boardScrollRef}
        style={{ flex: 1 }}
        scrollEnabled={!drawMode}
        contentContainerStyle={{ padding: 14, paddingBottom: 74, gap: 10 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Compact Adaptive Depth Selector (Easy | Medium | Advanced) & Active Notes Badge */}
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
            {(['easy', 'medium', 'advanced'] as ExplanationLevel[]).map((lvl) => {
              const active = explanationLevel === lvl;
              return (
                <AnimatedPressable
                  key={lvl}
                  onPress={() => {
                    setExplanationLevel(lvl);
                    setSpeechBubbleText(`Explanation depth set to ${EXPLANATION_LEVEL_META[lvl].label} (${EXPLANATION_LEVEL_META[lvl].short}).`);
                  }}
                  style={{
                    paddingHorizontal: 10,
                    paddingVertical: 5,
                    borderRadius: 999,
                    backgroundColor: active ? colors.coral : isDark ? colors.surface : '#FFFFFF',
                    borderWidth: 1,
                    borderColor: active ? colors.coral : colors.border,
                  }}
                >
                  <Text style={{ fontSize: 11, fontWeight: '800', color: active ? '#FFFFFF' : colors.text }}>
                    {EXPLANATION_LEVEL_META[lvl].label}
                  </Text>
                </AnimatedPressable>
              );
            })}
          </View>
          {activeNoteCtx ? (
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 4,
                paddingHorizontal: 9,
                paddingVertical: 4,
                borderRadius: 999,
                backgroundColor: colors.surfaceMint,
              }}
            >
              <Ionicons name="book-outline" size={12} color={colors.mintDark} />
              <Text style={{ fontSize: 10.5, fontWeight: '800', color: colors.mintDark }} numberOfLines={1}>
                Notes: {activeNoteCtx.noteTitle.slice(0, 24)}
              </Text>
            </View>
          ) : null}
        </View>

        {!teacherConfig.onboardingCompleted && boardItems.length === 0 && (
          <AnimatedPressable
            onPress={() => router.push('/tools/teacher-settings?onboarding=1' as never)}
            style={[styles.onboardingBanner, { backgroundColor: colors.surfacePurpleSoft, borderColor: colors.purple }]}
          >
            <Ionicons name="sparkles" size={16} color={colors.purple} />
            <Text style={{ flex: 1, fontSize: 12.5, fontWeight: '700', color: colors.text }}>
              First time here? Personalize your AI teacher&apos;s character, voice &amp; personality →
            </Text>
          </AnimatedPressable>
        )}

        {/* Agent 2 Async Educational Diagram Card (appears automatically when fetched/cached) */}
        {boardDiagram && (
          <View
            style={{
              borderRadius: 16,
              borderWidth: 1,
              borderColor: colors.border,
              backgroundColor: isDark ? colors.surface : '#FFFFFF',
              padding: 10,
              gap: 6,
            }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <Text style={{ fontSize: 11, fontWeight: '900', color: colors.coral }}>
                VISUAL DIAGRAM · {boardDiagram.source === 'cache' ? 'CACHED' : 'EDUCATIONAL ARCHIVE'}
              </Text>
              <AnimatedPressable onPress={() => setBoardDiagram(null)}>
                <Ionicons name="close-circle-outline" size={16} color={colors.textMuted} />
              </AnimatedPressable>
            </View>
            <Image
              source={{ uri: boardDiagram.imageUrl }}
              style={{ width: '100%', height: 180, borderRadius: 12, backgroundColor: '#F8FAFC' }}
              resizeMode="contain"
            />
            <Text style={{ fontSize: 11.5, color: colors.textSecondary }}>{boardDiagram.title}</Text>
          </View>
        )}

        {loadingPlan ? (
          <BoardStepSkeleton />
        ) : boardItems.length === 0 ? (
          <View style={styles.emptyBoard}>
            <Ionicons name="easel-outline" size={38} color={colors.coral} />
            <Text style={{ fontSize: 16, fontWeight: '900', color: colors.text, textAlign: 'center' }}>
              {topic ? `Ready: ${topic} (${selectedLevel})` : 'Your Live Whiteboard is Ready'}
            </Text>
            <Text style={{ fontSize: 13, color: colors.textSecondary, textAlign: 'center', lineHeight: 19 }}>
              Choose your class level below, upload photos of class notes, or type/speak any topic for {companion.name} to explain step by step.
            </Text>
            <View style={{ flexDirection: 'row', gap: 6, marginTop: 4 }}>
              {(['O-Level', 'A-Level', 'University'] as const).map((lvl) => {
                const active = selectedLevel === lvl;
                return (
                  <AnimatedPressable
                    key={lvl}
                    onPress={() => setSelectedLevel(lvl)}
                    style={{
                      paddingHorizontal: 11,
                      paddingVertical: 6,
                      borderRadius: 999,
                      backgroundColor: active ? colors.coral : colors.surfaceMuted,
                    }}
                  >
                    <Text style={{ fontSize: 12, fontWeight: '800', color: active ? '#FFFFFF' : colors.text }}>
                      {lvl}
                    </Text>
                  </AnimatedPressable>
                );
              })}
            </View>
            <AnimatedPressable
              onPress={handlePickClassImages}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 6,
                paddingHorizontal: 14,
                paddingVertical: 9,
                borderRadius: 999,
                backgroundColor: colors.surfaceMint,
                marginTop: 4,
              }}
            >
              <Ionicons name="images-outline" size={16} color={colors.mintDark} />
              <Text style={{ fontSize: 12.5, fontWeight: '800', color: colors.mintDark }}>
                Upload Class Notes / Board Photos
              </Text>
            </AnimatedPressable>
          </View>
        ) : (
          <View
            onLayout={(e) => {
              boardWrapY.current = e.nativeEvent.layout.y;
            }}
            style={
              isLandscape
                ? { flexDirection: 'row', flexWrap: 'wrap', gap: 10, alignItems: 'flex-start' }
                : { gap: 10 }
            }
          >
            {boardItems.map((item, idx) => {
              const style = getBadgeColors(item.role, isDark);
              const isActive = highlightedId === item.id;
              const isSolution = item.role === 'solution';
              const plan = buildStepAnnotationPlan(item);
              const cardBg = isSolution
                ? isDark
                  ? '#1A4B2E'
                  : '#65C466'
                : isActive
                  ? isDark
                    ? '#2A1D28'
                    : '#FEF9C3'
                  : isDark
                    ? '#1E242B'
                    : '#FFFFFF';
              const activeBeat =
                annotationBeats[item.id] ?? (plan ? (isActive ? 0 : Math.max(0, plan.totalBeats - 1)) : 0);

              return (
                <AnimatedPressable
                  key={item.id}
                  onLayout={(e: any) => {
                    boardItemY.current[item.id] = e.nativeEvent.layout.y;
                  }}
                  onPress={() => handleTapBoardItem(item)}
                  delayLongPress={550}
                  onLongPress={() => handleLongPressBoardItem(item, idx)}
                  style={[
                    styles.boardItem,
                    isLandscape ? { width: '48.5%' } : { width: '100%' },
                    isSolution
                      ? {
                          backgroundColor: isDark ? 'rgba(22,163,74,0.28)' : '#65C466',
                          borderLeftWidth: 4,
                          borderLeftColor: '#15803D',
                        }
                      : {
                          backgroundColor: isActive
                            ? isDark
                              ? 'rgba(236,72,153,0.14)'
                              : 'rgba(254,240,138,0.42)'
                            : isDark
                              ? 'rgba(255,255,255,0.03)'
                              : 'rgba(255,255,255,0.65)',
                          borderLeftWidth: 3.5,
                          borderLeftColor: isActive ? '#EC4899' : style.accent,
                        },
                  ]}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                    <SubscriptSafeText
                      text={`${idx + 1}. ${formatMathText(item.label)}`}
                      style={{
                        fontSize: 11,
                        fontWeight: '900',
                        color: isSolution ? '#FFFFFF' : isActive ? '#DB2777' : style.accent,
                        textAlign: 'left',
                        letterSpacing: 0.3,
                      }}
                    />
                    {isActive && (
                      <View style={{ backgroundColor: '#EC4899', paddingHorizontal: 6, paddingVertical: 1.5, borderRadius: 6 }}>
                        <Text style={{ fontSize: 9, fontWeight: '900', color: '#FFFFFF' }}>ACTIVE</Text>
                      </View>
                    )}
                  </View>

                  {plan && !plan.visual && plan.annotations.length > 0 ? (
                    <SemanticRegistryProvider style={{ paddingVertical: 3 }}>
                      <SemanticTarget id="card.content">
                        <MathTextWithMatrices
                          text={formatMathText(item.content)}
                          fadeColor={cardBg}
                          bracketColor={isSolution ? '#FFFFFF' : isDark ? '#F8FAFC' : '#1E1B18'}
                          style={[
                            styles.boardMathText,
                            {
                              color: isSolution ? '#FFFFFF' : isDark ? '#F8FAFC' : '#1E1B18',
                              textAlign: 'left',
                              fontSize: item.role === 'formula' || isSolution ? 16.5 : 15,
                            },
                          ]}
                        />
                      </SemanticTarget>
                      <AnnotationLayer annotations={plan.annotations} activeBeat={activeBeat} />
                    </SemanticRegistryProvider>
                  ) : (
                    <MathTextWithMatrices
                      text={formatMathText(item.content)}
                      fadeColor={cardBg}
                      bracketColor={isSolution ? '#FFFFFF' : isDark ? '#F8FAFC' : '#1E1B18'}
                      style={[
                        styles.boardMathText,
                        {
                          color: isSolution ? '#FFFFFF' : isDark ? '#F8FAFC' : '#1E1B18',
                          textAlign: 'left',
                          fontSize: item.role === 'formula' || isSolution ? 16.5 : 15,
                        },
                      ]}
                    />
                  )}

                  {plan?.visual && (
                    <MatrixMultiplicationBoard
                      plan={plan}
                      activeBeat={activeBeat}
                      fadeColor={isDark ? '#182026' : '#FFFDF9'}
                      onReplayVisual={() => startBeatSequence(item, 0)}
                      onStepBeat={(nextBeat) => {
                        stopBeatTimer();
                        setAnnotationBeats((prev) => ({ ...prev, [item.id]: nextBeat }));
                      }}
                    />
                  )}

                  {item.highlight && item.highlight.length > 0 && (
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 }}>
                      {item.highlight.map((h, hIdx) => {
                        const pillColors = ['#FDE047', '#67E8F9', '#FDBA74', '#86EFAC'];
                        return (
                          <View
                            key={`${item.id}-h-${hIdx}`}
                            style={{
                              backgroundColor: pillColors[hIdx % pillColors.length],
                              paddingHorizontal: 9,
                              paddingVertical: 3,
                              borderRadius: 8,
                            }}
                          >
                            <Text style={{ fontSize: 12.5, fontWeight: '900', color: '#1E293B' }}>{formatMathText(h)}</Text>
                          </View>
                        );
                      })}
                    </View>
                  )}
                </AnimatedPressable>
              );
            })}
          </View>
        )}
      </ScrollView>

      {/* Whiteboard Freehand Drawing Overlay (only intercepts touches when Draw Mode is active) */}
      <FreehandDrawLayer
        active={drawMode}
        tool={drawTool}
        color={drawColor}
        strokes={freehand.strokes}
        onCommitStroke={freehand.pushStroke}
        onEraseAt={freehand.eraseNear}
      />
      {drawMode && (
        <AnimatedPressable
          onPress={() => setDrawMode(false)}
          accessibilityLabel="Exit drawing mode"
          style={{
            position: 'absolute',
            top: 12,
            right: 12,
            zIndex: 100,
            elevation: 12,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 6,
            paddingHorizontal: 14,
            paddingVertical: 9,
            borderRadius: 999,
            backgroundColor: colors.coral,
          }}
        >
          <Ionicons name="checkmark" size={16} color="#FFFFFF" />
          <Text style={{ color: '#FFFFFF', fontWeight: '800', fontSize: 13 }}>Done drawing</Text>
        </AnimatedPressable>
      )}

      {/* Bottom-Right Board Tools: Calculator + Practice Workspace (never overflows board edge) */}
      {!isLandscape && (
      <View
        style={{
          position: 'absolute',
          right: 12,
          bottom: 12,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 8,
        }}
      >
        <AnimatedPressable
          onPress={() => setLandscapeCalcOpen(true)}
          style={{
            width: 40,
            height: 40,
            borderRadius: 20,
            backgroundColor: isDark ? colors.surface : '#1E293B',
            borderWidth: 2,
            borderColor: colors.coral,
            alignItems: 'center',
            justifyContent: 'center',
            shadowColor: '#000',
            shadowOpacity: 0.2,
            shadowRadius: 6,
            elevation: 4,
          }}
          accessibilityLabel="Open Scientific Calculator"
        >
          <Ionicons name="calculator" size={18} color="#FFFFFF" />
        </AnimatedPressable>
        <AnimatedPressable
          onPress={() => {
            handlePauseOrInterrupt();
            setPracticeOpen(true);
          }}
          style={{
            width: 44,
            height: 44,
            borderRadius: 22,
            backgroundColor: colors.coral,
            alignItems: 'center',
            justifyContent: 'center',
            shadowColor: '#000',
            shadowOpacity: 0.22,
            shadowRadius: 8,
            elevation: 5,
          }}
          accessibilityLabel="Open Student Practice Workspace"
        >
          <Ionicons name="add" size={24} color="#FFFFFF" />
          {practiceReady && <View style={styles.fabDot} />}
        </AnimatedPressable>
      </View>
      )}
    </View>
  );

  const rotatedWebStyle: any = isWebRotated
    ? {
        position: 'fixed',
        top: '50%',
        left: '50%',
        width: height,
        height: width,
        transform: [{ translateX: -height / 2 }, { translateY: -width / 2 }, { rotate: '90deg' }],
        backgroundColor: pageBg,
        zIndex: 50,
      }
    : { flex: 1, backgroundColor: pageBg };

  return (
    <View style={rotatedWebStyle}>
      <SafeAreaView style={{ flex: 1 }} edges={['top', 'bottom']}>
        {/* Compact Reference-Style Header (Single Unified Bar in Landscape Tilt Mode!) */}
        {isLandscape ? (
          <View style={[styles.header, { paddingVertical: 5, paddingHorizontal: 14, gap: 10 }]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <AnimatedPressable
                onPress={handleExitLiveTeacher}
                style={[styles.circleBtn, { backgroundColor: isDark ? colors.surface : '#FFFFFF' }]}
                accessibilityLabel="Go back"
              >
                <Ionicons name="chevron-back" size={19} color={colors.text} />
              </AnimatedPressable>
              <Text style={[styles.headerTitle, { color: isDark ? '#F8FAFC' : '#5B3232', fontSize: 16 }]} numberOfLines={1}>
                {companion.name} Live Board
              </Text>
              <View style={styles.livePill}>
                <Ionicons name="radio" size={11} color="#166534" />
                <Text style={styles.livePillText}>LIVE</Text>
              </View>
            </View>

            <Text
              style={{
                flex: 1,
                textAlign: 'center',
                fontSize: 13,
                fontWeight: '800',
                color: isDark ? '#E2E8F0' : '#1E1B18',
              }}
              numberOfLines={1}
            >
              {steps.length > 0
                ? `Step ${displayStepNum} of ${totalSteps}: ${activeStepLabel}`
                : topic
                  ? `Topic: ${topic}`
                  : 'Hold any step to ask by voice'}
            </Text>

            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
              {[0.75, 1.0, 1.25, 1.5].map((s) => (
                <AnimatedPressable
                  key={s}
                  onPress={() => handleSpeedChange(s)}
                  style={{
                    paddingHorizontal: 7,
                    paddingVertical: 4,
                    borderRadius: 8,
                    backgroundColor: speed === s ? colors.coral : 'transparent',
                  }}
                >
                  <Text
                    style={{
                      fontSize: 11.5,
                      fontWeight: '800',
                      color: speed === s ? '#FFFFFF' : colors.textSecondary,
                    }}
                  >
                    {s}x
                  </Text>
                </AnimatedPressable>
              ))}
              <AnimatedPressable
                onPress={toggleTiltMode}
                style={[
                  styles.circleBtn,
                  { backgroundColor: isDark ? colors.surface : '#FFFFFF', marginLeft: 4 },
                ]}
                accessibilityLabel="Exit Landscape Tilt Mode"
              >
                <Ionicons name="phone-landscape-outline" size={18} color={colors.text} />
              </AnimatedPressable>
              <AnimatedPressable
                onPress={() => setPersonaPickerOpen(true)}
                style={[styles.circleBtn, { backgroundColor: isDark ? colors.surface : '#FFFFFF' }]}
                accessibilityLabel="Teacher Settings & Persona"
              >
                <Ionicons name="ellipsis-horizontal" size={18} color={colors.text} />
              </AnimatedPressable>
            </View>
          </View>
        ) : (
          <>
            <View style={styles.header}>
              <AnimatedPressable
                onPress={handleExitLiveTeacher}
                style={[styles.circleBtn, { backgroundColor: isDark ? colors.surface : '#FFFFFF' }]}
                accessibilityLabel="Go back"
              >
                <Ionicons name="chevron-back" size={20} color={colors.text} />
              </AnimatedPressable>

              <View style={styles.headerCenter}>
                <Text style={[styles.headerTitle, { color: isDark ? '#F8FAFC' : '#5B3232' }]} numberOfLines={1}>
                  {companion.name} Live Board
                </Text>
                <View style={styles.livePill}>
                  <Ionicons name="radio" size={11} color="#166534" />
                  <Text style={styles.livePillText}>LIVE</Text>
                </View>
              </View>

              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <AnimatedPressable
                  onPress={toggleTiltMode}
                  style={[
                    styles.circleBtn,
                    { backgroundColor: tiltMode ? colors.coral : isDark ? colors.surface : '#FFFFFF' },
                  ]}
                  accessibilityLabel="Toggle Full-Screen Tilt / Landscape Mode"
                >
                  <Ionicons
                    name={tiltMode ? 'phone-landscape-outline' : 'phone-portrait-outline'}
                    size={18}
                    color={tiltMode ? '#FFFFFF' : colors.text}
                  />
                </AnimatedPressable>
                <AnimatedPressable
                  onPress={() => setPersonaPickerOpen(true)}
                  style={[styles.circleBtn, { backgroundColor: isDark ? colors.surface : '#FFFFFF' }]}
                  accessibilityLabel="Switch AI Teacher Persona"
                >
                  <Ionicons name="settings-outline" size={18} color={colors.text} />
                </AnimatedPressable>
              </View>
            </View>

            {/* Step Progress Row (Portrait) */}
            <View style={styles.progressWrap}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={{ fontSize: 12, fontWeight: '700', color: isDark ? '#E2E8F0' : '#4A2C2A', flex: 1 }} numberOfLines={1}>
                  {steps.length > 0
                    ? `Step ${displayStepNum} of ${totalSteps}: ${activeStepLabel}`
                    : topic
                      ? `Topic: ${topic}`
                      : 'Hold any step (2s) to ask by voice'}
                </Text>
                <View style={{ flexDirection: 'row', gap: 4 }}>
                  {[0.75, 1.0, 1.25, 1.5].map((s) => (
                    <AnimatedPressable
                      key={s}
                      onPress={() => handleSpeedChange(s)}
                      style={{
                        paddingHorizontal: 6,
                        paddingVertical: 2.5,
                        borderRadius: 6,
                        backgroundColor: speed === s ? colors.coral : 'transparent',
                      }}
                    >
                      <Text style={{ fontSize: 10.5, fontWeight: '800', color: speed === s ? '#FFFFFF' : colors.textSecondary }}>
                        {s}x
                      </Text>
                    </AnimatedPressable>
                  ))}
                </View>
              </View>
              <View style={[styles.progressTrack, { backgroundColor: isDark ? '#2A3040' : '#FFFFFF' }]}>
                <View style={[styles.progressFill, { width: `${progressPct}%`, backgroundColor: '#F26B7A' }]} />
              </View>
            </View>
          </>
        )}

        {/* Responsive Main Area: Portrait vs Full-Canvas Landscape Tilt Mode */}
        {isLandscape ? (
          <View style={[styles.landscapeBody, { paddingHorizontal: 14, paddingBottom: 8, gap: 10 }]}>
            {/* Wide Graph-Paper Whiteboard Canvas (~90% width) with floating Molly top-right & Calc/+ bottom-right */}
            <View style={{ flex: 1, position: 'relative' }}>
              {BoardLayer}

              {/* Floating Companion Avatar + Speaking Indicator (Top-Right inside Whiteboard) */}
              <View
                pointerEvents="box-none"
                style={{
                  position: 'absolute',
                  top: 10,
                  right: 12,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                <Text
                  style={{
                    fontSize: 11.5,
                    fontWeight: '800',
                    color: isDark ? '#FDBA74' : '#7C3E3E',
                  }}
                >
                  {isSpeaking ? 'Speaking' : isListening ? 'Listening' : companion.name}
                </Text>
                <View style={{ alignItems: 'center', gap: 2 }}>
                  <CompanionAvatar companionId={profile.companionId} size={46} mood={isSpeaking ? 'happy' : 'default'} />
                  <VoiceWaveIndicator active={isSpeaking} color={colors.coral} />
                </View>
              </View>

              {/* Floating Calculator & Practice Board (+) Buttons (Bottom-Right inside Whiteboard) */}
              <View
                style={{
                  position: 'absolute',
                  bottom: 12,
                  right: 12,
                  alignItems: 'center',
                  gap: 9,
                }}
              >
                <AnimatedPressable
                  onPress={() => setLandscapeCalcOpen(true)}
                  style={{
                    width: 42,
                    height: 42,
                    borderRadius: 21,
                    backgroundColor: '#1E293B',
                    borderWidth: 2,
                    borderColor: colors.coral,
                    alignItems: 'center',
                    justifyContent: 'center',
                    elevation: 4,
                  }}
                  accessibilityLabel="Open Scientific Calculator"
                >
                  <Ionicons name="calculator" size={19} color="#FFFFFF" />
                </AnimatedPressable>
                <AnimatedPressable
                  onPress={() => setPracticeOpen(true)}
                  style={{
                    width: 46,
                    height: 46,
                    borderRadius: 23,
                    backgroundColor: colors.coral,
                    alignItems: 'center',
                    justifyContent: 'center',
                    elevation: 5,
                  }}
                  accessibilityLabel="Open Practice Board"
                >
                  <Ionicons name="add" size={26} color="#FFFFFF" />
                </AnimatedPressable>
              </View>

              {/* Optional Floating Ask Input Bar (when user taps Keyboard icon on right rail) */}
              {landscapeAskOpen && (
                <View
                  style={[
                    styles.inputPill,
                    {
                      position: 'absolute',
                      bottom: 12,
                      left: 14,
                      right: 72,
                      backgroundColor: isDark ? '#1E293B' : '#FFFFFF',
                      borderWidth: 1.5,
                      borderColor: colors.coral,
                      minHeight: 42,
                      elevation: 6,
                    },
                  ]}
                >
                  <TextInput
                    value={liveInput}
                    onChangeText={setLiveInput}
                    autoFocus
                    placeholder={`Ask ${companion.name} anything about this lesson...`}
                    placeholderTextColor={colors.textMuted}
                    style={{ flex: 1, fontSize: 13.5, color: colors.text }}
                    onSubmitEditing={() => {
                      handleAskLiveQuestion();
                      setLandscapeAskOpen(false);
                    }}
                  />
                  <AnimatedPressable
                    onPress={() => {
                      handleAskLiveQuestion();
                      setLandscapeAskOpen(false);
                    }}
                    disabled={answeringLive}
                  >
                    <Ionicons name="send" size={18} color={colors.coral} />
                  </AnimatedPressable>
                  <AnimatedPressable onPress={() => setLandscapeAskOpen(false)}>
                    <Ionicons name="close" size={18} color={colors.textMuted} />
                  </AnimatedPressable>
                </View>
              )}
            </View>

            {/* Sleek Right-Side Vertical Action Rail (Mic, Ear / Hands-Free, Keyboard) */}
            <View
              style={{
                width: 48,
                justifyContent: 'center',
                alignItems: 'center',
                gap: 12,
              }}
            >
              <AnimatedPressable
                onPress={handleVoiceMic}
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 22,
                  backgroundColor: isListening && !handsFree ? colors.coral : '#8E4A55',
                  alignItems: 'center',
                  justifyContent: 'center',
                  elevation: 4,
                }}
                accessibilityLabel="Talk Live"
              >
                <Ionicons name={isListening && !handsFree ? 'radio' : 'mic'} size={20} color="#FFFFFF" />
              </AnimatedPressable>

              <AnimatedPressable
                onPress={toggleHandsFree}
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 22,
                  backgroundColor: handsFree ? colors.coral : isDark ? colors.surface : '#FFFFFF',
                  alignItems: 'center',
                  justifyContent: 'center',
                  elevation: 3,
                }}
                accessibilityLabel="Toggle hands-free listening"
              >
                <Ionicons
                  name={handsFree ? 'ear' : 'ear-outline'}
                  size={20}
                  color={handsFree ? '#FFFFFF' : '#8E4A55'}
                />
              </AnimatedPressable>

              <AnimatedPressable
                onPress={() => setLandscapeAskOpen((v) => !v)}
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 22,
                  backgroundColor: landscapeAskOpen ? colors.purple : isDark ? colors.surface : '#FFFFFF',
                  alignItems: 'center',
                  justifyContent: 'center',
                  elevation: 3,
                }}
                accessibilityLabel="Type a question"
              >
                <Ionicons
                  name="keypad-outline"
                  size={19}
                  color={landscapeAskOpen ? '#FFFFFF' : '#8E4A55'}
                />
              </AnimatedPressable>
            </View>

            <ScientificCalculatorModal
              visible={landscapeCalcOpen}
              onClose={() => setLandscapeCalcOpen(false)}
            />
          </View>
        ) : (
          <>
            <View style={styles.portraitBody}>
              {SpeechLayer}
              {BoardLayer}
            </View>

            {/* Bottom Voice Interruption & Ask Bar (Portrait Mode Only) */}
            <View style={styles.bottomBar}>
              <AnimatedPressable
                onPress={handleVoiceMic}
                style={[
                  styles.voiceBtn,
                  { backgroundColor: isListening && !handsFree ? colors.coral : '#8E4A55' },
                ]}
                accessibilityLabel="Tap to speak and interrupt Molly"
              >
                <Ionicons name={isListening && !handsFree ? 'radio' : 'mic'} size={20} color="#FFFFFF" />
              </AnimatedPressable>

              <AnimatedPressable
                onPress={toggleHandsFree}
                style={[
                  styles.handsFreeBtn,
                  { backgroundColor: handsFree ? colors.coral : isDark ? colors.surface : '#FFFFFF' },
                ]}
                accessibilityLabel="Toggle hands-free voice interruption"
              >
                <Ionicons name={handsFree ? 'ear' : 'ear-outline'} size={17} color={handsFree ? '#FFFFFF' : '#8E4A55'} />
              </AnimatedPressable>

              <View style={[styles.inputPill, { backgroundColor: isDark ? colors.surface : '#FFFFFF' }]}>
                <TextInput
                  value={liveInput}
                  onChangeText={setLiveInput}
                  placeholder={
                    handsFree
                      ? 'Hands-Free ON · Speak anytime...'
                      : isListening
                        ? 'Listening...'
                        : `Interrupt or ask ${companion.name}...`
                  }
                  placeholderTextColor={colors.textMuted}
                  style={{ flex: 1, fontSize: 14, color: colors.text }}
                  onSubmitEditing={() => handleAskLiveQuestion()}
                />
                <AnimatedPressable onPress={() => handleAskLiveQuestion()} disabled={answeringLive}>
                  <Ionicons name="send" size={18} color="#8E4A55" />
                </AnimatedPressable>
              </View>
            </View>
          </>
        )}

        <PracticeWorkspaceModal
          visible={practiceOpen}
          onClose={() => setPracticeOpen(false)}
          topic={topic}
          practiceQuestion={practiceQuestion}
          teacherConfig={teacherConfig}
          onFeedbackSpoken={(txt) => speakTeacherText(txt)}
        />

        <CodeSandboxModal
          visible={codeSandboxOpen}
          onClose={() => setCodeSandboxOpen(false)}
          initialTitle={`${topic} — Visual Code Lab`}
        />

        {/* Long-Press Step Clarification Modal (Adaptive Re-Teaching without losing lesson history) */}
        <Modal
          visible={Boolean(clarifyTarget)}
          transparent
          animationType="fade"
          onRequestClose={() => setClarifyTarget(null)}
        >
          <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.58)', justifyContent: 'flex-end', padding: 14 }}>
            <View
              style={{
                backgroundColor: colors.surface,
                borderRadius: 20,
                padding: 16,
                gap: 10,
                borderWidth: 1,
                borderColor: colors.border,
              }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 11, fontWeight: '900', color: colors.coral }}>
                    CLARIFY STEP {(clarifyTarget?.idx ?? 0) + 1} · LESSON PAUSED
                  </Text>
                  <Text style={{ fontSize: 15, fontWeight: '900', color: colors.text }} numberOfLines={2}>
                    {clarifyTarget?.item.label}
                  </Text>
                </View>
                <AnimatedPressable onPress={() => setClarifyTarget(null)}>
                  <Ionicons name="close-circle" size={24} color={colors.textSecondary} />
                </AnimatedPressable>
              </View>

              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 7 }}>
                {CLARIFICATION_ACTIONS.map((act) => (
                  <AnimatedPressable
                    key={act.id}
                    onPress={() => {
                      if (!clarifyTarget) return;
                      void runStepClarification(clarifyTarget.item, clarifyTarget.idx, act.id, act.prompt);
                    }}
                    style={{
                      paddingHorizontal: 11,
                      paddingVertical: 8,
                      borderRadius: 11,
                      backgroundColor: act.id === 'easier' ? colors.surfaceCoralSoft : colors.surfaceMuted,
                      borderWidth: 1,
                      borderColor: act.id === 'easier' ? colors.coral : colors.border,
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 12,
                        fontWeight: '800',
                        color: act.id === 'easier' ? colors.coral : colors.text,
                      }}
                    >
                      {act.label}
                    </Text>
                  </AnimatedPressable>
                ))}
              </View>

              <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                <TextInput
                  value={clarifyCustomInput}
                  onChangeText={setClarifyCustomInput}
                  placeholder="Or type what confused you in this step..."
                  placeholderTextColor={colors.textMuted}
                  style={{
                    flex: 1,
                    height: 40,
                    borderRadius: 12,
                    borderWidth: 1,
                    borderColor: colors.border,
                    backgroundColor: colors.surfaceMuted,
                    paddingHorizontal: 11,
                    fontSize: 13,
                    color: colors.text,
                  }}
                />
                <AnimatedPressable
                  onPress={() => {
                    if (!clarifyTarget) return;
                    const txt = clarifyCustomInput.trim();
                    if (txt) {
                      void runStepClarification(clarifyTarget.item, clarifyTarget.idx, 'voice_question', txt);
                    } else {
                      void startVoiceClarificationForTarget(clarifyTarget.item, clarifyTarget.idx);
                    }
                  }}
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: 12,
                    backgroundColor: colors.coral,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Ionicons name={clarifyCustomInput.trim() ? 'send' : 'mic-outline'} size={18} color="#FFFFFF" />
                </AnimatedPressable>
              </View>
            </View>
          </View>
        </Modal>

        <TeacherPersonaPickerModal
          visible={personaPickerOpen}
          onClose={() => setPersonaPickerOpen(false)}
          selectedId={personality.id}
          acknowledgedWarnings={
            profile.teacherPreferences?.acknowledgedWarnings ?? teacherConfig.acknowledgedWarnings ?? []
          }
          onSelect={(nextId, nextAck) => {
            updateTeacherConfig({ personalityId: nextId, acknowledgedWarnings: nextAck });
            updateProfile({
              teacherPreferences: { activeTeacherId: nextId, acknowledgedWarnings: nextAck },
            });
            const swapped = getPersonalityById(nextId);
            setSpeechBubbleText(`Switched to ${swapped.name}! Ask anything or keep going right where we left off.`);
          }}
          onPreview={(spec) => {
            unlockSpeechEngine();
            speakTextEngine(spec.previewLine, {
              language: voice.language,
              pitch: Math.max(0.75, Math.min(1.35, (voice.pitch + spec.defaultPitch) / 2)),
              rate: Math.max(0.65, Math.min(1.5, (spec.defaultRate + voice.rateOffset) * speedRef.current)),
            });
          }}
          onOpenFullSettings={() => router.push('/tools/teacher-settings' as never)}
          onOpenHistory={() => router.push('/saved-resources' as never)}
        />
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingTop: 4,
    paddingBottom: 6,
  },
  circleBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  headerCenter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  headerTitle: { fontSize: 17, fontWeight: '900' },
  livePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#86EFAC',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  livePillText: { fontSize: 10.5, fontWeight: '900', color: '#166534' },
  progressWrap: { paddingHorizontal: 16, gap: 5, marginBottom: 6 },
  progressTrack: { height: 6, borderRadius: 3, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 3 },
  portraitBody: { flex: 1, paddingHorizontal: 14, gap: 6 },
  landscapeBody: { flex: 1, flexDirection: 'row', paddingHorizontal: 14, gap: 12 },
  speechLayerPortrait: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 8,
    zIndex: 4,
  },
  speechLayerLandscape: {
    flexDirection: 'column',
    alignItems: 'flex-end',
    gap: 8,
  },
  speechBubble: {
    flex: 1,
    maxWidth: 270,
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 3,
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
  speechText: { fontSize: 12.5, fontWeight: '700', lineHeight: 17 },
  boardShell: {
    flex: 1,
    borderRadius: 24,
    borderWidth: 1.5,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOpacity: 0.07,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  boardTopStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(148,163,184,0.28)',
    gap: 8,
  },
  boardTitle: { fontSize: 15, fontWeight: '900' },
  boardMiniBtn: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  teachChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  topicEditorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 12,
    marginTop: 8,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 14,
    borderWidth: 1,
  },
  onboardingBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 11,
    borderRadius: 14,
    borderWidth: 1,
  },
  emptyBoard: {
    paddingVertical: 44,
    paddingHorizontal: 20,
    alignItems: 'center',
    gap: 10,
  },
  boardItem: {
    borderRadius: 16,
    padding: 12,
    gap: 5,
  },
  boardMathText: {
    fontSize: 16,
    fontWeight: '800',
    lineHeight: 23,
  },
  fabPractice: {
    position: 'absolute',
    right: 14,
    bottom: 14,
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 5,
  },
  fabDot: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#22C55E',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  sideAction: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 14,
  },
  bottomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  voiceBtn: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: 'rgba(255,255,255,0.65)',
  },
  handsFreeBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inputPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 10,
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
});
