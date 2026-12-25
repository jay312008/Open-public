import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useApp } from '@/store/AppContext';
import { useTheme } from '@/theme/ThemeContext';
import { ELEVATION, RADII, SPACING, TYPOGRAPHY } from '@/theme/tokens';
import { StatusBadge, StatusBadgeTone } from '@/components/ui/DesignPrimitives';

export interface QuickSearchModalProps {
  visible: boolean;
  onClose: () => void;
}

type SearchCategory = 'tool' | 'subject' | 'topic' | 'lesson';

interface SearchEntry {
  id: string;
  category: SearchCategory;
  title: string;
  subtitle: string;
  keywords: string;
  icon: keyof typeof Ionicons.glyphMap;
  navigate: () => void;
}

interface ToolCatalogItem {
  id: string;
  title: string;
  subtitle: string;
  keywords: string;
  route: string;
  icon: keyof typeof Ionicons.glyphMap;
}

const TOOL_CATALOG: ToolCatalogItem[] = [
  {
    id: 'tool-live-teacher',
    title: 'Live AI Teacher',
    subtitle: 'Real-time voice & board tutor',
    keywords: 'voice tutor live teacher audio session molly',
    route: '/tools/live-teacher',
    icon: 'mic-outline',
  },
  {
    id: 'tool-ask-molly',
    title: 'Ask Molly AI',
    subtitle: 'Step-by-step AI study chat',
    keywords: 'chat homework explain question ai assistant molly',
    route: '/tools/ask-molly',
    icon: 'chatbubble-ellipses-outline',
  },
  {
    id: 'tool-quiz-generator',
    title: 'Quiz Generator',
    subtitle: 'Custom practice quizzes',
    keywords: 'quiz test practice questions exam mcq',
    route: '/tools/quiz-generator',
    icon: 'checkbox-outline',
  },
  {
    id: 'tool-practical-lab',
    title: 'Molly Practical Lab',
    subtitle: '2D / 3D science simulations',
    keywords: 'lab experiment 3d sim physics chemistry biology practical',
    route: '/tools/practical-lab',
    icon: 'flask-outline',
  },
  {
    id: 'tool-image-analyzer',
    title: 'Image Analyzer',
    subtitle: 'Snap math & diagram breakdowns',
    keywords: 'camera photo scan math equation diagram solve',
    route: '/tools/image-analyzer',
    icon: 'scan-outline',
  },
  {
    id: 'tool-book-analyzer',
    title: 'Book Analyzer',
    subtitle: 'Summarize notes & chapters',
    keywords: 'pdf document notes summary book chapter read',
    route: '/tools/book-analyzer',
    icon: 'book-outline',
  },
  {
    id: 'tool-exam-predictor',
    title: 'Exam Predictor',
    subtitle: 'Forecast high-yield exam topics',
    keywords: 'exam prediction forecast waec jamb igcse past questions',
    route: '/tools/exam-predictor',
    icon: 'analytics-outline',
  },
  {
    id: 'tool-teacher-studio',
    title: 'Teacher Studio',
    subtitle: 'Notes, schemes & exam creator',
    keywords: 'lesson plan scheme of work educator teacher studio',
    route: '/tools/teacher-studio',
    icon: 'easel-outline',
  },
  {
    id: 'tool-learnstream',
    title: 'LearnStream',
    subtitle: 'Curated GCE video library',
    keywords: 'video youtube learnstream watch lessons o-level a-level',
    route: '/learnstream',
    icon: 'videocam-outline',
  },
  {
    id: 'tool-brainplay',
    title: 'BrainPlay',
    subtitle: 'Interactive educational games & labs',
    keywords: 'games brainplay physics builder chemistry math word hunt',
    route: '/brainplay',
    icon: 'game-controller-outline',
  },
  {
    id: 'tool-academy',
    title: 'Career & Skills Academy',
    subtitle: 'Python, C++, AI & creator tracks',
    keywords: 'academy python cpp coding ai content creation career',
    route: '/academy',
    icon: 'code-slash-outline',
  },
  {
    id: 'tool-moments',
    title: 'Molly Moments',
    subtitle: 'Streaks, achievements & monthly recap',
    keywords: 'molly moments streak achievements badges trophy recap',
    route: '/moments',
    icon: 'trophy-outline',
  },
  {
    id: 'tool-referral',
    title: 'Beta & Referral Portal',
    subtitle: 'Authorized student referral dashboard',
    keywords: 'beta referral invite commission',
    route: '/referral',
    icon: 'gift-outline',
  },
  {
    id: 'tool-groups',
    title: 'AI Study Groups',
    subtitle: 'Collaborative AI study rooms',
    keywords: 'group study friends collaborative rooms peers',
    route: '/groups',
    icon: 'people-outline',
  },
  {
    id: 'tool-focus-timer',
    title: 'Focus Timer',
    subtitle: 'Pomodoro study timer',
    keywords: 'pomodoro clock countdown focus timer session',
    route: '/tools/focus-timer',
    icon: 'timer-outline',
  },
  {
    id: 'tool-canvas-studio',
    title: 'Canvas Studio',
    subtitle: 'Visual whiteboard & sketching',
    keywords: 'draw whiteboard sketch diagram canvas',
    route: '/tools/canvas-studio',
    icon: 'brush-outline',
  },
  {
    id: 'tool-subject-generator',
    title: 'Subject Generator',
    subtitle: 'Create a custom AI subject',
    keywords: 'custom subject syllabus generate curriculum',
    route: '/tools/subject-generator',
    icon: 'add-circle-outline',
  },
  {
    id: 'tool-timetable',
    title: 'Study Timetable',
    subtitle: 'Weekly study schedule',
    keywords: 'schedule planner calendar classes timetable',
    route: '/timetable',
    icon: 'calendar-outline',
  },
  {
    id: 'tool-textbooks',
    title: 'Textbooks',
    subtitle: 'Curriculum textbooks & guides',
    keywords: 'library books curriculum reading guides',
    route: '/textbooks',
    icon: 'library-outline',
  },
  {
    id: 'tool-leaderboard',
    title: 'Leaderboard',
    subtitle: 'XP ranks & study streaks',
    keywords: 'rank xp streak points competition trophy',
    route: '/leaderboard',
    icon: 'trophy-outline',
  },
  {
    id: 'tool-settings',
    title: 'Settings',
    subtitle: 'Account, companion & theme',
    keywords: 'preferences theme dark mode account profile settings',
    route: '/settings',
    icon: 'settings-outline',
  },
];

