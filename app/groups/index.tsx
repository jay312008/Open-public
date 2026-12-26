import React, { useMemo, useState } from 'react';
import { Alert, Image, Modal, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { AppBackground } from '@/components/AppBackground';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import { useTheme } from '@/theme/ThemeContext';
import { useApp } from '@/store/AppContext';
import { SubjectCardAssets } from '@/constants/assets';
import { getGroupPlanPolicy } from '@/services/groups/GroupPlanLimits';

function getGroupArtwork(subject: string) {
  const s = (subject || '').toLowerCase();
  if (/math|algebra|calc|stat|geom/.test(s)) return SubjectCardAssets.mathBg;
  if (/phys|chem|bio|sci|lab/.test(s)) return SubjectCardAssets.scienceBg;
  if (/comp|ict|tech|code|algo/.test(s)) return SubjectCardAssets.techBg;
  return SubjectCardAssets.humanitiesBg;
}

function inferLevel(name: string, desc: string): 'O-Level' | 'A-Level' | 'University' {
  const hay = `${name} ${desc}`.toLowerCase();
  if (hay.includes('university') || hay.includes('uni')) return 'University';
  if (hay.includes('a-level') || hay.includes('a level')) return 'A-Level';
  return 'O-Level';
}

const AVATAR_INITIALS = ['TA', 'DA', 'AM'];

export default function DedicatedStudyGroupsScreen() {
  const { colors, isDark } = useTheme();
  const router = useRouter();
  const { groups, profile, createStudyGroup } = useApp();
  const planPolicy = getGroupPlanPolicy(profile.planTier);

  const [searchOpen, setSearchOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [visFilter, setVisFilter] = useState<'All' | 'Public' | 'Private'>('All');
  const [levelFilter, setLevelFilter] = useState<'All' | 'O-Level' | 'A-Level' | 'University'>('All');

  const [filterSheetOpen, setFilterSheetOpen] = useState(false);
  const [draftLevel, setDraftLevel] = useState<'All' | 'O-Level' | 'A-Level' | 'University'>('All');
  const [draftVis, setDraftVis] = useState<'All' | 'Public' | 'Private'>('All');

  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [name, setName] = useState('');
  const [subject, setSubject] = useState('Mathematics');
  const [level, setLevel] = useState<'O-Level' | 'A-Level' | 'University'>('A-Level');
  const [desc, setDesc] = useState('');
  const [isPrivate, setIsPrivate] = useState(true);
  const [coverImageUri, setCoverImageUri] = useState<string | null>(null);

  const handlePickCoverImage = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [16, 9],
      quality: 0.4,
    });
    if (res.canceled || !res.assets?.[0]) return;
    const asset = res.assets[0];
    const maxBytes = planPolicy.maxCoverImageKb * 1024;
    if (asset.fileSize && asset.fileSize > maxBytes) {
      Alert.alert(
        'Image Too Large',
        `Your ${planPolicy.planLabel} plan allows group cover images up to ${planPolicy.maxCoverImageKb} KB. Please choose a smaller image or upgrade your plan.`
      );
      return;
    }
    setCoverImageUri(asset.uri);
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return groups.filter((g) => {
      const matchText =
        !q ||
        g.name.toLowerCase().includes(q) ||
        g.subject.toLowerCase().includes(q) ||
        g.description.toLowerCase().includes(q);
      const matchVis =
        visFilter === 'All' || (visFilter === 'Private' ? g.isPrivate : !g.isPrivate);
      const gLvl = inferLevel(g.name, g.description);
      const matchLvl = levelFilter === 'All' || gLvl === levelFilter;
      return matchText && matchVis && matchLvl;
    });
  }, [groups, search, visFilter, levelFilter]);

  const openFilterSheet = () => {
    setDraftLevel(levelFilter);
    setDraftVis(visFilter);
    setFilterSheetOpen(true);
  };

  const applyFilters = () => {
    setLevelFilter(draftLevel);
    setVisFilter(draftVis);
    setFilterSheetOpen(false);
  };

  const clearFilters = () => {
    setDraftLevel('All');
    setDraftVis('All');
    setLevelFilter('All');
    setVisFilter('All');
    setSearch('');
    setFilterSheetOpen(false);
  };

  const handleCreate = () => {
    if (!name.trim()) return;
    const created = createStudyGroup({
      name: name.trim().includes('(') ? name.trim() : `${name.trim()} (${level})`,
      subject: subject.trim() || 'General',
      description: desc.trim() || `${level} ${subject} collaborative AI study group.`,
      isPrivate,
      aiTeacherIds: isPrivate ? ['t-gce-math'] : [],
      billingMode: 'personal',
    });
    setName('');
    setDesc('');
    setCreateModalOpen(false);
    router.push(`/community/group/${created.id}` as never);
  };

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe} edges={['top']}>
        {/* Top Bar matching mockup: Back + Title + Search + Filter pill */}
        <View style={styles.topBar}>
          <AnimatedPressable onPress={() => router.back()} style={styles.iconBtn}>
            <Ionicons name="chevron-back" size={22} color={colors.text} />
          </AnimatedPressable>
          <Text style={[styles.headerTitle, { color: colors.text }]} numberOfLines={1}>
            AI Study Groups
          </Text>
          <AnimatedPressable
            onPress={() => setSearchOpen((v) => !v)}
            style={[
              styles.circleAction,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Ionicons name="search" size={18} color={colors.text} />
          </AnimatedPressable>
          <AnimatedPressable
            onPress={openFilterSheet}
            style={[
              styles.filterBtn,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Ionicons name="options-outline" size={16} color={colors.text} />
            <Text style={{ color: colors.text, fontSize: 13, fontWeight: '700' }}>Filter</Text>
          </AnimatedPressable>
        </View>

        {searchOpen && (
          <View style={{ paddingHorizontal: 16, marginBottom: 10 }}>
            <View
              style={[
                styles.searchWrap,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <Ionicons name="search" size={16} color={colors.textMuted} />
              <TextInput
                value={search}
                onChangeText={setSearch}
                placeholder="Search study groups by name or subject..."
                placeholderTextColor={colors.textMuted}
                style={{ flex: 1, color: colors.text, fontSize: 13.5 }}
              />
              {search.length > 0 && (
                <AnimatedPressable onPress={() => setSearch('')}>
                  <Ionicons name="close-circle" size={16} color={colors.textMuted} />
                </AnimatedPressable>
              )}
            </View>
          </View>
        )}

        {/* Segmented Control: All | Public | Private */}
        <View style={{ paddingHorizontal: 16, marginBottom: 12 }}>
          <View
            style={[
              styles.segmentBar,
              {
                backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : colors.surface,
                borderColor: colors.border,
              },
            ]}
          >
            {(['All', 'Public', 'Private'] as const).map((tab) => {
              const active = visFilter === tab;
              return (
                <AnimatedPressable
                  key={tab}
                  onPress={() => setVisFilter(tab)}
                  style={[
                    styles.segmentPill,
                    active && {
                      backgroundColor: colors.mintDark,
                    },
                  ]}
                >
                  <Text
                    style={{
                      color: active ? '#FFFFFF' : colors.textSecondary,
                      fontSize: 13.5,
                      fontWeight: '800',
                    }}
                  >
                    {tab}
                  </Text>
                </AnimatedPressable>
              );
            })}
          </View>
        </View>

        {/* Group Cards List */}
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          <AnimatedPressable
            onPress={() => router.push('/groups/manage' as never)}
            style={[
              styles.groupCard,
              {
                backgroundColor: isDark ? 'rgba(22, 42, 32, 0.94)' : colors.surfaceMint,
                borderColor: colors.mintDark,
                alignItems: 'center',
              },
            ]}
          >
            <View
              style={{
                width: 44,
                height: 44,
                borderRadius: 14,
                backgroundColor: colors.mintDark,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Ionicons name="sparkles-outline" size={22} color="#FFFFFF" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ color: colors.text, fontSize: 15, fontWeight: '900' }}>
                Group / Class Pass (Group VIP)
              </Text>
              <Text style={{ color: colors.textSecondary, fontSize: 12, marginTop: 2 }}>
                15 seats · 1,600 shared coins · Timetable & Shared Live Classroom
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color={colors.mintDark} />
          </AnimatedPressable>

          {filtered.length === 0 ? (
            <View
              style={[
                styles.emptyCard,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <Ionicons name="people-outline" size={30} color={colors.mintDark} />
              <Text style={{ color: colors.text, fontSize: 15, fontWeight: '800', marginTop: 8 }}>
                No matching study groups
              </Text>
              <Text style={{ color: colors.textSecondary, fontSize: 12.5, textAlign: 'center', marginTop: 4 }}>
                Clear your filters or tap + to start a new AI Study Group.
              </Text>
            </View>
          ) : (
            filtered.map((g) => {
              const gLvl = inferLevel(g.name, g.description);
              const art = getGroupArtwork(g.subject);
              return (
                <AnimatedPressable
                  key={g.id}
                  onPress={() => router.push(`/community/group/${g.id}` as never)}
                  style={[
                    styles.groupCard,
                    {
                      backgroundColor: isDark ? 'rgba(22, 34, 28, 0.92)' : colors.surface,
                      borderColor: colors.border,
                    },
                  ]}
                >
                  <Image source={art} style={styles.thumb} resizeMode="cover" />
                  <View style={{ flex: 1, gap: 5 }}>
                    <Text style={[styles.groupTitle, { color: colors.text }]} numberOfLines={1}>
                      {g.name}
                    </Text>
                    <Text style={{ color: colors.textSecondary, fontSize: 12 }} numberOfLines={1}>
                      {g.subject} · {gLvl} · {g.memberCount} members
                    </Text>

                    <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap', marginTop: 2 }}>
                      <View
                        style={[
                          styles.badge,
                          {
                            backgroundColor:
                              gLvl === 'A-Level'
                                ? 'rgba(245, 198, 106, 0.24)'
                                : gLvl === 'University'
                                  ? 'rgba(139, 92, 246, 0.22)'
                                  : 'rgba(96, 165, 250, 0.22)',
                          },
                        ]}
                      >
                        <Text
                          style={{
                            fontSize: 11,
                            fontWeight: '800',
                            color:
                              gLvl === 'A-Level'
                                ? isDark
                                  ? '#FDE68A'
                                  : '#92400E'
                                : gLvl === 'University'
                                  ? colors.purple
                                  : isDark
                                    ? '#93C5FD'
                                    : '#1D4ED8',
                          }}
                        >
                          {gLvl}
                        </Text>
                      </View>
                      <View
                        style={[
                          styles.badge,
                          {
                            backgroundColor: g.isPrivate
                              ? colors.surfacePurpleSoft
                              : colors.surfaceMint,
                          },
                        ]}
                      >
                        <Text
                          style={{
                            fontSize: 11,
                            fontWeight: '800',
                            color: g.isPrivate ? colors.purple : colors.mintDark,
                          }}
                        >
                          {g.isPrivate ? 'Private' : 'Public'}
                        </Text>
                      </View>
                    </View>

                    <Text
                      style={{ color: colors.textSecondary, fontSize: 12.5, lineHeight: 17, marginTop: 2 }}
                      numberOfLines={2}
                    >
                      {g.description}
                    </Text>

                    <View style={styles.cardFooter}>
                      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                        {AVATAR_INITIALS.map((ini, idx) => (
                          <View
                            key={ini}
                            style={[
                              styles.miniAvatar,
                              {
                                marginLeft: idx === 0 ? 0 : -8,
                                backgroundColor:
                                  idx === 0
                                    ? colors.mintDark
                                    : idx === 1
                                      ? colors.purple
                                      : colors.coral,
                                borderColor: isDark ? '#16221C' : '#FFFFFF',
                              },
                            ]}
                          >
                            <Text style={{ color: '#FFFFFF', fontSize: 9, fontWeight: '900' }}>
                              {ini}
                            </Text>
                          </View>
                        ))}
                        <Ionicons
                          name="people-outline"
                          size={14}
                          color={colors.textMuted}
                          style={{ marginLeft: 8, marginRight: 4 }}
                        />
                        <Text style={{ color: colors.textSecondary, fontSize: 11.5, fontWeight: '600' }}>
                          {g.memberCount} active
                        </Text>
                      </View>
                      <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
                    </View>
                  </View>
                </AnimatedPressable>
              );
            })
          )}
        </ScrollView>

        {/* Floating Green + Button */}
        <AnimatedPressable
          onPress={() => setCreateModalOpen(true)}
          accessibilityLabel="Create New Study Group"
          style={[styles.fab, { backgroundColor: colors.mintDark }]}
        >
          <Ionicons name="add" size={28} color="#FFFFFF" />
        </AnimatedPressable>

        {/* FILTERS & ACTIONS BOTTOM SHEET (matching 1797101060403.jpg) */}
        <Modal visible={filterSheetOpen} transparent animationType="slide" onRequestClose={() => setFilterSheetOpen(false)}>
          <View style={styles.sheetBackdrop}>
            <View style={[styles.sheetCard, { backgroundColor: colors.surface }]}>
              <View style={[styles.sheetHandle, { backgroundColor: colors.border }]} />
              <View style={styles.sheetHeader}>
                <Text style={[styles.sheetTitle, { color: colors.text }]}>Filters & Actions</Text>
                <AnimatedPressable onPress={() => setFilterSheetOpen(false)}>
                  <Ionicons name="close" size={22} color={colors.textSecondary} />
                </AnimatedPressable>
              </View>

              <Text style={[styles.sheetSection, { color: colors.text }]}>Academic Level</Text>
              <Text style={{ color: colors.textSecondary, fontSize: 12, marginBottom: 8 }}>Select Level</Text>
              <View style={styles.chipRow}>
                {(['All', 'O-Level', 'A-Level', 'University'] as const).map((lvl) => {
                  const active = draftLevel === lvl;
                  return (
                    <AnimatedPressable
                      key={lvl}
                      onPress={() => setDraftLevel(lvl)}
                      style={[
                        styles.filterChip,
                        {
                          borderColor: active ? colors.mintDark : colors.border,
                          backgroundColor: active ? colors.surfaceMint : 'transparent',
                        },
                      ]}
                    >
                      <Text
                        style={{
                          color: active ? colors.mintDark : colors.text,
                          fontSize: 13,
                          fontWeight: '700',
                        }}
                      >
                        {lvl}
                      </Text>
                    </AnimatedPressable>
                  );
                })}
              </View>

              <Text style={[styles.sheetSection, { color: colors.text, marginTop: 14 }]}>Group Type</Text>
              <Text style={{ color: colors.textSecondary, fontSize: 12, marginBottom: 8 }}>Select Category</Text>
              <View style={styles.chipRow}>
                {[
                  { id: 'All' as const, label: 'All' },
                  { id: 'Public' as const, label: 'Public (Active)' },
                  { id: 'Private' as const, label: 'Private (Invite-only)' },
                ].map((opt) => {
                  const active = draftVis === opt.id;
                  return (
                    <AnimatedPressable
                      key={opt.id}
                      onPress={() => setDraftVis(opt.id)}
                      style={[
                        styles.filterChip,
                        {
                          borderColor: active ? colors.mintDark : colors.border,
                          backgroundColor: active ? colors.surfaceMint : 'transparent',
                        },
                      ]}
                    >
                      <Text
                        style={{
                          color: active ? colors.mintDark : colors.text,
                          fontSize: 13,
                          fontWeight: '700',
                        }}
                      >
                        {opt.label}
                      </Text>
                    </AnimatedPressable>
                  );
                })}
              </View>

              <Text style={[styles.sheetSection, { color: colors.text, marginTop: 16, marginBottom: 8 }]}>
                Group Actions
              </Text>
              <AnimatedPressable
                onPress={() => {
                  setFilterSheetOpen(false);
                  setCreateModalOpen(true);
                }}
                style={[styles.sheetPrimaryBtn, { backgroundColor: '#2E8B3C' }]}
              >
                <Ionicons name="add" size={20} color="#FFFFFF" />
                <Text style={styles.sheetBtnText}>Create New Study Group</Text>
              </AnimatedPressable>

              <AnimatedPressable
                onPress={applyFilters}
                style={[styles.sheetPrimaryBtn, { backgroundColor: colors.mintDark, marginTop: 10 }]}
              >
                <Text style={styles.sheetBtnText}>Apply Filters</Text>
              </AnimatedPressable>

              <AnimatedPressable onPress={clearFilters} style={{ alignItems: 'center', paddingVertical: 12 }}>
                <Text style={{ color: colors.mintDark, fontSize: 14, fontWeight: '800' }}>Clear All</Text>
              </AnimatedPressable>
            </View>
          </View>
        </Modal>

        {/* CREATE NEW STUDY GROUP MODAL */}
        <Modal visible={createModalOpen} transparent animationType="slide" onRequestClose={() => setCreateModalOpen(false)}>
          <View style={styles.sheetBackdrop}>
            <View style={[styles.sheetCard, { backgroundColor: colors.surface }]}>
              <View style={[styles.sheetHandle, { backgroundColor: colors.border }]} />
              <View style={styles.sheetHeader}>
                <Text style={[styles.sheetTitle, { color: colors.text }]}>New AI Study Group</Text>
                <AnimatedPressable onPress={() => setCreateModalOpen(false)}>
                  <Ionicons name="close" size={22} color={colors.textSecondary} />
                </AnimatedPressable>
              </View>

              <View style={{ gap: 10 }}>
                <TextInput
                  value={name}
                  onChangeText={setName}
                  placeholder="Group name (e.g. Quadratic & Algebra Lab)"
                  placeholderTextColor={colors.textMuted}
                  style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.surfaceMuted }]}
                />
                <TextInput
                  value={subject}
                  onChangeText={setSubject}
                  placeholder="Subject (e.g. Mathematics, Physics, Chemistry)"
                  placeholderTextColor={colors.textMuted}
                  style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.surfaceMuted }]}
                />
                <TextInput
                  value={desc}
                  onChangeText={setDesc}
                  placeholder="Study focus & daily goals..."
                  placeholderTextColor={colors.textMuted}
                  style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.surfaceMuted }]}
                />

                <Text style={{ color: colors.textSecondary, fontSize: 12, fontWeight: '700' }}>Academic Level</Text>
                <View style={styles.chipRow}>
                  {(['O-Level', 'A-Level', 'University'] as const).map((lvl) => (
                    <AnimatedPressable
                      key={lvl}
                      onPress={() => setLevel(lvl)}
                      style={[
                        styles.filterChip,
                        {
                          borderColor: level === lvl ? colors.coral : colors.border,
                          backgroundColor: level === lvl ? colors.coral : 'transparent',
                        },
                      ]}
                    >
                      <Text style={{ color: level === lvl ? '#FFFFFF' : colors.text, fontSize: 12.5, fontWeight: '800' }}>
                        {lvl}
                      </Text>
                    </AnimatedPressable>
                  ))}
                </View>

                <Text style={{ color: colors.textSecondary, fontSize: 12, fontWeight: '700' }}>Visibility</Text>
                <View style={styles.chipRow}>
                  {[
                    { label: 'Private (Up to 5 AI Teachers)', val: true },
                    { label: 'Public (Peer-Only)', val: false },
                  ].map((opt) => (
                    <AnimatedPressable
                      key={opt.label}
                      onPress={() => setIsPrivate(opt.val)}
                      style={[
                        styles.filterChip,
                        {
                          borderColor: isPrivate === opt.val ? colors.mintDark : colors.border,
                          backgroundColor: isPrivate === opt.val ? colors.mintDark : 'transparent',
                        },
                      ]}
                    >
                      <Text style={{ color: isPrivate === opt.val ? '#FFFFFF' : colors.text, fontSize: 12, fontWeight: '800' }}>
                        {opt.label}
                      </Text>
                    </AnimatedPressable>
                  ))}
                </View>

                <Text style={{ color: colors.textSecondary, fontSize: 12, fontWeight: '700' }}>
                  Group Cover Image (Optional · Max {planPolicy.maxCoverImageKb} KB on {planPolicy.planLabel} plan)
                </Text>
                <AnimatedPressable
                  onPress={handlePickCoverImage}
                  style={[
                    styles.input,
                    {
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      borderColor: coverImageUri ? colors.mintDark : colors.border,
                      backgroundColor: colors.surfaceMuted,
                    },
                  ]}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <Ionicons
                      name={coverImageUri ? 'image' : 'image-outline'}
                      size={18}
                      color={coverImageUri ? colors.mintDark : colors.textSecondary}
                    />
                    <Text style={{ color: colors.text, fontSize: 13, fontWeight: '700' }}>
                      {coverImageUri ? 'Cover image selected (tap to change)' : 'Upload Group Cover Image'}
                    </Text>
                  </View>
                  {coverImageUri ? (
                    <Image source={{ uri: coverImageUri }} style={{ width: 32, height: 22, borderRadius: 6 }} />
                  ) : null}
                </AnimatedPressable>

                <AnimatedPressable
                  onPress={handleCreate}
                  style={[styles.sheetPrimaryBtn, { backgroundColor: colors.mintDark, marginTop: 6 }]}
                >
                  <Ionicons name="checkmark-circle-outline" size={18} color="#FFFFFF" />
                  <Text style={styles.sheetBtnText}>Create Study Group</Text>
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
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 10,
  },
  iconBtn: { padding: 4 },
  headerTitle: { flex: 1, fontSize: 20, fontWeight: '900', letterSpacing: -0.3 },
  circleAction: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
  },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    height: 42,
    borderRadius: 14,
    borderWidth: 1,
  },
  segmentBar: {
    flexDirection: 'row',
    borderRadius: 24,
    borderWidth: 1,
    padding: 4,
  },
  segmentPill: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: { paddingHorizontal: 16, paddingBottom: 96, gap: 12 },
  emptyCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 28,
    alignItems: 'center',
  },
  groupCard: {
    flexDirection: 'row',
    gap: 14,
    padding: 14,
    borderRadius: 22,
    borderWidth: 1,
  },
  thumb: {
    width: 90,
    height: 112,
    borderRadius: 16,
  },
  groupTitle: { fontSize: 16, fontWeight: '900' },
  badge: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 999 },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 6,
  },
  miniAvatar: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fab: {
    position: 'absolute',
    right: 20,
    bottom: 24,
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 6,
  },
  sheetBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  sheetCard: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 24,
  },
  sheetHandle: {
    width: 42,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 14,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  sheetTitle: { fontSize: 19, fontWeight: '900' },
  sheetSection: { fontSize: 14.5, fontWeight: '800' },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1.2,
  },
  sheetPrimaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 14,
  },
  sheetBtnText: { color: '#FFFFFF', fontSize: 14.5, fontWeight: '800' },
  input: {
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 14,
  },
});
