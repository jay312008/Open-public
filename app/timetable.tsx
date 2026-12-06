import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { AppBackground } from '@/components/AppBackground';
import { BrandHeader } from '@/components/BrandHeader';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import { useTheme } from '@/theme/ThemeContext';
import { useApp } from '@/store/AppContext';
import { TimetableSlot } from '@/types/models';
import { generateAITimetableAPI } from '@/lib/aiGateway';

const DAYS: TimetableSlot['day'][] = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const LEVEL_TABS = ['All', 'O-Level', 'A-Level', 'University'] as const;

const TIMETABLE_STYLES = [
  {
    id: 'balanced_weekly' as const,
    label: 'Balanced Weekly',
    desc: '60–90 min steady rotation',
    icon: 'calendar-outline' as const,
  },
  {
    id: 'exam_crunch' as const,
    label: 'Exam Crunch',
    desc: 'Intensive weak-topic focus',
    icon: 'flame-outline' as const,
  },
  {
    id: 'pomodoro_sprints' as const,
    label: 'Pomodoro Sprints',
    desc: 'Short 35–45 min recall blocks',
    icon: 'timer-outline' as const,
  },
  {
    id: 'weekend_deep_dive' as const,
    label: 'Weekend Deep Dive',
    desc: 'Light weekdays + big weekends',
    icon: 'rocket-outline' as const,
  },
];

const TIME_WINDOWS = [
  'Morning (06:00–09:00)',
  'Afternoon (15:00–18:00)',
  'Evening (18:00–21:00)',
  'Night (20:00–23:00)',
] as const;

