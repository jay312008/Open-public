import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  ImageSourcePropType,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { fetchFreeNovels, NovelItem, STARTER_NOVELS } from '@/services/content/novelsCatalog';
import { AppBackground } from '@/components/AppBackground';
import { BrandHeader } from '@/components/BrandHeader';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import { SubjectsSkeleton } from '@/components/SkeletonLoader';
import { useTheme } from '@/theme/ThemeContext';
import { useApp } from '@/store/AppContext';
import { SubjectCardAssets } from '@/constants/assets';
import { STICKERS } from '@/constants/stickers';
import { TourTarget } from '@/tour/TourTarget';
import { subscribeTabRetap } from '@/components/BlobTabBar';
import {
  deleteDownloadedSubject,
  DownloadedSubjectRecord,
  downloadSubjectOffline,
  getDownloadedSubjectsMap,
} from '@/services/content/OfflineContentService';

const LEVEL_FILTERS = ['My Subjects', 'O-Level', 'A-Level', 'University', 'Novels'] as const;

function getSubjectVisual(subjectId: string, subjectName = ''): {
  bg: ImageSourcePropType;
  gradLight: [string, string];
  gradDark: [string, string];
  badgeIcon: keyof typeof Ionicons.glyphMap;
  artIcon: keyof typeof Ionicons.glyphMap;
  artAccent: string;
  sticker: ImageSourcePropType;
} {
  const key = `${subjectId} ${subjectName}`.toLowerCase();

  if (key.includes('math') || key.includes('calc') || key.includes('stat')) {
    return {
      bg: SubjectCardAssets.mathBg,
      gradLight: ['rgba(255,255,255,0.88)', 'rgba(245,236,255,0.32)'],
      gradDark: ['rgba(26,30,40,0.88)', 'rgba(48,36,68,0.45)'],
      badgeIcon: 'calculator-outline',
      artIcon: 'calculator',
      artAccent: '#7C3AED',
      sticker: STICKERS.test,
    };
  }
  if (
    key.includes('computer') ||
    key.includes('ict') ||
    key.includes('econ') ||
    key.includes('account') ||
    key.includes('commerce') ||
    key.includes('business') ||
    key.includes('data')
  ) {
    return {
      bg: SubjectCardAssets.techBg,
      gradLight: ['rgba(255,255,255,0.88)', 'rgba(219,234,254,0.32)'],
      gradDark: ['rgba(22,30,44,0.88)', 'rgba(28,46,74,0.45)'],
      badgeIcon: 'laptop-outline',
      artIcon: 'analytics',
      artAccent: '#2563EB',
      sticker: STICKERS.online_education,
    };
  }
  if (
    key.includes('phys') ||
    key.includes('chem') ||
    key.includes('bio') ||
    key.includes('geol') ||
    key.includes('food') ||
    key.includes('human') ||
    key.includes('science') ||
    key.includes('logic')
  ) {
    return {
      bg: SubjectCardAssets.scienceBg,
      gradLight: ['rgba(255,255,255,0.88)', 'rgba(220,252,231,0.30)'],
      gradDark: ['rgba(20,34,30,0.88)', 'rgba(24,56,44,0.45)'],
      badgeIcon: key.includes('phys')
        ? 'planet-outline'
        : key.includes('chem')
          ? 'flask-outline'
          : 'leaf-outline',
      artIcon: key.includes('phys') ? 'planet' : key.includes('chem') ? 'flask' : 'leaf',
      artAccent: key.includes('phys') ? '#0284C7' : key.includes('chem') ? '#9333EA' : '#16A34A',
      sticker: key.includes('phys')
        ? STICKERS.education
        : key.includes('chem')
          ? STICKERS.study
          : STICKERS.books,
    };
  }
  return {
    bg: SubjectCardAssets.humanitiesBg,
    gradLight: ['rgba(255,255,255,0.88)', 'rgba(254,237,213,0.30)'],
    gradDark: ['rgba(36,28,24,0.88)', 'rgba(66,44,30,0.45)'],
    badgeIcon: key.includes('geog') ? 'earth-outline' : 'book-outline',
    artIcon: key.includes('geog') ? 'earth' : 'library',
    artAccent: '#EA580C',
    sticker: STICKERS.book,
  };
}

