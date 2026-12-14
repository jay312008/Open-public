import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import { Ionicons } from '@expo/vector-icons';
import { AppBackground } from '@/components/AppBackground';
import { BrandHeader } from '@/components/BrandHeader';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import { formatMathText } from '@/lib/formatMathText';
import { exportDocumentAsPdf } from '@/lib/pdfExport';
import { useRouter } from 'expo-router';
import { useTheme } from '@/theme/ThemeContext';
import { useApp } from '@/store/AppContext';
import { requireCoins } from '@/lib/coinGuard';

const PROFILES_KEY = '@learnymol_teacher_profiles_v1';
const LIBRARY_KEY = '@learnymol_teacher_library_v1';

export interface TeachingProfile {
  id: string;
  name: string;
  introStyle: string;
  depth: 'Concise Revision' | 'Comprehensive Classroom' | 'Deep A-Level Mastery';
  languageLevel: 'Simple O-Level' | 'Balanced GCE' | 'Rigorous A-Level';
  examplesCount: number;
  includeWorkedSteps: boolean;
  includeExamQuestions: boolean;
  customInstructions: string;
}

interface SourceItem {
  id: string;
  title: string;
  content: string;
}

interface SynthesizedLesson {
  id: string;
  subject: string;
  level: string;
  topic: string;
  profileName: string;
  updatedAt: string;
  title: string;
  introduction: string;
  objectives: string[];
  keyTerms: { term: string; definition: string }[];
  sections: { id: string; heading: string; body: string; sourceRef: string; diagramHint?: string }[];
  conflicts: { topic: string; detail: string }[];
  workedExamples: { title: string; solution: string }[];
  examQuestions: { question: string; marks: number; markingScheme: string }[];
  conclusion: string;
}

interface SchemeWeek {
  week: number;
  topic: string;
  subtopics: string[];
  objectives: string[];
  activities: string[];
  resources: string[];
  assessment: string;
}

interface ExamPaper {
  paperTitle: string;
  instructions: string;
  totalMarks: number;
  reviewNotice: string;
  questions: {
    number: number;
    type: string;
    prompt: string;
    options?: string[];
    marks: number;
    markingScheme: string;
    modelAnswer: string;
  }[];
}

const DEFAULT_PROFILES: TeachingProfile[] = [
  {
    id: 'prof-ol',
    name: 'O-Level Classroom Notes',
    introStyle: 'Relatable everyday Cameroon example',
    depth: 'Comprehensive Classroom',
    languageLevel: 'Simple O-Level',
    examplesCount: 2,
    includeWorkedSteps: true,
    includeExamQuestions: true,
    customInstructions: 'Always define key terms clearly, highlight formulas on their own lines, and end with 3 exam-style questions.',
  },
  {
    id: 'prof-al',
    name: 'A-Level Exam Mastery',
    introStyle: 'Direct syllabus objectives & formal definition',
    depth: 'Deep A-Level Mastery',
    languageLevel: 'Rigorous A-Level',
    examplesCount: 3,
    includeWorkedSteps: true,
    includeExamQuestions: true,
    customInstructions: 'Include full mathematical derivations, SI unit checks, and common GCE examiner pitfalls.',
  },
  {
    id: 'prof-rev',
    name: 'Quick Revision Sheet',
    introStyle: 'Key takeaway summary first',
    depth: 'Concise Revision',
    languageLevel: 'Balanced GCE',
    examplesCount: 1,
    includeWorkedSteps: true,
    includeExamQuestions: true,
    customInstructions: 'Use crisp bullet points, formula recaps, and rapid-fire revision checks.',
  },
];

type StudioTab = 'notes' | 'profiles' | 'scheme' | 'exam';

function resolveGatewayBase(): string {
  const configured = process.env.EXPO_PUBLIC_AI_GATEWAY_URL ?? '';
  if (configured && !configured.includes('your-ai-gateway')) return configured.replace(/\/$/, '');
  if (typeof window !== 'undefined' && window.location?.hostname?.endsWith('.vercel.app')) return '/api/ai';
  return 'https://learny-nu.vercel.app/api/ai';
}