const CATEGORY_META: Record<SearchCategory, { label: string; tone: StatusBadgeTone }> = {
  tool: { label: 'Tool', tone: 'coral' },
  subject: { label: 'Subject', tone: 'mint' },
  topic: { label: 'Topic', tone: 'blue' },
  lesson: { label: 'Lesson', tone: 'purple' },
};

const MAX_SEARCH_RESULTS = 24;

export function QuickSearchModal({ visible, onClose }: QuickSearchModalProps) {
  const { colors, reducedMotion } = useTheme();
  const { subjects } = useApp();
  const router = useRouter();
  const inputRef = useRef<React.ComponentRef<typeof TextInput>>(null);

  const [query, setQuery] = useState('');
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const catalog = useMemo<SearchEntry[]>(() => {
    const toolEntries: SearchEntry[] = TOOL_CATALOG.map((tool) => ({
      id: tool.id,
      category: 'tool',
      title: tool.title,
      subtitle: tool.subtitle,
      keywords: tool.keywords,
      icon: tool.icon,
      navigate: () => router.push(tool.route as never),
    }));

    const subjectEntries: SearchEntry[] = subjects.map((subject) => ({
      id: `subject-${subject.id}`,
      category: 'subject',
      title: subject.name,
      subtitle: `${subject.level} · ${subject.topics.length} ${subject.topics.length === 1 ? 'topic' : 'topics'}`,
      keywords: `${subject.id} ${subject.code ?? ''} ${subject.level}`,
      icon: 'book-outline',
      navigate: () =>
        router.push({ pathname: '/(tabs)/subjects', params: { subject: subject.id } }),
    }));

    const topicEntries: SearchEntry[] = subjects.flatMap((subject) =>
      subject.topics.map((topic) => ({
        id: `topic-${subject.id}-${topic.id}`,
        category: 'topic' as const,
        title: topic.title,
        subtitle: `${subject.name} · ${topic.difficulty} · ${topic.lessons.length} ${topic.lessons.length === 1 ? 'lesson' : 'lessons'}`,
        keywords: `${topic.id} ${topic.description} ${subject.name}`,
        icon: 'layers-outline' as const,
        navigate: () =>
          router.push({ pathname: '/(tabs)/subjects', params: { subject: subject.id } }),
      }))
    );

    const lessonEntries: SearchEntry[] = subjects.flatMap((subject) =>
      subject.topics.flatMap((topic) =>
        topic.lessons.map((lesson) => ({
          id: `lesson-${lesson.id}`,
          category: 'lesson' as const,
          title: lesson.title,
          subtitle: `${subject.name} · ${topic.title} · ${lesson.durationMinutes} min`,
          keywords: `${lesson.id} ${lesson.summary} ${topic.title} ${subject.name}`,
          icon: 'document-text-outline' as const,
          navigate: () => router.push(`/lesson/${lesson.id}` as never),
        }))
      )
    );

    return [...toolEntries, ...subjectEntries, ...topicEntries, ...lessonEntries];
  }, [subjects, router]);

  const results = useMemo<SearchEntry[]>(() => {
    const trimmed = query.trim().toLowerCase();
    if (!trimmed) {
      const quickTools = catalog.filter((item) => item.category === 'tool').slice(0, 6);
      const quickSubjects = catalog.filter((item) => item.category === 'subject').slice(0, 4);
      return [...quickTools, ...quickSubjects];
    }

    const terms = trimmed.split(/\s+/).filter(Boolean);
    const matched: SearchEntry[] = [];
    for (const item of catalog) {
      const haystack = `${item.title} ${item.subtitle} ${item.keywords}`.toLowerCase();
      if (terms.every((term) => haystack.includes(term))) {
        matched.push(item);
        if (matched.length >= MAX_SEARCH_RESULTS) break;
      }
    }
    return matched;
  }, [catalog, query]);

  const handleSelect = useCallback(
    (entry: SearchEntry) => {
      onClose();
      entry.navigate();
    },
    [onClose]
  );

  useEffect(() => {
    if (!visible) return;
    setQuery('');
    setHighlightedIndex(0);
    const timer = setTimeout(() => {
      inputRef.current?.focus();
    }, 40);
    return () => clearTimeout(timer);
  }, [visible]);

  useEffect(() => {
    setHighlightedIndex(0);
  }, [query]);

  const handleSubmitEditing = useCallback(() => {
    if (Platform.OS === 'web') return;
    if (results.length > 0) {
      const selected = results[Math.min(highlightedIndex, results.length - 1)];
      if (selected) handleSelect(selected);
    }
  }, [results, highlightedIndex, handleSelect]);

  useEffect(() => {
    if (Platform.OS !== 'web' || !visible || typeof window === 'undefined') return;
    const handleKeyDown = (e: KeyboardEvent) => {
      const key = typeof e.key === 'string' ? e.key : '';
      if (key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      } else if (key === 'ArrowDown') {
        e.preventDefault();
        e.stopPropagation();
        setHighlightedIndex((prev) => (results.length > 0 ? (prev + 1) % results.length : 0));
      } else if (key === 'ArrowUp') {
        e.preventDefault();
        e.stopPropagation();
        setHighlightedIndex((prev) =>
          results.length > 0 ? (prev - 1 + results.length) % results.length : 0
        );
      } else if (key === 'Enter') {
        if (results.length > 0) {
          e.preventDefault();
          e.stopPropagation();
          const selected = results[Math.min(highlightedIndex, results.length - 1)];
          if (selected) handleSelect(selected);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [visible, results, highlightedIndex, onClose, handleSelect]);

  if (!visible) return null;

  const webBackdropStyle =
    Platform.OS === 'web'
      ? ({ backdropFilter: 'blur(6px)', WebkitBackdropFilter: 'blur(6px)' } as unknown as ViewStyle)
      : null;

  return (
    <Modal
      visible={visible}
      transparent
      animationType={reducedMotion ? 'none' : 'fade'}
      onRequestClose={onClose}
    >
      <View style={[styles.backdrop, webBackdropStyle]}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Close quick search"
        />

        <View
          testID="quick-search-modal"
          accessibilityRole="none"
          style={[
            styles.dialog,
            ELEVATION.lg,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              shadowColor: colors.shadowColor,
            },
          ]}
        >
          {/* Search Input Header */}
          <View style={[styles.inputRow, { borderBottomColor: colors.borderSubtle }]}>
            <Ionicons name="search-outline" size={20} color={colors.textMuted} />
            <TextInput
              ref={inputRef}
              testID="quick-search-input"
              value={query}
              onChangeText={setQuery}
              placeholder="Search subjects, topics, lessons, or tools..."
              placeholderTextColor={colors.textMuted}
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="go"
              onSubmitEditing={handleSubmitEditing}
              accessibilityLabel="Search subjects, topics, lessons, or tools"
              style={[
                styles.input,
                TYPOGRAPHY.body,
                { color: colors.text },
                Platform.OS === 'web' ? ({ outlineStyle: 'none' } as unknown as ViewStyle) : null,
              ]}
            />
            {query.length > 0 ? (
              <Pressable
                onPress={() => setQuery('')}
                accessibilityRole="button"
                accessibilityLabel="Clear search query"
                style={[styles.clearBtn, { backgroundColor: colors.surfaceMuted }]}
              >
                <Ionicons name="close" size={14} color={colors.textSecondary} />
              </Pressable>
            ) : null}
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Close search modal"
              style={[
                styles.escBadge,
                {
                  backgroundColor: colors.surfaceMuted,
                  borderColor: colors.border,
                },
              ]}
            >
              <Text style={[TYPOGRAPHY.label, { color: colors.textMuted }]}>Esc</Text>
            </Pressable>
          </View>

          {/* Results List */}
          <ScrollView
            style={styles.resultsScroll}
            contentContainerStyle={styles.resultsContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {results.length === 0 ? (
              <View style={styles.emptyState}>
                <View style={[styles.emptyIconWrap, { backgroundColor: colors.surfaceMuted }]}>
                  <Ionicons name="search-outline" size={24} color={colors.textMuted} />
                </View>
                <Text style={[TYPOGRAPHY.title, { color: colors.text }]}>
                  {`No matches for "${query.trim()}"`}
                </Text>
                <Text style={[TYPOGRAPHY.caption, { color: colors.textMuted }]}>
                  Try searching a subject, topic, lesson, or tool
                </Text>
              </View>
            ) : (
              <>
                <Text style={[styles.sectionCaption, TYPOGRAPHY.label, { color: colors.textMuted }]}>
                  {query.trim() ? `RESULTS (${results.length})` : 'QUICK ACCESS'}
                </Text>
                {results.map((item, idx) => {
                  const isHighlighted = idx === highlightedIndex;
                  const isHovered = hoveredId === item.id;
                  const meta = CATEGORY_META[item.category];
                  return (
                    <Pressable
                      key={item.id}
                      onPress={() => handleSelect(item)}
                      onHoverIn={() => {
                        setHoveredId(item.id);
                        setHighlightedIndex(idx);
                      }}
                      onHoverOut={() => setHoveredId(null)}
                      accessibilityRole="button"
                      accessibilityLabel={`${item.title}, ${meta.label}`}
                      accessibilityState={{ selected: isHighlighted }}
                      style={[
                        styles.resultRow,
                        {
                          backgroundColor: isHighlighted
                            ? colors.navBlob
                            : isHovered
                              ? colors.surfaceMuted
                              : 'transparent',
                        },
                        Platform.OS === 'web'
                          ? ({
                              cursor: 'pointer',
                              transition: reducedMotion ? 'none' : 'background-color 120ms ease',
                            } as unknown as ViewStyle)
                          : null,
                      ]}
                    >
                      <View
                        style={[
                          styles.resultIconWrap,
                          {
                            backgroundColor: isHighlighted
                              ? colors.surface
                              : colors.surfaceMuted,
                          },
                        ]}
                      >
                        <Ionicons
                          name={item.icon}
                          size={18}
                          color={isHighlighted ? colors.navIconActive : colors.textSecondary}
                        />
                      </View>

                      <View style={styles.resultTextWrap}>
                        <Text
                          style={[
                            TYPOGRAPHY.bodyStrong,
                            { color: isHighlighted ? colors.navIconActive : colors.text },
                          ]}
                          numberOfLines={1}
                        >
                          {item.title}
                        </Text>
                        <Text
                          style={[
                            TYPOGRAPHY.caption,
                            {
                              color: isHighlighted ? colors.navIconActive : colors.textMuted,
                              opacity: isHighlighted ? 0.85 : 1,
                            },
                          ]}
                          numberOfLines={1}
                        >
                          {item.subtitle}
                        </Text>
                      </View>

                      <StatusBadge label={meta.label} tone={meta.tone} size="sm" />
                    </Pressable>
                  );
                })}
              </>
            )}
          </ScrollView>

          {/* Footer Keyboard Legend */}
          {Platform.OS === 'web' ? (
            <View
              style={[
                styles.footer,
                {
                  borderTopColor: colors.borderSubtle,
                  backgroundColor: colors.surfaceMuted,
                },
              ]}
            >
              <Text style={[TYPOGRAPHY.label, { color: colors.textMuted }]}>
                ↑↓ Navigate · ↵ Open · Esc Close
              </Text>
              <Text style={[TYPOGRAPHY.label, { color: colors.textMuted }]}>
                {`${subjects.length} ${subjects.length === 1 ? 'subject' : 'subjects'} · ${TOOL_CATALOG.length} tools`}
              </Text>
            </View>
          ) : null}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 20, 18, 0.48)',
    alignItems: 'center',
    justifyContent: 'flex-start',
    paddingTop: 84,
    paddingHorizontal: SPACING.lg,
    paddingBottom: SPACING.xxl,
  },
  dialog: {
    width: '100%',
    maxWidth: 600,
    maxHeight: '78%',
    borderRadius: RADII.lg,
    borderWidth: 1,
    overflow: 'hidden',
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md + 2,
    borderBottomWidth: 1,
  },
  input: {
    flex: 1,
    minWidth: 0,
    paddingVertical: 2,
  },
  clearBtn: {
    width: 24,
    height: 24,
    borderRadius: RADII.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  escBadge: {
    paddingHorizontal: SPACING.sm,
    paddingVertical: 3,
    borderRadius: 7,
    borderWidth: 1,
  },
  resultsScroll: {
    maxHeight: 420,
  },
  resultsContent: {
    padding: SPACING.sm,
    gap: 2,
  },
  sectionCaption: {
    paddingHorizontal: SPACING.md,
    paddingTop: SPACING.xs,
    paddingBottom: SPACING.xs + 2,
  },
  resultRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm + 2,
    borderRadius: RADII.md - 2,
  },
  resultIconWrap: {
    width: 34,
    height: 34,
    borderRadius: RADII.sm,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  resultTextWrap: {
    flex: 1,
    minWidth: 0,
    gap: 1,
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: SPACING.xxxl,
    paddingHorizontal: SPACING.xl,
    gap: SPACING.sm,
  },
  emptyIconWrap: {
    width: 48,
    height: 48,
    borderRadius: RADII.pill,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACING.xs,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.sm + 2,
    borderTopWidth: 1,
  },
});