export default function TimetableScreen() {
  const { colors, isDark } = useTheme();
  const router = useRouter();
  const {
    profile,
    subjects,
    completedLessonIds,
    conversations,
    learningMemory,
    activityLog,
    timetableSlots,
    addTimetableSlot,
    replaceTimetableSlots,
    toggleTimetableSlot,
    deleteTimetableSlot,
    journeyPlan,
  } = useApp();

  // Default to the student's actual selected subject IDs (or first 3 subjects of their level)
  const initialSubjectIds = useMemo(() => {
    if (profile.selectedSubjectIds && profile.selectedSubjectIds.length > 0) {
      return profile.selectedSubjectIds;
    }
    const lvlKey = (profile.educationLevel || 'O-Level').toLowerCase();
    const matched = subjects.filter((s) => s.level.toLowerCase().includes(lvlKey.includes('a-level') ? 'a-level' : lvlKey.includes('uni') ? 'uni' : 'o-level'));
    return (matched.length ? matched : subjects).slice(0, 3).map((s) => s.id);
  }, [profile.selectedSubjectIds, profile.educationLevel, subjects]);

  const [examDate, setExamDate] = useState(journeyPlan?.examDate ?? '2026-12-20');
  const [selectedSubjectIds, setSelectedSubjectIds] = useState<string[]>(initialSubjectIds);
  const [timetableStyle, setTimetableStyle] = useState<(typeof TIMETABLE_STYLES)[number]['id']>('balanced_weekly');
  const [preferredTimeWindow, setPreferredTimeWindow] = useState<string>(TIME_WINDOWS[2]);
  const [generatingAI, setGeneratingAI] = useState(false);

  // Popup Subject Picker Modal state
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerLevel, setPickerLevel] = useState<(typeof LEVEL_TABS)[number]>(() => {
    const lvl = (profile.educationLevel || '').toLowerCase();
    if (lvl.includes('a-level')) return 'A-Level';
    if (lvl.includes('uni')) return 'University';
    if (lvl.includes('o-level')) return 'O-Level';
    return 'All';
  });
  const [pickerSearch, setPickerSearch] = useState('');

  // Day filter & Manual slot form
  const params = useLocalSearchParams<{ day?: string; action?: string }>();
  const [selectedDay, setSelectedDay] = useState<TimetableSlot['day'] | 'All'>('All');
  const [showForm, setShowForm] = useState(false);
  const [day, setDay] = useState<TimetableSlot['day']>('Mon');
  const [timeRange, setTimeRange] = useState('18:00 – 19:30');
  const [subjectName, setSubjectName] = useState('Physics');
  const [topic, setTopic] = useState('');

  useEffect(() => {
    if (params.day && DAYS.includes(params.day as TimetableSlot['day'])) {
      setSelectedDay(params.day as TimetableSlot['day']);
      setDay(params.day as TimetableSlot['day']);
    }
    if (params.action === 'create') {
      setShowForm(true);
    }
  }, [params.day, params.action]);

  const selectedSubjects = useMemo(
    () => subjects.filter((s) => selectedSubjectIds.includes(s.id)),
    [subjects, selectedSubjectIds]
  );

  const pickerFilteredSubjects = useMemo(() => {
    const q = pickerSearch.trim().toLowerCase();
    return subjects.filter((s) => {
      const lvlOk = pickerLevel === 'All' || s.level.toLowerCase().includes(pickerLevel.toLowerCase());
      const textOk =
        !q || s.name.toLowerCase().includes(q) || (s.code?.toLowerCase().includes(q) ?? false);
      return lvlOk && textOk;
    });
  }, [subjects, pickerLevel, pickerSearch]);

  const toggleSubjectId = (id: string) => {
    setSelectedSubjectIds((prev) =>
      prev.includes(id) ? (prev.length > 1 ? prev.filter((x) => x !== id) : prev) : [...prev, id]
    );
  };

  // Compute exact read vs unread topics per selected subject + extract recent AI conversation context
  const intelligenceSummary = useMemo(() => {
    const availableTopicsBySubject: Record<string, { unread: string[]; completed: string[] }> = {};
    let totalUnread = 0;
    let totalDone = 0;

    for (const sub of selectedSubjects) {
      const unread: string[] = [];
      const completed: string[] = [];
      for (const t of sub.topics) {
        const allDone = t.lessons.length > 0 && t.lessons.every((l) => completedLessonIds.includes(l.id));
        if (allDone) {
          completed.push(t.title);
          totalDone += 1;
        } else {
          unread.push(t.title);
          totalUnread += 1;
        }
      }
      availableTopicsBySubject[sub.name] = { unread, completed };
    }

    const recentConversations = (conversations || [])
      .slice(0, 12)
      .map((c) => {
        const lastMsg = c.messages?.[c.messages.length - 1]?.text ?? '';
        return `${c.title}: ${lastMsg.slice(0, 80)}`;
      });

    return {
      availableTopicsBySubject,
      totalUnread,
      totalDone,
      recentConversations,
    };
  }, [selectedSubjects, completedLessonIds, conversations]);

  const handleGenerateAITimetable = async () => {
    if (generatingAI || selectedSubjects.length === 0) return;
    setGeneratingAI(true);
    try {
      const res = await generateAITimetableAPI({
        examDate: examDate.trim() || '2026-12-20',
        subjects: selectedSubjects.map((s) => s.name),
        educationLevel: profile.educationLevel,
        weakTopics: learningMemory.weakTopics,
        recentActivity: activityLog,
        recentConversations: intelligenceSummary.recentConversations,
        timetableStyle,
        preferredTimeWindow,
        availableTopicsBySubject: intelligenceSummary.availableTopicsBySubject,
      });
      const built: TimetableSlot[] = res.data.map((slot, idx) => ({
        id: `ai-tt-${Date.now()}-${idx}`,
        day: DAYS.includes(slot.day) ? slot.day : DAYS[idx % DAYS.length],
        timeRange: slot.timeRange || '18:00 – 19:30',
        subjectName: slot.subjectName || selectedSubjects[0].name,
        topic: slot.topic,
        reminderEnabled: true,
        completed: false,
      }));
      replaceTimetableSlots(built);
      Alert.alert(
        'AI Study Timetable Ready',
        `Built ${built.length} syllabus-verified sessions prioritizing your weakest & unread topics.`
      );
    } finally {
      setGeneratingAI(false);
    }
  };

  // Find matching lesson ID on Subjects page for 1-tap study launch from any timetable slot
  const findLessonIdForSlot = (slot: TimetableSlot): string | null => {
    const subMatch = subjects.find(
      (s) => s.name.toLowerCase() === slot.subjectName.toLowerCase() || s.name.toLowerCase().includes(slot.subjectName.toLowerCase())
    );
    const searchPool = subMatch ? [subMatch] : subjects;
    const tLow = slot.topic.toLowerCase();
    for (const s of searchPool) {
      const exact = s.topics.find(
        (t) => t.title.toLowerCase() === tLow || tLow.includes(t.title.toLowerCase()) || t.title.toLowerCase().includes(tLow)
      );
      if (exact?.lessons?.[0]?.id) return exact.lessons[0].id;
    }
    return subMatch?.topics?.[0]?.lessons?.[0]?.id ?? null;
  };

  const visibleSlots = useMemo(() => {
    if (selectedDay === 'All') return timetableSlots;
    return timetableSlots.filter((s) => s.day === selectedDay);
  }, [timetableSlots, selectedDay]);

  const completedCount = timetableSlots.filter((s) => s.completed).length;

  const handleAdd = () => {
    if (!subjectName.trim() || !topic.trim()) return;
    addTimetableSlot({
      day,
      timeRange: timeRange.trim() || '18:00 – 19:30',
      subjectName: subjectName.trim(),
      topic: topic.trim(),
      reminderEnabled: true,
    });
    setTopic('');
    setShowForm(false);
  };

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe} edges={['top']}>
        <BrandHeader showBack title="AI Study Timetable" />

        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          {/* AI Smart Timetable Generator Card */}
          <View style={[styles.aiCard, { backgroundColor: colors.surface, borderColor: colors.purple }]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <View style={[styles.iconCircle, { backgroundColor: colors.surfacePurpleSoft }]}>
                <Ionicons name="sparkles" size={18} color={colors.purple} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.bannerTitle, { color: colors.text }]}>AI Smart Study Planner</Text>
                <Text style={{ color: colors.textSecondary, fontSize: 11.5, fontWeight: '600' }}>
                  Syllabus-verified · Uses your progress, quizzes & AI chats
                </Text>
              </View>
            </View>

            {/* Live AI Context Awareness Pills */}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              <View style={[styles.ctxPill, { backgroundColor: colors.surfacePurpleSoft }]}>
                <Text style={{ color: colors.purple, fontSize: 11, fontWeight: '800' }}>
                  {intelligenceSummary.totalUnread} unread topics
                </Text>
              </View>
              <View style={[styles.ctxPill, { backgroundColor: colors.surfaceMint }]}>
                <Text style={{ color: colors.mintDark, fontSize: 11, fontWeight: '800' }}>
                  {intelligenceSummary.totalDone} completed
                </Text>
              </View>
              <View style={[styles.ctxPill, { backgroundColor: colors.surfaceCoralSoft }]}>
                <Text style={{ color: colors.coral, fontSize: 11, fontWeight: '800' }}>
                  {learningMemory.weakTopics.length} weak areas · {activityLog.length} activities
                </Text>
              </View>
            </View>

            {/* 1. Popup Subject Picker Trigger (No Horizontal Cut-Off Scroll!) */}
            <View style={{ gap: 6 }}>
              <Text style={styles.label(colors.text)}>Subjects Included ({selectedSubjects.length})</Text>
              <AnimatedPressable
                onPress={() => setPickerOpen(true)}
                style={[
                  styles.pickerTrigger,
                  { backgroundColor: colors.surfaceMuted, borderColor: colors.border },
                ]}
              >
                <Ionicons name="library-outline" size={18} color={colors.purple} />
                <Text style={{ flex: 1, color: colors.text, fontSize: 13, fontWeight: '700' }} numberOfLines={2}>
                  {selectedSubjects.length > 0
                    ? selectedSubjects.map((s) => s.name).join(', ')
                    : 'Tap to select your level & subjects...'}
                </Text>
                <View style={[styles.chooseBadge, { backgroundColor: colors.purple }]}>
                  <Text style={{ color: '#FFFFFF', fontSize: 11, fontWeight: '800' }}>Choose</Text>
                </View>
              </AnimatedPressable>
            </View>

            {/* 2. Timetable System / Style Selector (4 Distinct Modes) */}
            <View style={{ gap: 6 }}>
              <Text style={styles.label(colors.text)}>Timetable System Style</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 7 }}>
                {TIMETABLE_STYLES.map((st) => {
                  const active = timetableStyle === st.id;
                  return (
                    <AnimatedPressable
                      key={st.id}
                      onPress={() => setTimetableStyle(st.id)}
                      style={[
                        styles.styleCard,
                        {
                          backgroundColor: active
                            ? isDark
                              ? 'rgba(124,58,237,0.22)'
                              : '#F5F3FF'
                            : colors.surfaceMuted,
                          borderColor: active ? colors.purple : colors.border,
                        },
                      ]}
                    >
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                        <Ionicons name={st.icon} size={14} color={active ? colors.purple : colors.textSecondary} />
                        <Text style={{ color: active ? colors.purple : colors.text, fontSize: 12, fontWeight: '900' }}>
                          {st.label}
                        </Text>
                      </View>
                      <Text style={{ color: colors.textSecondary, fontSize: 10.5, fontWeight: '600' }}>
                        {st.desc}
                      </Text>
                    </AnimatedPressable>
                  );
                })}
              </View>
            </View>

            {/* 3. Preferred Study Time Window + Exam Date */}
            <View style={{ gap: 6 }}>
              <Text style={styles.label(colors.text)}>Preferred Study Time</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                {TIME_WINDOWS.map((tw) => {
                  const active = preferredTimeWindow === tw;
                  return (
                    <AnimatedPressable
                      key={tw}
                      onPress={() => setPreferredTimeWindow(tw)}
                      style={[
                        styles.timeChip,
                        {
                          backgroundColor: active ? colors.coral : colors.surfaceMuted,
                        },
                      ]}
                    >
                      <Text style={{ color: active ? '#FFFFFF' : colors.text, fontSize: 11, fontWeight: '800' }}>
                        {tw}
                      </Text>
                    </AnimatedPressable>
                  );
                })}
              </View>
            </View>

            <View style={{ gap: 5 }}>
              <Text style={styles.label(colors.text)}>Target Exam Date</Text>
              <TextInput
                value={examDate}
                onChangeText={setExamDate}
                placeholder="YYYY-MM-DD"
                placeholderTextColor={colors.textMuted}
                style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.surfaceMuted }]}
              />
            </View>

            <AnimatedPressable
              onPress={handleGenerateAITimetable}
              style={[styles.addBtn, { backgroundColor: colors.purple }]}
            >
              {generatingAI ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <>
                  <Ionicons name="calendar-outline" size={18} color="#FFFFFF" />
                  <Text style={styles.addBtnText}>Generate Personalized AI Timetable</Text>
                </>
              )}
            </AnimatedPressable>
          </View>

          {/* Progress Summary */}
          <View style={[styles.banner, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={[styles.bannerTitle, { color: colors.text }]}>Weekly Schedule</Text>
              <Text style={[styles.bannerSub, { color: colors.textSecondary }]}>
                Target: {examDate} · {timetableSlots.length} planned sessions
              </Text>
            </View>
            <View style={[styles.countBadge, { backgroundColor: colors.surfaceMint }]}>
              <Text style={[styles.countNum, { color: colors.mintDark }]}>
                {completedCount}/{timetableSlots.length}
              </Text>
              <Text style={[styles.countLabel, { color: colors.mintDark }]}>Done</Text>
            </View>
          </View>

          {/* Day filter pills (wrapping cleanly so nothing clips) */}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {(['All', ...DAYS] as const).map((d) => {
              const active = selectedDay === d;
              return (
                <AnimatedPressable
                  key={d}
                  onPress={() => setSelectedDay(d)}
                  style={[
                    styles.dayPill,
                    {
                      backgroundColor: active ? colors.mintDark : colors.surface,
                      borderColor: active ? colors.mintDark : colors.border,
                    },
                  ]}
                >
                  <Text style={{ color: active ? '#FFFFFF' : colors.text, fontWeight: '800', fontSize: 12 }}>
                    {d}
                  </Text>
                </AnimatedPressable>
              );
            })}
          </View>

          {/* Manual Add Slot Toggle */}
          <AnimatedPressable
            onPress={() => setShowForm((v) => !v)}
            style={[styles.addBtn, { backgroundColor: colors.coral }]}
          >
            <Ionicons name={showForm ? 'close' : 'add-circle-outline'} size={18} color="#FFFFFF" />
            <Text style={styles.addBtnText}>{showForm ? 'Cancel' : 'Add Manual Slot'}</Text>
          </AnimatedPressable>

          {showForm && (
            <View style={[styles.formCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Text style={[styles.formTitle, { color: colors.text }]}>New Study Session</Text>
              <View style={styles.miniDayRow}>
                {DAYS.map((d) => (
                  <AnimatedPressable
                    key={d}
                    onPress={() => setDay(d)}
                    style={[
                      styles.miniDay,
                      { backgroundColor: day === d ? colors.coral : colors.surfaceMuted },
                    ]}
                  >
                    <Text style={{ color: day === d ? '#FFFFFF' : colors.text, fontWeight: '700', fontSize: 11.5 }}>
                      {d}
                    </Text>
                  </AnimatedPressable>
                ))}
              </View>
              <TextInput
                value={subjectName}
                onChangeText={setSubjectName}
                placeholder="Subject (e.g. Physics)"
                placeholderTextColor={colors.textMuted}
                style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.surfaceMuted }]}
              />
              <TextInput
                value={topic}
                onChangeText={setTopic}
                placeholder="Topic to study"
                placeholderTextColor={colors.textMuted}
                style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.surfaceMuted }]}
              />
              <TextInput
                value={timeRange}
                onChangeText={setTimeRange}
                placeholder="Time slot (e.g. 18:00 – 19:30)"
                placeholderTextColor={colors.textMuted}
                style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.surfaceMuted }]}
              />
              <AnimatedPressable onPress={handleAdd} style={[styles.addBtn, { backgroundColor: colors.mintDark }]}>
                <Text style={styles.addBtnText}>Save Slot</Text>
              </AnimatedPressable>
            </View>
          )}

          {/* Timetable Slot Cards */}
          <View style={{ gap: 10 }}>
            {visibleSlots.map((slot) => {
              const matchedLessonId = findLessonIdForSlot(slot);
              return (
                <View
                  key={slot.id}
                  style={[
                    styles.slotCard,
                    {
                      backgroundColor: colors.surface,
                      borderColor: slot.completed ? colors.mintDark : colors.border,
                    },
                  ]}
                >
                  <AnimatedPressable
                    onPress={() => toggleTimetableSlot(slot.id)}
                    style={[
                      styles.checkBtn,
                      {
                        backgroundColor: slot.completed ? colors.mintDark : 'transparent',
                        borderColor: slot.completed ? colors.mintDark : colors.textMuted,
                      },
                    ]}
                  >
                    {slot.completed && <Ionicons name="checkmark" size={14} color="#FFFFFF" />}
                  </AnimatedPressable>

                  <View style={{ flex: 1, gap: 3 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                      <View style={[styles.dayTag, { backgroundColor: colors.surfaceMint }]}>
                        <Text style={{ color: colors.mintDark, fontSize: 10.5, fontWeight: '900' }}>{slot.day}</Text>
                      </View>
                      <Text style={{ color: colors.purple, fontSize: 12, fontWeight: '800' }}>{slot.subjectName}</Text>
                      <Text style={{ color: colors.textMuted, fontSize: 11, fontWeight: '700', marginLeft: 'auto' }}>
                        {slot.timeRange}
                      </Text>
                    </View>
                    <Text
                      style={{
                        color: colors.text,
                        fontSize: 13.5,
                        fontWeight: '800',
                        textDecorationLine: slot.completed ? 'line-through' : 'none',
                      }}
                    >
                      {slot.topic}
                    </Text>
                    {matchedLessonId && (
                      <AnimatedPressable
                        onPress={() => router.push(`/lesson/${matchedLessonId}` as never)}
                        style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 }}
                      >
                        <Ionicons name="book-outline" size={13} color={colors.coral} />
                        <Text style={{ color: colors.coral, fontSize: 11.5, fontWeight: '800' }}>
                          Open Syllabus Notes
                        </Text>
                      </AnimatedPressable>
                    )}
                  </View>

                  <AnimatedPressable onPress={() => deleteTimetableSlot(slot.id)} style={{ padding: 6 }}>
                    <Ionicons name="trash-outline" size={17} color={colors.textMuted} />
                  </AnimatedPressable>
                </View>
              );
            })}
          </View>
        </ScrollView>

        {/* POP-UP MODAL: Level & Full 44-Subject Selector */}
        <Modal
          visible={pickerOpen}
          transparent
          animationType="slide"
          onRequestClose={() => setPickerOpen(false)}
        >
          <View style={styles.modalBackdrop}>
            <View style={[styles.modalSheet, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <Text style={{ color: colors.text, fontSize: 17, fontWeight: '900' }}>
                  Select Level & Subjects ({selectedSubjectIds.length})
                </Text>
                <AnimatedPressable onPress={() => setPickerOpen(false)} style={{ padding: 4 }}>
                  <Ionicons name="close" size={22} color={colors.text} />
                </AnimatedPressable>
              </View>

              {/* Level Filter Tabs */}
              <View style={{ flexDirection: 'row', gap: 6 }}>
                {LEVEL_TABS.map((lvl) => {
                  const active = pickerLevel === lvl;
                  return (
                    <AnimatedPressable
                      key={lvl}
                      onPress={() => setPickerLevel(lvl)}
                      style={[
                        styles.lvlPill,
                        {
                          backgroundColor: active ? colors.coral : colors.surfaceMuted,
                        },
                      ]}
                    >
                      <Text style={{ color: active ? '#FFFFFF' : colors.text, fontSize: 11.5, fontWeight: '800' }}>
                        {lvl}
                      </Text>
                    </AnimatedPressable>
                  );
                })}
              </View>

              {/* Search + Use My Subjects */}
              <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                <View style={[styles.searchBox, { backgroundColor: colors.surfaceMuted, borderColor: colors.border }]}>
                  <Ionicons name="search" size={16} color={colors.textMuted} />
                  <TextInput
                    value={pickerSearch}
                    onChangeText={setPickerSearch}
                    placeholder={`Search ${pickerFilteredSubjects.length} subjects...`}
                    placeholderTextColor={colors.textMuted}
                    style={{ flex: 1, color: colors.text, fontSize: 13 }}
                  />
                </View>
                {profile.selectedSubjectIds && profile.selectedSubjectIds.length > 0 && (
                  <AnimatedPressable
                    onPress={() => setSelectedSubjectIds(profile.selectedSubjectIds!)}
                    style={[styles.chooseBadge, { backgroundColor: colors.surfaceMint, paddingVertical: 10 }]}
                  >
                    <Text style={{ color: colors.mintDark, fontSize: 11.5, fontWeight: '800' }}>My Subjects</Text>
                  </AnimatedPressable>
                )}
              </View>

              {/* Full Vertical Subject List */}
              <ScrollView style={{ maxHeight: 360 }} showsVerticalScrollIndicator={false}>
                <View style={{ gap: 7, paddingBottom: 10 }}>
                  {pickerFilteredSubjects.map((sub) => {
                    const checked = selectedSubjectIds.includes(sub.id);
                    const doneTopics = sub.topics.filter(
                      (t) => t.lessons.length > 0 && t.lessons.every((l) => completedLessonIds.includes(l.id))
                    ).length;
                    return (
                      <AnimatedPressable
                        key={sub.id}
                        onPress={() => toggleSubjectId(sub.id)}
                        style={[
                          styles.modalSubRow,
                          {
                            backgroundColor: checked
                              ? isDark
                                ? 'rgba(124,58,237,0.20)'
                                : '#F5F3FF'
                              : colors.surfaceMuted,
                            borderColor: checked ? colors.purple : colors.border,
                          },
                        ]}
                      >
                        <View
                          style={[
                            styles.checkBtn,
                            {
                              backgroundColor: checked ? colors.purple : 'transparent',
                              borderColor: checked ? colors.purple : colors.textMuted,
                            },
                          ]}
                        >
                          {checked && <Ionicons name="checkmark" size={14} color="#FFFFFF" />}
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={{ color: colors.text, fontSize: 13.5, fontWeight: '800' }} numberOfLines={1}>
                            {sub.name}
                          </Text>
                          <Text style={{ color: colors.textSecondary, fontSize: 11, fontWeight: '600' }}>
                            {sub.level}{sub.code ? ` · ${sub.code}` : ''} · {doneTopics}/{sub.topics.length} topics done
                          </Text>
                        </View>
                      </AnimatedPressable>
                    );
                  })}
                </View>
              </ScrollView>

              <AnimatedPressable
                onPress={() => setPickerOpen(false)}
                style={[styles.addBtn, { backgroundColor: colors.purple }]}
              >
                <Text style={styles.addBtnText}>Done ({selectedSubjectIds.length} Selected)</Text>
              </AnimatedPressable>
            </View>
          </View>
        </Modal>
      </SafeAreaView>
    </AppBackground>
  );
}

