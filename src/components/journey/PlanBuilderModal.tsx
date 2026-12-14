import React, { useMemo, useState } from 'react';
import { Modal, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ExamType, JourneyPlan, KnowledgeLevel, LearningPace, SubjectItem } from '@/types/models';
import { CreatePlanInput, useApp } from '@/store/AppContext';
import { useTheme } from '@/theme/ThemeContext';
import { AnimatedPressable } from '@/components/AnimatedPressable';

interface PlanBuilderModalProps {
  visible: boolean;
  existingPlan: JourneyPlan | null;
  onClose: () => void;
  onCreated: () => void;
}

const EXAM_TYPES: ExamType[] = [
  'GCE O-Level',
  'GCE A-Level',
  'University Exam',
  'Class Exam',
  'Custom Exam',
  'Personal Learning Goal',
];

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const PACES: LearningPace[] = ['Relaxed', 'Balanced', 'Intensive'];
const LEVELS: KnowledgeLevel[] = ['Beginner', 'Intermediate', 'Advanced'];
type LevelFilter = 'O-Level' | 'A-Level' | 'University' | 'All';
const LEVEL_TABS: LevelFilter[] = ['O-Level', 'A-Level', 'University', 'All'];

function normalizeSubjectLevel(level: string): 'O-Level' | 'A-Level' | 'University' {
  const low = level.toLowerCase();
  if (low.includes('a-level')) return 'A-Level';
  if (low.includes('univ')) return 'University';
  return 'O-Level';
}

