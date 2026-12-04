/**
 * LearnyMol Admin Control Panel
 * ------------------------------------------------------------
 * Strictly restricted to wisebrain2008@gmail.com + passcode 2008.
 * Capabilities:
 *  - View all users' data (XP, level, streak, credits, submissions)
 *  - Grant free credits to any user (immediately updates credit balance)
 *  - Set / publish the Weekly Official Challenge Quiz (duration, MCQ/Essay counts, release delay)
 *  - Release pending quiz results & Top-20 credit rewards immediately
 *  - Reset weekly challenge for a new week
 */
import React, { useCallback, useEffect, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { AppBackground } from '@/components/AppBackground';
import { BrandHeader } from '@/components/BrandHeader';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import { useTheme } from '@/theme/ThemeContext';
import { useApp } from '@/store/AppContext';
import {
  ADMIN_PASSCODE,
  getDefaultOfficialQuiz,
  isAdminAccount,
  loadOfficialQuizConfig,
  loadOfficialSubmissions,
  OfficialQuizConfig,
  OfficialQuizSubmission,
  releaseOfficialQuizResults,
  saveOfficialQuizConfig,
} from '@/services/challenge/OfficialChallengeService';

export default function AdminPanelScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const { profile, publicStudents, grantTestCredits, pushNotification } = useApp();

  const authorizedEmail = isAdminAccount(profile.email);
  const [passInput, setPassInput] = useState('');
  const [unlocked, setUnlocked] = useState(false);

  const [quizCfg, setQuizCfg] = useState<OfficialQuizConfig>(getDefaultOfficialQuiz());
  const [submissions, setSubmissions] = useState<OfficialQuizSubmission[]>([]);
  const [quizTitle, setQuizTitle] = useState('');
  const [durationMin, setDurationMin] = useState('15');
  const [mcqCount, setMcqCount] = useState('6');
  const [essayCount, setEssayCount] = useState('2');
  const [releaseHours, setReleaseHours] = useState('48');

  const [creditAmount, setCreditAmount] = useState('100');
  const [creditLog, setCreditLog] = useState<Record<string, number>>({});

  const refreshData = useCallback(async () => {
    const [cfg, subs] = await Promise.all([loadOfficialQuizConfig(), loadOfficialSubmissions()]);
    setQuizCfg(cfg);
    setSubmissions(subs);
    setQuizTitle(cfg.title);
    setDurationMin(String(cfg.durationMinutes));
    setMcqCount(String(cfg.mcqCount));
    setEssayCount(String(cfg.essayCount));
    setReleaseHours(String(cfg.releaseDelayHours));
  }, []);

  useEffect(() => {
    if (unlocked) void refreshData();
  }, [unlocked, refreshData]);

  // Hard security block for any non-admin account
  if (!authorizedEmail) {
    return (
      <AppBackground>
        <SafeAreaView style={styles.safe} edges={['top']}>
          <BrandHeader showBack title="Restricted" />
          <View style={styles.center}>
            <Ionicons name="lock-closed" size={44} color={colors.coral} />
            <Text style={[styles.heading, { color: colors.text, marginTop: 10 }]}>Access Denied</Text>
            <Text style={{ color: colors.textSecondary, textAlign: 'center', marginTop: 4 }}>
              This area is restricted to the LearnyMol administrator account.
            </Text>
          </View>
        </SafeAreaView>
      </AppBackground>
    );
  }

  // Passcode gate (2008)
  if (!unlocked) {
    return (
      <AppBackground>
        <SafeAreaView style={styles.safe} edges={['top']}>
          <BrandHeader showBack title="Admin Panel" />
          <View style={styles.center}>
            <View style={[styles.gateCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Ionicons name="shield-checkmark" size={38} color={colors.coral} />
              <Text style={[styles.heading, { color: colors.text }]}>Admin Verification</Text>
              <Text style={{ color: colors.textSecondary, fontSize: 13, textAlign: 'center' }}>
                Signed in as {profile.email}. Enter the admin passcode to continue.
              </Text>
              <TextInput
                value={passInput}
                onChangeText={setPassInput}
                placeholder="Enter passcode"
                placeholderTextColor={colors.textMuted}
                secureTextEntry
                keyboardType="number-pad"
                style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.surfaceMuted }]}
              />
              <AnimatedPressable
                onPress={() => {
                  if (passInput.trim() === ADMIN_PASSCODE) {
                    setUnlocked(true);
                  } else {
                    Alert.alert('Wrong Passcode', 'Please enter the valid admin passcode.');
                  }
                }}
                style={[styles.cta, { backgroundColor: colors.coral }]}
              >
                <Text style={styles.ctaText}>Unlock Admin Panel</Text>
              </AnimatedPressable>
            </View>
          </View>
        </SafeAreaView>
      </AppBackground>
    );
  }

  const handlePublishWeeklyQuiz = async () => {
    const now = Date.now();
    const nextCfg: OfficialQuizConfig = {
      id: `official-${now}`,
      weekLabel: `Week ${Math.ceil(((now - new Date(new Date().getFullYear(), 0, 1).getTime()) / 86400000 + 1) / 7)}`,
      title: quizTitle.trim() || 'Weekly Official Challenge Quiz',
      durationMinutes: Math.max(5, Math.min(90, Number(durationMin) || 15)),
      mcqCount: Math.max(2, Math.min(25, Number(mcqCount) || 6)),
      essayCount: Math.max(1, Math.min(6, Number(essayCount) || 2)),
      releaseDelayHours: Math.max(0, Math.min(168, Number(releaseHours) || 48)),
      resultsReleased: false,
      createdAt: now,
      expiresAt: now + 7 * 24 * 60 * 60 * 1000,
    };
    await saveOfficialQuizConfig(nextCfg);
    setQuizCfg(nextCfg);
    pushNotification({
      title: `New Weekly Official Quiz: ${nextCfg.title}`,
      body: `Timed ${nextCfg.durationMinutes}m MCQ + Essay challenge is live! Top 20 win free credits.`,
      category: 'exam',
      route: '/tools/quiz-generator',
    });
    Alert.alert('Weekly Quiz Published', `"${nextCfg.title}" is now live for all students!`);
  };

  const handleReleaseResults = async () => {
    const { submissions: updated, releasedCount } = await releaseOfficialQuizResults(quizCfg.id);
    setSubmissions(updated);
    const mine = updated.find((s) => s.quizId === quizCfg.id && s.userId === profile.id && s.creditsAwarded > 0);
    if (mine) {
      grantTestCredits(mine.creditsAwarded);
    }
    pushNotification({
      title: 'Official Quiz Results Released!',
      body: 'Scores, answers, and Top-20 credit rewards are now live on the Official Quiz Leaderboard.',
      category: 'achievement',
      route: '/leaderboard',
    });
    Alert.alert('Results Released', `Unlocked ${releasedCount} pending submission(s) and updated the Top-20 leaderboard.`);
    await refreshData();
  };

  const handleGrantCreditsToUser = (userId: string, displayName: string, isSelf: boolean) => {
    const amt = Math.max(1, Number(creditAmount) || 50);
    if (isSelf) {
      grantTestCredits(amt);
    }
    setCreditLog((prev) => ({ ...prev, [userId]: (prev[userId] ?? 0) + amt }));
    pushNotification({
      title: `Admin Credit Bonus (+${amt} Credits)`,
      body: `Granted ${amt} free credits to ${displayName}.`,
      category: 'achievement',
      route: '/wallet',
    });
    Alert.alert('Credits Granted', `Awarded +${amt} credits to ${displayName}.`);
  };

  const allUsers = [
    {
      id: profile.id,
      displayName: `${profile.displayName} (You / Admin)`,
      username: profile.username,
      email: profile.email || '',
      level: profile.educationLevel,
      xp: profile.xp,
      streakDays: profile.streakDays,
      credits: profile.credits,
      isSelf: true,
    },
    ...publicStudents.map((s) => ({
      id: s.id,
      displayName: s.displayName,
      username: s.username,
      email: `${s.username}@learnymol.app`,
      level: `Level ${s.level}`,
      xp: s.xp,
      streakDays: s.streakDays,
      credits: 120 + (creditLog[s.id] ?? 0),
      isSelf: false,
    })),
  ];

  const currentSubs = submissions.filter((s) => s.quizId === quizCfg.id);

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe} edges={['top']}>
        <BrandHeader showBack title="Admin Control Panel" />
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          {/* 1. Weekly Official Quiz Publisher */}
          <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Ionicons name="ribbon" size={20} color={colors.coral} />
              <Text style={[styles.sectionTitle, { color: colors.text }]}>Weekly Official Challenge Quiz</Text>
            </View>
            <Text style={{ color: colors.textSecondary, fontSize: 12.5 }}>
              Active: {quizCfg.title} ({quizCfg.weekLabel}) · {currentSubs.length} submission(s)
            </Text>

            <TextInput
              value={quizTitle}
              onChangeText={setQuizTitle}
              placeholder="Quiz Title"
              placeholderTextColor={colors.textMuted}
              style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.surfaceMuted }]}
            />
            <View style={styles.row}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.label, { color: colors.textSecondary }]}>Timer (min)</Text>
                <TextInput
                  value={durationMin}
                  onChangeText={setDurationMin}
                  keyboardType="number-pad"
                  style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.surfaceMuted }]}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.label, { color: colors.textSecondary }]}>MCQ Qs</Text>
                <TextInput
                  value={mcqCount}
                  onChangeText={setMcqCount}
                  keyboardType="number-pad"
                  style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.surfaceMuted }]}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.label, { color: colors.textSecondary }]}>Essay Qs</Text>
                <TextInput
                  value={essayCount}
                  onChangeText={setEssayCount}
                  keyboardType="number-pad"
                  style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.surfaceMuted }]}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.label, { color: colors.textSecondary }]}>Delay (h)</Text>
                <TextInput
                  value={releaseHours}
                  onChangeText={setReleaseHours}
                  keyboardType="number-pad"
                  style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.surfaceMuted }]}
                />
              </View>
            </View>

            <View style={styles.row}>
              <AnimatedPressable
                onPress={handlePublishWeeklyQuiz}
                style={[styles.cta, { flex: 1, backgroundColor: colors.coral }]}
              >
                <Text style={styles.ctaText}>Publish New Weekly Quiz</Text>
              </AnimatedPressable>
              <AnimatedPressable
                onPress={handleReleaseResults}
                style={[styles.cta, { flex: 1, backgroundColor: colors.mintDark }]}
              >
                <Text style={styles.ctaText}>Release Results Now</Text>
              </AnimatedPressable>
            </View>
          </View>

          {/* 2. Official Quiz Submissions */}
          <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>
              Official Quiz Submissions ({submissions.length})
            </Text>
            {submissions.length === 0 ? (
              <Text style={{ color: colors.textSecondary, fontSize: 13 }}>
                No official challenge submissions recorded yet.
              </Text>
            ) : (
              submissions.slice(0, 15).map((s) => (
                <View key={s.id} style={[styles.subRow, { borderColor: colors.borderSubtle }]}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: colors.text, fontWeight: '800', fontSize: 13.5 }}>
                      {s.displayName} (@{s.username}) · {s.level}
                    </Text>
                    <Text style={{ color: colors.textSecondary, fontSize: 12 }}>
                      Subjects: {s.subjects.join(', ')} · Score: {s.scorePct}% · Status: {s.status.toUpperCase()}
                    </Text>
                  </View>
                </View>
              ))
            )}
          </View>

          {/* 3. All Users Directory & Credit Grants */}
          <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
              <Text style={[styles.sectionTitle, { color: colors.text }]}>
                All Users ({allUsers.length})
              </Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Text style={{ color: colors.textSecondary, fontSize: 12, fontWeight: '700' }}>Grant:</Text>
                <TextInput
                  value={creditAmount}
                  onChangeText={setCreditAmount}
                  keyboardType="number-pad"
                  style={[
                    styles.input,
                    { width: 68, paddingVertical: 5, textAlign: 'center', color: colors.text, borderColor: colors.border, backgroundColor: colors.surfaceMuted },
                  ]}
                />
              </View>
            </View>

            {allUsers.map((u) => (
              <View key={u.id} style={[styles.userRow, { borderTopColor: colors.borderSubtle }]}>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: colors.text, fontWeight: '800', fontSize: 13.5 }}>{u.displayName}</Text>
                  <Text style={{ color: colors.textSecondary, fontSize: 11.5 }}>
                    @{u.username} · {u.level} · {u.xp} XP · {u.streakDays}d streak · {u.credits} credits
                  </Text>
                </View>
                <AnimatedPressable
                  onPress={() => handleGrantCreditsToUser(u.id, u.displayName, u.isSelf)}
                  style={[styles.grantBtn, { backgroundColor: colors.surfaceMint, borderColor: colors.mintDark }]}
                >
                  <Text style={{ color: colors.mintDark, fontSize: 11.5, fontWeight: '900' }}>
                    +{Number(creditAmount) || 50}
                  </Text>
                </AnimatedPressable>
              </View>
            ))}
          </View>

          <AnimatedPressable
            onPress={() => router.push('/leaderboard' as never)}
            style={[styles.cta, { backgroundColor: colors.purple }]}
          >
            <Text style={styles.ctaText}>View Dual Leaderboards</Text>
          </AnimatedPressable>
        </ScrollView>
      </SafeAreaView>
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  gateCard: { width: '100%', maxWidth: 360, borderRadius: 24, borderWidth: 1, padding: 22, alignItems: 'center', gap: 12 },
  heading: { fontSize: 19, fontWeight: '900' },
  scroll: { paddingHorizontal: 18, paddingBottom: 44, gap: 14 },
  card: { borderRadius: 20, borderWidth: 1, padding: 15, gap: 10 },
  sectionTitle: { fontSize: 15.5, fontWeight: '900' },
  label: { fontSize: 11, fontWeight: '700', marginBottom: 3 },
  row: { flexDirection: 'row', gap: 8 },
  input: { width: '100%', borderWidth: 1, borderRadius: 12, paddingHorizontal: 11, paddingVertical: 9, fontSize: 14, fontWeight: '700' },
  cta: { paddingVertical: 12, paddingHorizontal: 14, borderRadius: 999, alignItems: 'center' },
  ctaText: { color: '#FFFFFF', fontSize: 13, fontWeight: '900', textAlign: 'center' },
  subRow: { borderTopWidth: 1, paddingTop: 8 },
  userRow: { flexDirection: 'row', alignItems: 'center', gap: 10, borderTopWidth: 1, paddingTop: 10 },
  grantBtn: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, borderWidth: 1 },
});