export default function TeacherStudioScreen() {
  const { colors, isDark } = useTheme();
  const router = useRouter();
  const { consumeCredits } = useApp();
  const [activeTab, setActiveTab] = useState<StudioTab>('notes');

  // Saved Teaching Profiles
  const [profiles, setProfiles] = useState<TeachingProfile[]>(DEFAULT_PROFILES);
  const [selectedProfileId, setSelectedProfileId] = useState<string>(DEFAULT_PROFILES[0].id);
  const [newProfileName, setNewProfileName] = useState('');
  const [newProfileRules, setNewProfileRules] = useState('');

  // Lesson Notes Synthesis & Editor State
  const [subject, setSubject] = useState('Physics');
  const [level, setLevel] = useState<'O-Level' | 'A-Level'>('O-Level');
  const [topic, setTopic] = useState('Work, Energy and Power');
  const [sources, setSources] = useState<SourceItem[]>([
    { id: 'src-1', title: 'Textbook A Excerpt', content: '' },
    { id: 'src-2', title: 'Personal Teaching Notes', content: '' },
  ]);
  const [uploadedPhotos, setUploadedPhotos] = useState<{ id: string; uri: string; base64?: string; label: string }[]>([]);
  const [uploadedFiles, setUploadedFiles] = useState<{ id: string; name: string; uri: string; sizeKB?: number }[]>([]);
  const [specialInstructions, setSpecialInstructions] = useState('');
  const [synthesizing, setSynthesizing] = useState(false);
  const [activeLesson, setActiveLesson] = useState<SynthesizedLesson | null>(null);
  const [library, setLibrary] = useState<SynthesizedLesson[]>([]);

  // Scheme of Work Generator State
  const [sowTerm, setSowTerm] = useState('Term 1');
  const [sowWeeks, setSowWeeks] = useState('10');
  const [sowLessonsPerWeek, setSowLessonsPerWeek] = useState('4');
  const [sowSyllabus, setSowSyllabus] = useState('');
  const [generatingSow, setGeneratingSow] = useState(false);
  const [schemeResult, setSchemeResult] = useState<{ title: string; term: string; weeks: SchemeWeek[] } | null>(null);

  // Exam & Question Generator State
  const [examFormat, setExamFormat] = useState<'MCQ' | 'Structured' | 'Practical' | 'Full Mock'>('Structured');
  const [examDifficulty, setExamDifficulty] = useState('Standard GCE');
  const [examCount, setExamCount] = useState('6');
  const [generatingExam, setGeneratingExam] = useState(false);
  const [examPaper, setExamPaper] = useState<ExamPaper | null>(null);
  const [showMarkingScheme, setShowMarkingScheme] = useState(true);

  const selectedProfile = profiles.find((p) => p.id === selectedProfileId) ?? profiles[0];

  const handlePickPhoto = async (fromCamera: boolean) => {
    const perm = fromCamera
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Permission Needed', 'Please allow camera or photo library access to attach textbook or note pages.');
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
      setUploadedPhotos((prev) => [
        ...prev,
        ...result.assets.map((a, idx) => ({
          id: `ph-${Date.now()}-${idx}`,
          uri: a.uri,
          base64: a.base64 ?? undefined,
          label: a.fileName || `Page ${prev.length + idx + 1}`,
        })),
      ].slice(0, 6));
    }
  };

  const handlePickDocument = async () => {
    try {
      const res = await DocumentPicker.getDocumentAsync({
        type: ['application/pdf', 'text/plain', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
        copyToCacheDirectory: true,
        multiple: true,
      });
      if (!res.canceled && res.assets?.length) {
        for (const asset of res.assets) {
          setUploadedFiles((prev) => [
            ...prev,
            {
              id: `doc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              name: asset.name,
              uri: asset.uri,
              sizeKB: asset.size ? Math.max(1, Math.round(asset.size / 1024)) : undefined,
            },
          ].slice(0, 6));
          // If it's a plain text file, also extract its text automatically into sources
          if (asset.mimeType?.includes('text') || asset.name.toLowerCase().endsWith('.txt')) {
            try {
              const txt = await fetch(asset.uri).then((r) => r.text());
              if (txt.trim()) {
                setSources((prev) => [
                  ...prev,
                  { id: `src-${Date.now()}`, title: asset.name, content: txt.slice(0, 2200) },
                ]);
              }
            } catch {
              // ignore unreadable text uri
            }
          }
        }
      }
    } catch {
      Alert.alert('Upload Cancelled', 'Could not pick the file. Try selecting a PDF or text document.');
    }
  };

  // Load saved profiles & lesson library
  useEffect(() => {
    AsyncStorage.getItem(PROFILES_KEY)
      .then((raw) => {
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed) && parsed.length > 0) setProfiles(parsed);
        }
      })
      .catch(() => {});
    AsyncStorage.getItem(LIBRARY_KEY)
      .then((raw) => {
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) setLibrary(parsed);
        }
      })
      .catch(() => {});
  }, []);

  const saveProfiles = (next: TeachingProfile[]) => {
    setProfiles(next);
    AsyncStorage.setItem(PROFILES_KEY, JSON.stringify(next)).catch(() => {});
  };

  const saveLessonToLibrary = (lesson: SynthesizedLesson) => {
    setActiveLesson(lesson);
    setLibrary((prev) => {
      const next = [lesson, ...prev.filter((l) => l.id !== lesson.id)].slice(0, 40);
      AsyncStorage.setItem(LIBRARY_KEY, JSON.stringify(next)).catch(() => {});
      return next;
    });
  };

  const handleSynthesizeNotes = async () => {
    if (!requireCoins(consumeCredits, 4, 'Teacher Studio: Synthesize Notes', 'analyzer', router)) return;
    if (!topic.trim()) {
      Alert.alert('Topic Required', 'Enter the lesson topic before synthesizing notes.');
      return;
    }
    setSynthesizing(true);
    try {
      const res = await fetch(`${resolveGatewayBase()}?route=${encodeURIComponent('teacher-studio/synthesize')}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subject,
          level,
          topic: topic.trim(),
          sources: sources.filter((s) => s.content.trim().length > 0),
          imagesBase64: uploadedPhotos.map((p) => p.base64).filter(Boolean),
          attachedFiles: uploadedFiles.map((f) => f.name),
          teachingProfile: selectedProfile,
          specialInstructions,
        }),
      });
      if (!res.ok) throw new Error('Synthesis failed');
      const data = await res.json();
      const lesson: SynthesizedLesson = {
        id: `ts-${Date.now()}`,
        subject,
        level,
        topic: topic.trim(),
        profileName: selectedProfile.name,
        updatedAt: new Date().toISOString(),
        title: formatMathText(data.title || `${topic} — Teacher Notes`),
        introduction: formatMathText(data.introduction || ''),
        objectives: Array.isArray(data.objectives) ? data.objectives.map((o: string) => formatMathText(o)) : [],
        keyTerms: Array.isArray(data.keyTerms)
          ? data.keyTerms.map((k: { term: string; definition: string }) => ({
              term: formatMathText(k.term),
              definition: formatMathText(k.definition),
            }))
          : [],
        sections: Array.isArray(data.sections)
          ? data.sections.map((s: { id?: string; heading: string; body: string; sourceRef?: string; diagramHint?: string }, i: number) => ({
              id: s.id || `sec-${i + 1}`,
              heading: formatMathText(s.heading),
              body: formatMathText(s.body),
              sourceRef: s.sourceRef || 'Multi-source synthesis',
              diagramHint: s.diagramHint ? formatMathText(s.diagramHint) : undefined,
            }))
          : [],
        conflicts: Array.isArray(data.conflicts) ? data.conflicts : [],
        workedExamples: Array.isArray(data.workedExamples)
          ? data.workedExamples.map((w: { title: string; solution: string }) => ({
              title: formatMathText(w.title),
              solution: formatMathText(w.solution),
            }))
          : [],
        examQuestions: Array.isArray(data.examQuestions)
          ? data.examQuestions.map((q: { question: string; marks: number; markingScheme: string }) => ({
              question: formatMathText(q.question),
              marks: Number(q.marks || 4),
              markingScheme: formatMathText(q.markingScheme),
            }))
          : [],
        conclusion: formatMathText(data.conclusion || ''),
      };
      saveLessonToLibrary(lesson);
    } catch {
      Alert.alert('Connection Needed', 'Could not reach Teacher Studio AI right now. Check your internet connection and try again.');
    } finally {
      setSynthesizing(false);
    }
  };

  const handleExportLesson = async () => {
    if (!activeLesson) return;
    await exportDocumentAsPdf({
      title: activeLesson.title,
      subject: activeLesson.subject,
      level: activeLesson.level,
      subtitle: `Teaching Profile: ${activeLesson.profileName}`,
      sections: [
        { heading: 'Introduction', body: activeLesson.introduction },
        {
          heading: 'Learning Objectives',
          body: activeLesson.objectives.map((o) => `• ${o}`).join('\n'),
        },
        ...activeLesson.sections.map((s, i) => ({
          heading: `${i + 1}. ${s.heading}`,
          body: `${s.body}${s.sourceRef ? `\n\n[Source: ${s.sourceRef}]` : ''}`,
        })),
        ...(activeLesson.workedExamples.length > 0
          ? [
              {
                heading: 'Worked Examples',
                body: activeLesson.workedExamples.map((w) => `${w.title}\n${w.solution}`).join('\n\n'),
              },
            ]
          : []),
        ...(activeLesson.examQuestions.length > 0
          ? [
              {
                heading: 'Examination Questions & Marking Scheme',
                body: activeLesson.examQuestions
                  .map(
                    (q, i) =>
                      `Q${i + 1} (${q.marks} marks): ${q.question}\nMarking Scheme: ${q.markingScheme}`
                  )
                  .join('\n\n'),
              },
            ]
          : []),
      ],
    });
  };

  const handleGenerateScheme = async () => {
    if (!requireCoins(consumeCredits, 4, 'Teacher Studio: Scheme of Work', 'analyzer', router)) return;
    setGeneratingSow(true);
    try {
      const res = await fetch(`${resolveGatewayBase()}?route=${encodeURIComponent('teacher-studio/scheme-of-work')}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subject,
          level,
          term: sowTerm,
          weeks: parseInt(sowWeeks, 10) || 10,
          lessonsPerWeek: parseInt(sowLessonsPerWeek, 10) || 4,
          syllabusText: sowSyllabus,
          imagesBase64: uploadedPhotos.map((p) => p.base64).filter(Boolean),
          attachedFiles: uploadedFiles.map((f) => f.name),
        }),
      });
      if (!res.ok) throw new Error('Scheme generation failed');
      const data = await res.json();
      setSchemeResult(data);
    } catch {
      Alert.alert('Connection Needed', 'Could not generate Scheme of Work right now. Try again in a moment.');
    } finally {
      setGeneratingSow(false);
    }
  };

  const handleGenerateExam = async () => {
    if (!requireCoins(consumeCredits, 4, 'Teacher Studio: Exam Generator', 'quiz', router)) return;
    setGeneratingExam(true);
    try {
      const res = await fetch(`${resolveGatewayBase()}?route=${encodeURIComponent('teacher-studio/exam-generator')}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subject,
          level,
          topic: topic.trim() || subject,
          examFormat,
          difficulty: examDifficulty,
          count: parseInt(examCount, 10) || 6,
        }),
      });
      if (!res.ok) throw new Error('Exam generation failed');
      const data = await res.json();
      setExamPaper(data);
    } catch {
      Alert.alert('Connection Needed', 'Could not generate Exam Paper right now. Try again in a moment.');
    } finally {
      setGeneratingExam(false);
    }
  };

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe} edges={['top']}>
        <BrandHeader showBack title="Teacher Studio" />

        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          {/* 4-Tab Teacher Workspace Navigation */}
          <View style={styles.tabRow}>
            {(
              [
                { id: 'notes', label: 'Notes', icon: 'document-text-outline' },
                { id: 'profiles', label: 'Profiles', icon: 'options-outline' },
                { id: 'scheme', label: 'Scheme', icon: 'calendar-outline' },
                { id: 'exam', label: 'Exam Gen', icon: 'ribbon-outline' },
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
                  <Text style={{ color: active ? '#FFFFFF' : colors.text, fontSize: 11.5, fontWeight: '800' }} numberOfLines={1}>
                    {t.label}
                  </Text>
                </AnimatedPressable>
              );
            })}
          </View>

          {/* Shared Subject & Level Selector Bar */}
          <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              <TextInput
                value={subject}
                onChangeText={setSubject}
                placeholder="Subject (e.g. Physics)"
                placeholderTextColor={colors.textMuted}
                style={[styles.input, { flex: 1, minWidth: 130, backgroundColor: colors.surfaceMuted, color: colors.text, borderColor: colors.border }]}
              />
              {(['O-Level', 'A-Level'] as const).map((lvl) => (
                <AnimatedPressable
                  key={lvl}
                  onPress={() => setLevel(lvl)}
                  style={[
                    styles.lvlBtn,
                    {
                      backgroundColor: level === lvl ? colors.coral : colors.surfaceMuted,
                    },
                  ]}
                >
                  <Text style={{ color: level === lvl ? '#FFFFFF' : colors.text, fontSize: 12, fontWeight: '800' }}>
                    {lvl}
                  </Text>
                </AnimatedPressable>
              ))}
            </View>
          </View>

          {/* ==================== TAB 1: MULTI-SOURCE LESSON NOTES + EDITABLE WORKSPACE ==================== */}
          {activeTab === 'notes' && (
            <View style={{ gap: 14 }}>
              <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <Text style={[styles.secTitle, { color: colors.purple }]}>1. LESSON TOPIC & PROFILE</Text>
                <TextInput
                  value={topic}
                  onChangeText={setTopic}
                  placeholder="Lesson Topic (e.g. Work, Energy and Power)"
                  placeholderTextColor={colors.textMuted}
                  style={[styles.input, { backgroundColor: colors.surfaceMuted, color: colors.text, borderColor: colors.border }]}
                />

                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                  {profiles.map((p) => {
                    const active = p.id === selectedProfile.id;
                    return (
                      <AnimatedPressable
                        key={p.id}
                        onPress={() => setSelectedProfileId(p.id)}
                        style={[
                          styles.chip,
                          {
                            backgroundColor: active ? colors.purple : colors.surfaceMuted,
                          },
                        ]}
                      >
                        <Text style={{ color: active ? '#FFFFFF' : colors.text, fontSize: 11.5, fontWeight: '800' }}>
                          {p.name}
                        </Text>
                      </AnimatedPressable>
                    );
                  })}
                </ScrollView>

                <Text style={[styles.secTitle, { color: colors.purple, marginTop: 4 }]}>
                  2. UPLOAD SOURCES (CAMERA · PHOTOS · PDF · TEXT)
                </Text>

                {/* Real Upload Action Bar: Camera, Textbook Photos, PDF / Word Docs */}
                <View style={{ flexDirection: 'row', gap: 7 }}>
                  <AnimatedPressable
                    onPress={() => handlePickPhoto(true)}
                    style={[styles.uploadPill, { backgroundColor: colors.surfaceCoralSoft }]}
                  >
                    <Ionicons name="camera-outline" size={15} color={colors.coral} />
                    <Text style={{ color: colors.coral, fontSize: 11.5, fontWeight: '800' }}>Camera</Text>
                  </AnimatedPressable>
                  <AnimatedPressable
                    onPress={() => handlePickPhoto(false)}
                    style={[styles.uploadPill, { backgroundColor: colors.surfacePurpleSoft }]}
                  >
                    <Ionicons name="images-outline" size={15} color={colors.purple} />
                    <Text style={{ color: colors.purple, fontSize: 11.5, fontWeight: '800' }}>Photos</Text>
                  </AnimatedPressable>
                  <AnimatedPressable
                    onPress={handlePickDocument}
                    style={[styles.uploadPill, { backgroundColor: colors.surfaceMint }]}
                  >
                    <Ionicons name="document-attach-outline" size={15} color={colors.mintDark} />
                    <Text style={{ color: colors.mintDark, fontSize: 11.5, fontWeight: '800' }}>PDF / Doc</Text>
                  </AnimatedPressable>
                </View>

                {/* Attached Photo Thumbnails */}
                {uploadedPhotos.length > 0 && (
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                    {uploadedPhotos.map((ph) => (
                      <View key={ph.id} style={{ position: 'relative' }}>
                        <Image source={{ uri: ph.uri }} style={{ width: 64, height: 64, borderRadius: 10 }} />
                        <AnimatedPressable
                          onPress={() => setUploadedPhotos((p) => p.filter((x) => x.id !== ph.id))}
                          style={{
                            position: 'absolute',
                            top: -4,
                            right: -4,
                            width: 18,
                            height: 18,
                            borderRadius: 9,
                            backgroundColor: '#DC2626',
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

                {/* Attached PDF / Document Chips */}
                {uploadedFiles.length > 0 && (
                  <View style={{ gap: 6 }}>
                    {uploadedFiles.map((f) => (
                      <View
                        key={f.id}
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          gap: 8,
                          paddingHorizontal: 10,
                          paddingVertical: 7,
                          borderRadius: 10,
                          backgroundColor: colors.surfaceMuted,
                        }}
                      >
                        <Ionicons name="document-text" size={16} color={colors.purple} />
                        <Text style={{ flex: 1, color: colors.text, fontSize: 12, fontWeight: '700' }} numberOfLines={1}>
                          {f.name}{f.sizeKB ? ` (${f.sizeKB} KB)` : ''}
                        </Text>
                        <AnimatedPressable onPress={() => setUploadedFiles((p) => p.filter((x) => x.id !== f.id))}>
                          <Ionicons name="close-circle" size={16} color="#DC2626" />
                        </AnimatedPressable>
                      </View>
                    ))}
                  </View>
                )}

                {sources.map((src, idx) => (
                  <View key={src.id} style={{ gap: 5 }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                      <Text style={{ color: colors.text, fontSize: 12.5, fontWeight: '800' }}>
                        Source {idx + 1}: {src.title}
                      </Text>
                      {sources.length > 1 && (
                        <AnimatedPressable onPress={() => setSources((p) => p.filter((x) => x.id !== src.id))}>
                          <Text style={{ color: '#DC2626', fontSize: 11.5, fontWeight: '800' }}>Remove</Text>
                        </AnimatedPressable>
                      )}
                    </View>
                    <TextInput
                      value={src.content}
                      onChangeText={(val) =>
                        setSources((p) => p.map((x) => (x.id === src.id ? { ...x, content: val } : x)))
                      }
                      multiline
                      placeholder="Paste textbook excerpt, handwritten notes, or syllabus points..."
                      placeholderTextColor={colors.textMuted}
                      style={[
                        styles.textArea,
                        { backgroundColor: colors.surfaceMuted, color: colors.text, borderColor: colors.border },
                      ]}
                    />
                  </View>
                ))}

                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <AnimatedPressable
                    onPress={() =>
                      setSources((p) => [
                        ...p,
                        { id: `src-${Date.now()}`, title: `Source ${p.length + 1}`, content: '' },
                      ])
                    }
                    style={[styles.secondaryBtn, { backgroundColor: colors.surfacePurpleSoft }]}
                  >
                    <Ionicons name="add" size={15} color={colors.purple} />
                    <Text style={{ color: colors.purple, fontSize: 12.5, fontWeight: '800' }}>Add Source</Text>
                  </AnimatedPressable>

                  <AnimatedPressable
                    onPress={handleSynthesizeNotes}
                    style={[styles.primaryBtn, { flex: 1, backgroundColor: colors.coral }]}
                  >
                    {synthesizing ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <>
                        <Ionicons name="sparkles" size={15} color="#FFFFFF" />
                        <Text style={{ color: '#FFFFFF', fontSize: 13, fontWeight: '900' }}>
                          Synthesize Teaching Notes
                        </Text>
                      </>
                    )}
                  </AnimatedPressable>
                </View>

                <TextInput
                  value={specialInstructions}
                  onChangeText={setSpecialInstructions}
                  placeholder="Optional project-specific override instructions..."
                  placeholderTextColor={colors.textMuted}
                  style={[styles.input, { backgroundColor: colors.surfaceMuted, color: colors.text, borderColor: colors.border }]}
                />
              </View>

              {/* Editable Document Workspace */}
              {activeLesson && (
                <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.purple }]}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Text style={[styles.secTitle, { color: colors.mintDark }]}>
                      EDITABLE LESSON DOCUMENT (AUTOSAVED)
                    </Text>
                    <AnimatedPressable
                      onPress={handleExportLesson}
                      style={[styles.chip, { backgroundColor: colors.purple, flexDirection: 'row', alignItems: 'center', gap: 4 }]}
                    >
                      <Ionicons name="share-outline" size={13} color="#FFFFFF" />
                      <Text style={{ color: '#FFFFFF', fontSize: 11.5, fontWeight: '800' }}>Export</Text>
                    </AnimatedPressable>
                  </View>

                  <TextInput
                    value={activeLesson.title}
                    onChangeText={(val) => saveLessonToLibrary({ ...activeLesson, title: val })}
                    style={[styles.editHeading, { color: colors.text, borderColor: colors.border }]}
                  />

                  {activeLesson.conflicts.length > 0 && (
                    <View style={[styles.conflictBox, { backgroundColor: isDark ? 'rgba(245,158,11,0.18)' : '#FFFBEB', borderColor: '#F59E0B' }]}>
                      <Text style={{ color: '#B45309', fontSize: 12, fontWeight: '900' }}>
                        SOURCE CONFLICTS FLAGGED FOR TEACHER REVIEW
                      </Text>
                      {activeLesson.conflicts.map((c, idx) => (
                        <Text key={idx} style={{ color: colors.text, fontSize: 12.5, lineHeight: 18 }}>
                          • <Text style={{ fontWeight: '800' }}>{c.topic}:</Text> {c.detail}
                        </Text>
                      ))}
                    </View>
                  )}

                  {activeLesson.sections.map((sec, idx) => (
                    <View key={sec.id} style={[styles.secEditCard, { borderColor: colors.border }]}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                        <Text style={{ color: colors.purple, fontSize: 11, fontWeight: '800' }}>
                          Section {idx + 1} · {sec.sourceRef}
                        </Text>
                        <AnimatedPressable
                          onPress={() =>
                            saveLessonToLibrary({
                              ...activeLesson,
                              sections: activeLesson.sections.filter((s) => s.id !== sec.id),
                            })
                          }
                        >
                          <Ionicons name="trash-outline" size={15} color="#DC2626" />
                        </AnimatedPressable>
                      </View>
                      <TextInput
                        value={sec.heading}
                        onChangeText={(val) =>
                          saveLessonToLibrary({
                            ...activeLesson,
                            sections: activeLesson.sections.map((s) => (s.id === sec.id ? { ...s, heading: val } : s)),
                          })
                        }
                        style={{ color: colors.text, fontSize: 15, fontWeight: '900' }}
                      />
                      <TextInput
                        value={sec.body}
                        multiline
                        onChangeText={(val) =>
                          saveLessonToLibrary({
                            ...activeLesson,
                            sections: activeLesson.sections.map((s) => (s.id === sec.id ? { ...s, body: val } : s)),
                          })
                        }
                        style={{ color: colors.text, fontSize: 13.5, lineHeight: 20 }}
                      />
                      {sec.diagramHint ? (
                        <Text style={{ color: colors.mintDark, fontSize: 11.5, fontWeight: '700' }}>
                          Inline Diagram Placement: {sec.diagramHint}
                        </Text>
                      ) : null}
                    </View>
                  ))}

                  {activeLesson.examQuestions.length > 0 && (
                    <View style={{ gap: 6 }}>
                      <Text style={[styles.secTitle, { color: colors.coral }]}>EXAMINATION QUESTIONS & MARKING SCHEME</Text>
                      {activeLesson.examQuestions.map((q, idx) => (
                        <View key={idx} style={[styles.secEditCard, { borderColor: colors.border }]}>
                          <Text style={{ color: colors.text, fontSize: 13.5, fontWeight: '800' }}>
                            Q{idx + 1} ({q.marks} marks): {q.question}
                          </Text>
                          <Text style={{ color: colors.textSecondary, fontSize: 12.5, lineHeight: 18 }}>
                            Marking Scheme: {q.markingScheme}
                          </Text>
                        </View>
                      ))}
                    </View>
                  )}
                </View>
              )}

              {/* Personal Teacher Lesson Library */}
              {library.length > 0 && (
                <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                  <Text style={[styles.secTitle, { color: colors.text }]}>
                    PERSONAL LESSON LIBRARY ({library.length})
                  </Text>
                  {library.map((item) => (
                    <AnimatedPressable
                      key={item.id}
                      onPress={() => setActiveLesson(item)}
                      style={[styles.libRow, { borderTopColor: colors.border }]}
                    >
                      <View style={{ flex: 1 }}>
                        <Text style={{ color: colors.text, fontSize: 14, fontWeight: '800' }}>{item.title}</Text>
                        <Text style={{ color: colors.textSecondary, fontSize: 11.5 }}>
                          {item.level} · {item.subject} · {item.profileName}
                        </Text>
                      </View>
                      <Ionicons name="create-outline" size={16} color={colors.purple} />
                    </AnimatedPressable>
                  ))}
                </View>
              )}
            </View>
          )}

          {/* ==================== TAB 2: SAVED TEACHING PROFILES ==================== */}
          {activeTab === 'profiles' && (
            <View style={{ gap: 12 }}>
              {profiles.map((p) => {
                const active = p.id === selectedProfile.id;
                return (
                  <AnimatedPressable
                    key={p.id}
                    onPress={() => setSelectedProfileId(p.id)}
                    style={[
                      styles.card,
                      {
                        backgroundColor: colors.surface,
                        borderColor: active ? colors.purple : colors.border,
                        borderWidth: active ? 2 : 1,
                      },
                    ]}
                  >
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                      <Text style={{ color: colors.text, fontSize: 15, fontWeight: '900' }}>{p.name}</Text>
                      {active && (
                        <View style={[styles.chip, { backgroundColor: colors.surfacePurpleSoft }]}>
                          <Text style={{ color: colors.purple, fontSize: 10.5, fontWeight: '900' }}>ACTIVE</Text>
                        </View>
                      )}
                    </View>
                    <Text style={{ color: colors.textSecondary, fontSize: 12.5 }}>
                      {p.depth} · {p.languageLevel} · {p.examplesCount} worked examples
                    </Text>
                    <Text style={{ color: colors.text, fontSize: 12.5, lineHeight: 18 }}>
                      {p.customInstructions}
                    </Text>
                  </AnimatedPressable>
                );
              })}

              <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <Text style={[styles.secTitle, { color: colors.purple }]}>CREATE NEW TEACHING PROFILE</Text>
                <TextInput
                  value={newProfileName}
                  onChangeText={setNewProfileName}
                  placeholder="Profile Name (e.g. Form 5 Practical Class)"
                  placeholderTextColor={colors.textMuted}
                  style={[styles.input, { backgroundColor: colors.surfaceMuted, color: colors.text, borderColor: colors.border }]}
                />
                <TextInput
                  value={newProfileRules}
                  onChangeText={setNewProfileRules}
                  multiline
                  placeholder="Preferred structure, tone, diagram style, worked examples, and exam rules..."
                  placeholderTextColor={colors.textMuted}
                  style={[styles.textArea, { backgroundColor: colors.surfaceMuted, color: colors.text, borderColor: colors.border }]}
                />
                <AnimatedPressable
                  onPress={() => {
                    if (!newProfileName.trim()) return;
                    const created: TeachingProfile = {
                      id: `prof-${Date.now()}`,
                      name: newProfileName.trim(),
                      introStyle: 'Teacher-defined',
                      depth: 'Comprehensive Classroom',
                      languageLevel: 'Balanced GCE',
                      examplesCount: 2,
                      includeWorkedSteps: true,
                      includeExamQuestions: true,
                      customInstructions: newProfileRules.trim() || 'Clear structured classroom notes.',
                    };
                    saveProfiles([...profiles, created]);
                    setSelectedProfileId(created.id);
                    setNewProfileName('');
                    setNewProfileRules('');
                  }}
                  style={[styles.primaryBtn, { backgroundColor: colors.purple }]}
                >
                  <Text style={{ color: '#FFFFFF', fontSize: 13, fontWeight: '900' }}>Save Teaching Profile</Text>
                </AnimatedPressable>
              </View>
            </View>
          )}

          {/* ==================== TAB 3: AI SCHEME OF WORK GENERATOR ==================== */}
          {activeTab === 'scheme' && (
            <View style={{ gap: 12 }}>
              <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <Text style={[styles.secTitle, { color: colors.purple }]}>AI SCHEME OF WORK GENERATOR</Text>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <TextInput
                    value={sowTerm}
                    onChangeText={setSowTerm}
                    placeholder="Term 1"
                    placeholderTextColor={colors.textMuted}
                    style={[styles.input, { flex: 1, backgroundColor: colors.surfaceMuted, color: colors.text, borderColor: colors.border }]}
                  />
                  <TextInput
                    value={sowWeeks}
                    onChangeText={setSowWeeks}
                    keyboardType="number-pad"
                    placeholder="Weeks"
                    placeholderTextColor={colors.textMuted}
                    style={[styles.input, { width: 78, backgroundColor: colors.surfaceMuted, color: colors.text, borderColor: colors.border }]}
                  />
                  <TextInput
                    value={sowLessonsPerWeek}
                    onChangeText={setSowLessonsPerWeek}
                    keyboardType="number-pad"
                    placeholder="Les/Wk"
                    placeholderTextColor={colors.textMuted}
                    style={[styles.input, { width: 78, backgroundColor: colors.surfaceMuted, color: colors.text, borderColor: colors.border }]}
                  />
                </View>
                <View style={{ flexDirection: 'row', gap: 7 }}>
                  <AnimatedPressable
                    onPress={() => handlePickPhoto(true)}
                    style={[styles.uploadPill, { backgroundColor: colors.surfaceCoralSoft }]}
                  >
                    <Ionicons name="camera-outline" size={14} color={colors.coral} />
                    <Text style={{ color: colors.coral, fontSize: 11.5, fontWeight: '800' }}>Snap Syllabus</Text>
                  </AnimatedPressable>
                  <AnimatedPressable
                    onPress={handlePickDocument}
                    style={[styles.uploadPill, { backgroundColor: colors.surfaceMint }]}
                  >
                    <Ionicons name="document-attach-outline" size={14} color={colors.mintDark} />
                    <Text style={{ color: colors.mintDark, fontSize: 11.5, fontWeight: '800' }}>Upload Syllabus PDF</Text>
                  </AnimatedPressable>
                </View>
                <TextInput
                  value={sowSyllabus}
                  onChangeText={setSowSyllabus}
                  multiline
                  placeholder="Or paste your syllabus topics for this term..."
                  placeholderTextColor={colors.textMuted}
                  style={[styles.textArea, { backgroundColor: colors.surfaceMuted, color: colors.text, borderColor: colors.border }]}
                />
                <AnimatedPressable
                  onPress={handleGenerateScheme}
                  style={[styles.primaryBtn, { backgroundColor: colors.coral }]}
                >
                  {generatingSow ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <>
                      <Ionicons name="calendar-outline" size={16} color="#FFFFFF" />
                      <Text style={{ color: '#FFFFFF', fontSize: 13, fontWeight: '900' }}>
                        Generate Weekly Scheme of Work
                      </Text>
                    </>
                  )}
                </AnimatedPressable>
              </View>

              {schemeResult && (
                <View style={{ gap: 10 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Text style={{ color: colors.text, fontSize: 16, fontWeight: '900', flex: 1 }}>
                      {schemeResult.title}
                    </Text>
                    <AnimatedPressable
                      onPress={() =>
                        void exportDocumentAsPdf({
                          title: schemeResult.title,
                          subject,
                          level,
                          subtitle: 'Scheme of Work',
                          sections: schemeResult.weeks.map((w) => ({
                            heading: `Week ${w.week}: ${w.topic}`,
                            body: `Objectives:\n${w.objectives.map((o) => `• ${o}`).join('\n')}\n\nClassroom Activities:\n${w.activities.map((a) => `• ${a}`).join('\n')}\n\nAssessment: ${w.assessment}`,
                          })),
                        })
                      }
                      style={[styles.chip, { backgroundColor: colors.purple, flexDirection: 'row', alignItems: 'center', gap: 4 }]}
                    >
                      <Ionicons name="document-text-outline" size={13} color="#FFFFFF" />
                      <Text style={{ color: '#FFFFFF', fontSize: 11.5, fontWeight: '800' }}>Export PDF</Text>
                    </AnimatedPressable>
                  </View>
                  {schemeResult.weeks.map((w) => (
                    <View key={w.week} style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                      <Text style={{ color: colors.coral, fontSize: 12, fontWeight: '900' }}>
                        WEEK {w.week} · {w.topic}
                      </Text>
                      <Text style={{ color: colors.text, fontSize: 13, lineHeight: 19 }}>
                        <Text style={{ fontWeight: '800' }}>Objectives: </Text>
                        {w.objectives.join(' · ')}
                      </Text>
                      <Text style={{ color: colors.textSecondary, fontSize: 12.5, lineHeight: 18 }}>
                        <Text style={{ fontWeight: '800', color: colors.text }}>Activities: </Text>
                        {w.activities.join(' · ')}
                      </Text>
                      <Text style={{ color: colors.mintDark, fontSize: 12, fontWeight: '800' }}>
                        Assessment: {w.assessment}
                      </Text>
                    </View>
                  ))}
                </View>
              )}
            </View>
          )}

          {/* ==================== TAB 4: AI EXAMINATION & MARKING SCHEME GENERATOR ==================== */}
          {activeTab === 'exam' && (
            <View style={{ gap: 12 }}>
              <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <Text style={[styles.secTitle, { color: colors.purple }]}>AI EXAMINATION & MARKING SCHEME GENERATOR</Text>
                <TextInput
                  value={topic}
                  onChangeText={setTopic}
                  placeholder="Exam Topic or Unit"
                  placeholderTextColor={colors.textMuted}
                  style={[styles.input, { backgroundColor: colors.surfaceMuted, color: colors.text, borderColor: colors.border }]}
                />
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                  {(['MCQ', 'Structured', 'Practical', 'Full Mock'] as const).map((fmt) => (
                    <AnimatedPressable
                      key={fmt}
                      onPress={() => setExamFormat(fmt)}
                      style={[
                        styles.chip,
                        { backgroundColor: examFormat === fmt ? colors.purple : colors.surfaceMuted },
                      ]}
                    >
                      <Text style={{ color: examFormat === fmt ? '#FFFFFF' : colors.text, fontSize: 11.5, fontWeight: '800' }}>
                        {fmt}
                      </Text>
                    </AnimatedPressable>
                  ))}
                </View>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <TextInput
                    value={examDifficulty}
                    onChangeText={setExamDifficulty}
                    placeholder="Difficulty"
                    placeholderTextColor={colors.textMuted}
                    style={[styles.input, { flex: 1, backgroundColor: colors.surfaceMuted, color: colors.text, borderColor: colors.border }]}
                  />
                  <TextInput
                    value={examCount}
                    onChangeText={setExamCount}
                    keyboardType="number-pad"
                    placeholder="Questions"
                    placeholderTextColor={colors.textMuted}
                    style={[styles.input, { width: 92, backgroundColor: colors.surfaceMuted, color: colors.text, borderColor: colors.border }]}
                  />
                </View>
                <AnimatedPressable
                  onPress={handleGenerateExam}
                  style={[styles.primaryBtn, { backgroundColor: colors.coral }]}
                >
                  {generatingExam ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <>
                      <Ionicons name="ribbon-outline" size={16} color="#FFFFFF" />
                      <Text style={{ color: '#FFFFFF', fontSize: 13, fontWeight: '900' }}>
                        Generate Exam Paper + Marking Scheme
                      </Text>
                    </>
                  )}
                </AnimatedPressable>
              </View>

              {examPaper && (
                <View style={{ gap: 10 }}>
                  <View style={[styles.conflictBox, { backgroundColor: isDark ? 'rgba(245,158,11,0.16)' : '#FFFBEB', borderColor: '#F59E0B' }]}>
                    <Text style={{ color: '#B45309', fontSize: 12, fontWeight: '800' }}>
                      {examPaper.reviewNotice || 'Review marking scheme before official assessment use.'}
                    </Text>
                  </View>

                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <Text style={{ color: colors.text, fontSize: 16, fontWeight: '900', flex: 1 }}>
                      {examPaper.paperTitle} ({examPaper.totalMarks} marks)
                    </Text>
                    <AnimatedPressable
                      onPress={() => setShowMarkingScheme((s) => !s)}
                      style={[styles.chip, { backgroundColor: colors.surfaceMint }]}
                    >
                      <Text style={{ color: colors.mintDark, fontSize: 11, fontWeight: '800' }}>
                        {showMarkingScheme ? 'Hide Scheme' : 'Show Scheme'}
                      </Text>
                    </AnimatedPressable>
                    <AnimatedPressable
                      onPress={() =>
                        void exportDocumentAsPdf({
                          title: examPaper.paperTitle,
                          subject,
                          level,
                          subtitle: `Total: ${examPaper.totalMarks} marks`,
                          sections: [
                            ...(examPaper.instructions
                              ? [{ heading: 'Instructions to Candidates', body: examPaper.instructions }]
                              : []),
                            ...examPaper.questions.map((q) => ({
                              heading: `Question ${q.number} (${q.marks} marks · ${q.type})`,
                              body: [
                                q.prompt,
                                ...(q.options?.length ? ['', ...q.options] : []),
                                ...(showMarkingScheme
                                  ? [
                                      '',
                                      `Marking Scheme: ${q.markingScheme}`,
                                      `Model Answer: ${q.modelAnswer}`,
                                    ]
                                  : []),
                              ].join('\n'),
                            })),
                          ],
                        })
                      }
                      style={[styles.chip, { backgroundColor: colors.purple, flexDirection: 'row', alignItems: 'center', gap: 4 }]}
                    >
                      <Ionicons name="document-text-outline" size={13} color="#FFFFFF" />
                      <Text style={{ color: '#FFFFFF', fontSize: 11, fontWeight: '800' }}>Export PDF</Text>
                    </AnimatedPressable>
                  </View>

                  {examPaper.questions.map((q) => (
                    <View key={q.number} style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                      <Text style={{ color: colors.text, fontSize: 14, fontWeight: '800', lineHeight: 20 }}>
                        Q{q.number} ({q.marks} marks · {q.type}): {formatMathText(q.prompt)}
                      </Text>
                      {q.options && q.options.length > 0 && (
                        <View style={{ gap: 3, paddingLeft: 6 }}>
                          {q.options.map((opt, oi) => (
                            <Text key={oi} style={{ color: colors.textSecondary, fontSize: 13 }}>
                              {formatMathText(opt)}
                            </Text>
                          ))}
                        </View>
                      )}
                      {showMarkingScheme && (
                        <View style={[styles.secEditCard, { borderColor: colors.mintDark }]}>
                          <Text style={{ color: colors.mintDark, fontSize: 11.5, fontWeight: '900' }}>
                            MARKING SCHEME & MODEL ANSWER
                          </Text>
                          <Text style={{ color: colors.text, fontSize: 12.5, lineHeight: 19 }}>
                            {formatMathText(q.markingScheme)}
                          </Text>
                          <Text style={{ color: colors.textSecondary, fontSize: 12.5, lineHeight: 19 }}>
                            <Text style={{ fontWeight: '800', color: colors.text }}>Model Answer: </Text>
                            {formatMathText(q.modelAnswer)}
                          </Text>
                        </View>
                      )}
                    </View>
                  ))}
                </View>
              )}
            </View>
          )}
        </ScrollView>
      </SafeAreaView>
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { paddingHorizontal: 16, paddingBottom: 44, gap: 12 },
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
  },
  card: { borderRadius: 16, borderWidth: 1, padding: 13, gap: 9 },
  secTitle: { fontSize: 11.5, fontWeight: '900', letterSpacing: 0.4 },
  input: {
    height: 40,
    borderRadius: 11,
    borderWidth: 1,
    paddingHorizontal: 11,
    fontSize: 13.5,
    fontWeight: '600',
  },
  textArea: {
    minHeight: 72,
    borderRadius: 11,
    borderWidth: 1,
    paddingHorizontal: 11,
    paddingVertical: 8,
    fontSize: 13,
    textAlignVertical: 'top',
  },
  lvlBtn: { paddingHorizontal: 11, height: 40, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  chip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 99 },
  primaryBtn: {
    height: 42,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 14,
  },
  secondaryBtn: {
    height: 42,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingHorizontal: 12,
  },
  editHeading: {
    fontSize: 17,
    fontWeight: '900',
    borderBottomWidth: 1,
    paddingBottom: 6,
  },
  conflictBox: { borderRadius: 12, borderWidth: 1, padding: 10, gap: 4 },
  secEditCard: { borderRadius: 12, borderWidth: 1, padding: 10, gap: 5 },
  libRow: { flexDirection: 'row', alignItems: 'center', paddingTop: 9, borderTopWidth: 1, gap: 8 },
  uploadPill: {
    flex: 1,
    height: 38,
    borderRadius: 11,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
});
