import React, { useEffect, useRef, useState } from 'react';
import {
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import Svg, { Circle, Line, Path, Polygon, Text as SvgText } from 'react-native-svg';
import { AppBackground } from '@/components/AppBackground';
import { BrandHeader } from '@/components/BrandHeader';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import { CompanionAvatar } from '@/components/CompanionAvatar';
import { StudentAvatar } from '@/components/StudentAvatar';
import { useTheme } from '@/theme/ThemeContext';
import { useApp } from '@/store/AppContext';
import { computeMessageCoinCost, requireCoins } from '@/lib/coinGuard';
import { CoinCostHint } from '@/components/ui/CoinIndicators';
import { askMollyAI, MollyChatReply } from '@/lib/aiGateway';
import { formatMathText } from '@/lib/formatMathText';
import { RichText } from '@/components/RichText';
import { getCompanionById } from '@/constants/assets';
import { ChatVisualWidget, ChatWidgetSpec } from '@/components/chat/ChatVisualWidget';
import { buildPersonalityPromptContext } from '@/services/teaching/TeacherPersonalityConfig';
import { startVoiceInput } from '@/services/voice/NativeVoiceInput';
import {
  CLARIFICATION_ACTIONS,
  ClarificationAction,
  EXPLANATION_LEVEL_META,
  ExplanationLevel,
} from '@/services/teaching/AdaptiveTeachingEngine';
import {
  buildNotePromptBlock,
  loadActiveMollyNoteContext,
  setActiveMollyNoteContext,
  SharedNoteSourceContext,
} from '@/services/teaching/SharedNotesContext';

const QUICK_SUBJECTS = [
  'Mathematics',
  'Physics',
  'Chemistry',
  'Biology',
  'Geography',
  'History',
  'Economics',
  'Computer Science',
  'Literature',
];

interface RichStep {
  title: string;
  detail: string;
  calculation?: string;
  intermediateResult?: string;
}

interface ChatMsg {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  imageUri?: string;
  heading?: string;
  definition?: string;
  equation?: string;
  steps?: RichStep[];
  finalAnswer?: string;
  example?: string;
  tip?: string;
  widgets?: ChatWidgetSpec[];
  timestamp: string;
}

function nowTime(): string {
  return new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

function coerceDisplayText(val: unknown): string | undefined {
  if (!val) return undefined;
  if (typeof val === 'string') return val.trim() || undefined;
  if (typeof val === 'object') {
    const obj = val as Record<string, unknown>;
    if (typeof obj.text === 'string' && obj.text.trim()) return obj.text.trim();
    if (obj.value !== undefined) {
      return `${String(obj.value)}${obj.unit ? ` ${String(obj.unit)}` : ''}`.trim();
    }
  }
  return String(val);
}

function buildRichMessage(
  _question: string,
  reply: MollyChatReply,
  firstName: string
): Omit<ChatMsg, 'id' | 'role' | 'timestamp'> {
  return {
    heading:
      reply.heading ??
      (reply.steps ? `Sure, ${firstName}! Let's break it down step by step.` : undefined),
    definition: coerceDisplayText(reply.definition),
    text: reply.text,
    equation: coerceDisplayText(reply.equation),
    steps: reply.steps?.map((st) => ({
      title: coerceDisplayText(st.title) ?? '',
      detail: coerceDisplayText(st.detail) ?? '',
      calculation: coerceDisplayText(st.calculation),
      intermediateResult: coerceDisplayText(st.intermediateResult),
    })),
    finalAnswer: coerceDisplayText(reply.finalAnswer),
    example: coerceDisplayText(reply.example),
    tip: coerceDisplayText(reply.tip),
    widgets: reply.widgets && reply.widgets.length > 0 ? reply.widgets : undefined,
  };
}

export default function AskMollyScreen() {
  const { initialQuestion, prompt, conversationId, subject: paramSubject, fromNotes } =
    useLocalSearchParams<{
      initialQuestion?: string;
      prompt?: string;
      conversationId?: string;
      subject?: string;
      fromNotes?: string;
    }>();
  const seedPrompt = initialQuestion ?? prompt;
  const { colors, isDark } = useTheme();
  const { profile, teacherConfig, conversations, saveConversation, learningMemory, consumeCredits, logStudyActivity } = useApp();
  const router = useRouter();
  const companion = getCompanionById(profile.companionId);
  const firstName = profile.displayName.split(' ')[0];

  const makeWelcomeMsg = (): ChatMsg => ({
    id: 'welcome',
    role: 'assistant',
    heading: `Hi ${firstName}! I'm ${companion.name}.`,
    text: 'Choose your Subject and Explanation Level (Easy, Medium, or Advanced) above, or ask me any question — I will explain every step clearly and adapt to how you learn best.',
    timestamp: nowTime(),
  });

  const [activeConvId, setActiveConvId] = useState<string>(() => conversationId ?? `chat-${Date.now()}`);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [messages, setMessages] = useState<ChatMsg[]>([makeWelcomeMsg()]);
  const [explanationLevel, setExplanationLevel] = useState<ExplanationLevel>('medium');
  const [selectedSubject, setSelectedSubject] = useState<string>(paramSubject ?? '');
  const [showSubjectPicker, setShowSubjectPicker] = useState(false);
  const [showAttachPanel, setShowAttachPanel] = useState(false);
  const [activeNoteCtx, setActiveNoteCtx] = useState<SharedNoteSourceContext | null>(null);
  const restoredRef = useRef<string | null>(null);
  const activeVisualStateRef = useRef<string | null>(null);

  // Load shared note context when opened via "Send to Molly Chat" from Notes
  useEffect(() => {
    let mounted = true;
    loadActiveMollyNoteContext().then((ctx) => {
      if (!mounted || !ctx) return;
      if (fromNotes === '1' || Date.now() - ctx.updatedAt < 1000 * 60 * 45) {
        setActiveNoteCtx(ctx);
        if (!paramSubject && ctx.subject) {
          setSelectedSubject(ctx.subject);
        }
      }
    });
    return () => {
      mounted = false;
    };
  }, [fromNotes, paramSubject]);

  // Auto-resume either the selected conversationId from History OR the most recent Ask Molly chat!
  useEffect(() => {
    const mollyChats = conversations.filter((c) => c.tool === 'ask-molly' && c.messages.length > 0);
    const target = conversationId
      ? mollyChats.find((c) => c.id === conversationId)
      : !seedPrompt
        ? mollyChats[0]
        : undefined;

    if (target && restoredRef.current !== target.id) {
      restoredRef.current = target.id;
      setActiveConvId(target.id);
      setMessages(
        target.messages.map((m) => ({
          id: m.id,
          role: m.role,
          text: m.text,
          heading: m.heading,
          equation: m.equation,
          steps: m.steps,
          example: m.example,
          tip: m.tip,
          widgets: m.widgets as ChatWidgetSpec[] | undefined,
          timestamp: m.createdAt,
        }))
      );
    }
  }, [conversationId, conversations, seedPrompt]);

  const handleNewChat = () => {
    const freshId = `chat-${Date.now()}`;
    restoredRef.current = freshId;
    setActiveConvId(freshId);
    setMessages([makeWelcomeMsg()]);
    setInput('');
  };

  const [attachedImage, setAttachedImage] = useState<{ uri: string; dataUrl?: string } | null>(null);
  const [attachedFile, setAttachedFile] = useState<{ name: string; content: string } | null>(null);
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);

  const uriToDataUrl = async (uri: string): Promise<string | undefined> => {
    try {
      const resp = await fetch(uri);
      const blob = await resp.blob();
      return await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(String(reader.result || ''));
        reader.onerror = reject;
        reader.readAsDataURL(blob);
      });
    } catch {
      return undefined;
    }
  };

  const handleAttachImage = async () => {
    try {
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        base64: true,
        quality: 0.65,
      });
      if (!res.canceled && res.assets[0]) {
        const asset = res.assets[0];
        const mime = asset.mimeType || 'image/jpeg';
        let dataUrl = asset.base64 ? `data:${mime};base64,${asset.base64}` : undefined;
        if (!dataUrl && asset.uri.startsWith('data:image/')) {
          dataUrl = asset.uri;
        }
        if (!dataUrl) {
          dataUrl = await uriToDataUrl(asset.uri);
        }
        setAttachedImage({ uri: asset.uri, dataUrl });
      }
    } catch {
      Alert.alert('Upload Image', 'Could not open your photo library on this device.');
    }
  };

  const handleAttachFile = async () => {
    try {
      const res = await DocumentPicker.getDocumentAsync({
        type: ['application/pdf', 'text/plain', 'text/*', 'image/*'],
        copyToCacheDirectory: true,
      });
      if (!res.canceled && res.assets?.[0]) {
        const asset = res.assets[0];
        if ((asset.mimeType || '').startsWith('image/')) {
          const dataUrl = await uriToDataUrl(asset.uri);
          setAttachedImage({ uri: asset.uri, dataUrl });
          return;
        }
        let extracted = '';
        try {
          const rawText = await fetch(asset.uri).then((r) => r.text());
          extracted = rawText
            .replace(/[^\x20-\x7E\n\r\t]/g, ' ')
            .replace(/\s{2,}/g, ' ')
            .trim()
            .slice(0, 3200);
        } catch {
          extracted = '';
        }
        setAttachedFile({
          name: asset.name,
          content: extracted || `[Uploaded file: ${asset.name}]`,
        });
      }
    } catch {
      Alert.alert('Upload File', 'Could not open file picker on this device.');
    }
  };

  const sendMessage = async (
    textToSend: string,
    clarificationAction?: ClarificationAction
  ) => {
    const clean = textToSend.trim();
    const pendingImg = attachedImage;
    const pendingFile = attachedFile;
    if ((!clean && !pendingImg && !pendingFile) || loading) return;

    const promptToShow =
      clean ||
      (pendingFile
        ? `Analyze and explain this uploaded file: ${pendingFile.name}`
        : 'Explain what is in this image step by step');
    const msgCost = computeMessageCoinCost(promptToShow, Boolean(pendingImg));
    if (!requireCoins(consumeCredits, msgCost, `Chat with ${companion.name}: ${promptToShow.slice(0, 32)}`, 'ai-chat', router)) {
      return;
    }

    const questionForAI = pendingFile
      ? `${promptToShow}\n\n[Attached File: ${pendingFile.name}]\n${pendingFile.content}`
      : promptToShow;
    const userMsg: ChatMsg = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: pendingFile ? `${promptToShow}\n(File: ${pendingFile.name})` : promptToShow,
      imageUri: pendingImg?.uri,
      timestamp: nowTime(),
    };
    const nextList = [...messages, userMsg];
    setMessages(nextList);
    setInput('');
    setAttachedImage(null);
    setAttachedFile(null);
    setShowAttachPanel(false);
    setLoading(true);

    logStudyActivity(`Asked ${companion.name}: ${promptToShow.slice(0, 60)}`);
    const activeVis = activeVisualStateRef.current;
    const memContext = [
      learningMemory.shareContextWithAI
        ? `Education level: ${profile.educationLevel}.${
            learningMemory.weakTopics.length > 0
              ? ` Weak topics needing extra clarity: ${learningMemory.weakTopics.join(', ')}.`
              : ''
          }`
        : '',
      activeVis ? `[Current Visual State on student screen: ${activeVis}]` : '',
      teacherConfig ? buildPersonalityPromptContext(teacherConfig) : '',
    ]
      .filter(Boolean)
      .join('\n') || undefined;

    const historyPayload = messages
      .filter((m) => m.id !== 'welcome')
      .slice(-10)
      .map((m) => ({
        role: m.role,
        content: [m.heading, m.definition, m.text, m.equation, m.finalAnswer]
          .filter(Boolean)
          .join('\n'),
      }));

    const studentProfileCtx = `[Student Profile: Name=${profile.displayName}, Level=${profile.educationLevel}, Stream=${profile.academicStream || 'General'}, My Subjects=${(profile.selectedSubjects || []).join(', ') || 'General'}, SelectedSubject=${selectedSubject || 'Auto'}, ExplanationLevel=${explanationLevel}]`;
    const enrichedMemContext = [studentProfileCtx, memContext].filter(Boolean).join('\n');
    const sourceNotesBlock = activeNoteCtx ? buildNotePromptBlock(activeNoteCtx) : undefined;

    try {
      const res = await askMollyAI(
        questionForAI,
        selectedSubject || undefined,
        enrichedMemContext,
        historyPayload,
        companion.name,
        profile.educationLevel,
        pendingImg?.dataUrl,
        {
          explanationLevel,
          sourceNotes: sourceNotesBlock,
          clarificationAction,
          personalityContext: teacherConfig ? buildPersonalityPromptContext(teacherConfig) : undefined,
        }
      );
      const enriched = buildRichMessage(clean, res.data, firstName);
      const botMsg: ChatMsg = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        ...enriched,
        timestamp: nowTime(),
      };
      const finalMsgs = [...nextList, botMsg];
      setMessages(finalMsgs);

      const firstUserText = finalMsgs.find((m) => m.role === 'user')?.text ?? clean;
      saveConversation({
        id: activeConvId,
        title: firstUserText.slice(0, 44),
        tool: 'ask-molly',
        updatedAt: new Date().toLocaleDateString(),
        messages: finalMsgs.map((m) => ({
          id: m.id,
          role: m.role,
          text: m.text,
          heading: m.heading,
          equation: m.equation,
          steps: m.steps,
          example: m.example,
          tip: m.tip,
          widgets: m.widgets,
          createdAt: m.timestamp,
        })),
      });
    } catch {
      const fallbackMsg: ChatMsg = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        text: 'I hit a brief connection snag while preparing that answer. Please tap send again and I will explain it right away!',
        timestamp: nowTime(),
      };
      setMessages([...nextList, fallbackMsg]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (seedPrompt) {
      sendMessage(seedPrompt);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seedPrompt]);

  useEffect(() => {
    const t = setTimeout(() => {
      scrollRef.current?.scrollToEnd({ animated: true });
    }, 80);
    return () => clearTimeout(t);
  }, [messages.length, loading]);

  const handleVoiceInput = async () => {
    await startVoiceInput({
      lang: teacherConfig?.language || 'en-US',
      continuous: false,
      onStart: () => setIsListening(true),
      onResult: (spoken) => {
        setIsListening(false);
        sendMessage(spoken);
      },
      onEnd: () => setIsListening(false),
      onError: (msg) => {
        setIsListening(false);
        Alert.alert('Voice Input', msg);
      },
    });
  };

  const followUps = [
    { icon: 'book-outline' as const, color: '#16A34A', label: 'Give another example', prompt: 'Give me another simple worked example of what we are discussing' },
    { icon: 'stats-chart' as const, color: '#7C3AED', label: 'Draw a visual', prompt: 'Draw a helpful diagram or graph for what we are discussing' },
    { icon: 'disc-outline' as const, color: '#FF6B4A', label: 'Practice questions', prompt: 'Give me 3 practice questions to test my understanding' },
  ];

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <BrandHeader showBack title={`Chat with ${companion.name}`} />

        {/* Companion Status Card with + New Chat & History buttons */}
        <View style={styles.statusWrap}>
          <View
            style={[
              styles.statusCard,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <View style={styles.statusLeft}>
              <View style={[styles.statusAvatarRing, { backgroundColor: colors.surfaceMint }]}>
                <CompanionAvatar companionId={profile.companionId} size={42} />
              </View>
              <View>
                <Text style={[styles.statusName, { color: colors.text }]}>{companion.name}</Text>
                <View style={styles.onlineRow}>
                  <View style={[styles.onlineDot, { backgroundColor: colors.brandGreen }]} />
                  <Text style={[styles.onlineSub, { color: colors.textSecondary }]}>
                    Online · 1-on-1 Tutor
                  </Text>
                </View>
              </View>
            </View>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <AnimatedPressable
                onPress={handleNewChat}
                style={[styles.statusActionBtn, { backgroundColor: colors.surfaceMint }]}
                accessibilityLabel="Start new chat"
              >
                <Ionicons name="add" size={21} color={colors.mintDark} />
              </AnimatedPressable>
              <AnimatedPressable
                onPress={() => router.push('/saved-resources' as never)}
                style={[styles.statusActionBtn, { backgroundColor: colors.surfaceMuted }]}
                accessibilityLabel="Chat history"
              >
                <Ionicons name="time-outline" size={19} color={colors.text} />
              </AnimatedPressable>
            </View>
          </View>

          {/* Compact Adaptive Controls Bar: Subject Picker + Easy | Medium | Advanced */}
          <View style={styles.adaptiveBarRow}>
            <AnimatedPressable
              onPress={() => setShowSubjectPicker((v) => !v)}
              style={[
                styles.subjectTogglePill,
                {
                  backgroundColor: selectedSubject
                    ? isDark
                      ? 'rgba(74,222,128,0.18)'
                      : '#E5F7E6'
                    : colors.surface,
                  borderColor: selectedSubject ? colors.brandGreen : colors.border,
                },
              ]}
            >
              <Ionicons
                name="school-outline"
                size={13}
                color={selectedSubject ? colors.brandGreen : colors.textSecondary}
              />
              <Text
                style={[
                  styles.subjectToggleText,
                  { color: selectedSubject ? colors.brandGreen : colors.text },
                ]}
                numberOfLines={1}
              >
                {selectedSubject || 'Subject: Auto'}
              </Text>
              <Ionicons
                name={showSubjectPicker ? 'chevron-up' : 'chevron-down'}
                size={12}
                color={colors.textMuted}
              />
            </AnimatedPressable>

            <View
              style={[
                styles.levelSegmentWrap,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              {(['easy', 'medium', 'advanced'] as ExplanationLevel[]).map((lvl) => {
                const active = explanationLevel === lvl;
                return (
                  <AnimatedPressable
                    key={lvl}
                    onPress={() => setExplanationLevel(lvl)}
                    style={[
                      styles.levelSegmentBtn,
                      active && { backgroundColor: colors.brandGreen },
                    ]}
                  >
                    <Text
                      style={[
                        styles.levelSegmentText,
                        { color: active ? '#FFFFFF' : colors.textSecondary },
                      ]}
                    >
                      {EXPLANATION_LEVEL_META[lvl].label}
                    </Text>
                  </AnimatedPressable>
                );
              })}
            </View>
          </View>

          {showSubjectPicker && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.subjectChipsRow}
            >
              <AnimatedPressable
                onPress={() => {
                  setSelectedSubject('');
                  setShowSubjectPicker(false);
                }}
                style={[
                  styles.subjectChip,
                  {
                    backgroundColor: !selectedSubject ? colors.brandGreen : colors.surface,
                    borderColor: !selectedSubject ? colors.brandGreen : colors.border,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.subjectChipText,
                    { color: !selectedSubject ? '#FFFFFF' : colors.text },
                  ]}
                >
                  Auto Detect
                </Text>
              </AnimatedPressable>
              {QUICK_SUBJECTS.map((subj) => {
                const active = selectedSubject === subj;
                return (
                  <AnimatedPressable
                    key={subj}
                    onPress={() => {
                      setSelectedSubject(subj);
                      setShowSubjectPicker(false);
                    }}
                    style={[
                      styles.subjectChip,
                      {
                        backgroundColor: active ? colors.brandGreen : colors.surface,
                        borderColor: active ? colors.brandGreen : colors.border,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.subjectChipText,
                        { color: active ? '#FFFFFF' : colors.text },
                      ]}
                    >
                      {subj}
                    </Text>
                  </AnimatedPressable>
                );
              })}
            </ScrollView>
          )}

          {activeNoteCtx && (
            <View
              style={[
                styles.noteSourceBanner,
                {
                  backgroundColor: isDark ? 'rgba(59,130,246,0.16)' : '#EFF6FF',
                  borderColor: isDark ? 'rgba(96,165,250,0.38)' : '#BFDBFE',
                },
              ]}
            >
              <Ionicons name="document-text-outline" size={14} color={isDark ? '#93C5FD' : '#1D4ED8'} />
              <Text
                style={[styles.noteSourceText, { color: isDark ? '#DBEAFE' : '#1E3A8A' }]}
                numberOfLines={1}
              >
                Teaching from notes: {activeNoteCtx.noteTitle}
              </Text>
              <AnimatedPressable
                onPress={() => {
                  setActiveNoteCtx(null);
                  setActiveMollyNoteContext(null);
                }}
                accessibilityLabel="Clear attached lesson notes"
              >
                <Ionicons name="close-circle" size={16} color={isDark ? '#93C5FD' : '#2563EB'} />
              </AnimatedPressable>
            </View>
          )}
        </View>

        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <ScrollView
            ref={scrollRef}
            contentContainerStyle={styles.chatScroll}
            showsVerticalScrollIndicator={false}
          >
            {messages.map((msg) => {
              const isUser = msg.role === 'user';
              if (isUser) {
                return (
                  <View key={msg.id} style={styles.userRow}>
                    <View
                      style={[
                        styles.userBubble,
                        { backgroundColor: isDark ? '#254434' : '#E3F6D6' },
                      ]}
                    >
                      {msg.imageUri && (
                        <Image
                          source={{ uri: msg.imageUri }}
                          style={{ width: 190, height: 130, borderRadius: 12, marginBottom: 4 }}
                          resizeMode="cover"
                        />
                      )}
                      <Text style={[styles.userText, { color: colors.text }]}>{msg.text}</Text>
                      <View style={styles.timeRowRight}>
                        <Text style={[styles.timeText, { color: colors.textMuted }]}>
                          {msg.timestamp}
                        </Text>
                        <Ionicons name="checkmark-done" size={14} color={colors.brandGreen} />
                      </View>
                    </View>
                    <View style={[styles.userAvatar, { backgroundColor: profile.avatarBg }]}>
                      <StudentAvatar avatarId={profile.avatarEmoji} bgColor={profile.avatarBg} size={32} />
                    </View>
                  </View>
                );
              }

              return (
                <View key={msg.id} style={styles.botRow}>
                  <View style={styles.botHeaderRow}>
                    <CompanionAvatar companionId={profile.companionId} size={28} />
                    <Text style={[styles.botNameLabel, { color: colors.text }]}>{companion.name}</Text>
                    <Text style={[styles.botTime, { color: colors.textMuted }]}>{msg.timestamp}</Text>
                  </View>
                  <View style={styles.botCard}>
                    {msg.heading && (
                      <Text style={[styles.botHeading, { color: colors.text }]}>{formatMathText(msg.heading)}</Text>
                    )}

                    {msg.definition && (
                      <View
                        style={[
                          styles.definitionBox,
                          {
                            backgroundColor: isDark ? 'rgba(56,189,248,0.13)' : '#F0F9FF',
                            borderColor: isDark ? 'rgba(56,189,248,0.32)' : '#BAE6FD',
                          },
                        ]}
                      >
                        <View style={styles.blockTagRow}>
                          <Ionicons name="book-outline" size={14} color={isDark ? '#7DD3FC' : '#0369A1'} />
                          <Text style={[styles.blockTagText, { color: isDark ? '#7DD3FC' : '#0369A1' }]}>
                            KEY DEFINITION
                          </Text>
                        </View>
                        <RichText text={msg.definition} style={styles.definitionText} color={colors.text} />
                      </View>
                    )}

                    <RichText text={msg.text} style={styles.botBody} color={colors.text} />

                    {msg.equation && (
                      <AnimatedPressable
                        onPress={() =>
                          sendMessage(
                            `Explain this formula symbol by symbol and why it works: ${msg.equation}`,
                            'why'
                          )
                        }
                        style={[
                          styles.formulaPill,
                          {
                            backgroundColor: isDark ? 'rgba(139,92,246,0.22)' : '#F1EBFE',
                            borderColor: isDark ? 'rgba(167,139,250,0.36)' : '#DDD6FE',
                          },
                        ]}
                      >
                        <Text style={[styles.formulaLabel, { color: isDark ? '#C4B5FD' : '#6D28D9' }]}>
                          FORMULA · TAP TO EXPLAIN SYMBOLS
                        </Text>
                        <Text style={[styles.formulaText, { color: isDark ? '#EDE9FE' : '#2E1065' }]}>
                          {formatMathText(msg.equation)}
                        </Text>
                      </AnimatedPressable>
                    )}

                    {msg.steps && (
                      <View style={styles.stepsBlock}>
                        <Text style={[styles.guideLabel, { color: colors.textSecondary }]}>
                          Step-by-step explanation (tap any step to clarify):
                        </Text>
                        {msg.steps.map((st, idx) => (
                          <AnimatedPressable
                            key={idx}
                            onPress={() =>
                              sendMessage(
                                `Explain Step ${idx + 1} ("${st.title}") much more easily and show where every number or idea comes from.`,
                                'easier'
                              )
                            }
                            style={[
                              styles.stepCard,
                              {
                                backgroundColor: isDark ? 'rgba(255,255,255,0.03)' : '#FFFFFF',
                                borderColor: colors.border,
                              },
                            ]}
                          >
                            <View style={styles.stepItem}>
                              <View
                                style={[
                                  styles.stepNumCircle,
                                  { backgroundColor: isDark ? 'rgba(74,222,128,0.2)' : '#DFF5D8' },
                                ]}
                              >
                                <Text style={[styles.stepNumText, { color: colors.brandGreen }]}>
                                  {idx + 1}
                                </Text>
                              </View>
                              <View style={{ flex: 1, gap: 4 }}>
                                <Text style={[styles.stepTitle, { color: colors.text }]}>
                                  {formatMathText(st.title)}
                                </Text>
                                <RichText
                                  text={st.detail}
                                  style={styles.stepDetail}
                                  color={colors.textSecondary}
                                />
                                {st.calculation ? (
                                  <View
                                    style={[
                                      styles.stepCalcBox,
                                      {
                                        backgroundColor: isDark
                                          ? 'rgba(15,23,42,0.55)'
                                          : '#F8FAFC',
                                        borderColor: isDark ? '#334155' : '#E2E8F0',
                                      },
                                    ]}
                                  >
                                    <Text style={[styles.stepCalcText, { color: colors.text }]}>
                                      {formatMathText(st.calculation)}
                                    </Text>
                                  </View>
                                ) : null}
                                {st.intermediateResult ? (
                                  <View
                                    style={[
                                      styles.intermediatePill,
                                      {
                                        backgroundColor: isDark
                                          ? 'rgba(74,222,128,0.14)'
                                          : '#ECFDF3',
                                      },
                                    ]}
                                  >
                                    <Ionicons
                                      name="arrow-forward-circle-outline"
                                      size={14}
                                      color={colors.brandGreen}
                                    />
                                    <Text
                                      style={[
                                        styles.intermediateText,
                                        { color: isDark ? '#86EFAC' : '#166534' },
                                      ]}
                                    >
                                      {formatMathText(st.intermediateResult)}
                                    </Text>
                                  </View>
                                ) : null}
                              </View>
                            </View>
                          </AnimatedPressable>
                        ))}
                      </View>
                    )}

                    {msg.finalAnswer && (
                      <View
                        style={[
                          styles.finalAnswerBox,
                          {
                            backgroundColor: isDark ? 'rgba(34,197,94,0.16)' : '#ECFDF3',
                            borderColor: isDark ? 'rgba(74,222,128,0.45)' : '#86EFAC',
                          },
                        ]}
                      >
                        <View style={styles.blockTagRow}>
                          <Ionicons name="checkmark-circle" size={16} color={colors.brandGreen} />
                          <Text style={[styles.blockTagText, { color: colors.brandGreen }]}>
                            FINAL ANSWER
                          </Text>
                        </View>
                        <Text style={[styles.finalAnswerText, { color: colors.text }]}>
                          {formatMathText(msg.finalAnswer)}
                        </Text>
                      </View>
                    )}

                    {msg.widgets && msg.widgets.length > 0 && (
                      <View style={{ gap: 10 }}>
                        {msg.widgets.map((w, wIdx) => (
                          <ChatVisualWidget
                            key={`${msg.id}-w-${wIdx}`}
                            widget={w}
                            onStateChange={(ctx) => {
                              activeVisualStateRef.current = ctx;
                            }}
                          />
                        ))}
                      </View>
                    )}

                    {msg.example && (
                      <View
                        style={[
                          styles.exampleBox,
                          { backgroundColor: isDark ? 'rgba(139,92,246,0.16)' : '#F4EEFF' },
                        ]}
                      >
                        <Ionicons name="bulb" size={18} color="#F59E0B" />
                        <Text style={[styles.exampleText, { color: colors.text }]}>
                          <Text style={{ fontWeight: '800' }}>Worked Example: </Text>
                          {formatMathText(msg.example)}
                        </Text>
                      </View>
                    )}

                    {msg.tip && (
                      <View
                        style={[
                          styles.exampleBox,
                          { backgroundColor: isDark ? 'rgba(34,197,94,0.16)' : '#ECFDF3' },
                        ]}
                      >
                        <Ionicons name="sparkles" size={17} color={colors.brandGreen} />
                        <Text style={[styles.exampleText, { color: colors.text }]}>
                          <Text style={{ fontWeight: '800', color: colors.mintDark }}>Study Tip: </Text>
                          {formatMathText(msg.tip)}
                        </Text>
                      </View>
                    )}

                    {msg.id !== 'welcome' && !loading && (
                      <ScrollView
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        contentContainerStyle={styles.clarifyRow}
                      >
                        {CLARIFICATION_ACTIONS.slice(0, 5).map((act) => (
                          <AnimatedPressable
                            key={`${msg.id}-${act.id}`}
                            onPress={() => sendMessage(act.prompt, act.id)}
                            style={[
                              styles.clarifyChip,
                              {
                                backgroundColor: colors.surface,
                                borderColor: colors.border,
                              },
                            ]}
                          >
                            <Text style={[styles.clarifyChipText, { color: colors.textSecondary }]}>
                              {act.label}
                            </Text>
                          </AnimatedPressable>
                        ))}
                      </ScrollView>
                    )}
                  </View>
                </View>
              );
            })}

            {messages.length === 1 && !loading && (
              <View style={styles.starterWrap}>
                {[
                  'Describe waves with examples and a diagram',
                  'Can you explain quadratic equations?',
                  'Explain the Pythagorean theorem with a triangle',
                  'Explain Chemical Bonding',
                ].map((prompt) => (
                  <AnimatedPressable
                    key={prompt}
                    onPress={() => sendMessage(prompt)}
                    style={[
                      styles.starterChip,
                      { backgroundColor: colors.surface, borderColor: colors.border },
                    ]}
                  >
                    <Ionicons name="sparkles-outline" size={14} color={colors.coral} />
                    <Text style={[styles.starterText, { color: colors.text }]}>{prompt}</Text>
                  </AnimatedPressable>
                ))}
              </View>
            )}

            {loading && (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 }}>
                <CompanionAvatar companionId={profile.companionId} mood="thinking" size={42} />
                <Text style={[styles.typing, { color: colors.textMuted }]}>
                  {companion.name} is thinking...
                </Text>
              </View>
            )}
          </ScrollView>

          {/* Collapsible + Tools & Quick Actions Panel (keeps bottom bar clean & uncrowded) */}
          {showAttachPanel && (
            <View
              style={[
                styles.attachPanel,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <View style={styles.attachRow}>
                <AnimatedPressable
                  onPress={() => {
                    setShowAttachPanel(false);
                    void handleAttachImage();
                  }}
                  style={[styles.attachTile, { backgroundColor: colors.surfaceMint }]}
                >
                  <Ionicons name="image-outline" size={18} color={colors.mintDark} />
                  <Text style={[styles.attachTileText, { color: colors.mintDark }]}>Photo / Image</Text>
                </AnimatedPressable>
                <AnimatedPressable
                  onPress={() => {
                    setShowAttachPanel(false);
                    void handleAttachFile();
                  }}
                  style={[styles.attachTile, { backgroundColor: colors.surfacePurpleSoft }]}
                >
                  <Ionicons name="document-attach-outline" size={18} color={colors.purple} />
                  <Text style={[styles.attachTileText, { color: colors.purple }]}>PDF / File</Text>
                </AnimatedPressable>
              </View>
              <View style={styles.quickActionsWrap}>
                {followUps.map((f) => (
                  <AnimatedPressable
                    key={f.label}
                    onPress={() => {
                      setShowAttachPanel(false);
                      void sendMessage(f.prompt);
                    }}
                    style={[
                      styles.followUpPill,
                      { backgroundColor: colors.surfaceMuted, borderColor: colors.border },
                    ]}
                  >
                    <Ionicons name={f.icon} size={13} color={f.color} />
                    <Text style={[styles.followUpText, { color: colors.text }]}>{f.label}</Text>
                  </AnimatedPressable>
                ))}
              </View>
            </View>
          )}

          {/* Attached Image Preview Bar */}
          {attachedImage && (
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 10,
                marginHorizontal: 14,
                marginBottom: 6,
                padding: 8,
                borderRadius: 16,
                backgroundColor: colors.surface,
                borderWidth: 1,
                borderColor: colors.border,
              }}
            >
              <Image
                source={{ uri: attachedImage.uri }}
                style={{ width: 46, height: 46, borderRadius: 10 }}
                resizeMode="cover"
              />
              <View style={{ flex: 1 }}>
                <Text style={{ color: colors.text, fontSize: 13, fontWeight: '800' }}>
                  Image attached
                </Text>
                <Text style={{ color: colors.textMuted, fontSize: 11.5 }}>
                  Ask a question or tap send for {companion.name} to explain it
                </Text>
              </View>
              <AnimatedPressable
                onPress={() => setAttachedImage(null)}
                style={{ padding: 6 }}
                accessibilityLabel="Remove attached image"
              >
                <Ionicons name="close-circle" size={20} color={colors.coral} />
              </AnimatedPressable>
            </View>
          )}

          {/* Attached File Preview Bar */}
          {attachedFile && (
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 10,
                marginHorizontal: 14,
                marginBottom: 6,
                padding: 8,
                borderRadius: 16,
                backgroundColor: colors.surface,
                borderWidth: 1,
                borderColor: colors.border,
              }}
            >
              <View
                style={{
                  width: 38,
                  height: 38,
                  borderRadius: 10,
                  backgroundColor: colors.surfacePurpleSoft,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Ionicons name="document-text" size={20} color={colors.purple} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ color: colors.text, fontSize: 13, fontWeight: '800' }} numberOfLines={1}>
                  {attachedFile.name}
                </Text>
                <Text style={{ color: colors.textMuted, fontSize: 11.5 }}>
                  Tap send for {companion.name} to analyze this file
                </Text>
              </View>
              <AnimatedPressable
                onPress={() => setAttachedFile(null)}
                style={{ padding: 6 }}
                accessibilityLabel="Remove attached file"
              >
                <Ionicons name="close-circle" size={20} color={colors.coral} />
              </AnimatedPressable>
            </View>
          )}

          {/* Clean, Non-Overflowing Composer Bar: [+] [Input] [Mic] [Send] */}
          <View style={styles.composerOuter}>
            <View
              style={[
                styles.composerPill,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <AnimatedPressable
                onPress={() => setShowAttachPanel((v) => !v)}
                style={[
                  styles.circleToolBtn,
                  { backgroundColor: showAttachPanel ? colors.coral : colors.surfaceMint },
                ]}
                accessibilityLabel="Open tools and attachments"
              >
                <Ionicons
                  name={showAttachPanel ? 'close' : 'add'}
                  size={20}
                  color={showAttachPanel ? '#FFFFFF' : colors.mintDark}
                />
              </AnimatedPressable>

              <TextInput
                value={input}
                onChangeText={setInput}
                placeholder={isListening ? 'Listening...' : `Ask ${companion.name}...`}
                placeholderTextColor={colors.textMuted}
                style={[styles.input, { color: colors.text }]}
                onSubmitEditing={() => sendMessage(input)}
              />

              <AnimatedPressable
                onPress={handleVoiceInput}
                style={[
                  styles.circleToolBtn,
                  { backgroundColor: isListening ? colors.coral : colors.surfaceMint },
                ]}
                accessibilityLabel="Voice input"
              >
                <Ionicons
                  name="mic"
                  size={18}
                  color={isListening ? '#FFFFFF' : colors.mintDark}
                />
              </AnimatedPressable>

              <AnimatedPressable
                onPress={() => sendMessage(input)}
                style={[styles.sendBtn, { backgroundColor: colors.coral }]}
                accessibilityLabel="Send message"
              >
                <Ionicons name="paper-plane" size={16} color="#FFFFFF" />
              </AnimatedPressable>
            </View>
            <CoinCostHint
              cost={attachedImage || attachedFile ? 2 : 1}
              label={
                attachedImage || attachedFile
                  ? `coins / photo or file · ${profile.credits} left`
                  : `coin / message · ${profile.credits} left`
              }
            />
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, overflow: 'hidden' },
  statusWrap: { paddingHorizontal: 14, paddingBottom: 6, flexShrink: 0 },
  statusCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 24,
    borderWidth: 1,
  },
  statusLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  statusAvatarRing: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  statusName: { fontSize: 15, fontWeight: '800' },
  onlineRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 1 },
  onlineDot: { width: 7, height: 7, borderRadius: 3.5 },
  onlineSub: { fontSize: 12 },
  statusActionBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chatScroll: { paddingHorizontal: 14, paddingTop: 8, paddingBottom: 16, gap: 12 },
  userRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'flex-end',
    gap: 8,
  },
  userBubble: {
    maxWidth: '78%',
    borderRadius: 18,
    borderBottomRightRadius: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 4,
  },
  userText: { fontSize: 14.5, fontWeight: '600', lineHeight: 20 },
  timeRowRight: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 4 },
  timeText: { fontSize: 10.5 },
  userAvatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  botRow: { width: '100%', gap: 6, paddingVertical: 6 },
  botHeaderRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  botNameLabel: { fontSize: 14.5, fontWeight: '800', flex: 1 },
  botAvatarWrap: { marginTop: 2 },
  botCard: {
    width: '100%',
    paddingHorizontal: 2,
    paddingVertical: 2,
    gap: 12,
  },
  botHeading: { fontSize: 18, fontWeight: '900', lineHeight: 24, letterSpacing: -0.2 },
  botBody: { fontSize: 16, lineHeight: 25 },
  adaptiveBarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 7,
  },
  subjectTogglePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    maxWidth: '48%',
  },
  subjectToggleText: { fontSize: 12, fontWeight: '700', flexShrink: 1 },
  levelSegmentWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 999,
    borderWidth: 1,
    padding: 2,
    gap: 2,
  },
  levelSegmentBtn: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 999,
  },
  levelSegmentText: { fontSize: 11.5, fontWeight: '800' },
  subjectChipsRow: { gap: 6, paddingTop: 7, paddingBottom: 2 },
  subjectChip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  subjectChipText: { fontSize: 12, fontWeight: '700' },
  noteSourceBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 7,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
    borderWidth: 1,
  },
  noteSourceText: { flex: 1, fontSize: 12, fontWeight: '700' },
  definitionBox: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
    gap: 5,
  },
  blockTagRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  blockTagText: { fontSize: 10.5, fontWeight: '900', letterSpacing: 0.6 },
  definitionText: { fontSize: 14.5, lineHeight: 22 },
  formulaPill: {
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 12,
    alignItems: 'center',
    gap: 4,
  },
  formulaLabel: { fontSize: 10, fontWeight: '900', letterSpacing: 0.6 },
  formulaText: { fontSize: 16.5, fontWeight: '800', textAlign: 'center', lineHeight: 24 },
  stepsBlock: { gap: 10 },
  guideLabel: { fontSize: 13.5, fontWeight: '700' },
  stepCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 11,
  },
  stepItem: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  stepNumCircle: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  stepNumText: { fontSize: 13, fontWeight: '800' },
  stepTitle: { fontSize: 15, fontWeight: '800', lineHeight: 21 },
  stepDetail: { fontSize: 14.5, lineHeight: 22, marginTop: 1 },
  stepCalcBox: {
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginTop: 4,
  },
  stepCalcText: { fontSize: 14.5, fontWeight: '700', lineHeight: 21 },
  intermediatePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginTop: 3,
  },
  intermediateText: { fontSize: 12.5, fontWeight: '800' },
  finalAnswerBox: {
    borderRadius: 15,
    borderWidth: 1.5,
    padding: 13,
    gap: 5,
  },
  finalAnswerText: { fontSize: 16, fontWeight: '900', lineHeight: 23 },
  clarifyRow: { gap: 6, paddingTop: 4, paddingBottom: 2 },
  clarifyChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  clarifyChipText: { fontSize: 11.5, fontWeight: '700' },
  graphBox: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 10,
    alignItems: 'center',
    gap: 6,
  },
  graphCaption: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  exampleBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    borderRadius: 16,
    padding: 13,
  },
  exampleText: { flex: 1, fontSize: 15, lineHeight: 23 },
  botTime: { fontSize: 11 },
  starterWrap: { gap: 8, marginTop: 4 },
  starterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 16,
    borderWidth: 1,
  },
  starterText: { fontSize: 13.5, fontWeight: '600', flex: 1 },
  typing: { fontSize: 12.5, marginLeft: 44 },
  followUpRow: { paddingHorizontal: 14, paddingVertical: 6, gap: 8 },
  followUpPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
  },
  followUpText: { fontSize: 12, fontWeight: '700' },
  composerOuter: { paddingHorizontal: 12, paddingTop: 4, paddingBottom: 10, gap: 8 },
  attachPanel: {
    marginHorizontal: 12,
    marginBottom: 6,
    borderRadius: 16,
    borderWidth: 1,
    padding: 10,
    gap: 10,
  },
  attachRow: {
    flexDirection: 'row',
    gap: 8,
  },
  attachTile: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: 12,
  },
  attachTileText: {
    fontSize: 13,
    fontWeight: '700',
  },
  quickActionsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  composerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 6,
    paddingVertical: 5,
    width: '100%',
  },
  circleToolBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  input: { flex: 1, minWidth: 0, fontSize: 14.5, paddingVertical: 6, paddingHorizontal: 4 },
  sendBtn: {
    width: 38,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
});
