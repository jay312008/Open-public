import React, { useMemo } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { AppBackground } from '@/components/AppBackground';
import { BrandHeader } from '@/components/BrandHeader';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import { StudentAvatar } from '@/components/StudentAvatar';
import { useTheme } from '@/theme/ThemeContext';
import { useApp } from '@/store/AppContext';

const BLOCKED_USERS_KEY = '@learnymol_blocked_users_v1';

export default function PublicProfileScreen() {
  const { username } = useLocalSearchParams<{ username: string }>();
  const { colors } = useTheme();
  const router = useRouter();
  const { profile, publicStudents, posts, toggleFollowUser } = useApp();

  const cleanUsername = String(username || '').replace(/^@/, '').toLowerCase();

  const student = useMemo(() => {
    if (profile.username.toLowerCase() === cleanUsername) {
      return {
        id: profile.id,
        displayName: profile.displayName,
        username: profile.username,
        avatarEmoji: profile.avatarEmoji,
        avatarBg: profile.avatarBg,
        level: profile.level,
        levelTitle: profile.levelTitle,
        xp: profile.xp,
        streakDays: profile.streakDays,
        bio: profile.bio,
        isSelf: true,
      };
    }
    const found = publicStudents.find((s) => s.username.toLowerCase() === cleanUsername);
    if (found) return { ...found, isSelf: false };

    // Fallback: synthesize from community posts so clicking any post author always works
    const postByAuthor = posts.find((p) => p.authorUsername.toLowerCase() === cleanUsername);
    if (postByAuthor) {
      return {
        id: postByAuthor.authorId,
        displayName: postByAuthor.authorName,
        username: postByAuthor.authorUsername,
        avatarEmoji: postByAuthor.authorAvatar,
        avatarBg: postByAuthor.authorBg,
        level: 3,
        levelTitle: 'LearnyMol Scholar',
        xp: 420,
        streakDays: 4,
        bio: 'Active member of the LearnyMol study community.',
        isSelf: false,
      };
    }
    return null;
  }, [cleanUsername, profile, publicStudents, posts]);

  const userPosts = useMemo(
    () => (student ? posts.filter((p) => p.authorId === student.id || p.authorUsername.toLowerCase() === cleanUsername) : []),
    [posts, student, cleanUsername]
  );

  if (!student) {
    return (
      <AppBackground>
        <SafeAreaView style={styles.safe} edges={['top']}>
          <BrandHeader showBack title="Student Profile" />
          <View style={styles.center}>
            <Ionicons name="person-circle-outline" size={48} color={colors.textMuted} />
            <Text style={{ color: colors.text, fontWeight: '800', fontSize: 15, marginTop: 8 }}>
              Student profile not found.
            </Text>
          </View>
        </SafeAreaView>
      </AppBackground>
    );
  }

  const isFollowing = profile.following.includes(student.id);

  const handleBlockUser = () => {
    Alert.alert(
      `Block @${student.username}?`,
      'You will no longer see posts or replies from this user in your Community feed.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Block User',
          style: 'destructive',
          onPress: async () => {
            try {
              const raw = await AsyncStorage.getItem(BLOCKED_USERS_KEY);
              const list: string[] = raw ? JSON.parse(raw) : [];
              if (!list.includes(student.id)) {
                await AsyncStorage.setItem(BLOCKED_USERS_KEY, JSON.stringify([...list, student.id]));
              }
            } catch {}
            Alert.alert('User Blocked', `@${student.username} has been blocked.`, [
              { text: 'OK', onPress: () => router.back() },
            ]);
          },
        },
      ]
    );
  };

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe} edges={['top']}>
        <BrandHeader showBack title={`@${student.username}`} />
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <StudentAvatar avatarId={student.avatarEmoji} bgColor={student.avatarBg} size={84} />
            <Text style={[styles.name, { color: colors.text }]}>{student.displayName}</Text>
            <Text style={[styles.sub, { color: colors.textMuted }]}>
              Level {student.level} · {student.levelTitle}
            </Text>
            <Text style={[styles.bio, { color: colors.textSecondary }]}>{student.bio}</Text>
            <Text style={[styles.xp, { color: colors.brandGreen }]}>
              {student.xp.toLocaleString()} XP · {student.streakDays}-day streak
            </Text>

            {!student.isSelf && (
              <View style={styles.actionRow}>
                <AnimatedPressable
                  onPress={() => toggleFollowUser(student.id)}
                  style={[
                    styles.followBtn,
                    { backgroundColor: isFollowing ? colors.surfaceMuted : colors.coral },
                  ]}
                >
                  <Text style={{ color: isFollowing ? colors.text : '#FFFFFF', fontWeight: '800' }}>
                    {isFollowing ? 'Following' : 'Follow'}
                  </Text>
                </AnimatedPressable>
                <AnimatedPressable
                  onPress={handleBlockUser}
                  style={[styles.blockBtn, { backgroundColor: colors.surfaceMuted, borderColor: colors.border }]}
                  accessibilityLabel="Block user"
                >
                  <Ionicons name="ban-outline" size={16} color={colors.textSecondary} />
                  <Text style={{ color: colors.textSecondary, fontWeight: '700', fontSize: 12.5 }}>Block</Text>
                </AnimatedPressable>
              </View>
            )}
          </View>

          <Text style={[styles.sectionTitle, { color: colors.text }]}>
            Recent Posts ({userPosts.length})
          </Text>
          {userPosts.length === 0 ? (
            <View style={[styles.emptyCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Text style={{ color: colors.textSecondary, fontSize: 13 }}>No posts shared yet.</Text>
            </View>
          ) : (
            userPosts.map((p) => (
              <View key={p.id} style={[styles.postCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Text style={{ color: colors.coral, fontSize: 11.5, fontWeight: '800' }}>
                    {p.subjectTag || 'Study Note'}
                  </Text>
                  <Text style={{ color: colors.textMuted, fontSize: 11 }}>{p.createdAt}</Text>
                </View>
                <Text style={{ color: colors.text, fontSize: 14, lineHeight: 20 }}>{p.content}</Text>
                <Text style={{ color: colors.textMuted, fontSize: 11.5 }}>
                  {p.likes.length} likes · {p.comments.length} replies
                </Text>
              </View>
            ))
          )}
        </ScrollView>
      </SafeAreaView>
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  scroll: { padding: 18, gap: 12, paddingBottom: 40 },
  card: { borderRadius: 24, borderWidth: 1, padding: 24, alignItems: 'center', gap: 8 },
  name: { fontSize: 21, fontWeight: '900' },
  sub: { fontSize: 13, fontWeight: '700' },
  bio: { fontSize: 13.5, textAlign: 'center', lineHeight: 19 },
  xp: { fontSize: 13.5, fontWeight: '800', marginTop: 4 },
  actionRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 8 },
  followBtn: { paddingHorizontal: 28, paddingVertical: 11, borderRadius: 999 },
  blockBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 999,
    borderWidth: 1,
  },
  sectionTitle: { fontSize: 15.5, fontWeight: '900', marginTop: 6 },
  emptyCard: { borderRadius: 18, borderWidth: 1, padding: 18, alignItems: 'center' },
  postCard: { borderRadius: 18, borderWidth: 1, padding: 14, gap: 6 },
});
