import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Image, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { AppBackground } from '@/components/AppBackground';
import { BrandHeader } from '@/components/BrandHeader';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import { ReadingProgressTrack } from '@/components/ui/UXPrimitives';
import { ChatVisualWidget } from '@/components/chat/ChatVisualWidget';
import { OnDemandImagePlaceholder } from '@/components/visuals/OnDemandImagePlaceholder';
import { EducationalCodePreview } from '@/components/visuals/EducationalCodePreview';
import { LessonSkeleton } from '@/components/SkeletonLoader';
import { useTheme } from '@/theme/ThemeContext';
import { useApp } from '@/store/AppContext';
import { requireCoins } from '@/lib/coinGuard';
import { CoinCostHint } from '@/components/ui/CoinIndicators';
import { getCompanionById } from '@/constants/assets';
import {
  EducationalDiagramAsset,
  fetchOrGenerateDiagramAsync,
} from '@/services/teaching/VisualDiagramAgent';
import {
  isLessonGenerating,
  loadSavedLessonNotes,
  startBackgroundNoteGeneration,
  subscribeLessonNotes,
} from '@/lib/backgroundNotes';
import { setActiveMollyNoteContext } from '@/services/teaching/SharedNotesContext';
import {
  EssayGradeResult,
  GeneratedTopicNotes,
  generateFlashcardsAPI,
  gradeEssayAnswerAPI,
} from '@/lib/aiGateway';
import { formatMathText } from '@/lib/formatMathText';
import { MathTextWithMatrices } from '@/components/MathMatrixBlock';
import {
  fetchAndCacheLessonFromRepo,
  getOfflineDiagramForLesson,
  isCorruptedOrOffTopicNote,
} from '@/services/content/OfflineContentService';
import { YouTubeVideoSection } from '@/components/YouTubeVideoSection';

const CARDS_KEY_PREFIX = '@learnymol_flashcards_v1:';

type LessonTab = 'notes' | 'flashcards' | 'exercise';

