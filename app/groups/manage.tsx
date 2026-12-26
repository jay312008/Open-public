import React, { useEffect, useState } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { AppBackground } from '@/components/AppBackground';
import { BrandHeader } from '@/components/BrandHeader';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import { useTheme } from '@/theme/ThemeContext';
import { useApp } from '@/store/AppContext';
import {
  acceptGroupInvitation,
  activateGroupPass,
  addGroupStudySession,
  checkAndRecordMemberQuestionLimit,
  GROUP_PASS_CONFIG,
  GroupAIBillingMode,
  GroupPassSubscription,
  GroupQuestionLimitWindow,
  inviteMemberByEmail,
  isGuestAccount,
  LiveClassroomMessage,
  loadGroupPass,
  saveGroupPass,
  spendGroupSharedCoins,
} from '@/services/groups/GroupClassPassService';
import { askMollyAI } from '@/lib/aiGateway';
import { requireCoins } from '@/lib/coinGuard';

type ManageTab = 'Overview' | 'Invites' | 'Wallet' | 'Timetable' | 'MollyChat';

export default function GroupClassPassManageScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const { profile, pushNotification, consumeCredits } = useApp();

  const [pass, setPass] = useState<GroupPassSubscription | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<ManageTab>('Overview');

  // Activation / Join state
  const [newGroupName, setNewGroupName] = useState('The Mathematics Crew');
  const [newGroupSubject, setNewGroupSubject] = useState('Mathematics');
  const [joinCode, setJoinCode] = useState('');

  // Owner management state
  const [editingName, setEditingName] = useState(false);
  const [draftName, setDraftName] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');

  // Group Timetable state
  const [sessionTitle, setSessionTitle] = useState('');
  const [sessionSubject, setSessionSubject] = useState('Mathematics');
  const [sessionTopic, setSessionTopic] = useState('');
  const [sessionTime, setSessionTime] = useState('Today at 18:30');

  // Normal text-only Group Molly Chat state (no Live Board inside Group Pass)
  const [chatMessages, setChatMessages] = useState<LiveClassroomMessage[]>([]);
  const [chatPrompt, setChatPrompt] = useState('');
  const [chatSending, setChatSending] = useState(false);

  const guest = isGuestAccount(profile.email);

  useEffect(() => {
    void loadGroupPass().then((loaded) => {
      setPass(loaded);
      if (loaded) setDraftName(loaded.name);
      setLoading(false);
    });
  }, []);

  const isOwner = Boolean(pass && pass.ownerId === profile.id);
  const activeMembers = pass ? pass.members.filter((m) => m.status === 'active') : [];
  const availableSeats = pass ? Math.max(0, pass.maxSeats - activeMembers.length) : GROUP_PASS_CONFIG.maxSeats;

  const handleActivateTestPass = async () => {
    const res = await activateGroupPass({
      ownerId: profile.id,
      ownerName: profile.displayName,
      ownerEmail: profile.email || '',
      groupName: newGroupName,
      subject: newGroupSubject,
      isTestMode: true,
    });
    if (!res.ok || !res.pass) {
      Alert.alert('Account Sync Required', res.error || 'Could not activate Group / Class Pass.');
      return;
    }
    setPass(res.pass);
    setDraftName(res.pass.name);
    pushNotification({
      title: 'Group / Class Pass Active',
      body: `${res.pass.name} is ready with 1,600 shared coins and 15 seats.`,
      category: 'community',
      route: '/groups/manage',
    });
  };

  const handleAcceptCode = async () => {
    if (!pass) {
      Alert.alert('No Active Group Found', 'Ask your Group Owner for a valid invitation link or activate a Group Pass first.');
      return;
    }
    const res = await acceptGroupInvitation({
      pass,
      inviteCode: joinCode,
      userId: profile.id,
      userEmail: profile.email || '',
      displayName: profile.displayName,
    });
    if (!res.ok || !res.pass) {
      Alert.alert('Cannot Join Group', res.error || 'Invalid invitation.');
      return;
    }
    setPass(res.pass);
    setJoinCode('');
    Alert.alert('Welcome to Group VIP', `You joined ${res.pass.name}!`);
  };

  const handleSaveGroupName = async () => {
    if (!pass || !isOwner || !draftName.trim()) return;
    const updated = { ...pass, name: draftName.trim() };
    await saveGroupPass(updated);
    setPass(updated);
    setEditingName(false);
  };

  const handleInvite = async () => {
    if (!pass || !isOwner) return;
    const res = await inviteMemberByEmail(pass, inviteEmail);
    if (!res.ok || !res.pass || !res.invitation) {
      Alert.alert('Invitation Error', res.error || 'Could not send invitation.');
      return;
    }
    setPass(res.pass);
    setInviteEmail('');
    pushNotification({
      title: 'Group Invitation Created',
      body: `Invited ${res.invitation.invitedEmail} with code ${res.invitation.inviteCode} (valid 7 days).`,
      category: 'community',
      route: '/groups/manage',
    });
    Alert.alert(
      'Invitation Sent',
      `Share invite code ${res.invitation.inviteCode} with ${res.invitation.invitedEmail}. It is bound to their email and expires in 7 days.`
    );
  };

  const handleCancelInvite = async (invId: string) => {
    if (!pass || !isOwner) return;
    const updated: GroupPassSubscription = {
      ...pass,
      invitations: pass.invitations.map((i) =>
        i.id === invId ? { ...i, status: 'cancelled' } : i
      ),
    };
    await saveGroupPass(updated);
    setPass(updated);
  };

  const handleRemoveMember = async (memberId: string) => {
    if (!pass || !isOwner) return;
    const updated: GroupPassSubscription = {
      ...pass,
      members: pass.members.map((m) =>
        m.id === memberId && m.role !== 'owner' ? { ...m, status: 'removed' } : m
      ),
    };
    await saveGroupPass(updated);
    setPass(updated);
    Alert.alert('Member Removed', 'Their Group VIP seat has been freed. Their personal account and coins remain intact.');
  };

  const handleToggleCancelRenewal = async () => {
    if (!pass || !isOwner) return;
    const nextCancel = !pass.cancelAtPeriodEnd;
    const updated: GroupPassSubscription = {
      ...pass,
      cancelAtPeriodEnd: nextCancel,
      subscriptionStatus: nextCancel ? 'cancelled_pending_expiry' : 'active',
    };
    await saveGroupPass(updated);
    setPass(updated);
    Alert.alert(
      nextCancel ? 'Renewal Cancelled' : 'Renewal Restored',
      nextCancel
        ? `Your group remains active until ${new Date(pass.expiresAt).toLocaleDateString()}.`
        : 'Your Group / Class Pass is set to stay active.'
    );
  };

  const handleAddTimetableSession = async () => {
    if (!pass || !sessionTitle.trim()) return;
    const updated = await addGroupStudySession(pass, {
      title: sessionTitle.trim(),
      subject: sessionSubject.trim() || pass.subject,
      topic: sessionTopic.trim() || sessionTitle.trim(),
      scheduledAt: sessionTime.trim() || 'Today at 18:30',
      createdByName: profile.displayName,
      reminderSent: true,
    });
    setPass(updated);
    setSessionTitle('');
    setSessionTopic('');
    pushNotification({
      title: `Group Study Scheduled: ${sessionTitle.trim()}`,
      body: `Molly will remind everyone in ${pass.name} before ${sessionTime.trim()}.`,
      category: 'study',
      route: '/groups/manage',
    });
    Alert.alert('Session Scheduled', 'Added to the Group Study Timetable and reminder queued for all members.');
  };

  const handleUpdateBillingPolicy = async (
    aiBillingMode: GroupAIBillingMode,
    memberQuestionLimit: number,
    memberQuestionWindow: GroupQuestionLimitWindow
  ) => {
    if (!pass || !isOwner) return;
    const updated: GroupPassSubscription = {
      ...pass,
      aiBillingMode,
      memberQuestionLimit,
      memberQuestionWindow,
    };
    await saveGroupPass(updated);
    setPass(updated);
  };

  const handleAskGroupMolly = async () => {
    if (!pass || !chatPrompt.trim() || chatSending) return;

    // 1. Check per-member question limit set by the Group Admin
    const limitCheck = await checkAndRecordMemberQuestionLimit(pass, profile.id);
    if (!limitCheck.allowed) {
      const msg = `Your group AI question limit has been reached (${limitCheck.used}/${limitCheck.limit} ${limitCheck.windowLabel}).`;
      pushNotification({
        title: 'Group AI Limit Reached',
        body: msg,
        category: 'community',
        route: '/groups/manage',
      });
      Alert.alert('Question Limit Reached', msg);
      return;
    }
    let currentPass = limitCheck.pass || pass;

    // 2. Deduct coin according to Admin's billing mode
    const mode = currentPass.aiBillingMode || 'group_wallet';
    if (mode === 'group_wallet') {
      const spend = await spendGroupSharedCoins({
        pass: currentPass,
        userName: profile.displayName,
        amount: 1,
        description: `Group Molly text question (${currentPass.name})`,
      });
      if (!spend.ok || !spend.pass) {
        Alert.alert(
          'Shared Group Coins Finished',
          spend.error || 'The group shared wallet has 0 coins left. Ask your Group Owner to renew or switch billing mode.'
        );
        return;
      }
      currentPass = spend.pass;
    } else {
      // 'owner_personal' or 'member_personal' -> deduct from personal wallet (triggers Coins Finished paywall if 0)
      const label =
        mode === 'owner_personal'
          ? `Group Molly (${currentPass.name} · Owner Credits)`
          : `Group Molly (${currentPass.name} · Personal Credits)`;
      if (!requireCoins(consumeCredits, 1, label, 'group', router)) {
        return;
      }
    }

    setPass(currentPass);
    const questionText = chatPrompt.trim();
    setChatPrompt('');
    const studentMsg: LiveClassroomMessage = {
      id: `grp-stu-${Date.now()}`,
      lessonId: `chat-${currentPass.id}`,
      senderName: profile.displayName,
      role: 'student',
      content: questionText,
      createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };
    setChatMessages((prev) => [...prev, studentMsg]);

    setChatSending(true);
    try {
      const reply = await askMollyAI(
        `[Study Group: ${currentPass.name} | Subject: ${currentPass.subject}]\n${profile.displayName} asks: ${questionText}\nGive a clear, concise text explanation.`,
        currentPass.subject,
        `[Student: ${profile.displayName}, Level: ${profile.educationLevel}]`,
        [],
        'Molly · AI Tutor',
        profile.educationLevel
      );
      const teacherMsg: LiveClassroomMessage = {
        id: `grp-ai-${Date.now()}`,
        lessonId: `chat-${currentPass.id}`,
        senderName: 'Molly · AI Tutor',
        role: 'teacher',
        content: reply.data?.text || 'Let us work through this together step by step!',
        createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      setChatMessages((prev) => [...prev, teacherMsg]);
    } catch {
      Alert.alert('Connection Issue', 'Could not reach Molly right now. Please try again.');
    } finally {
      setChatSending(false);
    }
  };

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe} edges={['top']}>
        <BrandHeader showBack title="Group / Class Pass" />

        {loading ? (
          <View style={styles.center}>
            <Text style={{ color: colors.textSecondary }}>Loading Group / Class Pass...</Text>
          </View>
        ) : !pass ? (
          <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
            {/* Guest Sync Guard */}
            {guest && (
              <View style={[styles.card, { backgroundColor: colors.surfaceCoralSoft, borderColor: colors.coral }]}>
                <View style={styles.row}>
                  <Ionicons name="shield-checkmark-outline" size={20} color={colors.coral} />
                  <Text style={{ color: colors.coral, fontSize: 14, fontWeight: '800', flex: 1 }}>
                    Account Synchronization Required
                  </Text>
                </View>
                <Text style={{ color: colors.textSecondary, fontSize: 12.5, lineHeight: 18 }}>
                  Guest accounts cannot own or join a Group / Class Pass until synchronized with a registered email. Your learning progress and personal coins are preserved.
                </Text>
                <AnimatedPressable
                  onPress={() => router.push('/auth' as never)}
                  style={[styles.primaryBtn, { backgroundColor: colors.coral }]}
                >
                  <Ionicons name="sync-outline" size={16} color="#FFFFFF" />
                  <Text style={styles.btnText}>Synchronize Account Now</Text>
                </AnimatedPressable>
              </View>
            )}

            {/* Plan Summary Card */}
            <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <View style={styles.rowBetween}>
                <Text style={{ color: colors.text, fontSize: 17, fontWeight: '900' }}>
                  {GROUP_PASS_CONFIG.name}
                </Text>
                <View style={[styles.badge, { backgroundColor: colors.surfaceMint }]}>
                  <Text style={{ color: colors.mintDark, fontSize: 11, fontWeight: '900' }}>
                    {GROUP_PASS_CONFIG.badge}
                  </Text>
                </View>
              </View>
              <Text style={{ color: colors.coral, fontSize: 20, fontWeight: '900' }}>
                8,500 FCFA / month
              </Text>
              <Text style={{ color: colors.textSecondary, fontSize: 12.5, lineHeight: 18 }}>
                1,200 base + 400 group bonus = 1,600 shared coins/month · Up to 15 classmates (including owner) · Private Study Room (up to 5 AI teachers) · Daily Group Quizzes · Shared AI Revision Notes.
              </Text>

              <TextInput
                value={newGroupName}
                onChangeText={setNewGroupName}
                placeholder="Group name (e.g. The Mathematics Crew)"
                placeholderTextColor={colors.textMuted}
                style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.surfaceMuted }]}
              />
              <TextInput
                value={newGroupSubject}
                onChangeText={setNewGroupSubject}
                placeholder="Primary Subject (e.g. Mathematics)"
                placeholderTextColor={colors.textMuted}
                style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.surfaceMuted }]}
              />

              <AnimatedPressable
                onPress={() => router.push('/wallet' as never)}
                style={[styles.primaryBtn, { backgroundColor: colors.mintDark }]}
              >
                <Ionicons name="card-outline" size={16} color="#FFFFFF" />
                <Text style={styles.btnText}>Proceed to Verified Payment Gateway</Text>
              </AnimatedPressable>

              <AnimatedPressable
                onPress={handleActivateTestPass}
                style={[styles.secondaryBtn, { borderColor: colors.border, backgroundColor: colors.surfaceMuted }]}
              >
                <Ionicons name="flask-outline" size={16} color={colors.text} />
                <Text style={{ color: colors.text, fontSize: 13, fontWeight: '800' }}>
                  Activate in Development / Test Mode
                </Text>
              </AnimatedPressable>
            </View>
          </ScrollView>
        ) : (
          <View style={{ flex: 1 }}>
            {/* Top Tab Bar */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={{ flexGrow: 0, maxHeight: 54 }}
              contentContainerStyle={styles.tabRow}
            >
              {(
                [
                  { id: 'Overview', label: 'Overview', icon: 'people-outline' },
                  { id: 'Invites', label: 'Invites', icon: 'mail-outline' },
                  { id: 'Wallet', label: 'Shared Wallet', icon: 'wallet-outline' },
                  { id: 'Timetable', label: 'Timetable', icon: 'calendar-outline' },
                  { id: 'MollyChat', label: 'Molly Chat', icon: 'chatbubbles-outline' },
                ] as const
              ).map((t) => {
                const active = tab === t.id;
                return (
                  <AnimatedPressable
                    key={t.id}
                    onPress={() => setTab(t.id)}
                    style={[
                      styles.tabPill,
                      {
                        backgroundColor: active ? colors.mintDark : colors.surface,
                        borderColor: active ? colors.mintDark : colors.border,
                      },
                    ]}
                  >
                    <Ionicons
                      name={t.icon}
                      size={14}
                      color={active ? '#FFFFFF' : colors.textSecondary}
                    />
                    <Text
                      style={{
                        color: active ? '#FFFFFF' : colors.text,
                        fontSize: 12.5,
                        fontWeight: '800',
                      }}
                    >
                      {t.label}
                    </Text>
                  </AnimatedPressable>
                );
              })}
            </ScrollView>

            <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
              {/* TAB 1: OVERVIEW & MEMBERS */}
              {tab === 'Overview' && (
                <>
                  <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                    <View style={styles.rowBetween}>
                      {editingName ? (
                        <View style={{ flex: 1, flexDirection: 'row', gap: 8 }}>
                          <TextInput
                            value={draftName}
                            onChangeText={setDraftName}
                            style={[styles.input, { flex: 1, color: colors.text, borderColor: colors.border }]}
                          />
                          <AnimatedPressable
                            onPress={handleSaveGroupName}
                            style={[styles.smallBtn, { backgroundColor: colors.mintDark }]}
                          >
                            <Text style={styles.btnText}>Save</Text>
                          </AnimatedPressable>
                        </View>
                      ) : (
                        <>
                          <View style={{ flex: 1 }}>
                            <Text style={{ color: colors.text, fontSize: 18, fontWeight: '900' }}>
                              {pass.name}
                            </Text>
                            <Text style={{ color: colors.textSecondary, fontSize: 12.5 }}>
                              Owner: {pass.ownerName} · {pass.isTestMode ? 'Test Mode' : 'Verified Group VIP'}
                            </Text>
                          </View>
                          {isOwner && (
                            <AnimatedPressable onPress={() => setEditingName(true)} style={{ padding: 6 }}>
                              <Ionicons name="create-outline" size={20} color={colors.mintDark} />
                            </AnimatedPressable>
                          )}
                        </>
                      )}
                    </View>

                    <View style={styles.statsGrid}>
                      <View style={[styles.statBox, { backgroundColor: colors.surfaceMuted }]}>
                        <Text style={{ color: colors.textSecondary, fontSize: 11, fontWeight: '700' }}>Members</Text>
                        <Text style={{ color: colors.text, fontSize: 16, fontWeight: '900' }}>
                          {activeMembers.length} / {pass.maxSeats}
                        </Text>
                        <Text style={{ color: colors.mintDark, fontSize: 11, fontWeight: '700' }}>
                          {availableSeats} seats left
                        </Text>
                      </View>
                      <View style={[styles.statBox, { backgroundColor: colors.surfaceMuted }]}>
                        <Text style={{ color: colors.textSecondary, fontSize: 11, fontWeight: '700' }}>Shared Coins</Text>
                        <Text style={{ color: colors.coral, fontSize: 16, fontWeight: '900' }}>
                          {pass.sharedCoinsBalance} / {pass.monthlyTotalCoins}
                        </Text>
                        <Text style={{ color: colors.textSecondary, fontSize: 11 }}>
                          Expires {new Date(pass.expiresAt).toLocaleDateString()}
                        </Text>
                      </View>
                    </View>

                    {isOwner && (
                      <AnimatedPressable
                        onPress={handleToggleCancelRenewal}
                        style={[styles.secondaryBtn, { borderColor: colors.border }]}
                      >
                        <Ionicons name="calendar-clear-outline" size={16} color={colors.coral} />
                        <Text style={{ color: colors.coral, fontSize: 13, fontWeight: '800' }}>
                          {pass.cancelAtPeriodEnd ? 'Restore Auto-Renewal' : 'Cancel Renewal at Period End'}
                        </Text>
                      </AnimatedPressable>
                    )}
                  </View>

                  {/* Admin-configurable Group AI Billing & Member Question Limits */}
                  {isOwner && (
                    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                      <Text style={{ color: colors.text, fontSize: 15, fontWeight: '900' }}>
                        Group AI Billing & Member Limits
                      </Text>
                      <Text style={{ color: colors.textSecondary, fontSize: 12 }}>
                        Choose who pays when members ask Molly inside this group, and cap questions per member to prevent misuse.
                      </Text>

                      <Text style={{ color: colors.text, fontSize: 12.5, fontWeight: '800', marginTop: 4 }}>
                        Who pays for Group Molly questions?
                      </Text>
                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                        {(
                          [
                            { id: 'group_wallet', label: 'Group Wallet (1,600)' },
                            { id: 'owner_personal', label: 'Admin Personal Coins' },
                            { id: 'member_personal', label: 'Each Member Pays Own' },
                          ] as const
                        ).map((opt) => {
                          const active = (pass.aiBillingMode || 'group_wallet') === opt.id;
                          return (
                            <AnimatedPressable
                              key={opt.id}
                              onPress={() =>
                                handleUpdateBillingPolicy(
                                  opt.id,
                                  pass.memberQuestionLimit ?? 10,
                                  pass.memberQuestionWindow ?? 'day'
                                )
                              }
                              style={[
                                styles.tabPill,
                                {
                                  backgroundColor: active ? colors.mintDark : colors.surfaceMuted,
                                  borderColor: active ? colors.mintDark : colors.border,
                                },
                              ]}
                            >
                              <Text style={{ color: active ? '#FFFFFF' : colors.text, fontSize: 12, fontWeight: '800' }}>
                                {opt.label}
                              </Text>
                            </AnimatedPressable>
                          );
                        })}
                      </View>

                      <Text style={{ color: colors.text, fontSize: 12.5, fontWeight: '800', marginTop: 6 }}>
                        Max questions per member:
                      </Text>
                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                        {[5, 10, 20, 0].map((lim) => {
                          const active = (pass.memberQuestionLimit ?? 10) === lim;
                          return (
                            <AnimatedPressable
                              key={lim}
                              onPress={() =>
                                handleUpdateBillingPolicy(
                                  pass.aiBillingMode || 'group_wallet',
                                  lim,
                                  pass.memberQuestionWindow ?? 'day'
                                )
                              }
                              style={[
                                styles.tabPill,
                                {
                                  backgroundColor: active ? colors.coral : colors.surfaceMuted,
                                  borderColor: active ? colors.coral : colors.border,
                                },
                              ]}
                            >
                              <Text style={{ color: active ? '#FFFFFF' : colors.text, fontSize: 12, fontWeight: '800' }}>
                                {lim === 0 ? 'Unlimited' : `${lim} Qs`}
                              </Text>
                            </AnimatedPressable>
                          );
                        })}
                      </View>

                      <Text style={{ color: colors.text, fontSize: 12.5, fontWeight: '800', marginTop: 6 }}>
                        Limit window:
                      </Text>
                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                        {(
                          [
                            { id: 'hour', label: 'Per Hour' },
                            { id: 'day', label: 'Per Day' },
                            { id: 'forever', label: 'Forever' },
                          ] as const
                        ).map((w) => {
                          const active = (pass.memberQuestionWindow ?? 'day') === w.id;
                          return (
                            <AnimatedPressable
                              key={w.id}
                              onPress={() =>
                                handleUpdateBillingPolicy(
                                  pass.aiBillingMode || 'group_wallet',
                                  pass.memberQuestionLimit ?? 10,
                                  w.id
                                )
                              }
                              style={[
                                styles.tabPill,
                                {
                                  backgroundColor: active ? colors.mintDark : colors.surfaceMuted,
                                  borderColor: active ? colors.mintDark : colors.border,
                                },
                              ]}
                            >
                              <Text style={{ color: active ? '#FFFFFF' : colors.text, fontSize: 12, fontWeight: '800' }}>
                                {w.label}
                              </Text>
                            </AnimatedPressable>
                          );
                        })}
                      </View>
                    </View>
                  )}

                  <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                    <Text style={{ color: colors.text, fontSize: 15, fontWeight: '900' }}>
                      Active Members ({activeMembers.length} / {pass.maxSeats})
                    </Text>
                    {activeMembers.map((m) => (
                      <View key={m.id} style={[styles.memberRow, { borderColor: colors.border }]}>
                        <View style={{ flex: 1 }}>
                          <Text style={{ color: colors.text, fontSize: 14, fontWeight: '800' }}>
                            {m.displayName} {m.role === 'owner' ? '(Owner)' : ''}
                          </Text>
                          <Text style={{ color: colors.textSecondary, fontSize: 12 }}>{m.email}</Text>
                        </View>
                        {isOwner && m.role !== 'owner' && (
                          <AnimatedPressable
                            onPress={() => handleRemoveMember(m.id)}
                            style={[styles.smallBtn, { backgroundColor: colors.surfaceCoralSoft }]}
                          >
                            <Text style={{ color: colors.coral, fontSize: 12, fontWeight: '800' }}>Remove</Text>
                          </AnimatedPressable>
                        )}
                      </View>
                    ))}
                  </View>
                </>
              )}

              {/* TAB 2: INVITATIONS */}
              {tab === 'Invites' && (
                <>
                  {isOwner && (
                    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                      <Text style={{ color: colors.text, fontSize: 15, fontWeight: '900' }}>
                        Invite Classmate by Email
                      </Text>
                      <Text style={{ color: colors.textSecondary, fontSize: 12 }}>
                        {availableSeats} of {pass.maxSeats} seats available. Invitations are bound to the invited email and expire in 7 days.
                      </Text>
                      <TextInput
                        value={inviteEmail}
                        onChangeText={setInviteEmail}
                        placeholder="classmate@example.com"
                        keyboardType="email-address"
                        autoCapitalize="none"
                        placeholderTextColor={colors.textMuted}
                        style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.surfaceMuted }]}
                      />
                      <AnimatedPressable
                        onPress={handleInvite}
                        style={[styles.primaryBtn, { backgroundColor: colors.mintDark }]}
                      >
                        <Ionicons name="paper-plane-outline" size={16} color="#FFFFFF" />
                        <Text style={styles.btnText}>Send Email Invitation</Text>
                      </AnimatedPressable>
                    </View>
                  )}

                  <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                    <Text style={{ color: colors.text, fontSize: 15, fontWeight: '900' }}>
                      Pending Invitations
                    </Text>
                    {pass.invitations.filter((i) => i.status === 'pending').length === 0 ? (
                      <Text style={{ color: colors.textSecondary, fontSize: 12.5 }}>
                        No pending invitations.
                      </Text>
                    ) : (
                      pass.invitations
                        .filter((i) => i.status === 'pending')
                        .map((inv) => (
                          <View key={inv.id} style={[styles.memberRow, { borderColor: colors.border }]}>
                            <View style={{ flex: 1 }}>
                              <Text style={{ color: colors.text, fontSize: 13.5, fontWeight: '800' }}>
                                {inv.invitedEmail}
                              </Text>
                              <Text style={{ color: colors.mintDark, fontSize: 12, fontWeight: '700' }}>
                                Code: {inv.inviteCode} · Expires {new Date(inv.expiresAt).toLocaleDateString()}
                              </Text>
                            </View>
                            {isOwner && (
                              <AnimatedPressable
                                onPress={() => handleCancelInvite(inv.id)}
                                style={[styles.smallBtn, { backgroundColor: colors.surfaceCoralSoft }]}
                              >
                                <Text style={{ color: colors.coral, fontSize: 12, fontWeight: '800' }}>Cancel</Text>
                              </AnimatedPressable>
                            )}
                          </View>
                        ))
                    )}
                  </View>

                  <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                    <Text style={{ color: colors.text, fontSize: 15, fontWeight: '900' }}>
                      Accept an Invitation Code
                    </Text>
                    <TextInput
                      value={joinCode}
                      onChangeText={setJoinCode}
                      placeholder="Enter invite code (e.g. GRP-AB12CD)"
                      autoCapitalize="characters"
                      placeholderTextColor={colors.textMuted}
                      style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.surfaceMuted }]}
                    />
                    <AnimatedPressable
                      onPress={handleAcceptCode}
                      style={[styles.primaryBtn, { backgroundColor: colors.coral }]}
                    >
                      <Ionicons name="checkmark-circle-outline" size={16} color="#FFFFFF" />
                      <Text style={styles.btnText}>Accept Invitation</Text>
                    </AnimatedPressable>
                  </View>
                </>
              )}

              {/* TAB 3: SHARED WALLET */}
              {tab === 'Wallet' && (
                <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                  <Text style={{ color: colors.text, fontSize: 15, fontWeight: '900' }}>
                    Shared Group Coin Wallet
                  </Text>
                  <Text style={{ color: colors.coral, fontSize: 24, fontWeight: '900' }}>
                    {pass.sharedCoinsBalance} / {pass.monthlyTotalCoins} Coins
                  </Text>
                  <Text style={{ color: colors.textSecondary, fontSize: 12 }}>
                    1,200 base + 400 group bonus shared across all active members. Your personal coin wallet remains completely separate.
                  </Text>

                  <Text style={{ color: colors.text, fontSize: 14, fontWeight: '800', marginTop: 8 }}>
                    Transaction History
                  </Text>
                  {pass.transactions.map((tx) => (
                    <View key={tx.id} style={[styles.memberRow, { borderColor: colors.border }]}>
                      <View style={{ flex: 1 }}>
                        <Text style={{ color: colors.text, fontSize: 13, fontWeight: '700' }}>
                          {tx.description}
                        </Text>
                        <Text style={{ color: colors.textSecondary, fontSize: 11.5 }}>
                          {tx.userName} · Balance after: {tx.balanceAfter}
                        </Text>
                      </View>
                      <Text
                        style={{
                          color: tx.amount >= 0 ? colors.mintDark : colors.coral,
                          fontSize: 14,
                          fontWeight: '900',
                        }}
                      >
                        {tx.amount >= 0 ? `+${tx.amount}` : tx.amount}
                      </Text>
                    </View>
                  ))}
                </View>
              )}

              {/* TAB 4: GROUP STUDY TIMETABLE */}
              {tab === 'Timetable' && (
                <>
                  <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                    <Text style={{ color: colors.text, fontSize: 15, fontWeight: '900' }}>
                      Schedule Group Study Session
                    </Text>
                    <Text style={{ color: colors.textSecondary, fontSize: 12 }}>
                      Molly will remind everyone in {pass.name} when the session approaches.
                    </Text>
                    <TextInput
                      value={sessionTitle}
                      onChangeText={setSessionTitle}
                      placeholder="Session title (e.g. Quadratic Equations Revision)"
                      placeholderTextColor={colors.textMuted}
                      style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.surfaceMuted }]}
                    />
                    <TextInput
                      value={sessionSubject}
                      onChangeText={setSessionSubject}
                      placeholder="Subject"
                      placeholderTextColor={colors.textMuted}
                      style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.surfaceMuted }]}
                    />
                    <TextInput
                      value={sessionTime}
                      onChangeText={setSessionTime}
                      placeholder="When? (e.g. Tomorrow at 19:00)"
                      placeholderTextColor={colors.textMuted}
                      style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.surfaceMuted }]}
                    />
                    <AnimatedPressable
                      onPress={handleAddTimetableSession}
                      style={[styles.primaryBtn, { backgroundColor: colors.mintDark }]}
                    >
                      <Ionicons name="notifications-outline" size={16} color="#FFFFFF" />
                      <Text style={styles.btnText}>Schedule & Queue Molly Reminder</Text>
                    </AnimatedPressable>
                  </View>

                  <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                    <Text style={{ color: colors.text, fontSize: 15, fontWeight: '900' }}>
                      Upcoming Group Sessions
                    </Text>
                    {(pass.timetable || []).length === 0 ? (
                      <Text style={{ color: colors.textSecondary, fontSize: 12.5 }}>
                        No group study sessions scheduled yet.
                      </Text>
                    ) : (
                      pass.timetable.map((s) => (
                        <View key={s.id} style={[styles.memberRow, { borderColor: colors.border }]}>
                          <View style={{ flex: 1 }}>
                            <Text style={{ color: colors.text, fontSize: 14, fontWeight: '800' }}>{s.title}</Text>
                            <Text style={{ color: colors.textSecondary, fontSize: 12 }}>
                              {s.subject} · {s.scheduledAt} · by {s.createdByName}
                            </Text>
                          </View>
                          <Ionicons name="alarm-outline" size={18} color={colors.mintDark} />
                        </View>
                      ))
                    )}
                  </View>
                </>
              )}

              {/* TAB 5: NORMAL TEXT-ONLY MOLLY GROUP CHAT */}
              {tab === 'MollyChat' && (
                <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                  <View style={styles.rowBetween}>
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: colors.text, fontSize: 16, fontWeight: '900' }}>
                        Molly Group Text Tutor
                      </Text>
                      <Text style={{ color: colors.textSecondary, fontSize: 12 }}>
                        Billing:{' '}
                        {(pass.aiBillingMode || 'group_wallet') === 'group_wallet'
                          ? 'Group Shared Wallet'
                          : pass.aiBillingMode === 'owner_personal'
                            ? 'Admin Personal Coins'
                            : 'Each Member Pays Own Coins'}{' '}
                        · Limit:{' '}
                        {(pass.memberQuestionLimit ?? 10) === 0
                          ? 'Unlimited'
                          : `${pass.memberQuestionLimit ?? 10}/${pass.memberQuestionWindow ?? 'day'}`}
                      </Text>
                    </View>
                  </View>

                  <View style={{ gap: 8, marginVertical: 6 }}>
                    {chatMessages.length === 0 ? (
                      <Text style={{ color: colors.textSecondary, fontSize: 12.5 }}>
                        Ask Molly any study question in text. Credits are deducted according to your Group Admin's billing setting.
                      </Text>
                    ) : (
                      chatMessages.map((m) => (
                        <View
                          key={m.id}
                          style={{
                            padding: 10,
                            borderRadius: 12,
                            backgroundColor:
                              m.role === 'teacher' ? colors.surfaceMint : colors.surfaceMuted,
                          }}
                        >
                          <Text
                            style={{
                              color: m.role === 'teacher' ? colors.mintDark : colors.textSecondary,
                              fontSize: 11,
                              fontWeight: '800',
                            }}
                          >
                            {m.senderName} · {m.createdAt}
                          </Text>
                          <Text style={{ color: colors.text, fontSize: 13.5, marginTop: 3, lineHeight: 19 }}>
                            {m.content}
                          </Text>
                        </View>
                      ))
                    )}
                  </View>

                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <TextInput
                      value={chatPrompt}
                      onChangeText={setChatPrompt}
                      placeholder="Ask Molly a text question (1 coin)..."
                      placeholderTextColor={colors.textMuted}
                      style={[styles.input, { flex: 1, color: colors.text, borderColor: colors.border, backgroundColor: colors.surfaceMuted }]}
                    />
                    <AnimatedPressable
                      onPress={handleAskGroupMolly}
                      style={[styles.smallBtn, { backgroundColor: colors.mintDark, justifyContent: 'center' }]}
                    >
                      <Ionicons name="send" size={16} color="#FFFFFF" />
                    </AnimatedPressable>
                  </View>
                </View>
              )}
            </ScrollView>
          </View>
        )}
      </SafeAreaView>
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  scroll: { padding: 16, gap: 14, paddingBottom: 40 },
  card: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
    gap: 10,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13.5,
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
  },
  secondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 12,
    borderWidth: 1,
    paddingVertical: 11,
    paddingHorizontal: 14,
  },
  smallBtn: {
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  btnText: { color: '#FFFFFF', fontSize: 13.5, fontWeight: '800' },
  tabRow: { paddingHorizontal: 16, paddingVertical: 8, gap: 8, alignItems: 'center' },
  tabPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 36,
    gap: 6,
    paddingHorizontal: 14,
    borderRadius: 999,
    borderWidth: 1,
  },
  statsGrid: { flexDirection: 'row', gap: 10, marginTop: 4 },
  statBox: { flex: 1, borderRadius: 12, padding: 12, gap: 3 },
  memberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderTopWidth: 1,
    gap: 10,
  },
});
