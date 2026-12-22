import React, { useMemo, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/theme/ThemeContext';
import { GCE_AND_UNI_SUBJECTS } from '@/data/gceCatalog';
import { YouTubeVideoSection } from '@/components/YouTubeVideoSection';

export default function LearnStreamScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const [search, setSearch] = useState('');
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>(
    GCE_AND_UNI_SUBJECTS[0]?.id ?? ''
  );
  const [selectedTopic, setSelectedTopic] = useState<string>('');

  const filteredSubjects = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return GCE_AND_UNI_SUBJECTS;
    return GCE_AND_UNI_SUBJECTS.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        (s.topics ?? []).some((t) => t.title.toLowerCase().includes(q))
    );
  }, [search]);

  const activeSubject =
    filteredSubjects.find((s) => s.id === selectedSubjectId) ??
    filteredSubjects[0] ??
    GCE_AND_UNI_SUBJECTS[0];

  const topics: string[] = (activeSubject?.topics ?? []).map((t) => t.title);
  const activeTopic =
    selectedTopic && topics.includes(selectedTopic)
      ? selectedTopic
      : topics[0] ?? activeSubject?.name ?? '';

  const handleExplainWithMolly = () => {
    router.push({
      pathname: '/tools/ask-molly',
      params: {
        subject: activeSubject?.name ?? 'General',
        topic: activeTopic,
      },
    } as never);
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
            Curated video library for GCE O-Level & A-Level
          </Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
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
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerText: {
    flex: 1,
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
  },
  subtitle: {
    fontSize: 12,
  },
  content: {
    padding: 16,
    gap: 12,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    marginTop: 4,
  },
  chipRow: {
    flexGrow: 0,
  },
  chip: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 7,
    marginRight: 8,
  },
  chipText: {
    fontSize: 13,
    fontWeight: '600',
  },
  mollyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 12,
    paddingVertical: 12,
    marginVertical: 4,
  },
  mollyBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
});