export default function SubjectsScreen() {
  const { colors, isDark } = useTheme();
  const { hydrated, profile, subjects, completedLessonIds, addCustomTopic, logStudyActivity } = useApp();
  const router = useRouter();
  const params = useLocalSearchParams<{ subject?: string }>();

  const [levelFilter, setLevelFilter] = useState<(typeof LEVEL_FILTERS)[number]>('My Subjects');
  const [novels, setNovels] = useState<NovelItem[]>(STARTER_NOVELS);
  const [novelsLoading, setNovelsLoading] = useState(false);


  const [subjectSearch, setSubjectSearch] = useState('');
  const [selectedSubjectId, setSelectedSubjectId] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  useEffect(() => {
    if (levelFilter !== 'Novels') return;
    let cancelled = false;
    setNovelsLoading(true);
    const t = setTimeout(() => {
      fetchFreeNovels(search).then((items) => {
        if (!cancelled) {
          setNovels(items);
          setNovelsLoading(false);
        }
      });
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [levelFilter, search]);
  const [customModalOpen, setCustomModalOpen] = useState(false);

  useEffect(() => {
    return subscribeTabRetap('subjects', () => {
      setSelectedSubjectId(null);
      setSearch('');
    });
  }, []);

  useEffect(() => {
    if (!params.subject || subjects.length === 0) return;
    const key = params.subject.toLowerCase();
    const matched =
      subjects.find((s) => s.id.toLowerCase() === key) ??
      subjects.find((s) => s.name.toLowerCase() === key || s.name.toLowerCase().includes(key));
    if (matched) {
      setSelectedSubjectId(matched.id);
    }
  }, [params.subject, subjects]);
  const [savedNoteIds, setSavedNoteIds] = useState<string[]>([]);
  const [downloadedSubjects, setDownloadedSubjects] = useState<Record<string, DownloadedSubjectRecord>>({});
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const refreshSavedState = useCallback(() => {
    AsyncStorage.getItem('@learnymol_saved_note_ids_v1')
      .then((raw) => {
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) setSavedNoteIds(parsed);
        } else {
          setSavedNoteIds([]);
        }
      })
      .catch(() => {});
    getDownloadedSubjectsMap()
      .then((map) => setDownloadedSubjects(map))
      .catch(() => {});
  }, []);

  useFocusEffect(
    useCallback(() => {
      refreshSavedState();
    }, [refreshSavedState])
  );
  const [customTitle, setCustomTitle] = useState('');
  const [customDesc, setCustomDesc] = useState('');

  if (!hydrated) {
    return (
      <AppBackground>
        <SafeAreaView style={styles.safe} edges={['top']}>
          <SubjectsSkeleton />
        </SafeAreaView>
      </AppBackground>
    );
  }

  const preferredLevelKey = profile.educationLevel.toLowerCase().includes('university')
    ? 'university'
    : profile.educationLevel.toLowerCase().includes('a-level')
      ? 'a-level'
      : 'o-level';
  const mySubjectIds = profile.selectedSubjectIds ?? [];
  const mySubjectNames = (profile.selectedSubjects ?? []).map((x) => x.toLowerCase());

  const filteredSubjects = subjects.filter((s) => {
    let levelMatch = true;
    if (levelFilter === 'My Subjects') {
      if (mySubjectIds.length > 0) {
        levelMatch = mySubjectIds.includes(s.id);
      } else {
        const nameMatches =
          mySubjectNames.length === 0 ||
          mySubjectNames.some((picked) => s.name.toLowerCase() === picked || s.name.toLowerCase().includes(picked));
        const lvlMatches = s.level.toLowerCase().includes(preferredLevelKey);
        levelMatch = nameMatches && lvlMatches;
      }
    } else {
      levelMatch = s.level.toLowerCase().includes(levelFilter.toLowerCase());
    }
    const q = subjectSearch.trim().toLowerCase();
    const textMatch =
      !q ||
      s.name.toLowerCase().includes(q) ||
      (s.code?.toLowerCase().includes(q) ?? false);
    return levelMatch && textMatch;
  });

  const activeSubject = selectedSubjectId
    ? subjects.find((s) => s.id === selectedSubjectId) ?? null
    : null;

  const filteredTopics = (activeSubject?.topics ?? []).filter((t) =>
    t.title.toLowerCase().includes(search.trim().toLowerCase())
  );

  const handleAddTopic = () => {
    if (!customTitle.trim() || !activeSubject) return;
    addCustomTopic(
      activeSubject.id,
      customTitle.trim(),
      customDesc.trim() || 'Custom topic added by student'
    );
    setCustomTitle('');
    setCustomDesc('');
    setCustomModalOpen(false);
  };

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe} edges={['top']}>
        <BrandHeader />

        {!activeSubject ? (
          <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
            {/* Level Filter Pills (matches Screenshot_20261127_124750_Chrome.jpg) */}
            <TourTarget id="my_subjects_area">
              <View style={styles.levelRow}>
                {LEVEL_FILTERS.filter((lvl) => lvl !== 'Novels' || Boolean(profile.likesNovels)).map((lvl) => {
                  const active = levelFilter === lvl;
                  return (
                    <AnimatedPressable
                      key={lvl}
                      onPress={() => setLevelFilter(lvl)}
                      style={[
                        styles.levelPill,
                        {
                          flex: lvl === 'My Subjects' ? 1.25 : 1,
                          backgroundColor: active ? colors.coral : colors.surface,
                          borderColor: active ? colors.coral : colors.border,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.levelPillText,
                          { color: active ? '#FFFFFF' : colors.text },
                        ]}
                        numberOfLines={1}
                      >
                        {lvl}
                      </Text>
                    </AnimatedPressable>
                  );
                })}
              </View>
            </TourTarget>

            {/* Quick Subject Search across all 40+ GCE O-Level, A-Level & University subjects */}
            <View
              style={[
                styles.searchBar,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <Ionicons name="search" size={18} color={colors.textMuted} />
              <TextInput
                value={subjectSearch}
                onChangeText={setSubjectSearch}
                placeholder={`Search ${filteredSubjects.length} subjects or GCE codes...`}
                placeholderTextColor={colors.textMuted}
                style={[styles.searchInput, { color: colors.text }]}
              />
            </View>

            {/* Dedicated Textbooks Directory Page (Verified Titles, Authors & Official Links) */}
            <AnimatedPressable
              onPress={() => router.push('/textbooks' as any)}
              style={[
                styles.aiGenBanner,
                {
                  backgroundColor: isDark ? 'rgba(124,58,237,0.16)' : '#F5F3FF',
                  borderColor: isDark ? 'rgba(139,92,246,0.38)' : '#DDD6FE',
                  marginBottom: 4,
                },
              ]}
            >
              <View style={[styles.leftIconBox, { backgroundColor: colors.purple }]}>
                <Ionicons name="library-outline" size={22} color="#FFFFFF" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.subjectName, { color: colors.text, fontSize: 15.5 }]}>
                  Textbooks Directory
                </Text>
                <Text style={[styles.subjectMeta, { color: colors.textSecondary }]}>
                  Official O-Level, A-Level & University textbooks with verified authors
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.purple} />
            </AnimatedPressable>

            {/* Vertical Illustrated Subject Cards (one after another) */}
            <View style={styles.verticalList}>
              {filteredSubjects.map((sub) => {
                const vis = getSubjectVisual(sub.id, sub.name);
                const totalLessons = sub.topics.reduce((a, t) => a + t.lessons.length, 0);
                const doneLessons = sub.topics.reduce(
                  (a, t) => a + t.lessons.filter((l) => completedLessonIds.includes(l.id)).length,
                  0
                );
                const pct = totalLessons > 0 ? Math.round((doneLessons / totalLessons) * 100) : 0;

                return (
                  <AnimatedPressable
                    key={sub.id}
                    onPress={() => {
                      logStudyActivity(`Studied ${sub.name} (${sub.level})`);
                      setSelectedSubjectId(sub.id);
                    }}
                    scaleTo={0.98}
                    style={[
                      styles.subjectCard,
                      {
                        borderColor: isDark ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.95)',
                        shadowColor: colors.shadowColor,
                      },
                    ]}
                  >
                    <Image source={vis.bg} resizeMode="cover" style={StyleSheet.absoluteFill} />
                    <LinearGradient
                      colors={isDark ? vis.gradDark : vis.gradLight}
                      start={{ x: 0, y: 0.5 }}
                      end={{ x: 1, y: 0.5 }}
                      style={StyleSheet.absoluteFill}
                    />

                    {/* Left Icon Box */}
                    <View
                      style={[
                        styles.leftIconBox,
                        {
                          backgroundColor: isDark
                            ? 'rgba(255,255,255,0.1)'
                            : 'rgba(255,255,255,0.88)',
                        },
                      ]}
                    >
                      <Ionicons name={vis.badgeIcon} size={22} color={vis.artAccent} />
                    </View>

                    {/* Center Subject Info & Progress */}
                    <View style={styles.subjectCenter}>
                      <Text style={[styles.subjectName, { color: colors.text }]} numberOfLines={1}>
                        {sub.name}
                      </Text>
                      <Text style={[styles.subjectMeta, { color: colors.textSecondary }]} numberOfLines={1}>
                        {sub.code ? `${sub.code} · ` : ''}{sub.topics.length} topics · {totalLessons} lessons
                      </Text>
                      <View style={styles.progressRow}>
                        <View
                          style={[
                            styles.progressTrack,
                            {
                              backgroundColor: isDark
                                ? 'rgba(255,255,255,0.16)'
                                : 'rgba(15,23,42,0.09)',
                            },
                          ]}
                        >
                          <View
                            style={[
                              styles.progressFill,
                              {
                                width: `${pct > 0 ? Math.max(pct, 8) : 0}%`,
                                backgroundColor: colors.brandGreen,
                              },
                            ]}
                          />
                        </View>
                        <Text style={[styles.progressLabel, { color: colors.text }]}>
                          {pct > 0 ? `${pct}%` : 'Start'}
                        </Text>
                      </View>
                    </View>

                    {/* Right Illustration Emblem + Chevron */}
                    <View style={styles.subjectRight}>
                      <View
                        style={[
                          styles.artBadge,
                          {
                            backgroundColor: isDark
                              ? 'rgba(255,255,255,0.12)'
                              : 'rgba(255,255,255,0.72)',
                          },
                        ]}
                      >
                        <Image source={vis.sticker} style={{ width: 40, height: 40 }} resizeMode="contain" />
                      </View>
                      <View
                        style={[
                          styles.chevronCircle,
                          {
                            backgroundColor: isDark
                              ? 'rgba(255,255,255,0.16)'
                              : 'rgba(255,255,255,0.92)',
                          },
                        ]}
                      >
                        <Ionicons name="chevron-forward" size={16} color={colors.text} />
                      </View>
                    </View>
                  </AnimatedPressable>
                );
              })}

              {/* AI Subject Generator Card at bottom */}
              <AnimatedPressable
                onPress={() => router.push('/tools/subject-generator')}
                style={[
                  styles.aiGenBanner,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <View style={[styles.leftIconBox, { backgroundColor: colors.surfaceCoralSoft }]}>
                  <Ionicons name="sparkles" size={22} color={colors.coral} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.subjectName, { color: colors.text, fontSize: 16 }]}>
                    Generate a Custom Subject
                  </Text>
                  <Text style={[styles.subjectMeta, { color: colors.textSecondary }]}>
                    Let Molly build a tailored syllabus for any exam or class
                  </Text>
                </View>
                <Ionicons name="arrow-forward" size={18} color={colors.coral} />
              </AnimatedPressable>
            </View>
          </ScrollView>
        ) : (
          /* Drill-down View: Topics & Lessons inside Selected Subject (Sticky Back Header!) */
          <View style={{ flex: 1 }}>
            <View
              style={[
                styles.drillHeader,
                {
                  paddingHorizontal: 18,
                  paddingTop: 6,
                  paddingBottom: 10,
                  borderBottomWidth: 1,
                  borderBottomColor: colors.border,
                },
              ]}
            >
              <AnimatedPressable
                onPress={() => {
                  setSelectedSubjectId(null);
                  setSearch('');
                }}
                style={[
                  styles.backPill,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <Ionicons name="chevron-back" size={16} color={colors.text} />
                <Text style={[styles.backPillText, { color: colors.text }]}>All Subjects</Text>
              </AnimatedPressable>

              <AnimatedPressable
                onPress={() => setCustomModalOpen(true)}
                style={[styles.addBtn, { backgroundColor: colors.surfaceMint }]}
              >
                <Ionicons name="add" size={15} color={colors.mintDark} />
                <Text style={[styles.addLink, { color: colors.mintDark }]}>Custom Topic</Text>
              </AnimatedPressable>
            </View>

            <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
              <View>
                <Text style={[styles.drillTitle, { color: colors.text }]}>{activeSubject.name}</Text>
                <Text style={[styles.drillSub, { color: colors.textSecondary }]}>
                  {activeSubject.level} · {activeSubject.topics.length} topics
                </Text>
              </View>

            {/* Download-Once Offline Study Pack (stored permanently on device until deleted) */}
            {(() => {
              const dlRec = downloadedSubjects[activeSubject.id];
              const isBusy = downloadingId === activeSubject.id;
              return (
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                    padding: 12,
                    borderRadius: 15,
                    borderWidth: 1,
                    backgroundColor: dlRec
                      ? isDark
                        ? 'rgba(16,185,129,0.14)'
                        : '#ECFDF5'
                      : colors.surface,
                    borderColor: dlRec
                      ? isDark
                        ? 'rgba(16,185,129,0.38)'
                        : '#A7F3D0'
                      : colors.border,
                  }}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
                    <View
                      style={{
                        width: 36,
                        height: 36,
                        borderRadius: 11,
                        alignItems: 'center',
                        justifyContent: 'center',
                        backgroundColor: dlRec ? colors.mintDark : colors.surfacePurpleSoft,
                      }}
                    >
                      <Ionicons
                        name={dlRec ? 'cloud-done-outline' : 'cloud-download-outline'}
                        size={18}
                        color={dlRec ? '#FFFFFF' : colors.purple}
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: colors.text, fontSize: 13.5, fontWeight: '800' }}>
                        {dlRec ? 'Saved Offline on Device' : 'Download Subject Offline'}
                      </Text>
                      <Text style={{ color: colors.textSecondary, fontSize: 11.5, fontWeight: '600' }}>
                        {dlRec
                          ? `${dlRec.lessonIds.length} topics · ${dlRec.sizeKB} KB · Stays until deleted`
                          : 'Download once from open repo — read anytime without internet'}
                      </Text>
                    </View>
                  </View>

                  {dlRec ? (
                    <AnimatedPressable
                      onPress={() => {
                        Alert.alert(
                          'Delete Offline Notes?',
                          `Remove ${activeSubject.name} offline notes (${dlRec.sizeKB} KB) from your device? You can re-download anytime.`,
                          [
                            { text: 'Cancel', style: 'cancel' },
                            {
                              text: 'Delete',
                              style: 'destructive',
                              onPress: async () => {
                                await deleteDownloadedSubject(activeSubject.id);
                                refreshSavedState();
                              },
                            },
                          ]
                        );
                      }}
                      style={{
                        paddingHorizontal: 11,
                        paddingVertical: 7,
                        borderRadius: 10,
                        backgroundColor: isDark ? 'rgba(239,68,68,0.22)' : '#FEE2E2',
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 4,
                      }}
                    >
                      <Ionicons name="trash-outline" size={14} color="#DC2626" />
                      <Text style={{ color: '#DC2626', fontSize: 12, fontWeight: '800' }}>Delete</Text>
                    </AnimatedPressable>
                  ) : (
                    <AnimatedPressable
                      onPress={async () => {
                        if (isBusy) return;
                        setDownloadingId(activeSubject.id);
                        try {
                          const res = await downloadSubjectOffline(activeSubject.id, activeSubject.name);
                          if (res.ok) {
                            refreshSavedState();
                            Alert.alert(
                              'Downloaded for Offline Use',
                              `${activeSubject.name} (${res.lessonCount} topics, ${res.sizeKB} KB) is now saved on your device.`
                            );
                          } else {
                            Alert.alert('Download Unavailable', res.error || 'Please try again.');
                          }
                        } finally {
                          setDownloadingId(null);
                        }
                      }}
                      style={{
                        paddingHorizontal: 12,
                        paddingVertical: 8,
                        borderRadius: 10,
                        backgroundColor: colors.purple,
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 5,
                      }}
                    >
                      {isBusy ? (
                        <ActivityIndicator size="small" color="#FFFFFF" />
                      ) : (
                        <>
                          <Ionicons name="download-outline" size={14} color="#FFFFFF" />
                          <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '800' }}>Download</Text>
                        </>
                      )}
                    </AnimatedPressable>
                  )}
                </View>
              );
            })()}

            <View
              style={[
                styles.searchBar,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <Ionicons name="search" size={18} color={colors.textMuted} />
              <TextInput
                value={search}
                onChangeText={setSearch}
                placeholder={`Search ${activeSubject.name} topics...`}
                placeholderTextColor={colors.textMuted}
                style={[styles.searchInput, { color: colors.text }]}
              />
            </View>

            {filteredTopics.map((topic) => {
              const doneCount = topic.lessons.filter((l) =>
                completedLessonIds.includes(l.id)
              ).length;
              return (
                <View
                  key={topic.id}
                  style={[
                    styles.topicCard,
                    { backgroundColor: colors.surface, borderColor: colors.border },
                  ]}
                >
                  <View style={styles.topicTop}>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.topicTitle, { color: colors.text }]}>{topic.title}</Text>
                      <Text style={[styles.topicDesc, { color: colors.textSecondary }]}>
                        {topic.description}
                      </Text>
                    </View>
                    <View style={[styles.progressBadge, { backgroundColor: colors.surfaceMint }]}>
                      <Text style={[styles.progressBadgeText, { color: colors.mintDark }]}>
                        {doneCount}/{topic.lessons.length}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.lessonList}>
                    {topic.lessons.map((lesson, idx) => {
                      const done = completedLessonIds.includes(lesson.id);
                      const hasSavedNotes = savedNoteIds.includes(lesson.id);
                      return (
                        <AnimatedPressable
                          key={lesson.id}
                          onPress={() => router.push(`/lesson/${lesson.id}`)}
                          style={[
                            styles.lessonRow,
                            { backgroundColor: colors.surfaceMuted },
                          ]}
                        >
                          <Ionicons
                            name={done ? 'checkmark-circle' : hasSavedNotes ? 'document-text' : 'play-circle-outline'}
                            size={20}
                            color={done || hasSavedNotes ? colors.brandGreen : colors.coral}
                          />
                          <Text
                            style={[styles.lessonTitle, { color: colors.text }]}
                            numberOfLines={1}
                          >
                            {idx + 1}. {lesson.title}
                          </Text>
                          {hasSavedNotes && (
                            <View
                              style={{
                                backgroundColor: colors.surfaceMint,
                                paddingHorizontal: 8,
                                paddingVertical: 2,
                                borderRadius: 999,
                              }}
                            >
                              <Text style={{ color: colors.mintDark, fontSize: 10.5, fontWeight: '800' }}>
                                Saved
                              </Text>
                            </View>
                          )}
                          <Text style={[styles.lessonDur, { color: colors.textMuted }]}>
                            {lesson.durationMinutes}m
                          </Text>
                        </AnimatedPressable>
                      );
                    })}
                  </View>
                </View>
              );
            })}
          </ScrollView>
          </View>
        )}

        {/* Custom Topic Modal */}
        <Modal visible={customModalOpen} transparent animationType="fade">
          <View style={styles.modalBackdrop}>
            <View style={[styles.modalCard, { backgroundColor: colors.surface }]}>
              <Text style={[styles.modalTitle, { color: colors.text }]}>
                Add Topic to {activeSubject?.name}
              </Text>
              <TextInput
                value={customTitle}
                onChangeText={setCustomTitle}
                placeholder="Topic title (e.g., Trigonometry)"
                placeholderTextColor={colors.textMuted}
                style={[styles.modalInput, { borderColor: colors.border, color: colors.text }]}
              />
              <TextInput
                value={customDesc}
                onChangeText={setCustomDesc}
                placeholder="Short description..."
                placeholderTextColor={colors.textMuted}
                style={[styles.modalInput, { borderColor: colors.border, color: colors.text }]}
              />
              <View style={styles.modalActions}>
                <AnimatedPressable
                  onPress={() => setCustomModalOpen(false)}
                  style={[styles.modalBtn, { backgroundColor: colors.surfaceMuted }]}
                >
                  <Text style={[styles.modalBtnText, { color: colors.text }]}>Cancel</Text>
                </AnimatedPressable>
                <AnimatedPressable
                  onPress={handleAddTopic}
                  style={[styles.modalBtn, { backgroundColor: colors.coral }]}
                >
                  <Text style={[styles.modalBtnText, { color: '#FFFFFF' }]}>Add Topic</Text>
                </AnimatedPressable>
              </View>
            </View>
          </View>
        </Modal>
      </SafeAreaView>
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { paddingHorizontal: 16, paddingBottom: 112, gap: 14 },
  levelRow: { flexDirection: 'row', gap: 7 },
  levelPill: {
    paddingVertical: 10,
    paddingHorizontal: 6,
    borderRadius: 999,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  levelPillText: { fontSize: 12, fontWeight: '700' },
  verticalList: { gap: 13 },
  subjectCard: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 112,
    borderRadius: 24,
    borderWidth: 1.5,
    paddingHorizontal: 14,
    paddingVertical: 14,
    gap: 12,
    overflow: 'hidden',
    position: 'relative',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 16,
    elevation: 4,
  },
  leftIconBox: {
    width: 46,
    height: 46,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2,
  },
  subjectCenter: { flex: 1, gap: 4, zIndex: 2 },
  subjectName: { fontSize: 18, fontWeight: '800', letterSpacing: -0.2 },
  subjectMeta: { fontSize: 12.5, fontWeight: '500' },
  progressRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 },
  progressTrack: { flex: 1, height: 6, borderRadius: 3, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 3 },
  progressLabel: { fontSize: 12, fontWeight: '800' },
  subjectRight: { flexDirection: 'row', alignItems: 'center', gap: 8, zIndex: 2 },
  artBadge: {
    width: 58,
    height: 58,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chevronCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  aiGenBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 22,
    borderWidth: 1,
  },
  drillHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
  },
  backPillText: { fontSize: 13, fontWeight: '700' },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
  },
  addLink: { fontSize: 12.5, fontWeight: '800' },
  drillTitle: { fontSize: 24, fontWeight: '900' },
  drillSub: { fontSize: 13, marginTop: 2 },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  searchInput: { flex: 1, fontSize: 14 },
  topicCard: { borderRadius: 22, borderWidth: 1, padding: 15, gap: 12 },
  topicTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  topicTitle: { fontSize: 16, fontWeight: '800' },
  topicDesc: { fontSize: 12.5, marginTop: 3, lineHeight: 17 },
  progressBadge: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999 },
  progressBadgeText: { fontSize: 12, fontWeight: '800' },
  lessonList: { gap: 8 },
  lessonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderRadius: 14,
  },
  lessonTitle: { flex: 1, fontSize: 13.5, fontWeight: '600' },
  lessonDur: { fontSize: 12, fontWeight: '600' },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: { width: '100%', maxWidth: 400, borderRadius: 24, padding: 20, gap: 12 },
  modalTitle: { fontSize: 18, fontWeight: '800' },
  modalInput: { borderWidth: 1, borderRadius: 14, padding: 12, fontSize: 14 },
  modalActions: { flexDirection: 'row', gap: 10, marginTop: 6 },
  modalBtn: { flex: 1, paddingVertical: 12, borderRadius: 14, alignItems: 'center' },
  modalBtnText: { fontSize: 14, fontWeight: '700' },
});
