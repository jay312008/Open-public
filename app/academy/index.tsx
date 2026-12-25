import React, { useEffect, useState } from 'react';
import {
  Modal,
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
import { AppBackground } from '@/components/AppBackground';
import { BrandHeader } from '@/components/BrandHeader';
import { AnimatedPressable } from '@/components/AnimatedPressable';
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
  const [pickerMode, setPickerMode] = useState<'track' | 'stage' | null>(null);

  useEffect(() => {
    AsyncStorage.getItem(ACADEMY_PROGRESS_KEY)
      .then((raw) => {
        if (raw) setCompletedIds(JSON.parse(raw));
      })
      .catch(() => {});
  }, []);

  const activeTrack: AcademyTrack =
    ACADEMY_TRACKS.find((t) => t.id === selectedTrackId) ?? ACADEMY_TRACKS[0];
  const activeModuleIndex = Math.max(
    0,
    activeTrack.modules.findIndex((m) => m.id === selectedModuleId)
  );
  const activeModule: AcademyModule = activeTrack.modules[activeModuleIndex] ?? activeTrack.modules[0];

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

  const renderWorkspace = () => (
    <View style={styles.workspaceCol}>
      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <View style={styles.cardTopRow}>
          <View style={[styles.stagePill, { backgroundColor: `${activeTrack.accentColor}18` }]}>
            <Text style={[styles.stageTag, { color: activeTrack.accentColor }]}>
              {activeModule.stage}
            </Text>
          </View>
          <Text style={{ color: colors.textMuted, fontSize: 12, fontWeight: '700' }}>
            {trackDoneCount}/{activeTrack.modules.length} ({trackPct}%)
          </Text>
        </View>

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
          <AnimatedPressable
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
          </AnimatedPressable>

          <AnimatedPressable onPress={handleAskMolly} style={[styles.mollyBtn, { backgroundColor: colors.coral }]}>
            <Ionicons name="sparkles" size={16} color="#FFFFFF" />
            <Text style={styles.mollyBtnText}>Ask Molly Companion</Text>
          </AnimatedPressable>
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
    <AppBackground>
      <SafeAreaView style={styles.safe} edges={['top']}>
        <BrandHeader showBack title="Career Academy" />

        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          {/* Compact Selector Row: Track + Stage */}
          <View style={styles.selectorRow}>
            <AnimatedPressable
              onPress={() => setPickerMode('track')}
              style={[styles.selectorPill, { backgroundColor: colors.surface, borderColor: colors.border }]}
            >
              <View style={{ flex: 1 }}>
                <Text style={[styles.selectorLabel, { color: colors.textMuted }]}>Career Path</Text>
                <Text style={[styles.selectorVal, { color: colors.text }]} numberOfLines={1}>
                  {activeTrack.title}
                </Text>
              </View>
              <Ionicons name="chevron-down" size={16} color={colors.textMuted} />
            </AnimatedPressable>

            <AnimatedPressable
              onPress={() => setPickerMode('stage')}
              style={[styles.selectorPill, { backgroundColor: colors.surface, borderColor: colors.border }]}
            >
              <View style={{ flex: 1 }}>
                <Text style={[styles.selectorLabel, { color: colors.textMuted }]}>
                  Stage {activeModuleIndex + 1}/{activeTrack.modules.length}
                </Text>
                <Text style={[styles.selectorVal, { color: colors.text }]} numberOfLines={1}>
                  {activeModule.stage}
                </Text>
              </View>
              <Ionicons name="chevron-down" size={16} color={colors.textMuted} />
            </AnimatedPressable>
          </View>

          {renderWorkspace()}
        </ScrollView>

        {/* Bottom-Sheet Picker Modal */}
        <Modal
          visible={pickerMode !== null}
          transparent
          animationType="slide"
          onRequestClose={() => setPickerMode(null)}
        >
          <View style={styles.modalBackdrop}>
            <View style={[styles.modalSheet, { backgroundColor: colors.surface }]}>
              <View style={[styles.modalHeader, { borderBottomColor: colors.border }]}>
                <Text style={[styles.modalTitle, { color: colors.text }]}>
                  {pickerMode === 'track' ? 'Choose Career Path' : `${activeTrack.title} Stages`}
                </Text>
                <TouchableOpacity onPress={() => setPickerMode(null)} hitSlop={10}>
                  <Ionicons name="close" size={22} color={colors.text} />
                </TouchableOpacity>
              </View>

              <ScrollView style={styles.modalList}>
                {pickerMode === 'track'
                  ? ACADEMY_TRACKS.map((track) => {
                      const active = track.id === activeTrack.id;
                      return (
                        <TouchableOpacity
                          key={track.id}
                          onPress={() => {
                            setSelectedTrackId(track.id);
                            setSelectedModuleId(track.modules[0].id);
                            setPickerMode(null);
                          }}
                          style={[
                            styles.modalRow,
                            { borderBottomColor: colors.borderSubtle },
                            active && { backgroundColor: colors.surfaceCoralSoft },
                          ]}
                        >
                          <View style={{ flex: 1 }}>
                            <Text style={[styles.modalRowTitle, { color: colors.text }]}>{track.title}</Text>
                            <Text style={{ color: colors.textMuted, fontSize: 11.5 }}>{track.tagline}</Text>
                          </View>
                          {active && <Ionicons name="checkmark-circle" size={20} color={colors.coral} />}
                        </TouchableOpacity>
                      );
                    })
                  : activeTrack.modules.map((mod, idx) => {
                      const unlocked = isUnlocked(idx);
                      const done = completedIds.includes(mod.id);
                      const active = mod.id === activeModule.id;
                      return (
                        <TouchableOpacity
                          key={mod.id}
                          disabled={!unlocked}
                          onPress={() => {
                            setSelectedModuleId(mod.id);
                            setPickerMode(null);
                          }}
                          style={[
                            styles.modalRow,
                            { borderBottomColor: colors.borderSubtle, opacity: unlocked ? 1 : 0.5 },
                            active && { backgroundColor: colors.surfaceCoralSoft },
                          ]}
                        >
                          <View style={{ flex: 1 }}>
                            <Text style={[styles.stageTag, { color: activeTrack.accentColor }]}>{mod.stage}</Text>
                            <Text style={[styles.modalRowTitle, { color: colors.text }]}>{mod.title}</Text>
                          </View>
                          <Ionicons
                            name={!unlocked ? 'lock-closed-outline' : done ? 'checkmark-circle' : 'chevron-forward'}
                            size={20}
                            color={done ? colors.mintDark : colors.textMuted}
                          />
                        </TouchableOpacity>
                      );
                    })}
              </ScrollView>
            </View>
          </View>
        </Modal>
      </SafeAreaView>
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { paddingHorizontal: 16, paddingBottom: 40, gap: 12 },
  selectorRow: { flexDirection: 'row', gap: 10 },
  selectorPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  selectorLabel: { fontSize: 10.5, fontWeight: '700', textTransform: 'uppercase' },
  selectorVal: { fontSize: 13.5, fontWeight: '800', marginTop: 1 },
  workspaceCol: { gap: 14 },
  card: { borderWidth: 1, borderRadius: 20, padding: 15, gap: 10 },
  cardTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  stagePill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  stageTag: { fontSize: 11, fontWeight: '800', textTransform: 'uppercase' },
  wsTitle: { fontSize: 17, fontWeight: '800' },
  wsSub: { fontSize: 13, lineHeight: 19 },
  taskBox: { borderWidth: 1, borderRadius: 12, padding: 12, gap: 4 },
  taskLabel: { fontSize: 11.5, fontWeight: '800', textTransform: 'uppercase' },
  taskText: { fontSize: 13, fontWeight: '600', lineHeight: 18 },
  sectionLabel: { fontSize: 11.5, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.4 },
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
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 16,
    maxHeight: '78%',
    gap: 12,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  modalTitle: { fontSize: 16.5, fontWeight: '800' },
  modalList: { maxHeight: 380 },
  modalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 10,
    borderRadius: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  modalRowTitle: { fontSize: 14, fontWeight: '700' },
});
