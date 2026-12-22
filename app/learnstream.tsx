import React, { useEffect, useMemo, useState } from 'react';
import {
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
  const [tab, setTab] = useState<'discover' | 'saved' | 'recent'>('discover');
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
    filteredSubjects.find((s) => s.id === selectedSubjectId) ??
    filteredSubjects[0] ??
    GCE_AND_UNI_SUBJECTS[0];

  const topics: string[] = (activeSubject?.topics ?? []).map((t) => t.title);
  const activeTopic =
    selectedTopic && topics.includes(selectedTopic)
      ? selectedTopic
      : topics[0] ?? activeSubject?.name ?? '';

  // Record recently viewed topic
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
    setTab('discover');
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <TouchableOpacity onPress={() => router.back()} hitSlop={10}>
          <Ionicons name="arrow-back" size={22} color={colors.text} />
        </TouchableOpacity>
        <View style={styles.headerText}>
          <Text style={[styles.title, { color: colors.text }]}>LearnStream</Text>
          <Text style={[styles.subtitle, { color: colors.textMuted }]}>
            Curated video library for GCE O-Level &amp; A-Level
          </Text>
        </View>
        <TouchableOpacity onPress={toggleSaveTopic} hitSlop={10}>
          <Ionicons
            name={isSaved ? 'bookmark' : 'bookmark-outline'}
            size={22}
            color={isSaved ? colors.coral : colors.text}
          />
        </TouchableOpacity>
      </View>

      {/* Top Mode Tabs */}
      <View style={[styles.tabBar, { borderBottomColor: colors.border }]}>
        {[
          { id: 'discover' as const, label: 'Discover' },
          { id: 'saved' as const, label: `Saved (${savedTopics.length})` },
          { id: 'recent' as const, label: `Recent (${recentTopics.length})` },
        ].map((t) => {
          const active = tab === t.id;
          return (
            <TouchableOpacity
              key={t.id}
              onPress={() => setTab(t.id)}
              style={[
                styles.tabBtn,
                active && { borderBottomColor: colors.coral, borderBottomWidth: 2 },
              ]}
            >
              <Text style={[styles.tabText, { color: active ? colors.coral : colors.textMuted }]}>
                {t.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {tab === 'discover' ? (
          <>
            {/* Search */}
            <View
              style={[
                styles.searchBox,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <Ionicons name="search-outline" size={18} color={colors.textMuted} />
              <TextInput
                value={search}
                onChangeText={setSearch}
                placeholder="Search subjects or topics..."
                placeholderTextColor={colors.textMuted}
                style={[styles.searchInput, { color: colors.text }]}
              />
            </View>

            {/* Level Filter */}
            <View style={styles.levelRow}>
              {(['All', 'O-Level', 'A-Level'] as const).map((lvl) => {
                const active = levelFilter === lvl;
                return (
                  <TouchableOpacity
                    key={lvl}
                    onPress={() => setLevelFilter(lvl)}
                    style={[
                      styles.levelChip,
                      {
                        backgroundColor: active ? colors.surfaceCoralSoft : colors.surface,
                        borderColor: active ? colors.coral : colors.border,
                      },
                    ]}
                  >
                    <Text
                      style={{
                        color: active ? colors.coral : colors.textSecondary,
                        fontSize: 12,
                        fontWeight: '700',
                      }}
                    >
                      {lvl}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Subject chips */}
            <Text style={[styles.sectionLabel, { color: colors.textMuted }]}>Subjects</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipRow}>
              {filteredSubjects.map((subj) => {
                const active = subj.id === activeSubject?.id;
                return (
                  <TouchableOpacity
                    key={subj.id}
                    onPress={() => {
                      setSelectedSubjectId(subj.id);
                      setSelectedTopic('');
                    }}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: active ? colors.coral : colors.surface,
                        borderColor: active ? colors.coral : colors.border,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        { color: active ? '#FFFFFF' : colors.text },
                      ]}
                    >
                      {subj.name}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {/* Topic chips */}
            {topics.length > 0 && (
              <>
                <Text style={[styles.sectionLabel, { color: colors.textMuted }]}>Topics</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipRow}>
                  {topics.map((topic) => {
                    const active = topic === activeTopic;
                    return (
                      <TouchableOpacity
                        key={topic}
                        onPress={() => setSelectedTopic(topic)}
                        style={[
                          styles.chip,
                          {
                            backgroundColor: active ? `${colors.coral}20` : colors.surface,
                            borderColor: active ? colors.coral : colors.border,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.chipText,
                            { color: active ? colors.coral : colors.text },
                          ]}
                        >
                          {topic}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              </>
            )}

            {/* Explain with Molly CTA */}
            <TouchableOpacity
              onPress={handleExplainWithMolly}
              style={[styles.mollyBtn, { backgroundColor: colors.coral }]}
            >
              <Ionicons name="sparkles" size={16} color="#FFFFFF" />
              <Text style={styles.mollyBtnText}>
                Explain &quot;{activeTopic}&quot; with Molly
              </Text>
            </TouchableOpacity>

            {/* Embedded YouTube videos */}
            {activeSubject && (
              <YouTubeVideoSection
                subject={activeSubject.name}
                topic={activeTopic}
                level={activeSubject.level === 'A-Level' ? 'A-Level' : 'O-Level'}
                mode="lesson"
              />
            )}
          </>
        ) : (
          <View style={{ gap: 10 }}>
            {(tab === 'saved' ? savedTopics : recentTopics).length === 0 ? (
              <View style={[styles.emptyCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <Ionicons name="videocam-outline" size={28} color={colors.textMuted} />
                <Text style={[styles.emptyTitle, { color: colors.text }]}>
                  {tab === 'saved' ? 'No Saved Topics Yet' : 'No Recent Topics Yet'}
                </Text>
                <Text style={[styles.emptySub, { color: colors.textSecondary }]}>
                  {tab === 'saved'
                    ? 'Tap the bookmark icon on any topic to save it for quick revision.'
                    : 'Topics you browse in LearnStream appear here so you can continue watching.'}
                </Text>
              </View>
            ) : (
              (tab === 'saved' ? savedTopics : recentTopics).map((entry) => (
                <TouchableOpacity
                  key={`${entry.subjectId}-${entry.topic}`}
                  onPress={() => openEntry(entry)}
                  style={[styles.entryCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.entryTopic, { color: colors.text }]}>{entry.topic}</Text>
                    <Text style={[styles.entrySub, { color: colors.textMuted }]}>
                      {entry.subjectName} · {entry.level}
                    </Text>
                  </View>
                  <Ionicons name="play-circle-outline" size={24} color={colors.coral} />
                </TouchableOpacity>
              ))
            )}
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
  headerText: { flex: 1 },
  title: { fontSize: 18, fontWeight: '800' },
  subtitle: { fontSize: 12 },
  tabBar: { flexDirection: 'row', borderBottomWidth: StyleSheet.hairlineWidth, paddingHorizontal: 16 },
  tabBtn: { flex: 1, alignItems: 'center', paddingVertical: 10 },
  tabText: { fontSize: 13, fontWeight: '700' },
  content: { padding: 16, gap: 12 },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  searchInput: { flex: 1, fontSize: 14 },
  levelRow: { flexDirection: 'row', gap: 8 },
  levelChip: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
  sectionLabel: { fontSize: 12, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.4, marginTop: 4 },
  chipRow: { flexGrow: 0 },
  chip: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 7, marginRight: 8 },
  chipText: { fontSize: 13, fontWeight: '600' },
  mollyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 12,
    paddingVertical: 12,
    marginVertical: 4,
  },
  mollyBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  emptyCard: { borderWidth: 1, borderRadius: 16, padding: 24, alignItems: 'center', gap: 8 },
  emptyTitle: { fontSize: 15, fontWeight: '800' },
  emptySub: { fontSize: 13, textAlign: 'center', lineHeight: 18 },
  entryCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
    gap: 12,
  },
  entryTopic: { fontSize: 14.5, fontWeight: '700' },
  entrySub: { fontSize: 12, marginTop: 2 },
});