export default function LessonViewerScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors, isDark } = useTheme();
  const {
    hydrated,
    profile,
    subjects,
    journeyPlan,
    completedLessonIds,
    completeJourneyLesson,
    logStudyActivity,
    consumeCredits,
    pushNotification,
  } = useApp();
  const companion = getCompanionById(profile.companionId);
  const router = useRouter();

  const [activeTab, setActiveTab] = useState<LessonTab>('notes');
  const [readProgressPct, setReadProgressPct] = useState(0);
  const [fontScale, setFontScale] = useState<number>(1);
  const [revealedSolutions, setRevealedSolutions] = useState<Record<string, boolean>>({});
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [cardIndex, setCardIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [masteredCards, setMasteredCards] = useState<number[]>([]);
  const [exerciseAnswer, setExerciseAnswer] = useState('');

  const [aiNoteBlocks, setAiNoteBlocks] = useState<GeneratedTopicNotes[]>([]);
  const [notesRestoredFromSave, setNotesRestoredFromSave] = useState(false);
  const [loadingNotes, setLoadingNotes] = useState(false);
  const initializedForId = useRef<string | null>(null);
  const [customFlashcards, setCustomFlashcards] = useState<{ front: string; back: string }[] | null>(null);
  const [loadingCards, setLoadingCards] = useState(false);
  const [gradingEssay, setGradingEssay] = useState(false);
  const [essayGrade, setEssayGrade] = useState<EssayGradeResult | null>(null);
  const [lessonDiagram, setLessonDiagram] = useState<EducationalDiagramAsset | null>(null);

  const decodedId = useMemo(() => {
    const raw = Array.isArray(id) ? id[0] : id;
    if (!raw) return '';
    try {
      return decodeURIComponent(raw).trim();
    } catch {
      return String(raw).trim();
    }
  }, [id]);

  const match = useMemo(() => {
    const all = subjects.flatMap((s) =>
      s.topics.flatMap((t) => t.lessons.map((l) => ({ subject: s, topic: t, lesson: l })))
    );
    if (!decodedId) return undefined;
    // 1. Exact lesson.id match
    const exact = all.find((item) => item.lesson.id === decodedId);
    if (exact) return exact;
    // 2. Fallback: topic.id match (e.g. if a link passed a topic ID)
    const byTopic = all.find((item) => item.topic.id === decodedId);
    if (byTopic) return byTopic;
    // 3. Fallback: resolve via journeyPlan lesson title if ID format migrated
    const jNode = journeyPlan?.levels
      .flatMap((lvl) => lvl.lessons.map((l) => ({ lvl, l })))
      .find((x) => x.l.lessonId === decodedId || x.l.id === decodedId);
    if (jNode) {
      const targetTitle = jNode.l.title.toLowerCase().trim();
      const byTitle = all.find(
        (item) =>
          item.lesson.title.toLowerCase().trim() === targetTitle ||
          item.topic.title.toLowerCase().trim() === jNode.lvl.topicTitle.toLowerCase().trim()
      );
      if (byTitle) return byTitle;
    }
    return undefined;
  }, [subjects, decodedId, journeyPlan]);

  // Fetch free educational diagram / PubChem chemical structure in background (cached locally + Supabase)
  useEffect(() => {
    if (!match) return;
    let active = true;
    setLessonDiagram(null);
    getOfflineDiagramForLesson(match.lesson.id)
      .then((offlineDiag) => {
        if (active && offlineDiag) {
          setLessonDiagram({
            id: `repo-${match.lesson.id}`,
            topicKey: match.topic.title.toLowerCase(),
            title: offlineDiag.title,
            imageUrl: offlineDiag.imageUrl,
            source: 'wikimedia-stock',
            attribution: offlineDiag.attribution,
            createdAt: new Date().toISOString(),
          });
          return;
        }
        return fetchOrGenerateDiagramAsync({
          query: match.topic.title,
          title: match.topic.title,
          subject: match.subject.name,
        }).then((asset) => {
          if (active && asset) setLessonDiagram(asset);
        });
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [match?.topic.id, match?.lesson.id]);

  const defaultFlashcards = useMemo(() => {
    if (!match) return [];
    const { lesson, topic } = match;
    const cards: { front: string; back: string }[] = [
      { front: `What is the main idea of "${lesson.title}"?`, back: lesson.summary },
      ...lesson.keyPoints.map((kp, i) => ({
        front: `${topic.title} · Key Concept #${i + 1}`,
        back: kp,
      })),
    ];
    if (lesson.exampleEquation) {
      cards.push({
        front: `Recall the key formula or example for ${lesson.title}`,
        back: lesson.exampleEquation,
      });
    }
    return cards;
  }, [match]);

  const flashcards = customFlashcards ?? defaultFlashcards;

  // Compute live total word count across all saved note chapters
  const totalWordCount = useMemo(() => {
    const allText = aiNoteBlocks
      .map((b) =>
        [
          b.title,
          b.introduction,
          ...(b.objectives ?? []),
          ...(b.keyTerms ?? []).map((k) => `${k.term} ${k.definition}`),
          ...(b.sections ?? []).map((s) => `${s.heading} ${s.body}`),
          b.workedExample ?? '',
          b.commonMistakes ?? '',
          b.examTip ?? '',
          ...(b.summaryPoints ?? []),
          ...(b.exercises ?? []).map((e) => `${e.question} ${e.solution}`),
        ].join(' ')
      )
      .join(' ')
      .trim();
    return allText ? allText.split(/\s+/).length : 0;
  }, [aiNoteBlocks]);

  // Background-safe loader: loads saved on-device notes immediately; otherwise fetches ONCE from open repo CDN, then falls back to AI!
  useEffect(() => {
    if (!match) return;
    const lessonId = match.lesson.id;
    const unsub = subscribeLessonNotes(lessonId, (blocks, isLoading) => {
      if (blocks.length > 0) {
        setAiNoteBlocks(blocks);
        setNotesRestoredFromSave(true);
      }
      setLoadingNotes(isLoading);
    });

    if (initializedForId.current !== lessonId) {
      initializedForId.current = lessonId;
      (async () => {
        try {
          const savedCardsRaw = await AsyncStorage.getItem(`${CARDS_KEY_PREFIX}${lessonId}`);
          if (savedCardsRaw) {
            const parsedCards = JSON.parse(savedCardsRaw);
            if (Array.isArray(parsedCards) && parsedCards.length > 0) {
              setCustomFlashcards(parsedCards);
            }
          }
        } catch {
          // ignore
        }

        const saved = await loadSavedLessonNotes(lessonId);
        const validSaved = Array.isArray(saved) ? saved.filter((b) => !isCorruptedOrOffTopicNote(b)) : [];
        if (validSaved.length > 0) {
          setAiNoteBlocks(validSaved);
          setNotesRestoredFromSave(true);
          setLoadingNotes(isLessonGenerating(lessonId));
          return;
        }

        setLoadingNotes(true);
        // 1. Try downloading this topic ONCE from jay312008/learnymol-content CDN (saves permanently on device!)
        const fromRepo = await fetchAndCacheLessonFromRepo(match.subject.id, lessonId);
        if (fromRepo && fromRepo.note.sections.length > 0) {
          setAiNoteBlocks([fromRepo.note]);
          setNotesRestoredFromSave(true);
          if (fromRepo.diagram) {
            setLessonDiagram({
              id: `repo-${lessonId}`,
              topicKey: match.topic.title.toLowerCase(),
              title: fromRepo.diagram.title,
              imageUrl: fromRepo.diagram.imageUrl,
              source: 'wikimedia-stock',
              attribution: fromRepo.diagram.attribution,
              createdAt: new Date().toISOString(),
            });
          }
          setLoadingNotes(false);
          logStudyActivity(`Downloaded offline notes: ${match.subject.name} — ${match.lesson.title}`);
          return;
        }

        // 2. Fallback to AI generation (for custom topics or if repo is unreachable)
        startBackgroundNoteGeneration({
          lessonId,
          subject: match.subject.name,
          level: match.subject.level,
          topic:
            match.topic.title === match.lesson.title
              ? match.topic.title
              : `${match.topic.title}: ${match.lesson.title}`,
          mode: 'initial',
          onCompleteNotify: (_t, body) => logStudyActivity(body),
        });
      })();
    }

    return () => {
      unsub();
    };
  }, [match, logStudyActivity]);

  // Automatic 20-minute active Notes reading milestone (BEFORE early returns to obey Rules of Hooks)
  const matchedLessonId = match?.lesson.id;
  const matchedLessonTitle = match?.lesson.title;
  const matchedSubjectName = match?.subject.name;
  const matchedIsCompleted = matchedLessonId ? completedLessonIds.includes(matchedLessonId) : false;

  useEffect(() => {
    if (!hydrated || !matchedLessonId || matchedIsCompleted || activeTab !== 'notes') return;
    let activeSeconds = 0;
    const timer = setInterval(() => {
      activeSeconds += 10;
      if (activeSeconds >= 1200) {
        clearInterval(timer);
        const res = completeJourneyLesson(matchedLessonId);
        if (!res.alreadyCompleted) {
          logStudyActivity(`Read ${matchedSubjectName} — ${matchedLessonTitle} for 20 minutes (+${res.awardedXp} XP)`);
          pushNotification({
            title: `20-Minute Reading Milestone (+${res.awardedXp} XP)!`,
            body: `You've been studying ${matchedLessonTitle} (${matchedSubjectName}) for 20 minutes. Keep going!`,
            category: 'achievement',
            route: `/lesson/${matchedLessonId}`,
          });
        }
      }
    }, 10_000);
    return () => clearInterval(timer);
  }, [hydrated, matchedLessonId, matchedLessonTitle, matchedSubjectName, matchedIsCompleted, activeTab, completeJourneyLesson, logStudyActivity, pushNotification]);

  if (!hydrated) {
    return (
      <AppBackground>
        <SafeAreaView style={styles.safe} edges={['top']}>
          <BrandHeader showBack title="Lesson" />
          <View style={{ flex: 1, padding: 16 }}>
            <LessonSkeleton />
          </View>
        </SafeAreaView>
      </AppBackground>
    );
  }

  if (!match) {
    return (
      <AppBackground>
        <SafeAreaView style={styles.safe} edges={['top']}>
          <BrandHeader showBack title="Lesson" />
          <View style={styles.center}>
            <Text style={{ color: colors.text }}>Lesson not found.</Text>
          </View>
        </SafeAreaView>
      </AppBackground>
    );
  }

  const { subject, topic, lesson } = match;
  const isCompleted = completedLessonIds.includes(lesson.id);
  const currentCard = flashcards[cardIndex] ?? flashcards[0];

  const fs = (base: number) => Math.round(base * fontScale * 10) / 10;

  const handleGenerateNotes = async (mode: 'initial' | 'continue') => {
    if (loadingNotes) return;
    if (!requireCoins(consumeCredits, 1, `AI Notes: ${lesson.title}`, 'ai-chat', router)) return;
    setLoadingNotes(true);
    logStudyActivity(`Generated AI Notes for ${subject.name} — ${lesson.title}`);
    await startBackgroundNoteGeneration({
      lessonId: lesson.id,
      subject: subject.name,
      level: subject.level,
      topic: topic.title === lesson.title ? topic.title : `${topic.title}: ${lesson.title}`,
      mode,
      existingBlocks: aiNoteBlocks,
      onCompleteNotify: (_t, body) => logStudyActivity(body),
    });
  };

  const handleGenerateFlashcards = async (count: 10 | 20) => {
    if (loadingCards) return;
    setLoadingCards(true);
    if (!requireCoins(consumeCredits, 1, `AI Flashcards (${count}): ${topic.title}`, 'quiz', router)) return;
    try {
      const res = await generateFlashcardsAPI({
        subject: subject.name,
        topic: `${topic.title} — ${lesson.title}`,
        count,
      });
      setCustomFlashcards(res.data);
      setCardIndex(0);
      setFlipped(false);
      setMasteredCards([]);
      try {
        await AsyncStorage.setItem(`${CARDS_KEY_PREFIX}${lesson.id}`, JSON.stringify(res.data));
      } catch {
        // non-fatal
      }
    } finally {
      setLoadingCards(false);
    }
  };

  const handleSubmitExercise = async () => {
    if (exerciseAnswer.trim().length < 10) {
      Alert.alert('Write a bit more', 'Enter at least a short explanation so Molly can mark it fairly.');
      return;
    }
    if (gradingEssay) return;
    setGradingEssay(true);
    if (!requireCoins(consumeCredits, 3, `AI Essay Grading: ${topic.title}`, 'quiz', router)) return;
    logStudyActivity(`Submitted written exercise: ${subject.name} — ${topic.title}`);
    try {
      const res = await gradeEssayAnswerAPI({
        subject: subject.name,
        topic: `${topic.title} — ${lesson.title}`,
        answer: exerciseAnswer,
      });
      setEssayGrade(res.data);
    } finally {
      setGradingEssay(false);
    }
  };

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe} edges={['top']}>
        <BrandHeader showBack title={subject.name} />

        {/* 3 Clean Mode Tabs + Student Reading Text-Size Controls (A- / Reset / A+) */}
        <View style={styles.topControls}>
          <View style={styles.tabRow}>
            {(
              [
                { id: 'notes', label: 'Notes', icon: 'document-text-outline' },
                { id: 'flashcards', label: `Cards (${flashcards.length})`, icon: 'albums-outline' },
                { id: 'exercise', label: 'Exercise', icon: 'create-outline' },
              ] as const
            ).map((t) => {
              const active = activeTab === t.id;
              return (
                <AnimatedPressable
                  key={t.id}
                  onPress={() => setActiveTab(t.id)}
                  style={[
                    styles.tabPill,
                    {
                      backgroundColor: active ? colors.coral : colors.surface,
                      borderColor: active ? colors.coral : colors.border,
                    },
                  ]}
                >
                  <Ionicons name={t.icon} size={14} color={active ? '#FFFFFF' : colors.text} />
                  <Text style={[styles.tabText, { color: active ? '#FFFFFF' : colors.text }]} numberOfLines={1}>
                    {t.label}
                  </Text>
                </AnimatedPressable>
              );
            })}
          </View>

          {activeTab === 'notes' && (
            <View style={styles.fontBar}>
              <Text style={{ color: colors.textMuted, fontSize: 11.5, fontWeight: '700' }}>Reading Size:</Text>
              <AnimatedPressable
                onPress={() => setFontScale((s) => Math.max(0.85, Number((s - 0.1).toFixed(2))))}
                style={[styles.fontBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
              >
                <Text style={{ color: colors.text, fontWeight: '800', fontSize: 12 }}>A-</Text>
              </AnimatedPressable>
              <AnimatedPressable
                onPress={() => setFontScale(1)}
                style={[styles.fontBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
              >
                <Text style={{ color: colors.textSecondary, fontWeight: '700', fontSize: 11.5 }}>Reset</Text>
              </AnimatedPressable>
              <AnimatedPressable
                onPress={() => setFontScale((s) => Math.min(1.4, Number((s + 0.1).toFixed(2))))}
                style={[styles.fontBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
              >
                <Text style={{ color: colors.text, fontWeight: '800', fontSize: 12.5 }}>A+</Text>
              </AnimatedPressable>
              {aiNoteBlocks.length > 0 && !loadingNotes && (
                <AnimatedPressable
                  onPress={() => handleGenerateNotes('initial')}
                  style={[styles.fontBtn, { backgroundColor: colors.surface, borderColor: colors.border, flexDirection: 'row', alignItems: 'center', gap: 4, marginLeft: 'auto' }]}
                >
                  <Ionicons name="refresh" size={12} color={colors.purple} />
                  <Text style={{ color: colors.purple, fontWeight: '800', fontSize: 11.5 }}>Regenerate</Text>
                </AnimatedPressable>
              )}
            </View>
          )}
          <CoinCostHint
            cost={activeTab === 'exercise' ? 3 : 1}
            label={
              activeTab === 'exercise'
                ? `coins / essay grade · ${profile.credits} left`
                : activeTab === 'flashcards'
                  ? `coin / AI flashcards · ${profile.credits} left`
                  : `coin / fresh AI notes · ${profile.credits} left`
            }
            align="left"
          />
        </View>

        <ReadingProgressTrack progressPct={readProgressPct} />

        <ScrollView
          contentContainerStyle={styles.scroll}
          showsVerticalScrollIndicator={false}
          scrollEventThrottle={32}
          onScroll={(e) => {
            const { contentOffset, contentSize, layoutMeasurement } = e.nativeEvent;
            const maxScroll = Math.max(1, contentSize.height - layoutMeasurement.height);
            const pct = Math.min(100, Math.max(0, Math.round((contentOffset.y / maxScroll) * 100)));
            setReadProgressPct(pct);
          }}
        >
          <View style={styles.tagRow}>
            <View style={[styles.pill, { backgroundColor: colors.surfaceMint }]}>
              <Text style={[styles.pillText, { color: colors.mintDark }]}>
                {subject.code ? `${subject.code} · ` : ''}{subject.level}
              </Text>
            </View>
            {notesRestoredFromSave && totalWordCount > 0 && (
              <View style={[styles.pill, { backgroundColor: colors.surfaceMint, flexDirection: 'row', alignItems: 'center', gap: 4 }]}>
                <Ionicons name="checkmark-circle" size={13} color={colors.mintDark} />
                <Text style={[styles.pillText, { color: colors.mintDark }]}>
                  Saved · {totalWordCount.toLocaleString()} words
                </Text>
              </View>
            )}
            <View style={[styles.pill, { backgroundColor: colors.surfaceMuted }]}>
              <Text style={[styles.pillText, { color: colors.textSecondary }]}>
                {lesson.durationMinutes} min
              </Text>
            </View>
          </View>

          <Text style={[styles.title, { color: colors.text, fontSize: fs(24), lineHeight: fs(31) }]}>
            {lesson.title}
          </Text>

          {activeTab === 'notes' && (
            <View style={{ gap: 18 }}>
              {/* Free Open-Knowledge Study Diagram / PubChem Chemical Structure */}
              {lessonDiagram && (
                <View
                  style={[
                    styles.card,
                    {
                      backgroundColor: colors.surface,
                      borderColor: colors.border,
                      padding: 12,
                      gap: 8,
                    },
                  ]}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                    <Text style={{ fontSize: 11, fontWeight: '900', color: colors.coral, letterSpacing: 0.4 }}>
                      {lessonDiagram.source === 'pubchem'
                        ? 'PUBCHEM 2D STRUCTURE'
                        : lessonDiagram.source === 'wikimedia-stock'
                          ? 'WIKIMEDIA EDUCATIONAL DIAGRAM'
                          : lessonDiagram.source === 'wikipedia'
                            ? 'WIKIPEDIA VISUAL REFERENCE'
                            : 'CACHED STUDY DIAGRAM'}
                    </Text>
                    <Ionicons name="image-outline" size={14} color={colors.coral} />
                  </View>
                  <Image
                    source={{ uri: lessonDiagram.imageUrl }}
                    style={{ width: '100%', height: 195, borderRadius: 12, backgroundColor: '#FFFFFF' }}
                    resizeMode="contain"
                  />
                  <Text style={{ fontSize: 12, fontWeight: '700', color: colors.textSecondary }}>
                    {lessonDiagram.title}
                    {lessonDiagram.attribution ? ` · ${lessonDiagram.attribution}` : ''}
                  </Text>
                </View>
              )}

              {/* Curated YouTube Video Lessons for this Topic */}
              <YouTubeVideoSection
                topic={topic.title}
                subject={subject.name}
                level={subject.level}
                mode="lesson"
              />

              {loadingNotes && aiNoteBlocks.length === 0 && (
                <View style={{ gap: 8 }}>
                  <View style={styles.loadingBanner}>
                    <ActivityIndicator color={colors.coral} />
                    <Text style={{ color: colors.text, fontSize: fs(14), fontWeight: '700', flex: 1 }}>
                      {companion.name} is preparing your {subject.level} notes on {lesson.title}...
                    </Text>
                  </View>
                  <LessonSkeleton />
                </View>
              )}

              {/* Open, Spacious Digital Textbook Flow (with Automatic Colored Calculation & Formula Boxes!) */}
              {aiNoteBlocks.map((block, bIdx) => {
                const splitIntoReadableUnits = (rawBody: string): string[] => {
                  const formatted = formatMathText(rawBody).replace(/^#+\s*/gm, '');
                  const rawLines = formatted
                    .split(/\n+/)
                    .map((l) => l.trim())
                    .filter(Boolean);
                  const out: string[] = [];
                  for (const line of rawLines) {
                    // If line is already short or explicitly labeled, keep as-is
                    if (line.length < 180 || /^(formula|calculation|example|step\s*\d+|•|-)/i.test(line)) {
                      out.push(line);
                      continue;
                    }
                    // Split dense Wikipedia walls of text into sentences & pull calculations/examples onto their own highlighted lines
                    const sentences = line.split(/(?<=[.!?])\s+(?=[A-Z0-9(])/);
                    let buf: string[] = [];
                    const flushBuf = () => {
                      if (buf.length) {
                        out.push(buf.join(' '));
                        buf = [];
                      }
                    };
                    for (const sent of sentences) {
                      const isCalcSent =
                        /^for example\b/i.test(sent) ||
                        (/=/.test(sent) && /\d/.test(sent) && /[×÷/+\-²³√]/.test(sent));
                      if (isCalcSent) {
                        flushBuf();
                        out.push(/^for example\b/i.test(sent) ? `Calculation: ${sent}` : `Formula: ${sent}`);
                      } else {
                        buf.push(sent);
                        if (buf.length >= 2) flushBuf();
                      }
                    }
                    flushBuf();
                  }
                  return out;
                };

                const visibleSections = (Array.isArray(block.sections) ? block.sections : [])
                  .map((sec) => ({
                    heading: formatMathText(String(sec?.heading ?? '')).trim(),
                    lines: splitIntoReadableUnits(String(sec?.body ?? '')),
                    visualPlaceholder: sec?.visualPlaceholder,
                    codePreview: sec?.codePreview,
                  }))
                  .filter((sec) => sec.lines.length > 0);

                return (
                <View key={bIdx} style={{ gap: 16 }}>
                  {bIdx > 0 && (
                    <View style={[styles.partDivider, { borderTopColor: colors.border }]}>
                      <Text style={{ color: colors.purple, fontSize: 12, fontWeight: '900', letterSpacing: 0.6 }}>
                        CONTINUATION — PART {bIdx + 1}: {formatMathText(block.title).toUpperCase()}
                      </Text>
                    </View>
                  )}

                  {block.referenceSource ? (
                    <View
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        alignSelf: 'flex-start',
                        gap: 6,
                        paddingHorizontal: 10,
                        paddingVertical: 5,
                        borderRadius: 999,
                        backgroundColor: isDark ? 'rgba(16,185,129,0.16)' : '#ECFDF5',
                        borderWidth: 1,
                        borderColor: isDark ? 'rgba(16,185,129,0.35)' : '#A7F3D0',
                      }}
                    >
                      <Ionicons name="globe-outline" size={13} color={colors.mintDark} />
                      <Text style={{ color: colors.mintDark, fontSize: 11.5, fontWeight: '800', flexShrink: 1 }}>
                        Source: {block.referenceSource}
                      </Text>
                    </View>
                  ) : null}

                  {block.introduction ? (
                    <Text style={{ color: colors.text, fontSize: fs(16), lineHeight: fs(26) }}>
                      {formatMathText(block.introduction)}
                    </Text>
                  ) : null}

                  {block.objectives && block.objectives.length > 0 && (
                    <View style={[styles.accentStrip, { borderLeftColor: colors.mintDark, backgroundColor: colors.surfaceMint }]}>
                      <Text style={{ color: colors.mintDark, fontSize: fs(13), fontWeight: '900', letterSpacing: 0.4 }}>
                        LEARNING OBJECTIVES
                      </Text>
                      {block.objectives.map((obj, idx) => (
                        <Text key={idx} style={{ color: colors.text, fontSize: fs(15), lineHeight: fs(23) }}>
                          • {formatMathText(obj)}
                        </Text>
                      ))}
                    </View>
                  )}

                  {block.keyTerms && block.keyTerms.length > 0 && (
                    <View style={{ gap: 8 }}>
                      <Text style={{ color: colors.purple, fontSize: fs(17), fontWeight: '900' }}>
                        Key Terms & Definitions
                      </Text>
                      {block.keyTerms.map((kt, idx) => (
                        <View
                          key={idx}
                          style={[
                            styles.termRow,
                            { backgroundColor: isDark ? 'rgba(139,92,246,0.14)' : 'rgba(139,92,246,0.07)' },
                          ]}
                        >
                          <Text style={{ color: colors.text, fontSize: fs(15.5), lineHeight: fs(24) }}>
                            <Text style={{ fontWeight: '900', color: colors.purple }}>{formatMathText(kt.term)}: </Text>
                            {formatMathText(kt.definition)}
                          </Text>
                        </View>
                      ))}
                    </View>
                  )}

                  {/* Main Lesson Subtopics (clean textbook flow with Colored Formula & Calculation Boxes) */}
                  {visibleSections.map((sec, sIdx) => (
                      <View
                        key={sIdx}
                        style={[
                          styles.card,
                          {
                            backgroundColor: colors.surface,
                            borderColor: colors.border,
                            gap: 9,
                          },
                        ]}
                      >
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                          <View
                            style={{
                              width: 24,
                              height: 24,
                              borderRadius: 12,
                              backgroundColor: colors.surfaceCoralSoft,
                              alignItems: 'center',
                              justifyContent: 'center',
                            }}
                          >
                            <Text style={{ fontSize: 12, fontWeight: '900', color: colors.coral }}>
                              {sIdx + 1}
                            </Text>
                          </View>
                          <Text style={{ flex: 1, color: colors.text, fontSize: fs(17.5), fontWeight: '900', lineHeight: fs(24) }}>
                            {sec.heading || `Key Concept ${sIdx + 1}`}
                          </Text>
                        </View>
                        {sec.lines.map((line, lIdx) => {
                          const isCalculation = /^calculation\s*:/i.test(line);
                          const isFormula =
                            !isCalculation &&
                            (/^formula\s*:/i.test(line) ||
                              (/=/.test(line) && line.length < 95 && /[+\-×÷²³⁴ⁿ√πθ/]/.test(line)));
                          const isBullet = /^[•\-]\s+/.test(line);
                          if (isCalculation) {
                            return (
                              <View
                                key={lIdx}
                                style={{
                                  backgroundColor: isDark ? 'rgba(245,158,11,0.16)' : '#FFFBEB',
                                  borderLeftWidth: 4,
                                  borderLeftColor: '#D97706',
                                  borderRadius: 12,
                                  paddingHorizontal: 12,
                                  paddingVertical: 10,
                                  gap: 4,
                                }}
                              >
                                <Text style={{ color: '#B45309', fontSize: 11, fontWeight: '900', letterSpacing: 0.4 }}>
                                  WORKED CALCULATION
                                </Text>
                                <MathTextWithMatrices
                                  text={line.replace(/^calculation\s*:\s*/i, '')}
                                  bracketColor={isDark ? '#FEF3C7' : '#78350F'}
                                  style={{ color: isDark ? '#FEF3C7' : '#78350F', fontSize: fs(15), fontWeight: '800', lineHeight: fs(23) }}
                                />
                              </View>
                            );
                          }
                          if (isFormula) {
                            return (
                              <View
                                key={lIdx}
                                style={{
                                  backgroundColor: isDark ? 'rgba(124,58,237,0.18)' : '#F5F3FF',
                                  borderLeftWidth: 4,
                                  borderLeftColor: colors.purple,
                                  borderRadius: 12,
                                  paddingHorizontal: 12,
                                  paddingVertical: 9,
                                  gap: 3,
                                }}
                              >
                                <Text style={{ color: colors.purple, fontSize: 10.5, fontWeight: '900', letterSpacing: 0.4 }}>
                                  KEY FORMULA / EQUATION
                                </Text>
                                <MathTextWithMatrices
                                  text={line.replace(/^formula\s*:\s*/i, '')}
                                  bracketColor={isDark ? '#EDE9FE' : '#4C1D95'}
                                  style={{ color: isDark ? '#EDE9FE' : '#4C1D95', fontSize: fs(15.5), fontWeight: '900', lineHeight: fs(23) }}
                                />
                              </View>
                            );
                          }
                          if (isBullet) {
                            return (
                              <View key={lIdx} style={{ flexDirection: 'row', gap: 7, paddingLeft: 4 }}>
                                <Text style={{ color: colors.coral, fontSize: fs(15.5), fontWeight: '900' }}>•</Text>
                                <View style={{ flex: 1 }}>
                                  <MathTextWithMatrices
                                    text={line.replace(/^[•\-]\s+/, '')}
                                    bracketColor={colors.text}
                                    style={{ color: colors.text, fontSize: fs(15.5), lineHeight: fs(24) }}
                                  />
                                </View>
                              </View>
                            );
                          }
                          return (
                            <MathTextWithMatrices
                              key={lIdx}
                              text={line}
                              bracketColor={colors.text}
                              style={{ color: colors.text, fontSize: fs(15.5), lineHeight: fs(25) }}
                            />
                          );
                        })}

                        {/* Independent On-Demand Generate Image Placeholder (never auto-generated!) */}
                        {sec.visualPlaceholder && (
                          <View style={{ marginTop: 6 }}>
                            <OnDemandImagePlaceholder
                              feature="notes"
                              sourceId={lesson.id}
                              spec={{
                                ...sec.visualPlaceholder,
                                subject: sec.visualPlaceholder.subject || subject.name,
                              }}
                            />
                          </View>
                        )}

                        {/* Interactive [Code] [Preview] Educational Sandbox (HTML / Python) */}
                        {sec.codePreview && (
                          <View style={{ marginTop: 6 }}>
                            <EducationalCodePreview spec={sec.codePreview} />
                          </View>
                        )}
                      </View>
                  ))}

                  {/* Interactive Canvas Diagrams / Graphs / Waves */}
                  {block.widgets && block.widgets.length > 0 && (
                    <View style={{ gap: 10 }}>
                      {block.widgets.map((w, wIdx) => (
                        <ChatVisualWidget key={`${bIdx}-w-${wIdx}`} widget={w} />
                      ))}
                    </View>
                  )}

                  {/* Line-by-Line Worked Example */}
                  {block.workedExample ? (
                    <View style={[styles.accentStrip, { borderLeftColor: colors.purple, backgroundColor: colors.surfacePurpleSoft, gap: 7 }]}>
                      <Text style={{ color: colors.purple, fontSize: fs(13), fontWeight: '900', letterSpacing: 0.4 }}>
                        STEP-BY-STEP WORKED EXAMPLE
                      </Text>
                      {formatMathText(String(block.workedExample))
                        .split(/\n+/)
                        .map((l) => l.trim())
                        .filter(Boolean)
                        .map((line, wIdx) => {
                          const matchLabel = line.match(/^(Problem|Given|Required|Formula|Substitution|Step\s*\d+|Answer|Result|Conclusion)\s*:(.*)$/i);
                          if (matchLabel) {
                            const isAns = /^(Answer|Result)/i.test(matchLabel[1]);
                            return (
                              <View
                                key={wIdx}
                                style={[
                                  { gap: 2 },
                                  isAns
                                    ? {
                                        backgroundColor: isDark ? 'rgba(22,163,74,0.25)' : '#DCFCE7',
                                        borderRadius: 10,
                                        paddingHorizontal: 10,
                                        paddingVertical: 7,
                                        marginTop: 2,
                                      }
                                    : undefined,
                                ]}
                              >
                                <Text style={{ fontWeight: '900', color: isAns ? colors.mintDark : colors.purple, fontSize: fs(14) }}>
                                  {matchLabel[1]}:
                                </Text>
                                <MathTextWithMatrices
                                  text={matchLabel[2].trim()}
                                  bracketColor={colors.text}
                                  style={{ color: colors.text, fontSize: fs(15), lineHeight: fs(23) }}
                                />
                              </View>
                            );
                          }
                          return (
                            <MathTextWithMatrices
                              key={wIdx}
                              text={line}
                              bracketColor={colors.text}
                              style={{ color: colors.text, fontSize: fs(15), lineHeight: fs(23) }}
                            />
                          );
                        })}
                    </View>
                  ) : null}

                  {/* Common Mistakes */}
                  {block.commonMistakes ? (
                    <View style={[styles.accentStrip, { borderLeftColor: colors.coral, backgroundColor: 'rgba(255,107,74,0.1)' }]}>
                      <Text style={{ color: colors.coral, fontSize: fs(13), fontWeight: '900', letterSpacing: 0.4 }}>
                        COMMON EXAM MISTAKES TO AVOID
                      </Text>
                      <Text style={{ color: colors.text, fontSize: fs(15), lineHeight: fs(23) }}>
                        {formatMathText(block.commonMistakes)}
                      </Text>
                    </View>
                  ) : null}

                  {/* Revision Summary */}
                  {block.summaryPoints && block.summaryPoints.length > 0 && (
                    <View style={{ gap: 6 }}>
                      <Text style={{ color: colors.text, fontSize: fs(17), fontWeight: '900' }}>
                        Revision Summary
                      </Text>
                      {block.summaryPoints.map((sp, idx) => (
                        <Text key={idx} style={{ color: colors.text, fontSize: fs(15.5), lineHeight: fs(24) }}>
                          ✓ {formatMathText(sp)}
                        </Text>
                      ))}
                    </View>
                  )}

                  {/* Practice Exercises with Separate Revealable Solutions */}
                  {block.exercises && block.exercises.length > 0 && (
                    <View style={{ gap: 10 }}>
                      <Text style={{ color: colors.text, fontSize: fs(17), fontWeight: '900' }}>
                        Practice Exercises
                      </Text>
                      {block.exercises.map((ex, eIdx) => {
                        const key = `${bIdx}-${eIdx}`;
                        const shown = Boolean(revealedSolutions[key]);
                        return (
                          <View
                            key={key}
                            style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}
                          >
                            <Text style={{ color: colors.text, fontSize: fs(15.5), fontWeight: '700', lineHeight: fs(23) }}>
                              {eIdx + 1}. {formatMathText(ex.question)}
                            </Text>
                            <AnimatedPressable
                              onPress={() => setRevealedSolutions((p) => ({ ...p, [key]: !p[key] }))}
                              style={[styles.revealBtn, { backgroundColor: colors.surfaceMint }]}
                            >
                              <Text style={{ color: colors.mintDark, fontSize: 12.5, fontWeight: '800' }}>
                                {shown ? 'Hide Solution' : 'Show Solution'}
                              </Text>
                            </AnimatedPressable>
                            {shown && (
                              <Text style={{ color: colors.text, fontSize: fs(15), lineHeight: fs(23) }}>
                                {formatMathText(ex.solution)}
                              </Text>
                            )}
                          </View>
                        );
                      })}
                    </View>
                  )}

                  {block.examTip ? (
                    <View style={[styles.accentStrip, { borderLeftColor: colors.mintDark, backgroundColor: colors.surfaceMint }]}>
                      <Text style={{ color: colors.mintDark, fontSize: fs(14.5), fontWeight: '800', lineHeight: fs(22) }}>
                        Examiner Tip: {formatMathText(block.examTip)}
                      </Text>
                    </View>
                  ) : null}
                </View>
                );
              })}

              {/* Continue Notes (Generate Next Part — No Repeats) */}
              <AnimatedPressable
                onPress={() => handleGenerateNotes(aiNoteBlocks.length === 0 ? 'initial' : 'continue')}
                style={[styles.aiBtn, { backgroundColor: colors.purple }]}
              >
                {loadingNotes ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <>
                    <Ionicons name="sparkles" size={16} color="#FFFFFF" />
                    <Text style={styles.ctaText}>
                      {aiNoteBlocks.length === 0
                        ? 'Generate Classroom Lesson Notes'
                        : 'Continue — Generate Next Part (No Repeats)'}
                    </Text>
                  </>
                )}
              </AnimatedPressable>

              {/* Smooth flow: Notes -> Exercises -> Flashcards */}
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <AnimatedPressable
                  onPress={() => setActiveTab('exercise')}
                  style={[styles.deckBtn, { backgroundColor: colors.surface, borderColor: colors.coral }]}
                >
                  <Text style={{ color: colors.coral, fontSize: 13, fontWeight: '800' }}>
                    Written Exercise
                  </Text>
                </AnimatedPressable>
                <AnimatedPressable
                  onPress={() => setActiveTab('flashcards')}
                  style={[styles.deckBtn, { backgroundColor: colors.surface, borderColor: colors.mintDark }]}
                >
                  <Text style={{ color: colors.mintDark, fontSize: 13, fontWeight: '800' }}>
                    🃏 Study Flashcards
                  </Text>
                </AnimatedPressable>
              </View>

              <AnimatedPressable
                onPress={async () => {
                  const headings: string[] = [];
                  const definitions: { term: string; definition: string }[] = [];
                  const formulas: string[] = [];
                  const workedExamples: string[] = [];
                  const keyPoints: string[] = [...(lesson.keyPoints ?? [])];
                  const bodyParts: string[] = [lesson.summary || ''];

                  aiNoteBlocks.forEach((b) => {
                    if (b.introduction) bodyParts.push(b.introduction);
                    (b.keyTerms ?? []).forEach((k) => definitions.push({ term: k.term, definition: k.definition }));
                    (b.sections ?? []).forEach((sec) => {
                      if (sec.heading) headings.push(sec.heading);
                      if (sec.body) bodyParts.push(`${sec.heading}: ${sec.body}`);
                      const matches = (sec.body || '').match(/[A-Za-z][A-Za-z0-9_]*\s*=\s*[^\n.;]{2,48}/g);
                      if (matches) matches.forEach((m) => formulas.push(m.trim()));
                    });
                    if (b.workedExample) {
                      const ex = b.workedExample as unknown as
                        | string
                        | { question?: string; problem?: string; solution?: string; steps?: string[] };
                      if (typeof ex === 'string') workedExamples.push(ex);
                      else if (ex.question || ex.problem || ex.solution) {
                        const stepsStr = Array.isArray(ex.steps) ? ex.steps.join(' ; ') : '';
                        workedExamples.push(
                          `${ex.question ?? ex.problem ?? ''} → ${stepsStr || ex.solution || ''}`.trim()
                        );
                      }
                    }
                    (b.summaryPoints ?? []).forEach((sp) => keyPoints.push(sp));
                  });

                  const topicTitle = topic.title === lesson.title ? lesson.title : `${topic.title}: ${lesson.title}`;
                  const fullText = bodyParts.filter(Boolean).join('\n\n').slice(0, 5000);
                  await setActiveMollyNoteContext({
                    id: lesson.id,
                    subject: subject.name,
                    topic: topicTitle,
                    noteTitle: lesson.title,
                    level: subject.level,
                    fullText,
                    headings,
                    definitions,
                    formulas: Array.from(new Set(formulas)).slice(0, 12),
                    workedExamples,
                    keyPoints: Array.from(new Set(keyPoints)).slice(0, 12),
                    updatedAt: Date.now(),
                  });

                  router.push({
                    pathname: '/tools/live-teacher',
                    params: {
                      topic: topicTitle,
                      subject: subject.name,
                      level: subject.level,
                      fromNotes: '1',
                      autoStart: '1',
                    },
                  });
                }}
                style={[styles.aiBtn, { backgroundColor: colors.coral }]}
              >
                <Ionicons name="easel-outline" size={18} color="#FFFFFF" />
                <Text style={styles.ctaText}>Send to AI Live Teacher (Teach From Notes)</Text>
              </AnimatedPressable>

              <AnimatedPressable
                onPress={async () => {
                  const headings: string[] = [];
                  const definitions: { term: string; definition: string }[] = [];
                  const formulas: string[] = [];
                  const workedExamples: string[] = [];
                  const keyPoints: string[] = [...(lesson.keyPoints ?? [])];
                  const bodyParts: string[] = [lesson.summary || ''];

                  aiNoteBlocks.forEach((b) => {
                    if (b.introduction) bodyParts.push(b.introduction);
                    (b.keyTerms ?? []).forEach((k) => definitions.push({ term: k.term, definition: k.definition }));
                    (b.sections ?? []).forEach((sec) => {
                      if (sec.heading) headings.push(sec.heading);
                      if (sec.body) bodyParts.push(`${sec.heading}: ${sec.body}`);
                      const matches = (sec.body || '').match(/[A-Za-z][A-Za-z0-9_]*\s*=\s*[^\n.;]{2,48}/g);
                      if (matches) matches.forEach((m) => formulas.push(m.trim()));
                    });
                    if (b.workedExample) {
                      const ex = b.workedExample as unknown as
                        | string
                        | { question?: string; problem?: string; solution?: string; steps?: string[] };
                      if (typeof ex === 'string') workedExamples.push(ex);
                      else if (ex.question || ex.problem || ex.solution) {
                        const stepsStr = Array.isArray(ex.steps) ? ex.steps.join(' ; ') : '';
                        workedExamples.push(
                          `${ex.question ?? ex.problem ?? ''} → ${stepsStr || ex.solution || ''}`.trim()
                        );
                      }
                    }
                    (b.summaryPoints ?? []).forEach((sp) => keyPoints.push(sp));
                  });

                  const topicTitle = topic.title === lesson.title ? lesson.title : `${topic.title}: ${lesson.title}`;
                  await setActiveMollyNoteContext({
                    id: lesson.id,
                    subject: subject.name,
                    topic: topicTitle,
                    noteTitle: lesson.title,
                    level: subject.level,
                    fullText: bodyParts.filter(Boolean).join('\n\n').slice(0, 5000),
                    headings,
                    definitions,
                    formulas: Array.from(new Set(formulas)).slice(0, 12),
                    workedExamples,
                    keyPoints: Array.from(new Set(keyPoints)).slice(0, 12),
                    updatedAt: Date.now(),
                  });

                  router.push({
                    pathname: '/tools/ask-molly',
                    params: {
                      subject: subject.name,
                      fromNotes: '1',
                      initialQuestion: `Teach me from my "${lesson.title}" notes (${subject.level} ${subject.name}), covering the key concepts and every worked example step by step.`,
                    },
                  });
                }}
                style={[styles.secondaryBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
              >
                <Ionicons name="chatbubble-ellipses-outline" size={18} color={colors.coral} />
                <Text style={{ color: colors.text, fontWeight: '800', fontSize: 14 }}>
                  Send to {companion.name} Chat (Teach From Notes)
                </Text>
              </AnimatedPressable>
            </View>
          )}

          {activeTab === 'flashcards' && (
            <View style={{ gap: 12 }}>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                {([10, 20] as const).map((cnt) => (
                  <AnimatedPressable
                    key={cnt}
                    onPress={() => handleGenerateFlashcards(cnt)}
                    style={[
                      styles.deckBtn,
                      { backgroundColor: colors.surfacePurpleSoft, borderColor: colors.purple },
                    ]}
                  >
                    {loadingCards ? (
                      <ActivityIndicator size="small" color={colors.purple} />
                    ) : (
                      <Text style={{ color: colors.purple, fontSize: 12.5, fontWeight: '800' }}>
                        Generate {cnt} AI Cards
                      </Text>
                    )}
                  </AnimatedPressable>
                ))}
              </View>

              {currentCard && (
                <>
                  <Text style={{ color: colors.textSecondary, fontSize: 13, fontWeight: '700' }}>
                    Card {cardIndex + 1} of {flashcards.length} · Mastered {masteredCards.length}/{flashcards.length}
                  </Text>
                  <AnimatedPressable
                    onPress={() => setFlipped((f) => !f)}
                    style={[
                      styles.flashcard,
                      {
                        backgroundColor: flipped ? colors.surfaceMint : colors.surface,
                        borderColor: flipped ? colors.mintDark : colors.border,
                      },
                    ]}
                  >
                    <Text style={{ color: flipped ? colors.mintDark : colors.purple, fontSize: 11.5, fontWeight: '800' }}>
                      {flipped ? 'ANSWER — TAP TO FLIP' : 'QUESTION — TAP TO REVEAL'}
                    </Text>
                    <Text style={[styles.flashcardText, { color: colors.text }]}>
                      {flipped ? currentCard.back : currentCard.front}
                    </Text>
                  </AnimatedPressable>

                  <View style={styles.cardControls}>
                    <AnimatedPressable
                      onPress={() => {
                        setFlipped(false);
                        setCardIndex((i) => Math.max(0, i - 1));
                      }}
                      style={[styles.ctrlBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
                    >
                      <Text style={{ color: colors.text, fontWeight: '800', fontSize: 13 }}>← Prev</Text>
                    </AnimatedPressable>
                    <AnimatedPressable
                      onPress={() => {
                        if (!masteredCards.includes(cardIndex)) {
                          setMasteredCards((prev) => [...prev, cardIndex]);
                        }
                        setFlipped(false);
                        setCardIndex((i) => (i + 1) % flashcards.length);
                      }}
                      style={[styles.ctrlBtn, { backgroundColor: colors.mintDark, borderColor: colors.mintDark }]}
                    >
                      <Text style={{ color: '#FFFFFF', fontWeight: '800', fontSize: 13 }}>Got It ✓</Text>
                    </AnimatedPressable>
                    <AnimatedPressable
                      onPress={() => {
                        setFlipped(false);
                        setCardIndex((i) => (i + 1) % flashcards.length);
                      }}
                      style={[styles.ctrlBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
                    >
                      <Text style={{ color: colors.text, fontWeight: '800', fontSize: 13 }}>Next →</Text>
                    </AnimatedPressable>
                  </View>
                </>
              )}
            </View>
          )}

          {activeTab === 'exercise' && (
            <>
              {lesson.practiceQuestion && (
                <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                  <Text style={[styles.cardTitle, { color: colors.text }]}>Quick Check (Free MCQ)</Text>
                  <Text style={{ color: colors.textSecondary, fontSize: 14.5 }}>
                    {lesson.practiceQuestion.prompt}
                  </Text>
                  <View style={{ gap: 8, marginTop: 6 }}>
                    {lesson.practiceQuestion.options.map((opt, idx) => {
                      const picked = selectedOption === idx;
                      const isRight = idx === lesson.practiceQuestion!.correctIndex;
                      const bg =
                        selectedOption === null
                          ? colors.surfaceMuted
                          : isRight
                            ? colors.surfaceMint
                            : picked
                              ? '#FFE4E6'
                              : colors.surfaceMuted;
                      return (
                        <AnimatedPressable
                          key={opt}
                          onPress={() => setSelectedOption(idx)}
                          style={[styles.optBtn, { backgroundColor: bg }]}
                        >
                          <Text style={{ color: colors.text, fontSize: 14, fontWeight: '700' }}>{opt}</Text>
                        </AnimatedPressable>
                      );
                    })}
                  </View>
                  {selectedOption !== null && (
                    <Text style={{ color: colors.mintDark, fontSize: 13, fontWeight: '700', marginTop: 4 }}>
                      {lesson.practiceQuestion.explanation}
                    </Text>
                  )}
                </View>
              )}

              <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <Text style={[styles.cardTitle, { color: colors.text }]}>
                  Written Exercise (AI Examiner Grading)
                </Text>
                <Text style={{ color: colors.textSecondary, fontSize: 14 }}>
                  Explain "{lesson.title}" in your own words or work through an exam example below:
                </Text>
                <TextInput
                  value={exerciseAnswer}
                  onChangeText={setExerciseAnswer}
                  placeholder="Write your explanation or worked solution..."
                  placeholderTextColor={colors.textMuted}
                  multiline
                  style={[
                    styles.textArea,
                    { color: colors.text, borderColor: colors.border, backgroundColor: colors.surfaceMuted },
                  ]}
                />
                <AnimatedPressable
                  onPress={handleSubmitExercise}
                  style={[styles.aiBtn, { backgroundColor: colors.coral }]}
                >
                  {gradingEssay ? (
                    <ActivityIndicator color="#FFFFFF" />
                  ) : (
                    <Text style={styles.ctaText}>Grade My Written Answer with AI</Text>
                  )}
                </AnimatedPressable>

                {essayGrade && (
                  <View style={[styles.gradeBox, { backgroundColor: colors.surfaceMint, borderColor: colors.mintDark }]}>
                    <Text style={{ color: colors.mintDark, fontSize: 17, fontWeight: '900' }}>
                      Score: {essayGrade.score}%
                    </Text>
                    <Text style={{ color: colors.text, fontSize: 14, lineHeight: 21 }}>
                      <Text style={{ fontWeight: '800' }}>Strengths:</Text> {essayGrade.strengths}
                    </Text>
                    <Text style={{ color: colors.text, fontSize: 14, lineHeight: 21 }}>
                      <Text style={{ fontWeight: '800' }}>To Improve:</Text> {essayGrade.missing}
                    </Text>
                    <Text style={{ color: colors.textSecondary, fontSize: 13.5, lineHeight: 20 }}>
                      <Text style={{ fontWeight: '800' }}>Model Answer:</Text> {essayGrade.modelAnswer}
                    </Text>
                  </View>
                )}
              </View>
            </>
          )}

          <View
            style={[
              styles.completeBtn,
              {
                backgroundColor: isCompleted ? colors.surfaceMint : colors.surface,
                borderWidth: 1,
                borderColor: isCompleted ? colors.mintDark : colors.border,
              },
            ]}
          >
            <Ionicons
              name={isCompleted ? 'checkmark-done' : 'time-outline'}
              size={18}
              color={isCompleted ? colors.mintDark : colors.brandGreen}
            />
            <Text style={[styles.ctaText, { color: isCompleted ? colors.mintDark : colors.text }]}>
              {isCompleted
                ? 'Reading Milestone Earned (+50 XP)'
                : 'Read for 20 min to earn +50 XP automatically'}
            </Text>
          </View>
        </ScrollView>
      </SafeAreaView>
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  topControls: { paddingHorizontal: 18, paddingBottom: 8, gap: 8 },
  tabRow: { flexDirection: 'row', gap: 8 },
  tabPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 9,
    borderRadius: 999,
    borderWidth: 1,
  },
  tabText: { fontSize: 12.5, fontWeight: '800' },
  fontBar: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  fontBtn: { paddingHorizontal: 11, paddingVertical: 5, borderRadius: 999, borderWidth: 1 },
  scroll: { paddingHorizontal: 18, paddingBottom: 46, gap: 14 },
  tagRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  pill: { paddingHorizontal: 11, paddingVertical: 4, borderRadius: 999 },
  pillText: { fontSize: 12, fontWeight: '800' },
  title: { fontWeight: '900', letterSpacing: -0.3 },
  loadingBanner: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14 },
  partDivider: { borderTopWidth: 1, paddingTop: 14 },
  accentStrip: { borderLeftWidth: 4, borderRadius: 12, padding: 14, gap: 6 },
  termRow: { borderRadius: 12, padding: 12 },
  card: { borderRadius: 18, borderWidth: 1, padding: 15, gap: 10 },
  cardTitle: { fontSize: 16, fontWeight: '800' },
  revealBtn: { alignSelf: 'flex-start', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999 },
  aiBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 999,
  },
  secondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
    borderRadius: 999,
    borderWidth: 1,
  },
  deckBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flashcard: {
    minHeight: 200,
    borderRadius: 24,
    borderWidth: 1.5,
    padding: 22,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 12,
  },
  flashcardText: { fontSize: 17.5, fontWeight: '800', textAlign: 'center', lineHeight: 25 },
  cardControls: { flexDirection: 'row', gap: 8 },
  ctrlBtn: { flex: 1, paddingVertical: 11, borderRadius: 999, borderWidth: 1, alignItems: 'center' },
  optBtn: { paddingHorizontal: 13, paddingVertical: 11, borderRadius: 12 },
  textArea: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 12,
    minHeight: 96,
    textAlignVertical: 'top',
    fontSize: 15,
  },
  gradeBox: { borderRadius: 16, borderWidth: 1, padding: 13, gap: 6 },
  completeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 999,
  },
  ctaText: { color: '#FFFFFF', fontSize: 14.5, fontWeight: '800' },
});
