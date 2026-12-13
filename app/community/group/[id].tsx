import React, { useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  ScrollView,
  StyleSheet,
  Switch,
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
import { computeMessageCoinCost, requireCoins } from '@/lib/coinGuard';
import { useAITeachers } from '@/store/useAITeachers';
import { askMollyAI } from '@/lib/aiGateway';
import { RichText } from '@/components/RichText';
import { SubjectCardAssets } from '@/constants/assets';
import {
  getPersonalityById,
  TEACHER_PERSONALITIES,
  TeacherPersonalityId,
} from '@/services/teaching/TeacherPersonalityConfig';

type GroupTab = 'Chat' | 'Resources' | 'Quizzes' | 'AI Tutor';
const GROUP_TABS: GroupTab[] = ['Chat', 'Resources', 'Quizzes', 'AI Tutor'];

interface GroupResourceItem {
  id: string;
  header: string;
  title: string;
  meta: string;
  tag: 'Past Papers' | 'Study Notes' | 'Video Tutorial' | 'Cheat Sheet';
  pinned?: boolean;
}

interface GroupAIMsg {
  id: string;
  sender: string;
  role: 'student' | 'ai';
  text: string;
  time: string;
}

const DAILY_MCQ = {
  question: 'In y = 3x - 5, what is the gradient (slope) of the line?',
  options: ['Gradient is -5', 'Gradient is 3', 'Gradient is 5/3', 'Gradient is 0'],
  correctIndex: 1,
  explanation: 'In slope-intercept form y = mx + c, the coefficient of x (m = 3) is the gradient.',
};

function getGroupArtwork(subject: string) {
  const s = (subject || '').toLowerCase();
  if (/math|algebra|calc|stat|geom/.test(s)) return SubjectCardAssets.mathBg;
  if (/phys|chem|bio|sci|lab/.test(s)) return SubjectCardAssets.scienceBg;
  if (/comp|ict|tech|code|algo/.test(s)) return SubjectCardAssets.techBg;
  return SubjectCardAssets.humanitiesBg;
}

function inferLevel(name: string, desc: string): string {
  const hay = `${name} ${desc}`.toLowerCase();
  if (hay.includes('university')) return 'University';
  if (hay.includes('a-level') || hay.includes('a level')) return 'A-Level';
  return 'O-Level';
}

export default function StudyGroupWorkspaceScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { colors, isDark } = useTheme();
  const { groups, profile, teacherConfig, sendGroupMessage, consumeCredits } = useApp();
  const { teachers } = useAITeachers();

  const group = groups.find((g) => g.id === id);
  const [tab, setTab] = useState<GroupTab>('Chat');
  const chatScrollRef = useRef<any>(null);

  // Header search & info sheet
  const [chatSearchOpen, setChatSearchOpen] = useState(false);
  const [chatSearch, setChatSearch] = useState('');
  const [infoOpen, setInfoOpen] = useState(false);

  // Chat state
  const [draft, setDraft] = useState('');

  // Resources state
  const [resourceSearch, setResourceSearch] = useState('');
  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploadTitle, setUploadTitle] = useState('');
  const [uploadTag, setUploadTag] = useState<GroupResourceItem['tag']>('Study Notes');
  const [resources, setResources] = useState<GroupResourceItem[]>([
    {
      id: 'res-pin',
      header: 'Pinned Material',
      title: `Formula Sheet: ${group?.subject ?? 'Core'} Essentials`,
      meta: '1.4 MB · Updated yesterday',
      tag: 'Cheat Sheet',
      pinned: true,
    },
    {
      id: 'res-1',
      header: `GCE 2023 ${group?.subject ?? 'Subject'} Past Paper & Mark Scheme`,
      title: 'GCE 2023 Past Paper & Solutions',
      meta: `${group?.subject ?? 'General'} · 12.8 MB · 142 downloads`,
      tag: 'Past Papers',
    },
    {
      id: 'res-2',
      header: `${group?.subject ?? 'Core'} Mastery Guide`,
      title: 'Comprehensive Revision Study Notes',
      meta: 'Complete exam review · 4.2 MB · 86 downloads',
      tag: 'Study Notes',
    },
    {
      id: 'res-3',
      header: `Video: Worked Examples in ${group?.subject ?? 'Class'}`,
      title: 'Visualizing Key Exam Problems (14 mins)',
      meta: 'Video tutorial · 65 views',
      tag: 'Video Tutorial',
    },
  ]);

  // Quizzes state
  const [quizActive, setQuizActive] = useState(false);
  const [quizChoice, setQuizChoice] = useState<number | null>(null);

  // AI Tutor state
  const [assignedTeacherIds, setAssignedTeacherIds] = useState<string[]>(
    group?.aiTeacherIds?.length ? group.aiTeacherIds : teachers.slice(0, 1).map((t) => t.id)
  );
  const [activeTeacherId, setActiveTeacherId] = useState<string>(teachers[0]?.id ?? 't-gce-math');
  const [groupPersonalityId, setGroupPersonalityId] = useState<TeacherPersonalityId>(
    getPersonalityById(teacherConfig.personalityId).id
  );
  const activeGroupPersonality = getPersonalityById(groupPersonalityId);
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiMessages, setAiMessages] = useState<GroupAIMsg[]>([
    {
      id: 'ai-welcome',
      sender: 'AI Study Companion',
      role: 'ai',
      text: 'Welcome to the Group AI Tutor room! Ask any worked-example question and I will break it down step by step.',
      time: 'Now',
    },
  ]);

  // Members & settings (inside Info modal)
  const [aiEnabledLocal, setAiEnabledLocal] = useState(Boolean(group?.isPrivate && group?.aiEnabled));
  const [inviteInput, setInviteInput] = useState('');
  const [members, setMembers] = useState([
    { id: 'me', name: profile.displayName, username: profile.username, role: 'Admin' as 'Admin' | 'Member' },
    { id: 'm2', name: 'Tami (A-Level)', username: 'tami_gce', role: 'Member' as 'Admin' | 'Member' },
    { id: 'm3', name: 'David', username: 'david_sci', role: 'Member' as 'Admin' | 'Member' },
  ]);

  const filteredMessages = useMemo(() => {
    if (!group) return [];
    const q = chatSearch.trim().toLowerCase();
    if (!q) return group.messages;
    return group.messages.filter(
      (m) => m.text.toLowerCase().includes(q) || m.senderName.toLowerCase().includes(q)
    );
  }, [group, chatSearch]);

  const filteredResources = useMemo(() => {
    const q = resourceSearch.trim().toLowerCase();
    if (!q) return resources;
    return resources.filter(
      (r) =>
        r.title.toLowerCase().includes(q) ||
        r.header.toLowerCase().includes(q) ||
        r.tag.toLowerCase().includes(q)
    );
  }, [resources, resourceSearch]);

  if (!group) {
    return (
      <AppBackground>
        <SafeAreaView style={styles.safe} edges={['top']}>
          <BrandHeader showBack title="Study Group" />
        </SafeAreaView>
      </AppBackground>
    );
  }

  const groupLevel = inferLevel(group.name, group.description);
  const groupArt = getGroupArtwork(group.subject);
  const aiAllowed = Boolean(group.isPrivate && aiEnabledLocal);
  const selectedTeachers = teachers.filter((t) => assignedTeacherIds.includes(t.id));
  const activeTeacher =
    selectedTeachers.find((t) => t.id === activeTeacherId) ?? selectedTeachers[0] ?? teachers[0];

  const handleSendGroupAI = async () => {
    const clean = aiPrompt.trim();
    if (!clean || aiLoading || !aiAllowed) return;
    if (
      !requireCoins(
        consumeCredits,
        computeMessageCoinCost(clean),
        `Group AI (${group.name})`,
        'group',
        router
      )
    ) {
      return;
    }
    setAiPrompt('');
    const now = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    setAiMessages((prev) => [
      ...prev,
      { id: `u-${Date.now()}`, sender: profile.displayName, role: 'student', text: clean, time: now },
    ]);
    setAiLoading(true);
    try {
      const recentHistory = aiMessages.slice(-6).map((m) => ({
        role: (m.role === 'student' ? 'user' : 'assistant') as 'user' | 'assistant',
        content: m.text,
      }));
      const studentProfileCtx = `[Student Profile: Name=${profile.displayName}, Level=${profile.educationLevel}]`;
      const personalityLine = `[Teacher Personality: ${activeGroupPersonality.name}] ${activeGroupPersonality.systemDirective}`;
      const res = await askMollyAI(
        `${personalityLine}\n[Study Group: ${group.name} (${group.subject})]\n${clean}`,
        group.subject,
        studentProfileCtx,
        recentHistory,
        activeTeacher?.name ?? 'AI Study Companion',
        profile.educationLevel
      );
      setAiMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          sender: activeTeacher?.name ?? 'AI Study Companion',
          role: 'ai',
          text: res.data?.text || 'Let us solve this step by step!',
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
    } catch {
      setAiMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          sender: activeTeacher?.name ?? 'AI Study Companion',
          role: 'ai',
          text: 'Connection issue — please resend your question to the group.',
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
    } finally {
      setAiLoading(false);
    }
  };

  const handleAddResource = () => {
    const t = uploadTitle.trim();
    if (!t) return;
    setResources((prev) => [
      {
        id: `res-${Date.now()}`,
        header: `Shared by ${profile.displayName}`,
        title: t,
        meta: `${group.subject} · Just now`,
        tag: uploadTag,
      },
      ...prev,
    ]);
    setUploadTitle('');
    setUploadOpen(false);
  };

  const handleInviteMember = () => {
    const clean = inviteInput.trim();
    if (!clean) return;
    setMembers((prev) => [
      ...prev,
      {
        id: `m-${Date.now()}`,
        name: clean.includes('@') ? clean.split('@')[0] : clean,
        username: clean.replace(/^@/, ''),
        role: 'Member',
      },
    ]);
    setInviteInput('');
    Alert.alert('Invitation Sent', `Invited ${clean} to ${group.name}.`);
  };

  const tagStyle = (tag: GroupResourceItem['tag']) => {
    if (tag === 'Past Papers') return { bg: colors.surfaceMint, fg: colors.mintDark };
    if (tag === 'Study Notes') return { bg: 'rgba(245, 198, 106, 0.25)', fg: isDark ? '#FDE68A' : '#92400E' };
    if (tag === 'Video Tutorial') return { bg: colors.surfacePurpleSoft, fg: colors.purple };
    return { bg: 'rgba(56, 189, 248, 0.20)', fg: isDark ? '#7DD3FC' : '#0369A1' };
  };

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        {/* TOP MESSAGING HEADER (matching 1797101161226.jpg) */}
        <View style={[styles.header, { borderBottomColor: colors.border }]}>
          <AnimatedPressable onPress={() => router.back()} style={{ padding: 4 }}>
            <Ionicons name="chevron-back" size={22} color={colors.text} />
          </AnimatedPressable>
          <Image source={groupArt} style={styles.headerAvatar} resizeMode="cover" />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={[styles.headerTitle, { color: colors.text }]} numberOfLines={1}>
              {group.name}
            </Text>
            <Text style={{ color: colors.textSecondary, fontSize: 11.5 }} numberOfLines={1}>
              {group.subject} · {groupLevel} · {group.memberCount} members · Active
            </Text>
          </View>
          <AnimatedPressable
            onPress={() => router.push('/tools/live-teacher' as never)}
            style={styles.headerIconBtn}
            accessibilityLabel="Live Voice Session"
          >
            <Ionicons name="call-outline" size={20} color={colors.text} />
          </AnimatedPressable>
          <AnimatedPressable
            onPress={() => setChatSearchOpen((v) => !v)}
            style={styles.headerIconBtn}
            accessibilityLabel="Search Group"
          >
            <Ionicons name="search-outline" size={20} color={colors.text} />
          </AnimatedPressable>
          <AnimatedPressable
            onPress={() => setInfoOpen(true)}
            style={styles.headerIconBtn}
            accessibilityLabel="Group Info & Settings"
          >
            <Ionicons name="information-circle-outline" size={21} color={colors.text} />
          </AnimatedPressable>
        </View>

        {/* 4-TAB UNDERLINE BAR: Chat | Resources | Quizzes | AI Tutor */}
        <View style={[styles.tabStrip, { borderBottomColor: colors.border }]}>
          {GROUP_TABS.map((t) => {
            const active = tab === t;
            return (
              <AnimatedPressable
                key={t}
                onPress={() => setTab(t)}
                style={[
                  styles.tabItem,
                  active && { borderBottomWidth: 3, borderBottomColor: colors.brandGreen },
                ]}
              >
                <Text
                  style={{
                    color: active ? colors.text : colors.textSecondary,
                    fontSize: 13.5,
                    fontWeight: active ? '900' : '700',
                  }}
                >
                  {t}
                </Text>
              </AnimatedPressable>
            );
          })}
        </View>

        {chatSearchOpen && tab === 'Chat' && (
          <View style={{ paddingHorizontal: 14, paddingTop: 10 }}>
            <View
              style={[
                styles.searchBar,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <Ionicons name="search" size={16} color={colors.textMuted} />
              <TextInput
                value={chatSearch}
                onChangeText={setChatSearch}
                placeholder="Search group messages..."
                placeholderTextColor={colors.textMuted}
                style={{ flex: 1, color: colors.text, fontSize: 13.5 }}
              />
            </View>
          </View>
        )}

        {/* TAB 1: CHAT (Student Messaging Platform) */}
        {tab === 'Chat' && (
          <View style={{ flex: 1 }}>
            {/* Pinned Announcement Banner */}
            <View
              style={[
                styles.pinnedBar,
                {
                  backgroundColor: isDark ? 'rgba(22, 38, 30, 0.92)' : colors.surfaceMint,
                  borderColor: colors.border,
                },
              ]}
            >
              <Ionicons name="pin" size={15} color={colors.brandGreen} />
              <Text style={{ flex: 1, color: colors.text, fontSize: 12.5, lineHeight: 17 }} numberOfLines={2}>
                <Text style={{ fontWeight: '900' }}>Pinned: </Text>
                {group.dailyQuizPrompt || `Live Practice Quiz on ${group.subject} tonight at 19:00`}
              </Text>
              <AnimatedPressable
                onPress={() => setTab('Quizzes')}
                style={[styles.viewPill, { borderColor: colors.border, backgroundColor: colors.surface }]}
              >
                <Text style={{ color: colors.text, fontSize: 12, fontWeight: '800' }}>View</Text>
              </AnimatedPressable>
            </View>

            <ScrollView
              ref={chatScrollRef}
              contentContainerStyle={{ padding: 14, paddingBottom: 20, gap: 12 }}
              showsVerticalScrollIndicator={false}
              onContentSizeChange={() => chatScrollRef.current?.scrollToEnd({ animated: true })}
            >
              {filteredMessages.length === 0 ? (
                <View
                  style={[
                    styles.card,
                    { backgroundColor: colors.surface, borderColor: colors.border, alignItems: 'center', paddingVertical: 28 },
                  ]}
                >
                  <Ionicons name="chatbubbles-outline" size={28} color={colors.mintDark} />
                  <Text style={{ color: colors.text, fontSize: 15, fontWeight: '800', marginTop: 8 }}>
                    Start the study conversation
                  </Text>
                  <Text style={{ color: colors.textSecondary, fontSize: 12.5, textAlign: 'center', marginTop: 4 }}>
                    Share worked examples, ask classmates a question, or coordinate tonight's quiz.
                  </Text>
                </View>
              ) : (
                filteredMessages.map((m) => {
                  const isBot = m.senderName === 'LearnyMol' || /ai|companion|molly/i.test(m.senderName);
                  const isMine =
                    !isBot &&
                    ((m.senderId && m.senderId === profile.id) || m.senderName === profile.displayName);
                  const initials = (m.senderName || 'S')
                    .split(' ')
                    .map((w) => w[0])
                    .join('')
                    .slice(0, 2)
                    .toUpperCase();

                  const hasMath = /[=<>²³√→]/.test(m.text) && m.text.length < 180;

                  return (
                    <View
                      key={m.id}
                      style={{
                        flexDirection: 'row',
                        justifyContent: isMine ? 'flex-end' : 'flex-start',
                        alignItems: 'flex-start',
                        gap: 9,
                      }}
                    >
                      {!isMine && (
                        <View
                          style={[
                            styles.msgAvatar,
                            {
                              backgroundColor: isBot ? colors.surfaceMint : colors.surfacePurpleSoft,
                              borderColor: isBot ? colors.brandGreen : 'transparent',
                              borderWidth: isBot ? 1.5 : 0,
                            },
                          ]}
                        >
                          {isBot ? (
                            <Ionicons name="hardware-chip-outline" size={16} color={colors.brandGreen} />
                          ) : (
                            <Text style={{ color: colors.purple, fontSize: 11, fontWeight: '900' }}>
                              {initials}
                            </Text>
                          )}
                        </View>
                      )}
                      <View style={{ maxWidth: '80%' }}>
                        {!isMine ? (
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                            <Text style={{ color: colors.text, fontSize: 12.5, fontWeight: '800' }}>
                              {isBot ? 'AI Study Companion' : m.senderName}
                            </Text>
                            <View
                              style={{
                                paddingHorizontal: 7,
                                paddingVertical: 2,
                                borderRadius: 6,
                                borderWidth: 1,
                                borderColor: colors.border,
                                backgroundColor: colors.surfaceMuted,
                              }}
                            >
                              <Text style={{ color: colors.textSecondary, fontSize: 10, fontWeight: '800' }}>
                                {isBot ? 'BOT' : 'Student'}
                              </Text>
                            </View>
                          </View>
                        ) : (
                          <Text
                            style={{
                              color: colors.textSecondary,
                              fontSize: 11,
                              fontWeight: '700',
                              alignSelf: 'flex-end',
                              marginBottom: 3,
                            }}
                          >
                            You
                          </Text>
                        )}

                        <View
                          style={[
                            styles.bubble,
                            {
                              backgroundColor: isMine
                                ? colors.mintDark
                                : isBot
                                  ? isDark
                                    ? 'rgba(22, 38, 30, 0.90)'
                                    : colors.surfaceMint
                                  : colors.surface,
                              borderColor: isMine ? colors.brandGreen : colors.border,
                              borderWidth: 1,
                              borderTopLeftRadius: isMine ? 18 : 6,
                              borderTopRightRadius: isMine ? 6 : 18,
                            },
                          ]}
                        >
                          <Text
                            style={{
                              color: isMine ? '#FFFFFF' : colors.text,
                              fontSize: 14,
                              lineHeight: 20,
                            }}
                          >
                            {m.text}
                          </Text>
                          {hasMath && !isMine && (
                            <View
                              style={{
                                marginTop: 8,
                                paddingHorizontal: 10,
                                paddingVertical: 6,
                                borderRadius: 10,
                                backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : colors.surfaceMuted,
                              }}
                            >
                              <Text style={{ color: colors.brandGreen, fontSize: 12, fontWeight: '800' }}>
                                Worked Expression
                              </Text>
                            </View>
                          )}
                          <View
                            style={{
                              flexDirection: 'row',
                              alignItems: 'center',
                              justifyContent: 'flex-end',
                              gap: 4,
                              marginTop: 5,
                            }}
                          >
                            <Text
                              style={{
                                color: isMine ? 'rgba(255,255,255,0.75)' : colors.textMuted,
                                fontSize: 10,
                              }}
                            >
                              {m.createdAt}
                            </Text>
                            {isMine && (
                              <Ionicons name="checkmark-done" size={14} color="#86EFAC" />
                            )}
                          </View>
                        </View>
                      </View>
                    </View>
                  );
                })
              )}
            </ScrollView>

            {/* Bottom Message Bar */}
            <View style={[styles.composerBar, { backgroundColor: colors.surface, borderTopColor: colors.border }]}>
              <TextInput
                value={draft}
                onChangeText={setDraft}
                placeholder={`Message ${group.name}...`}
                placeholderTextColor={colors.textMuted}
                returnKeyType="send"
                onSubmitEditing={() => {
                  if (draft.trim()) {
                    sendGroupMessage(group.id, draft);
                    setDraft('');
                  }
                }}
                style={[
                  styles.composerInput,
                  { color: colors.text, backgroundColor: colors.surfaceMuted, borderColor: colors.border },
                ]}
              />
              <AnimatedPressable
                onPress={() => {
                  if (draft.trim()) {
                    sendGroupMessage(group.id, draft);
                    setDraft('');
                  }
                }}
                style={[styles.sendCircle, { backgroundColor: colors.mintDark }]}
              >
                <Ionicons name="send" size={16} color="#FFFFFF" />
              </AnimatedPressable>
            </View>
          </View>
        )}

        {/* TAB 2: RESOURCES (matching 1797101154976.jpg) */}
        {tab === 'Resources' && (
          <View style={{ flex: 1 }}>
            <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
              <View
                style={[
                  styles.searchBar,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <Ionicons name="search" size={16} color={colors.textMuted} />
                <TextInput
                  value={resourceSearch}
                  onChangeText={setResourceSearch}
                  placeholder="Search group study materials..."
                  placeholderTextColor={colors.textMuted}
                  style={{ flex: 1, color: colors.text, fontSize: 13.5 }}
                />
              </View>

              {filteredResources.map((item) => {
                const st = tagStyle(item.tag);
                return (
                  <View
                    key={item.id}
                    style={[
                      styles.card,
                      {
                        backgroundColor: item.pinned
                          ? isDark
                            ? 'rgba(22, 42, 32, 0.94)'
                            : colors.surfaceMint
                          : colors.surface,
                        borderColor: item.pinned ? colors.brandGreen : colors.border,
                      },
                    ]}
                  >
                    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 }}>
                        {item.pinned && <Ionicons name="pin" size={14} color={colors.brandGreen} />}
                        <Text style={{ color: colors.textSecondary, fontSize: 12, fontWeight: '700' }} numberOfLines={1}>
                          {item.header}
                        </Text>
                      </View>
                      <Ionicons
                        name={item.pinned ? 'star' : 'bookmark-outline'}
                        size={16}
                        color={item.pinned ? '#F59E0B' : colors.textMuted}
                      />
                    </View>

                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 4 }}>
                      <View
                        style={[
                          styles.resIconBox,
                          { backgroundColor: colors.surfaceMuted },
                        ]}
                      >
                        <Ionicons
                          name={
                            item.tag === 'Video Tutorial'
                              ? 'play-circle'
                              : item.tag === 'Past Papers'
                                ? 'document-text'
                                : item.tag === 'Cheat Sheet'
                                  ? 'grid-outline'
                                  : 'book-outline'
                          }
                          size={24}
                          color={item.tag === 'Past Papers' ? colors.coral : colors.mintDark}
                        />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={{ color: colors.text, fontSize: 14.5, fontWeight: '800' }} numberOfLines={2}>
                          {item.title}
                        </Text>
                        <Text style={{ color: colors.textSecondary, fontSize: 11.5, marginTop: 2 }}>
                          {item.meta}
                        </Text>
                        <View
                          style={{
                            alignSelf: 'flex-start',
                            backgroundColor: st.bg,
                            paddingHorizontal: 9,
                            paddingVertical: 3,
                            borderRadius: 999,
                            marginTop: 6,
                          }}
                        >
                          <Text style={{ color: st.fg, fontSize: 11, fontWeight: '800' }}>{item.tag}</Text>
                        </View>
                      </View>
                      <AnimatedPressable
                        onPress={() =>
                          Alert.alert(item.title, 'Opened in your study workspace.')
                        }
                        style={{ padding: 6 }}
                      >
                        <Ionicons
                          name={item.tag === 'Video Tutorial' ? 'play-circle-outline' : 'download-outline'}
                          size={21}
                          color={colors.textSecondary}
                        />
                      </AnimatedPressable>
                    </View>
                  </View>
                );
              })}
            </ScrollView>

            <AnimatedPressable
              onPress={() => setUploadOpen(true)}
              style={[styles.uploadFab, { backgroundColor: colors.mintDark }]}
            >
              <Ionicons name="add" size={20} color="#FFFFFF" />
              <Text style={{ color: '#FFFFFF', fontSize: 14, fontWeight: '800' }}>Upload</Text>
            </AnimatedPressable>
          </View>
        )}

        {/* TAB 3: QUIZZES (matching 1797101151051.jpg) */}
        {tab === 'Quizzes' && (
          <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
            {/* Weekly Group Challenge Card */}
            <View
              style={[
                styles.card,
                {
                  backgroundColor: isDark ? 'rgba(22, 42, 32, 0.94)' : colors.surfaceMint,
                  borderColor: colors.brandGreen,
                },
              ]}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Ionicons name="trophy" size={16} color="#F59E0B" />
                  <Text style={{ color: isDark ? '#FDE68A' : colors.mintDark, fontSize: 13.5, fontWeight: '900' }}>
                    Weekly Group Challenge
                  </Text>
                </View>
                <View style={{ backgroundColor: colors.coral, paddingHorizontal: 10, paddingVertical: 3, borderRadius: 999 }}>
                  <Text style={{ color: '#FFFFFF', fontSize: 10, fontWeight: '900' }}>LIVE NOW</Text>
                </View>
              </View>

              <Text style={{ color: colors.text, fontSize: 16, fontWeight: '900', marginTop: 4 }}>
                {group.subject} Mastery Challenge
              </Text>
              <Text style={{ color: colors.textSecondary, fontSize: 12 }}>
                15 Questions · 20 mins · {group.memberCount} participants
              </Text>

              {!quizActive ? (
                <AnimatedPressable
                  onPress={() => setQuizActive(true)}
                  style={[styles.fullGreenBtn, { backgroundColor: colors.mintDark, marginTop: 6 }]}
                >
                  <Text style={{ color: '#FFFFFF', fontSize: 14.5, fontWeight: '900' }}>Start Quiz</Text>
                </AnimatedPressable>
              ) : (
                <View style={{ gap: 8, marginTop: 8 }}>
                  <Text style={{ color: colors.text, fontSize: 14, fontWeight: '800' }}>{DAILY_MCQ.question}</Text>
                  {DAILY_MCQ.options.map((opt, idx) => {
                    const picked = quizChoice === idx;
                    const right = quizChoice !== null && idx === DAILY_MCQ.correctIndex;
                    return (
                      <AnimatedPressable
                        key={opt}
                        onPress={() => setQuizChoice(idx)}
                        style={{
                          padding: 11,
                          borderRadius: 12,
                          borderWidth: 1,
                          borderColor: right ? colors.brandGreen : picked ? colors.coral : colors.border,
                          backgroundColor: right
                            ? colors.surfaceMint
                            : picked
                              ? colors.surfaceCoralSoft
                              : colors.surface,
                        }}
                      >
                        <Text style={{ color: colors.text, fontSize: 13, fontWeight: '700' }}>{opt}</Text>
                      </AnimatedPressable>
                    );
                  })}
                  {quizChoice !== null && (
                    <Text style={{ color: colors.mintDark, fontSize: 12.5, fontWeight: '700' }}>
                      {DAILY_MCQ.explanation}
                    </Text>
                  )}
                </View>
              )}
            </View>

            {/* Group Leaderboard — This Week */}
            <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Ionicons name="medal" size={16} color="#F59E0B" />
                <Text style={{ color: colors.text, fontSize: 15, fontWeight: '900' }}>
                  Group Leaderboard — This Week
                </Text>
              </View>
              {[
                { rank: 1, name: 'Tami (A-Level)', pts: '1,450 pts', isMe: false },
                { rank: 2, name: 'David', pts: '1,390 pts', isMe: false },
                { rank: 3, name: `${profile.displayName} (You)`, pts: `${Math.max(1200, profile.xp)} pts`, isMe: true },
              ].map((row) => (
                <View
                  key={row.rank}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    paddingHorizontal: 10,
                    paddingVertical: 9,
                    borderRadius: 12,
                    backgroundColor: row.isMe ? colors.surfaceCoralSoft : 'transparent',
                  }}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                    <View
                      style={{
                        width: 24,
                        height: 24,
                        borderRadius: 12,
                        alignItems: 'center',
                        justifyContent: 'center',
                        backgroundColor:
                          row.rank === 1 ? '#F59E0B' : row.rank === 2 ? '#94A3B8' : colors.coral,
                      }}
                    >
                      <Text style={{ color: '#FFFFFF', fontSize: 11, fontWeight: '900' }}>{row.rank}</Text>
                    </View>
                    <Text style={{ color: colors.text, fontSize: 13.5, fontWeight: row.isMe ? '900' : '700' }}>
                      {row.name}
                    </Text>
                  </View>
                  <Text style={{ color: colors.text, fontSize: 13.5, fontWeight: '800' }}>{row.pts}</Text>
                </View>
              ))}
              <AnimatedPressable
                onPress={() => router.push('/leaderboard' as never)}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 }}
              >
                <Text style={{ color: colors.textSecondary, fontSize: 12.5, fontWeight: '700' }}>
                  View Full Leaderboard
                </Text>
                <Ionicons name="chevron-forward" size={14} color={colors.textSecondary} />
              </AnimatedPressable>
            </View>

            {/* Past Practice Quizzes */}
            <Text style={{ color: colors.textMuted, fontSize: 11.5, fontWeight: '900', letterSpacing: 0.7 }}>
              PAST PRACTICE QUIZZES
            </Text>
            {[
              { title: `Quiz 3: ${group.subject} Core Problem Set`, qs: '10 Questions', score: '85%', ago: '2 days ago', cta: 'Retake' },
              { title: `Quiz 2: Worked Applications`, qs: '12 Questions', score: '92%', ago: '5 days ago', cta: 'Retake' },
              { title: `Quiz 1: Foundations & Formulas`, qs: '15 Questions', score: '100%', ago: '1 week ago', cta: 'Review' },
            ].map((q) => (
              <View
                key={q.title}
                style={[
                  styles.card,
                  { backgroundColor: colors.surface, borderColor: colors.border, flexDirection: 'row', alignItems: 'center', gap: 10 },
                ]}
              >
                <View style={{ flex: 1, gap: 4 }}>
                  <Text style={{ color: colors.text, fontSize: 14, fontWeight: '800' }}>{q.title}</Text>
                  <Text style={{ color: colors.textSecondary, fontSize: 11.5 }}>
                    Practice Quiz · {q.qs}
                  </Text>
                  <Text style={{ color: colors.textSecondary, fontSize: 11.5 }}>
                    Score: <Text style={{ color: colors.brandGreen, fontWeight: '800' }}>{q.score}</Text> · Completed {q.ago}
                  </Text>
                </View>
                <AnimatedPressable
                  onPress={() => setQuizActive(true)}
                  style={{
                    paddingHorizontal: 14,
                    paddingVertical: 8,
                    borderRadius: 10,
                    borderWidth: 1,
                    borderColor: colors.border,
                    backgroundColor: colors.surfaceMuted,
                  }}
                >
                  <Text style={{ color: colors.text, fontSize: 12.5, fontWeight: '800' }}>{q.cta}</Text>
                </AnimatedPressable>
              </View>
            ))}

            <AnimatedPressable
              onPress={() => router.push('/tools/quiz-generator' as never)}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
                paddingVertical: 14,
                borderRadius: 14,
                borderWidth: 1,
                borderColor: colors.border,
                backgroundColor: colors.surface,
              }}
            >
              <Ionicons name="add" size={18} color={colors.text} />
              <Text style={{ color: colors.text, fontSize: 14, fontWeight: '800' }}>AI Custom Quiz</Text>
            </AnimatedPressable>
          </ScrollView>
        )}

        {/* TAB 4: AI TUTOR */}
        {tab === 'AI Tutor' && (
          <View style={{ flex: 1 }}>
            <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
              {!aiAllowed ? (
                <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                  <Text style={{ color: colors.text, fontSize: 15.5, fontWeight: '900' }}>
                    Group AI Tutor Disabled
                  </Text>
                  <Text style={{ color: colors.textSecondary, fontSize: 13, lineHeight: 19 }}>
                    {group.isPrivate
                      ? 'Tap the Info (i) icon at the top right to enable up to 5 AI Teachers for this private group.'
                      : 'Public groups are peer-to-peer by default. Create a Private Group to host up to 5 AI Teachers.'}
                  </Text>
                </View>
              ) : (
                <>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                    {TEACHER_PERSONALITIES.slice(0, 5).map((p) => {
                      const active = groupPersonalityId === p.id;
                      return (
                        <AnimatedPressable
                          key={p.id}
                          onPress={() => setGroupPersonalityId(p.id)}
                          style={{
                            paddingHorizontal: 12,
                            paddingVertical: 7,
                            borderRadius: 999,
                            backgroundColor: active ? colors.mintDark : colors.surface,
                            borderWidth: 1,
                            borderColor: active ? colors.mintDark : colors.border,
                          }}
                        >
                          <Text style={{ color: active ? '#FFFFFF' : colors.text, fontSize: 12, fontWeight: '800' }}>
                            {p.name}
                          </Text>
                        </AnimatedPressable>
                      );
                    })}
                  </ScrollView>

                  {aiMessages.map((m) => (
                    <View
                      key={m.id}
                      style={[
                        styles.card,
                        {
                          backgroundColor: m.role === 'ai' ? colors.surface : colors.mintDark,
                          borderColor: colors.border,
                        },
                      ]}
                    >
                      <Text
                        style={{
                          color: m.role === 'ai' ? colors.mintDark : '#E8F7EE',
                          fontSize: 11.5,
                          fontWeight: '800',
                        }}
                      >
                        {m.sender} · {m.time}
                      </Text>
                      {m.role === 'ai' ? (
                        <RichText text={m.text} color={colors.text} style={{ fontSize: 13.5, lineHeight: 20 }} />
                      ) : (
                        <Text style={{ color: '#FFFFFF', fontSize: 13.5, lineHeight: 20 }}>{m.text}</Text>
                      )}
                    </View>
                  ))}
                  {aiLoading && <ActivityIndicator size="small" color={colors.mintDark} />}
                </>
              )}
            </ScrollView>

            {aiAllowed && (
              <View style={[styles.composerBar, { backgroundColor: colors.surface, borderTopColor: colors.border }]}>
                <TextInput
                  value={aiPrompt}
                  onChangeText={setAiPrompt}
                  placeholder={`Ask ${activeTeacher?.name ?? 'AI Tutor'}...`}
                  placeholderTextColor={colors.textMuted}
                  onSubmitEditing={handleSendGroupAI}
                  style={[
                    styles.composerInput,
                    { color: colors.text, backgroundColor: colors.surfaceMuted, borderColor: colors.border },
                  ]}
                />
                <AnimatedPressable
                  onPress={handleSendGroupAI}
                  style={[styles.sendCircle, { backgroundColor: colors.coral }]}
                >
                  <Ionicons name="sparkles" size={16} color="#FFFFFF" />
                </AnimatedPressable>
              </View>
            )}
          </View>
        )}

        {/* UPLOAD RESOURCE MODAL */}
        <Modal visible={uploadOpen} transparent animationType="slide" onRequestClose={() => setUploadOpen(false)}>
          <View style={styles.modalBackdrop}>
            <View style={[styles.modalCard, { backgroundColor: colors.surface }]}>
              <Text style={{ color: colors.text, fontSize: 17, fontWeight: '900', marginBottom: 10 }}>
                Share Study Material
              </Text>
              <TextInput
                value={uploadTitle}
                onChangeText={setUploadTitle}
                placeholder="Resource title (e.g. 2024 Past Paper PDF)"
                placeholderTextColor={colors.textMuted}
                style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.surfaceMuted }]}
              />
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginVertical: 10 }}>
                {(['Past Papers', 'Study Notes', 'Video Tutorial', 'Cheat Sheet'] as const).map((tg) => (
                  <AnimatedPressable
                    key={tg}
                    onPress={() => setUploadTag(tg)}
                    style={{
                      paddingHorizontal: 12,
                      paddingVertical: 7,
                      borderRadius: 999,
                      backgroundColor: uploadTag === tg ? colors.mintDark : colors.surfaceMuted,
                    }}
                  >
                    <Text style={{ color: uploadTag === tg ? '#FFFFFF' : colors.text, fontSize: 12, fontWeight: '800' }}>
                      {tg}
                    </Text>
                  </AnimatedPressable>
                ))}
              </View>
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <AnimatedPressable
                  onPress={() => setUploadOpen(false)}
                  style={[styles.fullGreenBtn, { flex: 1, backgroundColor: colors.surfaceMuted }]}
                >
                  <Text style={{ color: colors.text, fontWeight: '800' }}>Cancel</Text>
                </AnimatedPressable>
                <AnimatedPressable
                  onPress={handleAddResource}
                  style={[styles.fullGreenBtn, { flex: 1, backgroundColor: colors.mintDark }]}
                >
                  <Text style={{ color: '#FFFFFF', fontWeight: '800' }}>Share</Text>
                </AnimatedPressable>
              </View>
            </View>
          </View>
        </Modal>

        {/* GROUP INFO & SETTINGS MODAL */}
        <Modal visible={infoOpen} transparent animationType="slide" onRequestClose={() => setInfoOpen(false)}>
          <View style={styles.modalBackdrop}>
            <View style={[styles.modalCard, { backgroundColor: colors.surface }]}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                <Text style={{ color: colors.text, fontSize: 17, fontWeight: '900' }}>Group Info & Settings</Text>
                <AnimatedPressable onPress={() => setInfoOpen(false)}>
                  <Ionicons name="close" size={22} color={colors.textSecondary} />
                </AnimatedPressable>
              </View>
              <Text style={{ color: colors.textSecondary, fontSize: 13, lineHeight: 19, marginBottom: 10 }}>
                {group.description}
              </Text>
              {group.inviteCode && (
                <View style={{ backgroundColor: colors.surfaceMuted, padding: 10, borderRadius: 12, marginBottom: 10 }}>
                  <Text style={{ color: colors.textSecondary, fontSize: 12 }}>
                    Invite Code: <Text style={{ color: colors.text, fontWeight: '900' }}>{group.inviteCode}</Text>
                  </Text>
                </View>
              )}
              {group.isPrivate && (
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
                  <Text style={{ color: colors.text, fontSize: 13.5, fontWeight: '800' }}>Enable Group AI Tutor</Text>
                  <Switch value={aiEnabledLocal} onValueChange={setAiEnabledLocal} />
                </View>
              )}
              <Text style={{ color: colors.text, fontSize: 13.5, fontWeight: '800', marginBottom: 6 }}>
                Members ({members.length})
              </Text>
              {members.map((m) => (
                <Text key={m.id} style={{ color: colors.textSecondary, fontSize: 12.5, marginBottom: 4 }}>
                  {m.name} (@{m.username}) · {m.role}
                </Text>
              ))}
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
                <TextInput
                  value={inviteInput}
                  onChangeText={setInviteInput}
                  placeholder="Invite @username..."
                  placeholderTextColor={colors.textMuted}
                  style={[styles.input, { flex: 1, color: colors.text, borderColor: colors.border, backgroundColor: colors.surfaceMuted }]}
                />
                <AnimatedPressable
                  onPress={handleInviteMember}
                  style={{ backgroundColor: colors.mintDark, paddingHorizontal: 14, borderRadius: 12, justifyContent: 'center' }}
                >
                  <Text style={{ color: '#FFFFFF', fontWeight: '800', fontSize: 13 }}>Invite</Text>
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
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 9,
    borderBottomWidth: 1,
  },
  headerAvatar: { width: 38, height: 38, borderRadius: 11 },
  headerTitle: { fontSize: 16, fontWeight: '900' },
  headerIconBtn: { padding: 6 },
  tabStrip: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    paddingHorizontal: 8,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 11,
  },
  pinnedBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 14,
    marginTop: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 14,
    borderWidth: 1,
  },
  viewPill: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 10,
    borderWidth: 1,
  },
  msgAvatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  bubble: {
    paddingHorizontal: 13,
    paddingVertical: 10,
    borderRadius: 18,
  },
  composerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderTopWidth: 1,
  },
  composerInput: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 22,
    paddingHorizontal: 14,
    paddingVertical: 9,
    fontSize: 14,
  },
  sendCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: { padding: 14, paddingBottom: 90, gap: 12 },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
  },
  card: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 14,
    gap: 8,
  },
  resIconBox: {
    width: 48,
    height: 48,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  uploadFab: {
    position: 'absolute',
    right: 18,
    bottom: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 18,
    paddingVertical: 13,
    borderRadius: 999,
    elevation: 5,
  },
  fullGreenBtn: {
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    paddingBottom: 28,
  },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
  },
});
