import React, { useEffect, useMemo, useState } from 'react';
import {
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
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
import { GCE_AND_UNI_SUBJECTS } from '@/data/gceCatalog';
import { YouTubeVideoSection } from '@/components/YouTubeVideoSection';

const SAVED_TOPICS_KEY = 'learnymol_learnstream_saved_v1';
const RECENT_TOPICS_KEY = 'learnymol_learnstream_recent_v1';

interface SavedTopicEntry {
  subjectId: string;
  subjectName: string;
  level: string;
  topic: string;
}

export default function LearnStreamScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const [search, setSearch] = useState('');
  const [levelFilter, setLevelFilter] = useState<'All' | 'O-Level' | 'A-Level'>('All');
  const [pickerMode, setPickerMode] = useState<'subject' | 'topic' | 'library' | null>(null);
  const [libraryTab, setLibraryTab] = useState<'saved' | 'recent'>('saved');
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>(
    GCE_AND_UNI_SUBJECTS[0]?.id ?? ''
  );
  const [selectedTopic, setSelectedTopic] = useState<string>('');
  const [savedTopics, setSavedTopics] = useState<SavedTopicEntry[]>([]);
  const [recentTopics, setRecentTopics] = useState<SavedTopicEntry[]>([]);

  useEffect(() => {
    AsyncStorage.getItem(SAVED_TOPICS_KEY)
      .then((raw) => {
        if (raw) setSavedTopics(JSON.parse(raw));
      })
      .catch(() => {});
    AsyncStorage.getItem(RECENT_TOPICS_KEY)
      .then((raw) => {
        if (raw) setRecentTopics(JSON.parse(raw));
      })
      .catch(() => {});
  }, []);

  const filteredSubjects = useMemo(() => {
    const q = search.trim().toLowerCase();
    return GCE_AND_UNI_SUBJECTS.filter((s) => {
      if (levelFilter !== 'All' && s.level !== levelFilter) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        (s.topics ?? []).some((t) => t.title.toLowerCase().includes(q))
      );
    });
  }, [search, levelFilter]);

  const activeSubject =
    GCE_AND_UNI_SUBJECTS.find((s) => s.id === selectedSubjectId) ??
    filteredSubjects[0] ??
    GCE_AND_UNI_SUBJECTS[0];

  const topics: string[] = (activeSubject?.topics ?? []).map((t) => t.title);
  const activeTopic =
    selectedTopic && topics.includes(selectedTopic)
      ? selectedTopic
      : topics[0] ?? activeSubject?.name ?? '';

  useEffect(() => {
    if (!activeSubject || !activeTopic) return;
    const entry: SavedTopicEntry = {
      subjectId: activeSubject.id,
      subjectName: activeSubject.name,
      level: activeSubject.level,
      topic: activeTopic,
    };
    setRecentTopics((prev) => {
      const next = [
        entry,
        ...prev.filter((p) => !(p.subjectId === entry.subjectId && p.topic === entry.topic)),
      ].slice(0, 12);
      AsyncStorage.setItem(RECENT_TOPICS_KEY, JSON.stringify(next)).catch(() => {});
      return next;
    });
  }, [activeSubject?.id, activeTopic]);

  const isSaved = savedTopics.some(
    (s) => s.subjectId === activeSubject?.id && s.topic === activeTopic
  );

  const toggleSaveTopic = () => {
    if (!activeSubject || !activeTopic) return;
    const next = isSaved
      ? savedTopics.filter(
          (s) => !(s.subjectId === activeSubject.id && s.topic === activeTopic)
        )
      : [
          {
            subjectId: activeSubject.id,
            subjectName: activeSubject.name,
            level: activeSubject.level,
            topic: activeTopic,
          },
          ...savedTopics,
        ];
    setSavedTopics(next);
    AsyncStorage.setItem(SAVED_TOPICS_KEY, JSON.stringify(next)).catch(() => {});
  };

  const handleExplainWithMolly = () => {
    router.push({
      pathname: '/tools/ask-molly',
      params: {
        subject: activeSubject?.name ?? 'General',
        topic: activeTopic,
        initialQuestion: `Explain "${activeTopic}" in ${activeSubject?.name ?? 'this subject'} clearly for ${activeSubject?.level ?? 'GCE'} with a step-by-step example.`,
      },
    } as never);
  };

  const openEntry = (entry: SavedTopicEntry) => {
    setSelectedSubjectId(entry.subjectId);
    setSelectedTopic(entry.topic);
    setPickerMode(null);
  };

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe} edges={['top']}>
        <BrandHeader showBack title="LearnStream" />

        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 8 }}>
            <AnimatedPressable
              onPress={() => setPickerMode('library')}
              style={[styles.iconPill, { backgroundColor: colors.surface, borderColor: colors.border }]}
            >
              <Ionicons name="albums-outline" size={16} color={colors.text} />
              <Text style={{ color: colors.text, fontSize: 12, fontWeight: '700' }}>Library</Text>
            </AnimatedPressable>
            <AnimatedPressable
              onPress={toggleSaveTopic}
              style={[styles.iconCircle, { backgroundColor: colors.surface, borderColor: colors.border }]}
            >
              <Ionicons
                name={isSaved ? 'bookmark' : 'bookmark-outline'}
                size={18}
                color={isSaved ? colors.coral : colors.text}
              />
            </AnimatedPressable>
          </View>
          {/* Compact Selector Row: Subject + Topic */}
          <View style={styles.selectorRow}>
            <AnimatedPressable
              onPress={() => {
                setSearch('');
                setPickerMode('subject');
              }}
              style={[styles.selectorPill, { backgroundColor: colors.surface, borderColor: colors.border }]}
            >
              <View style={{ flex: 1 }}>
                <Text style={[styles.selectorLabel, { color: colors.textMuted }]}>Subject</Text>
                <Text style={[styles.selectorVal, { color: colors.text }]} numberOfLines={1}>
                  {activeSubject?.name}
                </Text>
              </View>
              <Ionicons name="chevron-down" size={16} color={colors.textMuted} />
            </AnimatedPressable>

            <AnimatedPressable
              onPress={() => setPickerMode('topic')}
              style={[styles.selectorPill, { backgroundColor: colors.surface, borderColor: colors.border }]}
            >
              <View style={{ flex: 1 }}>
                <Text style={[styles.selectorLabel, { color: colors.textMuted }]}>Topic</Text>
                <Text style={[styles.selectorVal, { color: colors.text }]} numberOfLines={1}>
                  {activeTopic}
                </Text>
              </View>
              <Ionicons name="chevron-down" size={16} color={colors.textMuted} />
            </AnimatedPressable>
          </View>

          {/* Compact Explain with Molly bar */}
          <AnimatedPressable
            onPress={handleExplainWithMolly}
            style={[styles.mollyBtn, { backgroundColor: colors.coral }]}
          >
            <Ionicons name="sparkles" size={16} color="#FFFFFF" />
            <Text style={styles.mollyBtnText} numberOfLines={1}>
              Explain &quot;{activeTopic}&quot; with Molly
            </Text>
            <Ionicons name="arrow-forward" size={15} color="#FFFFFF" />
          </AnimatedPressable>

          {/* Vertical YouTube-style Feed */}
          {activeSubject && (
            <YouTubeVideoSection
              subject={activeSubject.name}
              topic={activeTopic}
              level={activeSubject.level === 'A-Level' ? 'A-Level' : 'O-Level'}
              mode="lesson"
              layout="vertical"
            />
          )}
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
                  {pickerMode === 'subject'
                    ? 'Choose Subject'
                    : pickerMode === 'topic'
                      ? `${activeSubject?.name} Topics`
                      : 'Saved & Recent'}
                </Text>
                <TouchableOpacity onPress={() => setPickerMode(null)} hitSlop={10}>
                  <Ionicons name="close" size={22} color={colors.text} />
                </TouchableOpacity>
              </View>

              {pickerMode === 'subject' && (
                <>
                  <View style={[styles.searchBox, { backgroundColor: colors.background, borderColor: colors.border }]}>
                    <Ionicons name="search-outline" size={17} color={colors.textMuted} />
                    <TextInput
                      value={search}
                      onChangeText={setSearch}
                      placeholder="Search subjects..."
                      placeholderTextColor={colors.textMuted}
                      style={[styles.searchInput, { color: colors.text }]}
                    />
                  </View>
                  <View style={styles.levelRow}>
                    {(['All', 'O-Level', 'A-Level'] as const).map((lvl) => {
                      const on = levelFilter === lvl;
                      return (
                        <TouchableOpacity
                          key={lvl}
                          onPress={() => setLevelFilter(lvl)}
                          style={[
                            styles.levelChip,
                            {
                              backgroundColor: on ? colors.coral : colors.background,
                              borderColor: on ? colors.coral : colors.border,
                            },
                          ]}
                        >
                          <Text style={{ color: on ? '#FFFFFF' : colors.textSecondary, fontSize: 12, fontWeight: '700' }}>
                            {lvl}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                  <ScrollView style={styles.modalList}>
                    {filteredSubjects.map((s) => {
                      const active = s.id === activeSubject?.id;
                      return (
                        <TouchableOpacity
                          key={s.id}
                          onPress={() => {
                            setSelectedSubjectId(s.id);
                            setSelectedTopic('');
                            setPickerMode(null);
                          }}
                          style={[
                            styles.modalRow,
                            { borderBottomColor: colors.borderSubtle },
                            active && { backgroundColor: colors.surfaceCoralSoft },
                          ]}
                        >
                          <View style={{ flex: 1 }}>
                            <Text style={[styles.modalRowTitle, { color: colors.text }]}>{s.name}</Text>
                            <Text style={{ color: colors.textMuted, fontSize: 11.5 }}>
                              {s.level} · {s.topics.length} topics
                            </Text>
                          </View>
                          {active && <Ionicons name="checkmark-circle" size={20} color={colors.coral} />}
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>
                </>
              )}

              {pickerMode === 'topic' && (
                <ScrollView style={styles.modalList}>
                  {topics.map((t) => {
                    const active = t === activeTopic;
                    return (
                      <TouchableOpacity
                        key={t}
                        onPress={() => {
                          setSelectedTopic(t);
                          setPickerMode(null);
                        }}
                        style={[
                          styles.modalRow,
                          { borderBottomColor: colors.borderSubtle },
                          active && { backgroundColor: colors.surfaceCoralSoft },
                        ]}
                      >
                        <Text style={[styles.modalRowTitle, { color: colors.text, flex: 1 }]}>{t}</Text>
                        {active && <Ionicons name="checkmark-circle" size={20} color={colors.coral} />}
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              )}

              {pickerMode === 'library' && (
                <>
                  <View style={styles.levelRow}>
                    {[
                      { id: 'saved' as const, label: `Saved (${savedTopics.length})` },
                      { id: 'recent' as const, label: `Recent (${recentTopics.length})` },
                    ].map((t) => {
                      const on = libraryTab === t.id;
                      return (
                        <TouchableOpacity
                          key={t.id}
                          onPress={() => setLibraryTab(t.id)}
                          style={[
                            styles.levelChip,
                            {
                              backgroundColor: on ? colors.coral : colors.background,
                              borderColor: on ? colors.coral : colors.border,
                            },
                          ]}
                        >
                          <Text style={{ color: on ? '#FFFFFF' : colors.textSecondary, fontSize: 12, fontWeight: '700' }}>
                            {t.label}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                  <ScrollView style={styles.modalList}>
                    {(libraryTab === 'saved' ? savedTopics : recentTopics).length === 0 ? (
                      <Text style={{ color: colors.textMuted, textAlign: 'center', paddingVertical: 24 }}>
                        Nothing here yet.
                      </Text>
                    ) : (
                      (libraryTab === 'saved' ? savedTopics : recentTopics).map((entry) => (
                        <TouchableOpacity
                          key={`${entry.subjectId}-${entry.topic}`}
                          onPress={() => openEntry(entry)}
                          style={[styles.modalRow, { borderBottomColor: colors.borderSubtle }]}
                        >
                          <View style={{ flex: 1 }}>
                            <Text style={[styles.modalRowTitle, { color: colors.text }]}>{entry.topic}</Text>
                            <Text style={{ color: colors.textMuted, fontSize: 11.5 }}>
                              {entry.subjectName} · {entry.level}
                            </Text>
                          </View>
                          <Ionicons name="play-circle-outline" size={22} color={colors.coral} />
                        </TouchableOpacity>
                      ))
                    )}
                  </ScrollView>
                </>
              )}
            </View>
          </View>
        </Modal>
      </SafeAreaView>
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { paddingHorizontal: 16, paddingBottom: 40, gap: 12 },
  iconPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  iconCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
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
  mollyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 14,
  },
  mollyBtnText: { color: '#FFFFFF', fontSize: 13.5, fontWeight: '800', flex: 1, textAlign: 'center' },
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
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  searchInput: { flex: 1, fontSize: 14 },
  levelRow: { flexDirection: 'row', gap: 8 },
  levelChip: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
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
