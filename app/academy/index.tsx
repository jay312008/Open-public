import React, { useEffect, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/theme/ThemeContext';
import { ACADEMY_TRACKS, AcademyModule, AcademyTrack } from '@/data/academyCatalog';
import { YouTubeVideoSection } from '@/components/YouTubeVideoSection';

const ACADEMY_PROGRESS_KEY = 'learnymol_academy_completed_v1';

export default function CareerAcademyScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isWide = width >= 820;

  const [selectedTrackId, setSelectedTrackId] = useState<string>(ACADEMY_TRACKS[0].id);
  const [selectedModuleId, setSelectedModuleId] = useState<string>(ACADEMY_TRACKS[0].modules[0].id);
  const [completedIds, setCompletedIds] = useState<string[]>([]);
  const [workspaceCode, setWorkspaceCode] = useState<string>('');

  useEffect(() => {
    AsyncStorage.getItem(ACADEMY_PROGRESS_KEY)
      .then((raw) => {
        if (raw) setCompletedIds(JSON.parse(raw));
      })
      .catch(() => {});
  }, []);

  const activeTrack: AcademyTrack =
    ACADEMY_TRACKS.find((t) => t.id === selectedTrackId) ?? ACADEMY_TRACKS[0];
  const activeModule: AcademyModule =
    activeTrack.modules.find((m) => m.id === selectedModuleId) ?? activeTrack.modules[0];

  useEffect(() => {
    setWorkspaceCode(activeModule.starterCode ?? '');
  }, [activeModule.id]);

  const isUnlocked = (modIndex: number) => {
    if (modIndex === 0) return true;
    const prevMod = activeTrack.modules[modIndex - 1];
    return completedIds.includes(prevMod.id);
  };

  const toggleModuleDone = (modId: string) => {
    const next = completedIds.includes(modId)
      ? completedIds.filter((id) => id !== modId)
      : [...completedIds, modId];
    setCompletedIds(next);
    AsyncStorage.setItem(ACADEMY_PROGRESS_KEY, JSON.stringify(next)).catch(() => {});
  };

  const trackDoneCount = activeTrack.modules.filter((m) => completedIds.includes(m.id)).length;
  const trackPct = Math.round((trackDoneCount / activeTrack.modules.length) * 100);

  const handleAskMolly = () => {
    router.push({
      pathname: '/tools/ask-molly',
      params: {
        subject: activeTrack.title,
        topic: `${activeModule.stage}: ${activeModule.title}`,
        initialQuestion: `I am studying "${activeModule.title}" (${activeModule.stage}) in ${activeTrack.title}. Explain the core concept clearly and help me with this practical task: ${activeModule.projectTask}`,
      },
    } as never);
  };

  const renderModuleList = () => (
    <View style={styles.moduleList}>
      <Text style={[styles.sectionLabel, { color: colors.textMuted }]}>
        Curriculum Sequence ({trackDoneCount}/{activeTrack.modules.length} · {trackPct}%)
      </Text>
      {activeTrack.modules.map((mod, idx) => {
        const unlocked = isUnlocked(idx);
        const done = completedIds.includes(mod.id);
        const active = mod.id === activeModule.id;
        return (
          <TouchableOpacity
            key={mod.id}
            disabled={!unlocked}
            onPress={() => setSelectedModuleId(mod.id)}
            style={[
              styles.modCard,
              {
                backgroundColor: active ? colors.surfaceCoralSoft : colors.surface,
                borderColor: active ? colors.coral : colors.border,
                opacity: unlocked ? 1 : 0.5,
              },
            ]}
          >
            <View style={{ flex: 1 }}>
              <Text style={[styles.stageTag, { color: activeTrack.accentColor }]}>{mod.stage}</Text>
              <Text style={[styles.modTitle, { color: colors.text }]}>{mod.title}</Text>
            </View>
            <Ionicons
              name={!unlocked ? 'lock-closed-outline' : done ? 'checkmark-circle' : 'chevron-forward'}
              size={20}
              color={done ? colors.mintDark : colors.textMuted}
            />
          </TouchableOpacity>
        );
      })}
    </View>
  );

  const renderWorkspace = () => (
    <View style={styles.workspaceCol}>
      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Text style={[styles.stageTag, { color: activeTrack.accentColor }]}>
          {activeTrack.title} · {activeModule.stage}
        </Text>
        <Text style={[styles.wsTitle, { color: colors.text }]}>{activeModule.title}</Text>
        <Text style={[styles.wsSub, { color: colors.textSecondary }]}>{activeModule.summary}</Text>

        <View style={[styles.taskBox, { backgroundColor: colors.background, borderColor: colors.border }]}>
          <Text style={[styles.taskLabel, { color: colors.coral }]}>Practical Project Task</Text>
          <Text style={[styles.taskText, { color: colors.text }]}>{activeModule.projectTask}</Text>
        </View>

        {activeModule.starterCode !== undefined && (
          <View style={styles.codeBox}>
            <Text style={[styles.sectionLabel, { color: colors.textMuted }]}>
              {isWide ? 'PC Code Workspace' : 'Code Scratchpad'}
            </Text>
            <TextInput
              multiline
              value={workspaceCode}
              onChangeText={setWorkspaceCode}
              style={[
                styles.codeInput,
                { backgroundColor: colors.background, color: colors.text, borderColor: colors.border },
              ]}
              autoCapitalize="none"
              autoCorrect={false}
            />
          </View>
        )}

        <View style={styles.wsActions}>
          <TouchableOpacity
            onPress={() => toggleModuleDone(activeModule.id)}
            style={[
              styles.doneBtn,
              {
                backgroundColor: completedIds.includes(activeModule.id)
                  ? colors.mintDark
                  : colors.surfaceMuted,
              },
            ]}
          >
            <Ionicons
              name={completedIds.includes(activeModule.id) ? 'checkmark-circle' : 'ellipse-outline'}
              size={16}
              color={completedIds.includes(activeModule.id) ? '#FFFFFF' : colors.text}
            />
            <Text
              style={{
                color: completedIds.includes(activeModule.id) ? '#FFFFFF' : colors.text,
                fontSize: 13,
                fontWeight: '700',
              }}
            >
              {completedIds.includes(activeModule.id) ? 'Completed' : 'Mark Complete'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity onPress={handleAskMolly} style={[styles.mollyBtn, { backgroundColor: colors.coral }]}>
            <Ionicons name="sparkles" size={16} color="#FFFFFF" />
            <Text style={styles.mollyBtnText}>Ask Molly Companion</Text>
          </TouchableOpacity>
        </View>
      </View>

      <YouTubeVideoSection
        subject={activeTrack.title}
        topic={activeModule.videoTopic}
        level="O-Level"
        mode="lesson"
      />
    </View>
  );

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <TouchableOpacity onPress={() => router.back()} hitSlop={10}>
          <Ionicons name="arrow-back" size={22} color={colors.text} />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={[styles.title, { color: colors.text }]}>Career &amp; Skills Academy</Text>
          <Text style={[styles.subtitle, { color: colors.textMuted }]}>
            Structured paths: Foundations → Projects &amp; Portfolio
          </Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* Track Selector */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.trackRow}>
          {ACADEMY_TRACKS.map((track) => {
            const active = track.id === activeTrack.id;
            return (
              <TouchableOpacity
                key={track.id}
                onPress={() => {
                  setSelectedTrackId(track.id);
                  setSelectedModuleId(track.modules[0].id);
                }}
                style={[
                  styles.trackChip,
                  {
                    backgroundColor: active ? track.accentColor : colors.surface,
                    borderColor: active ? track.accentColor : colors.border,
                  },
                ]}
              >
                <Text style={{ color: active ? '#FFFFFF' : colors.text, fontSize: 13, fontWeight: '700' }}>
                  {track.title}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {isWide ? (
          <View style={styles.wideGrid}>
            <View style={styles.wideLeft}>{renderModuleList()}</View>
            <View style={styles.wideRight}>{renderWorkspace()}</View>
          </View>
        ) : (
          <View style={{ gap: 14 }}>
            {renderModuleList()}
            {renderWorkspace()}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  title: { fontSize: 18, fontWeight: '800' },
  subtitle: { fontSize: 12 },
  scroll: { padding: 16, gap: 14, paddingBottom: 40 },
  trackRow: { gap: 8 },
  trackChip: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8 },
  wideGrid: { flexDirection: 'row', gap: 16, alignItems: 'flex-start' },
  wideLeft: { width: 320 },
  wideRight: { flex: 1 },
  moduleList: { gap: 8 },
  sectionLabel: { fontSize: 11.5, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.4 },
  modCard: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 14, padding: 12, gap: 10 },
  stageTag: { fontSize: 11, fontWeight: '800', textTransform: 'uppercase' },
  modTitle: { fontSize: 13.5, fontWeight: '700', marginTop: 2 },
  workspaceCol: { gap: 14 },
  card: { borderWidth: 1, borderRadius: 16, padding: 14, gap: 10 },
  wsTitle: { fontSize: 17, fontWeight: '800' },
  wsSub: { fontSize: 13, lineHeight: 19 },
  taskBox: { borderWidth: 1, borderRadius: 12, padding: 12, gap: 4 },
  taskLabel: { fontSize: 11.5, fontWeight: '800', textTransform: 'uppercase' },
  taskText: { fontSize: 13, fontWeight: '600', lineHeight: 18 },
  codeBox: { gap: 6 },
  codeInput: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    fontSize: 12.5,
    minHeight: 100,
    textAlignVertical: 'top',
  },
  wsActions: { flexDirection: 'row', gap: 10, flexWrap: 'wrap' },
  doneBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 11 },
  mollyBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderRadius: 12, paddingVertical: 11, minWidth: 160 },
  mollyBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
});