const styles = {
  safe: { flex: 1 },
  scroll: { paddingHorizontal: 16, paddingBottom: 46, gap: 14 },
  aiCard: { borderRadius: 20, borderWidth: 1.5, padding: 15, gap: 12 },
  iconCircle: { width: 36, height: 36, borderRadius: 12, alignItems: 'center' as const, justifyContent: 'center' as const },
  bannerTitle: { fontSize: 16, fontWeight: '900' as const },
  bannerSub: { fontSize: 12.5, fontWeight: '600' as const },
  ctxPill: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: 99 },
  label: (color: string) => ({ color, fontSize: 12.5, fontWeight: '800' as const }),
  pickerTrigger: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 10,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  chooseBadge: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10 },
  styleCard: {
    flexBasis: '48%' as const,
    flexGrow: 1,
    borderRadius: 13,
    borderWidth: 1.5,
    padding: 10,
    gap: 3,
  },
  timeChip: { paddingHorizontal: 10, paddingVertical: 7, borderRadius: 10 },
  input: {
    height: 42,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontSize: 13.5,
    fontWeight: '600' as const,
  },
  addBtn: {
    height: 44,
    borderRadius: 999,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    gap: 7,
  },
  addBtnText: { color: '#FFFFFF', fontSize: 13.5, fontWeight: '900' as const },
  banner: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    borderRadius: 18,
    borderWidth: 1,
    padding: 14,
    gap: 10,
  },
  countBadge: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 12, alignItems: 'center' as const },
  countNum: { fontSize: 15, fontWeight: '900' as const },
  countLabel: { fontSize: 10.5, fontWeight: '800' as const },
  dayPill: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, borderWidth: 1 },
  formCard: { borderRadius: 18, borderWidth: 1, padding: 14, gap: 10 },
  formTitle: { fontSize: 15, fontWeight: '900' as const },
  miniDayRow: { flexDirection: 'row' as const, gap: 5, flexWrap: 'wrap' as const },
  miniDay: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 9 },
  slotCard: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 10,
    borderRadius: 16,
    borderWidth: 1,
    padding: 12,
  },
  checkBtn: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  dayTag: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6 },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15,23,42,0.55)',
    justifyContent: 'flex-end' as const,
  },
  modalSheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    padding: 18,
    gap: 12,
    maxHeight: '85%' as const,
  },
  lvlPill: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    alignItems: 'center' as const,
  },
  searchBox: {
    flex: 1,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 8,
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 10,
  },
  modalSubRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 10,
    padding: 11,
    borderRadius: 13,
    borderWidth: 1,
  },
};
