import React, { useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { AppBackground } from '@/components/AppBackground';
import { BrandHeader } from '@/components/BrandHeader';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import { useTheme } from '@/theme/ThemeContext';
import { useApp } from '@/store/AppContext';
import { requireCoins } from '@/lib/coinGuard';
import { useAITeachers } from '@/store/useAITeachers';
import { askMollyAI } from '@/lib/aiGateway';
import { SectionTour, SectionTourStep } from '@/tour/SectionTour';

const LEVELS = ['O-Level', 'A-Level', 'University'] as const;
const STYLES = ['Friendly Step-by-Step', 'Strict Exam Coach', 'Socratic Questioning'] as const;
const TEACHER_ICONS: (keyof typeof Ionicons.glyphMap)[] = [
  'school-outline',
  'flash-outline',
  'flask-outline',
  'calculator-outline',
  'leaf-outline',
  'earth-outline',
  'code-slash-outline',
  'book-outline',
];

export default function CreateAITeacherScreen() {
  const { colors } = useTheme();
  const { consumeCredits } = useApp();
  const { createTeacher } = useAITeachers();
  const router = useRouter();

  const [name, setName] = useState('');
  const [subjectName, setSubjectName] = useState('');
  const [educationLevel, setEducationLevel] = useState<(typeof LEVELS)[number]>('O-Level');
  const [teachingStyle, setTeachingStyle] = useState<(typeof STYLES)[number]>('Friendly Step-by-Step');
  const [avatarEmoji, setAvatarEmoji] = useState<string>('school-outline');
  const [instructions, setInstructions] = useState('');
  const [notesTitle, setNotesTitle] = useState('');
  const [notesContent, setNotesContent] = useState('');
  const [extractingKnowledge, setExtractingKnowledge] = useState(false);
  const [knowledgeStatus, setKnowledgeStatus] = useState<string | null>(null);
  const [tourToken, setTourToken] = useState(0);

  const appendKnowledge = (title: string, content: string) => {
    const clean = content.trim();
    if (!clean) return;
    if (!notesTitle.trim()) setNotesTitle(title);
    setNotesContent((prev) => (prev.trim() ? `${prev.trim()}\n\n--- ${title} ---\n${clean}` : clean));
  };

  const handlePickDocument = async () => {
    try {
      const res = await DocumentPicker.getDocumentAsync({
        type: '*/*',
        copyToCacheDirectory: true,
      });
      if (res.canceled || !res.assets?.[0]) return;
      const asset = res.assets[0];
      const fileName = asset.name || 'Uploaded Document';
      setExtractingKnowledge(true);
      setKnowledgeStatus(`Reading ${fileName}...`);

      let extractedText = '';
      if (Platform.OS === 'web') {
        const resp = await fetch(asset.uri);
        const blob = await resp.blob();
        const isTextLike =
          blob.type.startsWith('text/') ||
          /\.(txt|md|csv|json|xml|html|rtf)$/i.test(fileName);
        if (isTextLike) {
          extractedText = await blob.text();
        } else {
          const buf = await blob.arrayBuffer();
          const raw = new TextDecoder('utf-8', { fatal: false }).decode(buf);
          const isPdf = raw.startsWith('%PDF-') || /\.pdf$/i.test(fileName);
          const printable = raw.replace(/[^\x20-\x7E\n\r\t]/g, ' ').replace(/\s{3,}/g, ' ').trim();
          if (isPdf || printable.length <= 80) {
            setKnowledgeStatus(
              `"${fileName}" is a compressed PDF. For best results, upload a photo/screenshot of the page or paste the text below.`
            );
            setExtractingKnowledge(false);
            return;
          }
          extractedText = printable.slice(0, 6000);
        }
      } else {
        try {
          const resp = await fetch(asset.uri);
          const text = await resp.text();
          const printable = text.replace(/[^\x20-\x7E\n\r\t]/g, ' ').replace(/\s{3,}/g, ' ').trim();
          extractedText =
            printable.length > 40
              ? printable.slice(0, 6000)
              : `[Attached file: ${fileName}. Use this document as reference.]`;
        } catch {
          extractedText = `[Attached file: ${fileName}. Use this document as reference.]`;
        }
      }

      appendKnowledge(fileName, extractedText);
      setKnowledgeStatus(`Added "${fileName}" to Knowledge Base.`);
    } catch {
      setKnowledgeStatus('Could not read that file. You can also paste the text directly.');
    } finally {
      setExtractingKnowledge(false);
    }
  };

  const handlePickImage = async () => {
    try {
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.65,
        base64: true,
      });
      if (res.canceled || !res.assets?.[0]) return;
      const asset = res.assets[0];
      setExtractingKnowledge(true);
      setKnowledgeStatus('Reading notes from image...');

      let base64 = asset.base64 ?? '';
      if (!base64 && Platform.OS === 'web' && asset.uri) {
        const resp = await fetch(asset.uri);
        const blob = await resp.blob();
        base64 = await new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onloadend = () => resolve(String(reader.result ?? ''));
          reader.readAsDataURL(blob);
        });
      }

      if (!base64) {
        setKnowledgeStatus('Could not read image data. Please try another image.');
        setExtractingKnowledge(false);
        return;
      }

      if (!requireCoins(consumeCredits, 3, 'Teacher Knowledge Base Image OCR', 'analyzer', router)) { setExtractingKnowledge(false); return; }
      const aiRes = await askMollyAI(
        'Read this image carefully and extract all study notes, definitions, formulas, and key concepts clearly so an AI teacher can teach from them.',
        subjectName.trim() || 'Study Notes',
        undefined,
        undefined,
        undefined,
        educationLevel,
        base64
      );

      const extracted = [aiRes.data.heading, aiRes.data.text, aiRes.data.equation]
        .filter(Boolean)
        .join('\n\n');
      appendKnowledge(asset.fileName || 'Image Notes', extracted);
      setKnowledgeStatus('Extracted notes from image into Knowledge Base.');
    } catch {
      setKnowledgeStatus('Could not extract notes from image. Please try again.');
    } finally {
      setExtractingKnowledge(false);
    }
  };

  const scrollRef = useRef<any>(null);
  const identityRef = useRef<any>(null);
  const styleRef = useRef<any>(null);
  const knowledgeRef = useRef<any>(null);
  const launchRef = useRef<any>(null);

  const scrollToRef = (ref: React.RefObject<any>) => () => {
    const node = ref.current as any;
    const scroller = scrollRef.current as any;
    if (!node || !scroller?.getInnerViewNode) return;
    try {
      node.measureLayout(
        scroller.getInnerViewNode(),
        (_x: number, y: number) => scrollRef.current?.scrollTo({ y: Math.max(0, y - 12), animated: true }),
        () => {}
      );
    } catch {}
  };

  const tourSteps = useMemo<SectionTourStep[]>(
    () => [
      {
        id: 'identity',
        title: 'Name your teacher',
        body: 'Pick an icon, then give your teacher a name and the subject or course they will specialise in.',
        targetRef: identityRef,
        reveal: scrollToRef(identityRef),
      },
      {
        id: 'style',
        title: 'Choose how they teach',
        body: 'Set the education level and teaching style, and add custom instructions like "always quiz me after each explanation".',
        targetRef: styleRef,
        reveal: scrollToRef(styleRef),
      },
      {
        id: 'knowledge',
        title: 'Give them your materials',
        body: 'Add notes or a syllabus here. Your teacher will ground its answers in what you provide.',
        targetRef: knowledgeRef,
        reveal: scrollToRef(knowledgeRef),
      },
      {
        id: 'launch',
        title: 'Launch your teacher',
        body: 'When you are ready, tap this button. You can edit your teacher later.',
        targetRef: launchRef,
        reveal: scrollToRef(launchRef),
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  const handleCreate = () => {
    if (!name.trim() || !subjectName.trim()) {
      Alert.alert('Missing Details', 'Enter a teacher name and subject to continue.');
      return;
    }
    const created = createTeacher({
      name: name.trim(),
      subjectName: subjectName.trim(),
      educationLevel,
      teachingStyle,
      avatarEmoji,
      accentColor: '#7C3AED',
      instructions:
        instructions.trim() ||
        `Act as a ${teachingStyle} tutor for ${subjectName.trim()} (${educationLevel}).`,
      documents: notesContent.trim()
        ? [
            {
              id: `doc-${Date.now()}`,
              title: notesTitle.trim() || 'Uploaded Study Notes',
              content: notesContent.trim(),
              addedAt: new Date().toLocaleDateString(),
            },
          ]
        : [],
    });
    router.replace(`/teachers/${created.id}` as never);
  };

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe} edges={['top']}>
        <BrandHeader showBack title="Create AI Teacher" />
        <ScrollView ref={scrollRef} contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          <AnimatedPressable
            onPress={() => setTourToken((n) => n + 1)}
            accessibilityLabel="Replay tutorial"
            style={[styles.tourBtn, { backgroundColor: colors.surfaceMint }]}
          >
            <Ionicons name="help-circle-outline" size={18} color={colors.mintDark} />
            <Text style={{ color: colors.mintDark, fontWeight: '800', fontSize: 13 }}>Show tutorial</Text>
          </AnimatedPressable>

          <View ref={identityRef} collapsable={false} style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.label, { color: colors.text }]}>Choose Icon</Text>
            <View style={styles.emojiRow}>
              {TEACHER_ICONS.map((iconName) => (
                <AnimatedPressable
                  key={iconName}
                  onPress={() => setAvatarEmoji(iconName)}
                  style={[
                    styles.emojiBtn,
                    {
                      backgroundColor: avatarEmoji === iconName ? colors.surfaceCoralSoft : colors.surfaceMuted,
                      borderColor: avatarEmoji === iconName ? colors.coral : 'transparent',
                    },
                  ]}
                >
                  <Ionicons
                    name={iconName}
                    size={22}
                    color={avatarEmoji === iconName ? colors.coral : colors.text}
                  />
                </AnimatedPressable>
              ))}
            </View>

            <Text style={[styles.label, { color: colors.text }]}>Teacher Name</Text>
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder="e.g., Dr. Ada (Further Math Mentor)"
              placeholderTextColor={colors.textMuted}
              style={[styles.input, { borderColor: colors.border, color: colors.text }]}
            />

            <Text style={[styles.label, { color: colors.text }]}>Subject / Course</Text>
            <TextInput
              value={subjectName}
              onChangeText={setSubjectName}
              placeholder="e.g., GCE 0775 Further Mathematics"
              placeholderTextColor={colors.textMuted}
              style={[styles.input, { borderColor: colors.border, color: colors.text }]}
            />

            <View ref={styleRef} collapsable={false} style={{ gap: 10 }}>
            <Text style={[styles.label, { color: colors.text }]}>Education Level</Text>
            <View style={styles.pillRow}>
              {LEVELS.map((l) => (
                <AnimatedPressable
                  key={l}
                  onPress={() => setEducationLevel(l)}
                  style={[
                    styles.pill,
                    { backgroundColor: educationLevel === l ? colors.coral : colors.surfaceMuted },
                  ]}
                >
                  <Text style={{ fontSize: 12, fontWeight: '700', color: educationLevel === l ? '#FFFFFF' : colors.text }}>
                    {l}
                  </Text>
                </AnimatedPressable>
              ))}
            </View>

            <Text style={[styles.label, { color: colors.text }]}>Teaching Style</Text>
            <View style={{ gap: 6 }}>
              {STYLES.map((s) => (
                <AnimatedPressable
                  key={s}
                  onPress={() => setTeachingStyle(s)}
                  style={[
                    styles.styleRow,
                    {
                      backgroundColor: teachingStyle === s ? colors.surfacePurpleSoft : colors.surfaceMuted,
                      borderColor: teachingStyle === s ? colors.purple : 'transparent',
                    },
                  ]}
                >
                  <Text style={{ fontSize: 13, fontWeight: '700', color: teachingStyle === s ? colors.purple : colors.text }}>
                    {s}
                  </Text>
                </AnimatedPressable>
              ))}
            </View>

            <Text style={[styles.label, { color: colors.text }]}>Custom Instructions (Optional)</Text>
            <TextInput
              value={instructions}
              onChangeText={setInstructions}
              multiline
              placeholder="e.g., Always quiz me after each explanation and show SI units..."
              placeholderTextColor={colors.textMuted}
              style={[styles.textArea, { borderColor: colors.border, color: colors.text }]}
            />
            </View>
          </View>

          <View ref={knowledgeRef} collapsable={false} style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.label, { color: colors.text }]}>Knowledge Base (Optional Notes / Syllabus)</Text>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <AnimatedPressable
                onPress={handlePickDocument}
                disabled={extractingKnowledge}
                style={[styles.uploadBtn, { backgroundColor: colors.surfaceMint, borderColor: colors.border }]}
              >
                <Ionicons name="document-attach-outline" size={16} color={colors.mintDark} />
                <Text style={{ fontSize: 12.5, fontWeight: '800', color: colors.mintDark }}>Upload File / PDF</Text>
              </AnimatedPressable>
              <AnimatedPressable
                onPress={handlePickImage}
                disabled={extractingKnowledge}
                style={[styles.uploadBtn, { backgroundColor: colors.surfacePurpleSoft, borderColor: colors.border }]}
              >
                <Ionicons name="image-outline" size={16} color={colors.purple} />
                <Text style={{ fontSize: 12.5, fontWeight: '800', color: colors.purple }}>Upload Image</Text>
              </AnimatedPressable>
            </View>
            {extractingKnowledge && (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 4 }}>
                <ActivityIndicator size="small" color={colors.coral} />
                <Text style={{ fontSize: 12, color: colors.textSecondary }}>{knowledgeStatus || 'Processing...'}</Text>
              </View>
            )}
            {!extractingKnowledge && knowledgeStatus && (
              <Text style={{ fontSize: 12, color: colors.brandGreen, fontWeight: '700' }}>{knowledgeStatus}</Text>
            )}
            <TextInput
              value={notesTitle}
              onChangeText={setNotesTitle}
              placeholder="Document title (e.g., Chapter 4 Notes)"
              placeholderTextColor={colors.textMuted}
              style={[styles.input, { borderColor: colors.border, color: colors.text }]}
            />
            <TextInput
              value={notesContent}
              onChangeText={setNotesContent}
              multiline
              placeholder="Paste key lecture notes, definitions, or past question excerpts so your teacher grounds answers in your materials..."
              placeholderTextColor={colors.textMuted}
              style={[styles.textArea, { borderColor: colors.border, color: colors.text }]}
            />
          </View>

          <View ref={launchRef} collapsable={false}>
            <AnimatedPressable
              onPress={handleCreate}
              style={[styles.submitBtn, { backgroundColor: colors.coral }]}
            >
              <Text style={styles.submitText}>Launch My AI Teacher</Text>
            </AnimatedPressable>
          </View>
        </ScrollView>
        <SectionTour storageKey="@learnymol_tour_create_teacher_v1" steps={tourSteps} replayToken={tourToken} />
      </SafeAreaView>
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { padding: 16, gap: 14, paddingBottom: 40 },
  card: { borderRadius: 22, borderWidth: 1, padding: 16, gap: 10 },
  label: { fontSize: 13, fontWeight: '800', marginTop: 2 },
  emojiRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  emojiBtn: {
    width: 44,
    height: 44,
    borderRadius: 14,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  input: { borderWidth: 1, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14 },
  textArea: {
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    minHeight: 84,
    textAlignVertical: 'top',
  },
  pillRow: { flexDirection: 'row', gap: 8 },
  pill: { flex: 1, paddingVertical: 9, borderRadius: 999, alignItems: 'center' },
  styleRow: { padding: 11, borderRadius: 14, borderWidth: 1.5 },
  tourBtn: { alignSelf: 'flex-end', flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999 },
  uploadBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 14,
    borderWidth: 1,
  },
  submitBtn: { paddingVertical: 15, borderRadius: 999, alignItems: 'center' },
  submitText: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
});
