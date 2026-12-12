import React from 'react';
import { Image, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import { StudentAvatar } from '@/components/StudentAvatar';
import { AskMollyPanel } from '@/components/desktop/AskMollyPanel';
import { useTheme } from '@/theme/ThemeContext';
import { useApp } from '@/store/AppContext';
import { useResponsiveLayout } from '@/hooks/useResponsiveLayout';
import { HomeCardAssets } from '@/constants/assets';

export function DesktopHome() {
  const { colors, isDark } = useTheme();
  const { profile, subjects, notifications } = useApp();
  const { isWideDesktop } = useResponsiveLayout();
  const router = useRouter();

  const firstName = profile.displayName.split(' ')[0];
  const unreadCount = notifications.filter((n) => !n.read).length;
  const level = Math.floor(profile.xp / 250) + 1;
  const xpInLevel = profile.xp % 250;
  const xpPct = Math.min(100, Math.round((xpInLevel / 250) * 100));

  const bentoCards = [
    {
      title: 'My Subjects',
      subtitle: `${subjects.length} active subjects · Build knowledge daily`,
      icon: 'book-outline' as const,
      accent: colors.brandGreen,
      bg: colors.surfaceMint,
      art: HomeCardAssets.subjectsFg,
      route: '/(tabs)/subjects',
    },
    {
      title: 'Learning Journey',
      subtitle: 'Illustrated study road with levels & stars',
      icon: 'map-outline' as const,
      accent: colors.coral,
      bg: colors.surfaceCoralSoft,
      art: HomeCardAssets.learningJourneyBg,
      route: '/(tabs)/journey',
    },
    {
      title: 'Quiz Generator',
      subtitle: 'Custom GCE & University practice tests',
      icon: 'checkbox-outline' as const,
      accent: colors.purple,
      bg: colors.surfacePurpleSoft,
      art: HomeCardAssets.quizGeneratorFg,
      route: '/tools/quiz-generator',
    },
    {
      title: 'Image Analyzer',
      subtitle: 'Snap diagrams or equations for step-by-step help',
      icon: 'image-outline' as const,
      accent: colors.mintDark,
      bg: colors.surfaceMint,
      art: HomeCardAssets.imageAnalyzerFg,
      route: '/tools/image-analyzer',
    },
    {
      title: 'Book Analyzer',
      subtitle: 'Upload textbooks & notes for instant summaries',
      icon: 'sparkles-outline' as const,
      accent: colors.purple,
      bg: colors.surfacePurpleSoft,
      art: HomeCardAssets.bookAnalyzerFg,
      route: '/tools/book-analyzer',
    },
    {
      title: 'My AI Teachers',
      subtitle: 'Custom tutors grounded in your own notes',
      icon: 'school-outline' as const,
      accent: colors.coral,
      bg: colors.surfaceCoralSoft,
      art: HomeCardAssets.askMollyFg,
      route: '/teachers/create',
    },
  ];

  return (
    <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
      <View style={styles.rowLayout}>
        {/* Main Center Stage */}
        <View style={styles.mainCol}>
          {/* Top Greeting */}
          <View style={styles.topBar}>
            <View style={styles.greetLeft}>
              <StudentAvatar avatarId={profile.avatarEmoji} bgColor={profile.avatarBg} size={44} />
              <View>
                <Text style={[styles.greetTitle, { color: colors.text }]}>Hello, {firstName}</Text>
                <Text style={{ fontSize: 13.5, color: colors.textSecondary }}>
                  Ready to learn today? · {profile.educationLevel}
                </Text>
              </View>
            </View>
            <AnimatedPressable
              onPress={() => router.push('/notifications' as never)}
              style={[styles.notifBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
              accessibilityLabel="Notifications"
            >
              <Ionicons name="notifications-outline" size={20} color={colors.text} />
              {unreadCount > 0 && <View style={[styles.notifDot, { backgroundColor: colors.coral }]} />}
            </AnimatedPressable>
          </View>

          {/* Split Hero */}
          <View style={styles.heroRow}>
            {/* Learning Progress Card */}
            <LinearGradient
              colors={isDark ? ['#24352D', '#1B2822'] : ['#7C5CFA', '#5B3DF5']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.heroCard}
            >
              <View style={styles.heroTop}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.heroEyebrow}>LEVEL {level} · LEARNING PROGRESS</Text>
                  <Text style={styles.heroTitle}>{profile.xp} XP Earned</Text>
                  <Text style={styles.heroSub}>{250 - xpInLevel} XP to Level {level + 1}</Text>
                </View>
                <View style={styles.ringBadge}>
                  <Text style={styles.ringText}>{xpPct}%</Text>
                </View>
              </View>
              <View style={styles.progressTrack}>
                <View style={[styles.progressFill, { width: `${xpPct}%` }]} />
              </View>
              <AnimatedPressable
                onPress={() => router.push('/(tabs)/subjects' as never)}
                style={styles.heroCta}
              >
                <Text style={styles.heroCtaText}>Resume Lesson</Text>
                <Ionicons name="arrow-forward" size={16} color="#1E293B" />
              </AnimatedPressable>
            </LinearGradient>

            {/* Live AI Teacher Spotlight Card */}
            <View
              style={[
                styles.heroCard,
                styles.liveCard,
                {
                  backgroundColor: isDark ? colors.surface : '#FFFFFF',
                  borderColor: colors.border,
                },
              ]}
            >
              <View style={styles.heroTop}>
                <View style={[styles.liveIconWrap, { backgroundColor: colors.surfaceCoralSoft }]}>
                  <Ionicons name="mic-outline" size={24} color={colors.coral} />
                </View>
                <View style={[styles.liveBadge, { backgroundColor: colors.surfaceMint }]}>
                  <View style={[styles.liveDot, { backgroundColor: colors.brandGreen }]} />
                  <Text style={{ fontSize: 11.5, fontWeight: '800', color: colors.mintDark }}>LIVE VOICE</Text>
                </View>
              </View>
              <Text style={[styles.liveTitle, { color: colors.text }]}>Live AI Teacher</Text>
              <Text style={{ fontSize: 13, color: colors.textSecondary, lineHeight: 19 }}>
                Speak naturally with an interactive whiteboard and step-by-step diagrams.
              </Text>
              <AnimatedPressable
                onPress={() => router.push('/tools/live-teacher' as never)}
                style={[styles.liveCta, { backgroundColor: colors.coral }]}
              >
                <Ionicons name="radio-outline" size={16} color="#FFFFFF" />
                <Text style={{ color: '#FFFFFF', fontSize: 13.5, fontWeight: '800' }}>Start Live Session</Text>
              </AnimatedPressable>
            </View>
          </View>

          {/* Bento Grid */}
          <Text style={[styles.gridHeading, { color: colors.text }]}>Study Tools & Subjects</Text>
          <View style={styles.bentoGrid}>
            {bentoCards.map((card) => (
              <AnimatedPressable
                key={card.title}
                onPress={() => router.push(card.route as never)}
                style={[
                  styles.bentoCard,
                  {
                    backgroundColor: isDark ? colors.surface : 'rgba(255, 255, 255, 0.92)',
                    borderColor: colors.border,
                  },
                ]}
              >
                <View style={styles.bentoTopRow}>
                  <View style={[styles.bentoIcon, { backgroundColor: card.bg }]}>
                    <Ionicons name={card.icon} size={20} color={card.accent} />
                  </View>
                  <Image source={card.art} style={styles.bentoArt} resizeMode="contain" />
                </View>
                <Text style={[styles.bentoTitle, { color: colors.text }]}>{card.title}</Text>
                <Text style={{ fontSize: 12.5, color: colors.textSecondary, lineHeight: 18 }} numberOfLines={2}>
                  {card.subtitle}
                </Text>
                <View style={styles.bentoFooter}>
                  <Text style={{ fontSize: 12, fontWeight: '800', color: card.accent }}>Open</Text>
                  <Ionicons name="arrow-forward" size={14} color={card.accent} />
                </View>
              </AnimatedPressable>
            ))}
          </View>
        </View>

        {/* Right Docked Ask Molly Panel (>= 1280px) */}
        {isWideDesktop && <AskMollyPanel />}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: 24, paddingBottom: 48 },
  rowLayout: { flexDirection: 'row', gap: 20, alignItems: 'flex-start', maxWidth: 1200, width: '100%', alignSelf: 'center' },
  mainCol: { flex: 1, gap: 18, minWidth: 0 },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  greetLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  greetTitle: { fontSize: 22, fontWeight: '900', letterSpacing: -0.3 },
  notifBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notifDot: { position: 'absolute', top: 9, right: 10, width: 8, height: 8, borderRadius: 4 },
  heroRow: { flexDirection: 'row', gap: 16 },
  heroCard: { flex: 1, borderRadius: 24, padding: 20, gap: 12, justifyContent: 'space-between' },
  heroTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  heroEyebrow: { color: 'rgba(255,255,255,0.78)', fontSize: 11, fontWeight: '800', letterSpacing: 0.6 },
  heroTitle: { color: '#FFFFFF', fontSize: 24, fontWeight: '900', marginTop: 2 },
  heroSub: { color: 'rgba(255,255,255,0.85)', fontSize: 12.5, marginTop: 2 },
  ringBadge: {
    width: 54,
    height: 54,
    borderRadius: 27,
    borderWidth: 3,
    borderColor: 'rgba(255,255,255,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringText: { color: '#FFFFFF', fontSize: 14, fontWeight: '900' },
  progressTrack: { height: 7, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.22)', overflow: 'hidden' },
  progressFill: { height: '100%', backgroundColor: '#F59E0B', borderRadius: 4 },
  heroCta: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
  },
  heroCtaText: { color: '#1E293B', fontSize: 13, fontWeight: '800' },
  liveCard: { borderWidth: 1 },
  liveIconWrap: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  liveBadge: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999 },
  liveDot: { width: 7, height: 7, borderRadius: 4 },
  liveTitle: { fontSize: 19, fontWeight: '900' },
  liveCta: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 999,
  },
  gridHeading: { fontSize: 16, fontWeight: '900', marginTop: 4 },
  bentoGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 14 },
  bentoCard: {
    width: '31.5%',
    minWidth: 210,
    flexGrow: 1,
    borderRadius: 20,
    borderWidth: 1,
    padding: 16,
    gap: 8,
  },
  bentoTopRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  bentoIcon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  bentoArt: { width: 56, height: 56, borderRadius: 12 },
  bentoTitle: { fontSize: 15, fontWeight: '800' },
  bentoFooter: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
});
