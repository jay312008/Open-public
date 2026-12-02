import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import { ScientificCalculatorModal } from '@/components/FloatingCalculator';
import { useTheme } from '@/theme/ThemeContext';
import { useApp } from '@/store/AppContext';
import { askMollyAI } from '@/lib/aiGateway';
import {
  buildPersonalityPromptContext,
  TeacherConfig,
} from '@/services/teaching/TeacherPersonalityConfig';
import { startVoiceInput } from '@/services/voice/NativeVoiceInput';

interface PracticeStroke {
  id: string;
  d: string;
  color: string;
  width: number;
  opacity: number;
}

interface PracticePage {
  id: string;
  strokes: PracticeStroke[];
  redoStack: PracticeStroke[];
  typedWork: string;
}

interface PracticeWorkspaceModalProps {
  visible: boolean;
  onClose: () => void;
  topic: string;
  practiceQuestion: string;
  teacherConfig: TeacherConfig;
  onFeedbackSpoken?: (feedbackText: string) => void;
}

type SnapSize = 'compact' | 'expanded' | 'fullscreen';

const COLORS = ['#1E293B', '#EF4444', '#2563EB', '#16A34A', '#7C3AED'];

export function PracticeWorkspaceModal({
  visible,
  onClose,
  topic,
  practiceQuestion,
  teacherConfig,
  onFeedbackSpoken,
}: PracticeWorkspaceModalProps) {
  const { colors, isDark } = useTheme();
  const { learningMemory, updateLearningMemory } = useApp();
  const { height: winH } = useWindowDimensions();

  const [snapSize, setSnapSize] = useState<SnapSize>('fullscreen');
  const [calcOpen, setCalcOpen] = useState(false);
  const [isListeningVoice, setIsListeningVoice] = useState(false);
  const voiceSessionRef = useRef<{ stop: () => void; abort: () => void } | null>(null);
  const liveGuideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastCheckedWorkRef = useRef('');

  const [pages, setPages] = useState<PracticePage[]>([
    { id: 'page-1', strokes: [], redoStack: [], typedWork: '' },
  ]);
  const [pageIdx, setPageIdx] = useState(0);
  const [combinedView, setCombinedView] = useState(false);

  const [interactionMode, setInteractionMode] = useState<'draw' | 'navigate'>('draw');
  const [tool, setTool] = useState<'pen' | 'highlighter' | 'eraser'>('pen');
  const [penColor, setPenColor] = useState(COLORS[0]);
  const [stylusDetected, setStylusDetected] = useState(false);

  const [guidedMode, setGuidedMode] = useState(teacherConfig.guidedSolvingDefault);
  const [hintLevel, setHintLevel] = useState<0 | 1 | 2 | 3>(0);
  const [guideHint, setGuideHint] = useState<string | null>(null);
  const [loadingGuide, setLoadingGuide] = useState(false);
  const [trackedWeak, setTrackedWeak] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [evaluation, setEvaluation] = useState<{
    summary: string;
    steps?: { title: string; detail: string }[];
    tip?: string;
  } | null>(null);

  const [activePath, setActivePath] = useState('');
  const currentPathRef = useRef('');
  const activeWidthRef = useRef(3);

  const currentPage = pages[pageIdx] ?? pages[0];

  const cfgRef = useRef({
    interactionMode,
    tool,
    penColor,
    pageIdx,
    surfaceBg: isDark ? '#1E2430' : '#FFFDF9',
  });
  cfgRef.current = {
    interactionMode,
    tool,
    penColor,
    pageIdx,
    surfaceBg: isDark ? '#1E2430' : '#FFFDF9',
  };

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => cfgRef.current.interactionMode === 'draw',
        onMoveShouldSetPanResponder: () => cfgRef.current.interactionMode === 'draw',
        onPanResponderGrant: (evt) => {
          if (cfgRef.current.interactionMode !== 'draw') return;
          const native = evt.nativeEvent as unknown as {
            locationX: number;
            locationY: number;
            pointerType?: string;
            pressure?: number;
          };
          if (native.pointerType === 'pen') {
            setStylusDetected(true);
            const p = typeof native.pressure === 'number' && native.pressure > 0 ? native.pressure : 0.5;
            activeWidthRef.current = Math.max(1.5, Math.min(6, 1.5 + p * 4.5));
          } else {
            activeWidthRef.current = 3;
          }
          const start = `M ${native.locationX.toFixed(1)} ${native.locationY.toFixed(1)}`;
          currentPathRef.current = start;
          setActivePath(start);
        },
        onPanResponderMove: (evt) => {
          if (cfgRef.current.interactionMode !== 'draw') return;
          const { locationX, locationY } = evt.nativeEvent;
          const next = `${currentPathRef.current} L ${locationX.toFixed(1)} ${locationY.toFixed(1)}`;
          currentPathRef.current = next;
          setActivePath(next);
        },
        onPanResponderRelease: () => {
          if (cfgRef.current.interactionMode !== 'draw' || !currentPathRef.current) return;
          const c = cfgRef.current;
          const finished: PracticeStroke = {
            id: `ps-${Date.now()}-${Math.random()}`,
            d: currentPathRef.current,
            color: c.tool === 'eraser' ? c.surfaceBg : c.penColor,
            width: c.tool === 'eraser' ? 18 : c.tool === 'highlighter' ? 14 : activeWidthRef.current,
            opacity: c.tool === 'highlighter' ? 0.34 : 1,
          };
          setPages((prev) =>
            prev.map((pg, idx) =>
              idx === c.pageIdx
                ? { ...pg, strokes: [...pg.strokes, finished], redoStack: [] }
                : pg
            )
          );
          currentPathRef.current = '';
          setActivePath('');
        },
      }),
    []
  );

  const updateTypedWork = (text: string) => {
    setPages((prev) =>
      prev.map((pg, idx) => (idx === pageIdx ? { ...pg, typedWork: text } : pg))
    );
  };

  const handleAddPage = () => {
    const nextNum = pages.length + 1;
    setPages((prev) => [...prev, { id: `page-${Date.now()}-${nextNum}`, strokes: [], redoStack: [], typedWork: '' }]);
    setPageIdx(pages.length);
    setCombinedView(false);
  };

  const handleDeletePage = () => {
    if (pages.length <= 1) return;
    setPages((prev) => prev.filter((_, idx) => idx !== pageIdx));
    setPageIdx((i) => Math.max(0, i - 1));
  };

  const handleUndo = () => {
    setPages((prev) =>
      prev.map((pg, idx) => {
        if (idx !== pageIdx || pg.strokes.length === 0) return pg;
        const last = pg.strokes[pg.strokes.length - 1];
        return {
          ...pg,
          strokes: pg.strokes.slice(0, -1),
          redoStack: [...pg.redoStack, last],
        };
      })
    );
  };

  const handleRedo = () => {
    setPages((prev) =>
      prev.map((pg, idx) => {
        if (idx !== pageIdx || pg.redoStack.length === 0) return pg;
        const restored = pg.redoStack[pg.redoStack.length - 1];
        return {
          ...pg,
          strokes: [...pg.strokes, restored],
          redoStack: pg.redoStack.slice(0, -1),
        };
      })
    );
  };

  const handleClearPage = () => {
    setPages((prev) =>
      prev.map((pg, idx) =>
        idx === pageIdx ? { ...pg, strokes: [], redoStack: [], typedWork: '' } : pg
      )
    );
  };

  const collectWorkSummary = () =>
    pages
      .map(
        (p, i) =>
          `Page ${i + 1}: ${p.typedWork.trim() || '(no typed text)'} [${p.strokes.length} handwritten strokes]`
      )
      .join('\n');

  const handleRequestGuideHint = async () => {
    if (loadingGuide) return;
    const nextLevel = (Math.min(3, hintLevel + 1) as 1 | 2 | 3);
    setHintLevel(nextLevel);
    setLoadingGuide(true);
    try {
      const personalityCtx = buildPersonalityPromptContext(teacherConfig);
      const levelDirective =
        nextLevel === 1
          ? 'HINT LEVEL 1 (Gentle Clue): Give only a 1-sentence nudge about what concept to think of. Do NOT give the formula or answer.'
          : nextLevel === 2
            ? 'HINT LEVEL 2 (Method & Formula): Tell the student which formula or method to apply next, without substituting their final answer.'
            : 'HINT LEVEL 3 (Next Step): Show the exact next working line so they can finish the last calculation themselves.';
      const prompt = `${personalityCtx}
${levelDirective}
Topic: "${topic || 'Practice'}"
Practice Question: "${practiceQuestion}"
Student's current working:
${collectWorkSummary()}`;
      const res = await askMollyAI(prompt, topic || undefined);
      setGuideHint(res.data.text);
      onFeedbackSpoken?.(res.data.text);
    } finally {
      setLoadingGuide(false);
    }
  };

  const handleCheckWorkLive = async (customSpokenQuestion?: string) => {
    if (loadingGuide) return;
    const summary = collectWorkSummary();
    lastCheckedWorkRef.current = summary;
    setLoadingGuide(true);
    try {
      const personalityCtx = buildPersonalityPromptContext(teacherConfig);
      const prompt = customSpokenQuestion
        ? `${personalityCtx}
The student is currently working in the Practice Workspace and just asked aloud: "${customSpokenQuestion}"
Topic: "${topic || 'Practice'}"
Practice Question: "${practiceQuestion}"
Student's current working:
${summary}
Answer their question directly, tell them whether their current step looks right or wrong, and guide their next step clearly.`
        : `${personalityCtx}
LIVE WORKSPACE CHECK: The student is actively solving this practice question and has "Guide me live" turned ON.
Topic: "${topic || 'Practice'}"
Practice Question: "${practiceQuestion}"
Student's current working:
${summary}
Look at what they have written so far: briefly tell them if they are on the right track or if there is a mistake, and give ONE short encouraging/persona-authentic nudge for the next step (2-3 sentences max).`;
      const res = await askMollyAI(prompt, topic || undefined);
      setGuideHint(res.data.text);
      onFeedbackSpoken?.(res.data.text);
    } finally {
      setLoadingGuide(false);
    }
  };

  // Auto-watch when Guide Me Live is ON: check working 2.4s after student pauses typing
  useEffect(() => {
    if (!visible || !guidedMode) return;
    const typed = currentPage.typedWork.trim();
    if (typed.length < 3) return;
    const summary = collectWorkSummary();
    if (summary === lastCheckedWorkRef.current) return;
    if (liveGuideTimerRef.current) clearTimeout(liveGuideTimerRef.current);
    liveGuideTimerRef.current = setTimeout(() => {
      handleCheckWorkLive();
    }, 2400);
    return () => {
      if (liveGuideTimerRef.current) clearTimeout(liveGuideTimerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, guidedMode, currentPage.typedWork]);

  const handleTogglePracticeVoice = async () => {
    if (isListeningVoice) {
      voiceSessionRef.current?.stop();
      setIsListeningVoice(false);
      return;
    }
    setIsListeningVoice(true);
    const session = await startVoiceInput({
      lang: teacherConfig.language || 'en-US',
      onResult: (spoken) => {
        setIsListeningVoice(false);
        if (spoken.trim()) {
          handleCheckWorkLive(spoken.trim());
        }
      },
      onError: () => setIsListeningVoice(false),
      onEnd: () => setIsListeningVoice(false),
    });
    if (!session) {
      setIsListeningVoice(false);
    } else {
      voiceSessionRef.current = session;
    }
  };

  const handleSubmitToMolly = async () => {
    if (submitting) return;
    setSubmitting(true);
    setEvaluation(null);
    try {
      const personalityCtx = buildPersonalityPromptContext(teacherConfig);
      const prompt = `${personalityCtx}
Evaluate this student's practice submission step by step (do not mark valid alternative methods as wrong).
Topic: ${topic}
Practice Question: ${practiceQuestion}
Student's Submitted Work:
${collectWorkSummary()}
Provide: (1) Overall assessment & score out of 10, (2) Correct steps vs. exact point of any error, (3) Corrected working if needed, (4) What to practice next.`;
      const res = await askMollyAI(prompt, topic);
      setEvaluation({
        summary: res.data.text,
        steps: res.data.steps,
        tip: res.data.tip,
      });
      onFeedbackSpoken?.(res.data.text);
    } finally {
      setSubmitting(false);
    }
  };

  const sheetHeight =
    snapSize === 'fullscreen'
      ? Math.round(winH * 0.95)
      : snapSize === 'expanded'
        ? Math.round(winH * 0.78)
        : Math.round(winH * 0.54);

  const cycleSnap = () => {
    setSnapSize((s) => (s === 'compact' ? 'expanded' : s === 'expanded' ? 'fullscreen' : 'compact'));
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        {/* Tap outside the sheet to close cleanly */}
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close practice workspace" />
        <View
          style={[
            styles.sheet,
            {
              height: sheetHeight,
              backgroundColor: colors.surface,
              borderColor: colors.border,
            },
          ]}
        >
          {/* Smooth Top Drag Handle Bar (tap to resize or close) */}
          <Pressable onPress={onClose} style={{ alignItems: 'center', paddingTop: 8, paddingBottom: 2 }}>
            <View style={{ width: 42, height: 5, borderRadius: 3, backgroundColor: colors.border }} />
          </Pressable>

          {/* Sheet Header with Calculator & Live Voice Mic */}
          <View style={styles.sheetHeader}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 }}>
              <Ionicons name="create-outline" size={18} color={colors.coral} />
              <Text style={[styles.sheetTitle, { color: colors.text }]} numberOfLines={1}>
                Practice Board
              </Text>
              {stylusDetected && (
                <View style={[styles.stylusPill, { backgroundColor: colors.surfaceMint }]}>
                  <Text style={{ fontSize: 10, fontWeight: '800', color: colors.mintDark }}>Stylus</Text>
                </View>
              )}
            </View>
            <AnimatedPressable
              onPress={handleTogglePracticeVoice}
              style={[
                styles.iconBtn,
                { backgroundColor: isListeningVoice ? colors.coral : colors.surfaceCoralSoft },
              ]}
              accessibilityLabel="Talk to AI Teacher while solving"
            >
              <Ionicons
                name={isListeningVoice ? 'radio' : 'mic'}
                size={16}
                color={isListeningVoice ? '#FFFFFF' : colors.coral}
              />
            </AnimatedPressable>
            <AnimatedPressable
              onPress={() => setCalcOpen(true)}
              style={[styles.iconBtn, { backgroundColor: '#1E293B' }]}
              accessibilityLabel="Open Casio Scientific Calculator"
            >
              <Ionicons name="calculator" size={16} color="#FFFFFF" />
            </AnimatedPressable>
            <AnimatedPressable
              onPress={cycleSnap}
              style={[styles.iconBtn, { backgroundColor: colors.surfaceMuted }]}
              accessibilityLabel="Resize practice workspace"
            >
              <Ionicons
                name={snapSize === 'fullscreen' ? 'contract-outline' : 'expand-outline'}
                size={16}
                color={colors.text}
              />
            </AnimatedPressable>
            <AnimatedPressable
              onPress={onClose}
              style={[styles.iconBtn, { backgroundColor: colors.surfaceMuted }]}
              accessibilityLabel="Close practice workspace"
            >
              <Ionicons name="close" size={18} color={colors.text} />
            </AnimatedPressable>
          </View>

          <ScrollView contentContainerStyle={{ padding: 12, gap: 10 }} showsVerticalScrollIndicator={false}>
            {/* Practice Question Card */}
            <View style={[styles.questionBox, { backgroundColor: colors.surfaceCoralSoft, borderColor: colors.coral }]}>
              <Text style={{ fontSize: 11, fontWeight: '900', color: colors.coral, letterSpacing: 0.4 }}>
                PRACTICE QUESTION · {topic.toUpperCase()}
              </Text>
              <Text style={{ fontSize: 13.5, fontWeight: '700', color: colors.text, lineHeight: 19 }}>
                {practiceQuestion}
              </Text>
            </View>

            {/* Page Management + Combine Pages + Guide Me */}
            <View style={styles.pageBar}>
              <AnimatedPressable
                onPress={() => {
                  setCombinedView(false);
                  setPageIdx((i) => Math.max(0, i - 1));
                }}
                disabled={pageIdx === 0}
                style={[styles.miniBtn, { backgroundColor: colors.surfaceMuted, opacity: pageIdx === 0 ? 0.4 : 1 }]}
              >
                <Ionicons name="chevron-back" size={14} color={colors.text} />
              </AnimatedPressable>
              <Text style={{ fontSize: 12, fontWeight: '800', color: colors.text }}>
                {combinedView ? `Combined (${pages.length}p)` : `Page ${pageIdx + 1} / ${pages.length}`}
              </Text>
              <AnimatedPressable
                onPress={() => {
                  setCombinedView(false);
                  setPageIdx((i) => Math.min(pages.length - 1, i + 1));
                }}
                disabled={pageIdx >= pages.length - 1}
                style={[
                  styles.miniBtn,
                  { backgroundColor: colors.surfaceMuted, opacity: pageIdx >= pages.length - 1 ? 0.4 : 1 },
                ]}
              >
                <Ionicons name="chevron-forward" size={14} color={colors.text} />
              </AnimatedPressable>
              <AnimatedPressable onPress={handleAddPage} style={[styles.pillBtn, { backgroundColor: colors.surfaceMint }]}>
                <Ionicons name="add" size={13} color={colors.mintDark} />
                <Text style={{ fontSize: 11, fontWeight: '800', color: colors.mintDark }}>Add Page</Text>
              </AnimatedPressable>
              {pages.length > 1 && (
                <>
                  <AnimatedPressable
                    onPress={() => setCombinedView((v) => !v)}
                    style={[
                      styles.pillBtn,
                      { backgroundColor: combinedView ? colors.purple : colors.surfacePurpleSoft },
                    ]}
                  >
                    <Text style={{ fontSize: 11, fontWeight: '800', color: combinedView ? '#FFFFFF' : colors.purple }}>
                      {combinedView ? 'Single Page' : 'Combine Pages'}
                    </Text>
                  </AnimatedPressable>
                  <AnimatedPressable onPress={handleDeletePage} style={[styles.miniBtn, { backgroundColor: colors.surfaceMuted }]}>
                    <Ionicons name="trash-outline" size={13} color={colors.textSecondary} />
                  </AnimatedPressable>
                </>
              )}
            </View>

            {/* Draw vs Navigate + Pen Tools */}
            {!combinedView && (
              <View style={styles.toolBar}>
                <AnimatedPressable
                  onPress={() => setInteractionMode((m) => (m === 'draw' ? 'navigate' : 'draw'))}
                  style={[
                    styles.pillBtn,
                    { backgroundColor: interactionMode === 'draw' ? colors.coral : colors.surfaceMuted },
                  ]}
                >
                  <Ionicons
                    name={interactionMode === 'draw' ? 'pencil' : 'hand-left-outline'}
                    size={13}
                    color={interactionMode === 'draw' ? '#FFFFFF' : colors.text}
                  />
                  <Text
                    style={{
                      fontSize: 11,
                      fontWeight: '800',
                      color: interactionMode === 'draw' ? '#FFFFFF' : colors.text,
                    }}
                  >
                    {interactionMode === 'draw' ? 'Draw Mode' : 'Scroll Mode'}
                  </Text>
                </AnimatedPressable>

                {(['pen', 'highlighter', 'eraser'] as const).map((t) => (
                  <AnimatedPressable
                    key={t}
                    onPress={() => {
                      setTool(t);
                      setInteractionMode('draw');
                    }}
                    style={[
                      styles.miniBtn,
                      {
                        backgroundColor: tool === t ? colors.surfaceCoralSoft : colors.surfaceMuted,
                        borderColor: tool === t ? colors.coral : 'transparent',
                        borderWidth: 1,
                      },
                    ]}
                  >
                    <Ionicons
                      name={t === 'pen' ? 'brush-outline' : t === 'highlighter' ? 'color-wand-outline' : 'backspace-outline'}
                      size={14}
                      color={tool === t ? colors.coral : colors.text}
                    />
                  </AnimatedPressable>
                ))}

                {COLORS.map((c) => (
                  <AnimatedPressable
                    key={c}
                    onPress={() => {
                      setPenColor(c);
                      if (tool === 'eraser') setTool('pen');
                      setInteractionMode('draw');
                    }}
                    style={[
                      styles.swatch,
                      {
                        backgroundColor: c,
                        borderWidth: penColor === c && tool !== 'eraser' ? 2 : 0,
                        borderColor: colors.coral,
                      },
                    ]}
                  >
                    <View />
                  </AnimatedPressable>
                ))}

                <AnimatedPressable onPress={handleUndo} style={[styles.miniBtn, { backgroundColor: colors.surfaceMuted }]}>
                  <Ionicons name="arrow-undo" size={14} color={colors.text} />
                </AnimatedPressable>
                <AnimatedPressable onPress={handleRedo} style={[styles.miniBtn, { backgroundColor: colors.surfaceMuted }]}>
                  <Ionicons name="arrow-redo" size={14} color={colors.text} />
                </AnimatedPressable>
                <AnimatedPressable onPress={handleClearPage} style={[styles.miniBtn, { backgroundColor: colors.surfaceMuted }]}>
                  <Ionicons name="refresh" size={14} color={colors.text} />
                </AnimatedPressable>
              </View>
            )}

            {/* Drawing Canvas (Single Page or Combined Continuous Document) */}
            {combinedView ? (
              <View style={{ gap: 10 }}>
                {pages.map((pg, idx) => (
                  <View
                    key={pg.id}
                    style={[
                      styles.canvas,
                      {
                        height: 170,
                        backgroundColor: isDark ? '#1E2430' : '#FFFDF9',
                        borderColor: colors.border,
                      },
                    ]}
                  >
                    <Text style={{ position: 'absolute', top: 6, left: 8, fontSize: 10, fontWeight: '800', color: colors.textMuted }}>
                      Page {idx + 1}
                    </Text>
                    <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
                      {pg.strokes.map((s) => (
                        <Path
                          key={s.id}
                          d={s.d}
                          stroke={s.color}
                          strokeWidth={s.width}
                          strokeOpacity={s.opacity}
                          fill="none"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      ))}
                    </Svg>
                    {pg.typedWork ? (
                      <Text style={{ position: 'absolute', bottom: 8, left: 10, right: 10, fontSize: 12, color: colors.text }}>
                        {pg.typedWork}
                      </Text>
                    ) : null}
                  </View>
                ))}
              </View>
            ) : (
              <View
                {...panResponder.panHandlers}
                style={[
                  styles.canvas,
                  {
                    height: 340,
                    backgroundColor: isDark ? '#1E2430' : '#FFFDF9',
                    borderColor: interactionMode === 'draw' ? colors.coral : colors.border,
                    ...(Platform.OS === 'web'
                      ? ({ touchAction: interactionMode === 'draw' ? 'none' : 'auto' } as object)
                      : {}),
                  },
                ]}
              >
                <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
                  {currentPage.strokes.map((s) => (
                    <Path
                      key={s.id}
                      d={s.d}
                      stroke={s.color}
                      strokeWidth={s.width}
                      strokeOpacity={s.opacity}
                      fill="none"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  ))}
                  {activePath ? (
                    <Path
                      d={activePath}
                      stroke={tool === 'eraser' ? (isDark ? '#1E2430' : '#FFFDF9') : penColor}
                      strokeWidth={tool === 'eraser' ? 18 : tool === 'highlighter' ? 14 : activeWidthRef.current}
                      strokeOpacity={tool === 'highlighter' ? 0.34 : 1}
                      fill="none"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  ) : null}
                </Svg>
                {currentPage.strokes.length === 0 && !activePath && (
                  <Text pointerEvents="none" style={[styles.placeholder, { color: colors.textMuted }]}>
                    Write your working here with your finger or stylus (switch to Scroll Mode to scroll)
                  </Text>
                )}
              </View>
            )}

            {/* Typed Answer / Working Box */}
            {!combinedView && (
              <TextInput
                value={currentPage.typedWork}
                onChangeText={updateTypedWork}
                multiline
                placeholder="Type your steps or final answer here (e.g. a = 2, b = 5, c = -3 -> x = 0.5 or -3)..."
                placeholderTextColor={colors.textMuted}
                style={[
                  styles.textArea,
                  {
                    backgroundColor: colors.surfaceMuted,
                    borderColor: colors.border,
                    color: colors.text,
                  },
                ]}
              />
            )}

            {/* Guide Me While I Solve */}
            <View style={[styles.guideRow, { backgroundColor: colors.surfaceMuted }]}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 12.5, fontWeight: '800', color: colors.text }}>Guide me while I solve</Text>
                <Text style={{ fontSize: 11, color: colors.textSecondary }}>
                  Get a quick hint on your current step without spoiling the answer
                </Text>
              </View>
              <Switch
                value={guidedMode}
                onValueChange={setGuidedMode}
                trackColor={{ false: colors.border, true: colors.coral }}
              />
              {guidedMode && (
                <View style={{ flexDirection: 'row', gap: 5 }}>
                  <AnimatedPressable
                    onPress={() => handleCheckWorkLive()}
                    disabled={loadingGuide}
                    style={[styles.pillBtn, { backgroundColor: colors.coral }]}
                  >
                    <Text style={{ fontSize: 11, fontWeight: '800', color: '#FFFFFF' }}>
                      {loadingGuide ? '...' : 'Check Live'}
                    </Text>
                  </AnimatedPressable>
                  <AnimatedPressable
                    onPress={handleRequestGuideHint}
                    disabled={loadingGuide}
                    style={[styles.pillBtn, { backgroundColor: colors.purple }]}
                  >
                    <Text style={{ fontSize: 11, fontWeight: '800', color: '#FFFFFF' }}>
                      {loadingGuide
                        ? '...'
                        : hintLevel === 0
                          ? 'Hint 1/3'
                          : hintLevel === 1
                            ? 'Hint 2/3'
                            : 'Hint 3/3'}
                    </Text>
                  </AnimatedPressable>
                </View>
              )}
            </View>

            {guideHint && (
              <View style={[styles.feedbackCard, { backgroundColor: colors.surfacePurpleSoft, borderColor: colors.purple }]}>
                <Text style={{ fontSize: 11, fontWeight: '900', color: colors.purple }}>
                  SMART HINT · LEVEL {hintLevel} OF 3
                </Text>
                <Text style={{ fontSize: 13, color: colors.text, lineHeight: 18 }}>{guideHint}</Text>
              </View>
            )}

            {/* Submit to Molly CTA */}
            <AnimatedPressable
              onPress={handleSubmitToMolly}
              disabled={submitting}
              style={[styles.submitBtn, { backgroundColor: colors.coral }]}
            >
              {submitting ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Ionicons name="checkmark-done-circle" size={18} color="#FFFFFF" />
              )}
              <Text style={styles.submitText}>
                {submitting ? 'Molly is marking your work...' : 'Submit to Molly for Marking'}
              </Text>
            </AnimatedPressable>

            {/* AI Marking Feedback */}
            {evaluation && (
              <View style={[styles.feedbackCard, { backgroundColor: colors.surfaceMint, borderColor: colors.mintDark }]}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Ionicons name="checkmark-circle" size={16} color={colors.mintDark} />
                  <Text style={{ fontSize: 12, fontWeight: '900', color: colors.mintDark }}>
                    MOLLY EVALUATION & FEEDBACK
                  </Text>
                </View>
                <Text style={{ fontSize: 13, color: colors.text, lineHeight: 19 }}>{evaluation.summary}</Text>
                {evaluation.steps?.map((s, idx) => (
                  <View key={idx} style={{ flexDirection: 'row', gap: 6, marginTop: 4 }}>
                    <Ionicons name="checkmark" size={14} color={colors.mintDark} />
                    <Text style={{ flex: 1, fontSize: 12.5, color: colors.text }}>
                      <Text style={{ fontWeight: '800' }}>{s.title}: </Text>
                      {s.detail}
                    </Text>
                  </View>
                ))}
                {evaluation.tip && (
                  <Text style={{ fontSize: 12, fontWeight: '700', color: colors.mintDark, marginTop: 4 }}>
                    Next Practice Tip: {evaluation.tip}
                  </Text>
                )}
                {!!topic.trim() && (
                  <AnimatedPressable
                    onPress={() => {
                      const cleanTopic = topic.trim();
                      if (!learningMemory.weakTopics.includes(cleanTopic)) {
                        updateLearningMemory({
                          weakTopics: [cleanTopic, ...learningMemory.weakTopics].slice(0, 12),
                        });
                      }
                      setTrackedWeak(true);
                    }}
                    style={[
                      styles.pillBtn,
                      {
                        alignSelf: 'flex-start',
                        marginTop: 6,
                        backgroundColor: trackedWeak ? colors.mintDark : colors.surfaceCoralSoft,
                      },
                    ]}
                  >
                    <Ionicons
                      name={trackedWeak ? 'checkmark-circle' : 'pulse'}
                      size={13}
                      color={trackedWeak ? '#FFFFFF' : colors.coral}
                    />
                    <Text
                      style={{
                        fontSize: 11.5,
                        fontWeight: '800',
                        color: trackedWeak ? '#FFFFFF' : colors.coral,
                      }}
                    >
                      {trackedWeak ? 'Added to Weak Topics Radar' : 'Track Mistake in Weak Topics Radar'}
                    </Text>
                  </AnimatedPressable>
                )}
              </View>
            )}
          </ScrollView>
        </View>
      </View>
      <ScientificCalculatorModal visible={calcOpen} onClose={() => setCalcOpen(false)} />
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.42)',
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    borderWidth: 1,
    overflow: 'hidden',
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(148,163,184,0.35)',
  },
  sheetTitle: { fontSize: 15, fontWeight: '900' },
  stylusPill: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 999 },
  iconBtn: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  questionBox: { borderRadius: 14, borderWidth: 1, padding: 11, gap: 4 },
  pageBar: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 },
  toolBar: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 },
  miniBtn: { width: 30, height: 30, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  pillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
  swatch: { width: 20, height: 20, borderRadius: 10 },
  canvas: {
    borderRadius: 16,
    borderWidth: 1.5,
    overflow: 'hidden',
    justifyContent: 'center',
    alignItems: 'center',
  },
  placeholder: { fontSize: 12, textAlign: 'center', paddingHorizontal: 20 },
  textArea: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 10,
    minHeight: 62,
    fontSize: 13,
    textAlignVertical: 'top',
  },
  guideRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: 14,
  },
  feedbackCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
    gap: 5,
  },
  submitBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
    borderRadius: 999,
  },
  submitText: { color: '#FFFFFF', fontSize: 14, fontWeight: '900' },
});