export function PlanBuilderModal({
  visible,
  existingPlan,
  onClose,
  onCreated,
}: PlanBuilderModalProps) {
  const { colors, isDark } = useTheme();
  const { subjects, profile, generateJourneyPlan } = useApp();

  const defaultLevelTab: LevelFilter = useMemo(() => {
    const raw = (profile.educationLevel || '').toLowerCase();
    if (raw.includes('a-level')) return 'A-Level';
    if (raw.includes('univ')) return 'University';
    if (raw.includes('o-level')) return 'O-Level';
    return 'All';
  }, [profile.educationLevel]);

  const [goalName, setGoalName] = useState(existingPlan?.goalName ?? 'Final Exam Prep');
  const [examType, setExamType] = useState<ExamType>(existingPlan?.examType ?? 'Class Exam');
  const [examDate, setExamDate] = useState(existingPlan?.examDate ?? '2026-12-20');
  const [selectedSubjectIds, setSelectedSubjectIds] = useState<string[]>(
    existingPlan?.selectedSubjectIds ??
      (profile.selectedSubjectIds && profile.selectedSubjectIds.length > 0
        ? profile.selectedSubjectIds.slice(0, 4)
        : ['math', 'chem'])
  );
  const [subjectSearch, setSubjectSearch] = useState('');
  const [levelFilter, setLevelFilter] = useState<LevelFilter>(defaultLevelTab);
  const [selectedTopicIds, setSelectedTopicIds] = useState<string[]>(
    existingPlan?.selectedTopicIds ?? []
  );
  const [knowledgeLevel, setKnowledgeLevel] = useState<KnowledgeLevel>(
    existingPlan?.knowledgeLevel ?? 'Intermediate'
  );
  const [availableDays, setAvailableDays] = useState<string[]>(
    existingPlan?.availableDays ?? ['Mon', 'Tue', 'Wed', 'Thu', 'Fri']
  );
  const [dailyStudyMinutes, setDailyStudyMinutes] = useState(
    String(existingPlan?.dailyStudyMinutes ?? 45)
  );
  const [difficultAreas, setDifficultAreas] = useState(existingPlan?.difficultAreas ?? '');
  const [pace, setPace] = useState<LearningPace>(existingPlan?.pace ?? 'Balanced');

  const handleSelectExamType = (type: ExamType) => {
    setExamType(type);
    if (type === 'GCE O-Level') setLevelFilter('O-Level');
    else if (type === 'GCE A-Level') setLevelFilter('A-Level');
    else if (type === 'University Exam') setLevelFilter('University');
  };

  const toggleSubject = (id: string) => {
    setSelectedSubjectIds((prev) =>
      prev.includes(id) ? prev.filter((s) => s !== id) : [...prev, id]
    );
  };

  const toggleTopic = (id: string) => {
    setSelectedTopicIds((prev) =>
      prev.includes(id) ? prev.filter((t) => t !== id) : [...prev, id]
    );
  };

  const toggleDay = (d: string) => {
    setAvailableDays((prev) => (prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d]));
  };

  const levelCounts = useMemo(() => {
    const counts: Record<LevelFilter, number> = {
      'O-Level': 0,
      'A-Level': 0,
      University: 0,
      All: subjects.length,
    };
    subjects.forEach((s) => {
      counts[normalizeSubjectLevel(s.level)] += 1;
    });
    return counts;
  }, [subjects]);

  const groupedSubjects = useMemo(() => {
    const q = subjectSearch.trim().toLowerCase();
    const filtered = subjects
      .filter((s) => {
        if (levelFilter !== 'All' && normalizeSubjectLevel(s.level) !== levelFilter) {
          return false;
        }
        if (!q) return true;
        return (
          s.name.toLowerCase().includes(q) ||
          s.id.toLowerCase().includes(q) ||
          (s.code?.toLowerCase().includes(q) ?? false)
        );
      })
      .sort((a, b) => a.name.localeCompare(b.name));

    const groups: { level: 'O-Level' | 'A-Level' | 'University'; items: SubjectItem[] }[] = [];
    (['O-Level', 'A-Level', 'University'] as const).forEach((lvl) => {
      const items = filtered.filter((s) => normalizeSubjectLevel(s.level) === lvl);
      if (items.length > 0) groups.push({ level: lvl, items });
    });
    return groups;
  }, [subjects, levelFilter, subjectSearch]);

  const candidateTopics = subjects
    .filter((s) => selectedSubjectIds.includes(s.id))
    .flatMap((s) => s.topics.map((t) => ({ ...t, subjectName: s.name })));

  const handleGenerate = () => {
    if (!goalName.trim() || selectedSubjectIds.length === 0) return;
    const input: CreatePlanInput = {
      goalName: goalName.trim(),
      examType,
      examDate: examDate.trim() || '2026-12-20',
      selectedSubjectIds,
      selectedTopicIds,
      knowledgeLevel,
      availableDays: availableDays.length > 0 ? availableDays : ['Mon', 'Wed', 'Fri'],
      dailyStudyMinutes: Math.max(15, Number(dailyStudyMinutes) || 45),
      difficultAreas: difficultAreas.trim(),
      pace,
    };
    generateJourneyPlan(input);
    onCreated();
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet">
      <View style={[styles.root, { backgroundColor: colors.background }]}>
        <View style={[styles.header, { borderBottomColor: colors.border }]}>
          <Text style={[styles.headerTitle, { color: colors.text }]}>
            {existingPlan ? 'Edit Study Plan' : 'Generate Your Journey'}
          </Text>
          <AnimatedPressable onPress={onClose} style={styles.closeBtn}>
            <Ionicons name="close" size={24} color={colors.text} />
          </AnimatedPressable>
        </View>

        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          <Text style={[styles.label, { color: colors.text }]}>Examination or Learning Goal</Text>
          <TextInput
            value={goalName}
            onChangeText={setGoalName}
            placeholder="e.g., Term 2 Science Exam"
            placeholderTextColor={colors.textMuted}
            style={[styles.input, { backgroundColor: colors.surface, color: colors.text, borderColor: colors.border }]}
          />

          <Text style={[styles.label, { color: colors.text }]}>Exam Type</Text>
          <View style={styles.chipWrap}>
            {EXAM_TYPES.map((type) => {
              const active = examType === type;
              return (
                <AnimatedPressable
                  key={type}
                  onPress={() => handleSelectExamType(type)}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: active ? colors.coral : colors.surface,
                      borderColor: active ? colors.coral : colors.border,
                    },
                  ]}
                >
                  <Text style={{ color: active ? '#FFFFFF' : colors.text, fontSize: 12.5, fontWeight: '700' }}>
                    {type}
                  </Text>
                </AnimatedPressable>
              );
            })}
          </View>

          <Text style={[styles.label, { color: colors.text }]}>Target Exam Date (YYYY-MM-DD)</Text>
          <TextInput
            value={examDate}
            onChangeText={setExamDate}
            placeholder="2026-12-20"
            placeholderTextColor={colors.textMuted}
            style={[styles.input, { backgroundColor: colors.surface, color: colors.text, borderColor: colors.border }]}
          />

          {/* Organized Subject Picker: Header + Count + Search + Level Tabs + Grouped List */}
          <View style={styles.subjectHeaderRow}>
            <Text style={[styles.label, { color: colors.text, marginTop: 0 }]}>Select Subjects</Text>
            <View style={[styles.countBadge, { backgroundColor: colors.surfaceMint }]}>
              <Text style={{ color: colors.mintDark, fontSize: 11.5, fontWeight: '800' }}>
                {selectedSubjectIds.length} selected
              </Text>
            </View>
          </View>

          <View
            style={[
              styles.searchRow,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Ionicons name="search-outline" size={18} color={colors.textSecondary} />
            <TextInput
              value={subjectSearch}
              onChangeText={setSubjectSearch}
              placeholder="Search subjects (e.g. ICT, Physics, 0796)..."
              placeholderTextColor={colors.textMuted}
              style={[styles.searchInput, { color: colors.text }]}
              accessibilityLabel="Search subjects"
            />
            {subjectSearch.length > 0 && (
              <AnimatedPressable onPress={() => setSubjectSearch('')} accessibilityLabel="Clear search">
                <Ionicons name="close-circle" size={18} color={colors.textMuted} />
              </AnimatedPressable>
            )}
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.levelTabsRow}
          >
            {LEVEL_TABS.map((lvl) => {
              const active = levelFilter === lvl;
              return (
                <AnimatedPressable
                  key={lvl}
                  onPress={() => setLevelFilter(lvl)}
                  style={[
                    styles.levelTab,
                    {
                      backgroundColor: active ? colors.mintDark : colors.surface,
                      borderColor: active ? colors.mintDark : colors.border,
                    },
                  ]}
                >
                  <Text
                    style={{
                      color: active ? '#FFFFFF' : colors.textSecondary,
                      fontSize: 12,
                      fontWeight: '700',
                    }}
                  >
                    {lvl} ({levelCounts[lvl]})
                  </Text>
                </AnimatedPressable>
              );
            })}
          </ScrollView>

          {groupedSubjects.length === 0 ? (
            <View
              style={[
                styles.emptySubjectsBox,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <Ionicons name="search-outline" size={22} color={colors.textMuted} />
              <Text style={{ color: colors.textSecondary, fontSize: 13, fontWeight: '600' }}>
                No subjects match &ldquo;{subjectSearch}&rdquo; in {levelFilter}.
              </Text>
              {levelFilter !== 'All' && (
                <AnimatedPressable onPress={() => setLevelFilter('All')}>
                  <Text style={{ color: colors.coral, fontSize: 12.5, fontWeight: '800' }}>
                    Search across All Levels
                  </Text>
                </AnimatedPressable>
              )}
            </View>
          ) : (
            <View style={{ gap: 12 }}>
              {groupedSubjects.map((group) => (
                <View key={group.level} style={{ gap: 7 }}>
                  <View style={styles.groupHeaderRow}>
                    <View style={[styles.groupDot, { backgroundColor: colors.mintDark }]} />
                    <Text style={[styles.groupTitle, { color: colors.textSecondary }]}>
                      {group.level} ({group.items.length})
                    </Text>
                  </View>
                  <View style={styles.subjectList}>
                    {group.items.map((sub) => {
                      const active = selectedSubjectIds.includes(sub.id);
                      return (
                        <AnimatedPressable
                          key={sub.id}
                          onPress={() => toggleSubject(sub.id)}
                          style={[
                            styles.subjectRow,
                            {
                              backgroundColor: active ? colors.surfaceMint : colors.surface,
                              borderColor: active ? colors.mintDark : colors.border,
                              borderWidth: active ? 1.6 : 1,
                            },
                          ]}
                        >
                          <View
                            style={[
                              styles.subjectIconBox,
                              {
                                backgroundColor: active
                                  ? colors.mintDark
                                  : isDark
                                    ? colors.surfaceMuted
                                    : sub.bgTint || colors.surfaceMuted,
                              },
                            ]}
                          >
                            <Ionicons
                              name={(sub.icon as keyof typeof Ionicons.glyphMap) || 'book-outline'}
                              size={16}
                              color={active ? '#FFFFFF' : sub.color || colors.mintDark}
                            />
                          </View>
                          <View style={{ flex: 1 }}>
                            <Text
                              style={{ color: colors.text, fontSize: 13.5, fontWeight: '700' }}
                              numberOfLines={1}
                            >
                              {sub.name}
                            </Text>
                            <Text
                              style={{ color: colors.textSecondary, fontSize: 11.5, fontWeight: '600' }}
                              numberOfLines={1}
                            >
                              {sub.code ? `${sub.code} · ` : ''}
                              {group.level}
                            </Text>
                          </View>
                          <View
                            style={[
                              styles.checkCircle,
                              {
                                backgroundColor: active ? colors.mintDark : 'transparent',
                                borderColor: active ? colors.mintDark : colors.border,
                              },
                            ]}
                          >
                            {active && <Ionicons name="checkmark" size={13} color="#FFFFFF" />}
                          </View>
                        </AnimatedPressable>
                      );
                    })}
                  </View>
                </View>
              ))}
            </View>
          )}

          {candidateTopics.length > 0 && (
            <>
              <Text style={[styles.label, { color: colors.text }]}>
                Specific Topics (Optional — leave empty to include all)
              </Text>
              <View style={styles.chipWrap}>
                {candidateTopics.map((topic) => {
                  const active = selectedTopicIds.includes(topic.id);
                  return (
                    <AnimatedPressable
                      key={topic.id}
                      onPress={() => toggleTopic(topic.id)}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: active ? colors.purple : colors.surface,
                          borderColor: active ? colors.purple : colors.border,
                        },
                      ]}
                    >
                      <Text style={{ color: active ? '#FFFFFF' : colors.text, fontSize: 12, fontWeight: '600' }}>
                        {topic.title}
                      </Text>
                    </AnimatedPressable>
                  );
                })}
              </View>
            </>
          )}

          <Text style={[styles.label, { color: colors.text }]}>Available Study Days</Text>
          <View style={styles.chipWrap}>
            {DAYS.map((d) => {
              const active = availableDays.includes(d);
              return (
                <AnimatedPressable
                  key={d}
                  onPress={() => toggleDay(d)}
                  style={[
                    styles.dayChip,
                    {
                      backgroundColor: active ? colors.coral : colors.surface,
                      borderColor: active ? colors.coral : colors.border,
                    },
                  ]}
                >
                  <Text style={{ color: active ? '#FFFFFF' : colors.text, fontSize: 12, fontWeight: '700' }}>
                    {d}
                  </Text>
                </AnimatedPressable>
              );
            })}
          </View>

          <Text style={[styles.label, { color: colors.text }]}>Daily Study Time (minutes)</Text>
          <TextInput
            value={dailyStudyMinutes}
            onChangeText={setDailyStudyMinutes}
            keyboardType="numeric"
            style={[styles.input, { backgroundColor: colors.surface, color: colors.text, borderColor: colors.border }]}
          />

          <Text style={[styles.label, { color: colors.text }]}>Current Knowledge Level</Text>
          <View style={styles.chipWrap}>
            {LEVELS.map((lvl) => {
              const active = knowledgeLevel === lvl;
              return (
                <AnimatedPressable
                  key={lvl}
                  onPress={() => setKnowledgeLevel(lvl)}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: active ? colors.blue : colors.surface,
                      borderColor: active ? colors.blue : colors.border,
                    },
                  ]}
                >
                  <Text style={{ color: active ? '#FFFFFF' : colors.text, fontSize: 12.5, fontWeight: '700' }}>
                    {lvl}
                  </Text>
                </AnimatedPressable>
              );
            })}
          </View>

          <Text style={[styles.label, { color: colors.text }]}>Preferred Pace</Text>
          <View style={styles.chipWrap}>
            {PACES.map((p) => {
              const active = pace === p;
              return (
                <AnimatedPressable
                  key={p}
                  onPress={() => setPace(p)}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: active ? colors.mintDark : colors.surface,
                      borderColor: active ? colors.mintDark : colors.border,
                    },
                  ]}
                >
                  <Text style={{ color: active ? '#FFFFFF' : colors.text, fontSize: 12.5, fontWeight: '700' }}>
                    {p}
                  </Text>
                </AnimatedPressable>
              );
            })}
          </View>

          <Text style={[styles.label, { color: colors.text }]}>Areas of Difficulty (Optional)</Text>
          <TextInput
            value={difficultAreas}
            onChangeText={setDifficultAreas}
            placeholder="e.g., Word problems, Organic reactions"
            placeholderTextColor={colors.textMuted}
            style={[styles.input, { backgroundColor: colors.surface, color: colors.text, borderColor: colors.border }]}
          />

          <AnimatedPressable
            onPress={handleGenerate}
            style={[styles.submitBtn, { backgroundColor: colors.coral }]}
          >
            <Ionicons name="sparkles" size={18} color="#FFFFFF" />
            <Text style={styles.submitText}>
              {existingPlan ? 'Save & Rebalance Journey' : 'Build My Learning Journey'}
            </Text>
          </AnimatedPressable>
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  headerTitle: { fontSize: 18, fontWeight: '800' },
  closeBtn: { padding: 4 },
  scroll: { padding: 18, paddingBottom: 48, gap: 10 },
  label: { fontSize: 13.5, fontWeight: '700', marginTop: 6 },
  input: {
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 14,
  },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
  },
  dayChip: {
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
  },
  submitBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 15,
    borderRadius: 999,
    marginTop: 18,
  },
  submitText: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
  subjectHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  countBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    paddingVertical: 0,
  },
  levelTabsRow: {
    flexDirection: 'row',
    gap: 8,
    paddingVertical: 2,
  },
  levelTab: {
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
  },
  emptySubjectsBox: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 18,
    alignItems: 'center',
    gap: 6,
  },
  groupHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 2,
  },
  groupDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  groupTitle: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
  subjectList: {
    gap: 7,
  },
  subjectRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 14,
  },
  subjectIconBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
