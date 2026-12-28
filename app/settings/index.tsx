import React, { useState } from 'react';
import { Alert, Image, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { AppBackground } from '@/components/AppBackground';
import { BrandHeader } from '@/components/BrandHeader';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import { AppUpdateSheet } from '@/components/AppUpdateSheet';
import { useTheme } from '@/theme/ThemeContext';
import { useApp } from '@/store/AppContext';
import { BrandAssets, getCompanionById } from '@/constants/assets';
import { ThemeMode } from '@/theme/tokens';
import { useSoundSettings } from '@/services/sound/useSoundSettings';
import { playSound } from '@/services/sound/SoundManager';
import {
  checkForAppUpdates,
  getCurrentAppVersion,
  UpdateCheckResult,
} from '@/services/updates/UpdateManager';
import { isAdminAccount } from '@/services/challenge/OfficialChallengeService';
import { useProductTour } from '@/tour/TourContext';

export default function SettingsScreen() {
  const { colors, mode, setMode, backgroundStyle, setBackgroundStyle } = useTheme();
  const { profile, learningMemory, updateLearningMemory } = useApp();
  const { replayTour } = useProductTour();
  const [soundSettings, updateSoundSettings] = useSoundSettings();
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [manualUpdate, setManualUpdate] = useState<UpdateCheckResult | null>(null);
  const router = useRouter();
  const companion = getCompanionById(profile.companionId);

  const handleCheckUpdates = async () => {
    if (checkingUpdate) return;
    setCheckingUpdate(true);
    try {
      const res = await checkForAppUpdates({ ignoreSkipped: true });
      if (res.kind !== 'none') {
        setManualUpdate(res);
      } else {
        Alert.alert('Up to Date', `You are running the latest version of LearnyMol (v${res.currentVersion}).`);
      }
    } finally {
      setCheckingUpdate(false);
    }
  };

  const handleDeleteAccountData = () => {
    Alert.alert(
      'Delete Account & Local Data?',
      'This will erase all locally saved study progress, timetables, quiz history, and sign you out. This action cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete Everything',
          style: 'destructive',
          onPress: async () => {
            try {
              await AsyncStorage.clear();
            } catch {}
            Alert.alert('Data Cleared', 'All local account and study data has been deleted.', [
              { text: 'OK', onPress: () => router.replace('/onboarding' as never) },
            ]);
          },
        },
      ]
    );
  };

  const modes: ThemeMode[] = ['light', 'dark', 'system'];
  const bgOptions = [
    { id: 'pink' as const, label: 'Pink (Default)', swatch: '#FFE3DC' },
    { id: 'blue' as const, label: 'Light Blue', swatch: '#DCEEFF' },
    { id: 'red' as const, label: 'Light Red', swatch: '#FFD6D6' },
    { id: 'yellow' as const, label: 'Light Yellow', swatch: '#FFF0B8' },
  ];

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe} edges={['top']}>
        <BrandHeader showBack title="Settings" />
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          {/* Animated Theme Mode Selector */}
          <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Appearance</Text>
            <View style={styles.modeRow}>
              {modes.map((m) => {
                const active = mode === m;
                return (
                  <AnimatedPressable
                    key={m}
                    onPress={() => setMode(m)}
                    style={[
                      styles.modePill,
                      {
                        backgroundColor: active ? colors.coral : colors.surfaceMuted,
                      },
                    ]}
                  >
                    <Text
                      style={{
                        color: active ? '#FFFFFF' : colors.text,
                        fontWeight: '700',
                        fontSize: 13,
                        textTransform: 'capitalize',
                      }}
                    >
                      {m}
                    </Text>
                  </AnimatedPressable>
                );
              })}
            </View>

            <Text style={{ color: colors.textSecondary, fontSize: 12, fontWeight: '700', marginTop: 12 }}>
              Light Background Style
            </Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 6 }}>
              {bgOptions.map((opt) => {
                const active = backgroundStyle === opt.id;
                return (
                  <AnimatedPressable
                    key={opt.id}
                    onPress={() => {
                      setBackgroundStyle(opt.id);
                      if (mode === 'dark') setMode('light');
                    }}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 7,
                      paddingHorizontal: 11,
                      paddingVertical: 8,
                      borderRadius: 999,
                      borderWidth: 1.5,
                      borderColor: active ? colors.coral : colors.border,
                      backgroundColor: colors.surfaceMuted,
                    }}
                  >
                    <View
                      style={{
                        width: 14,
                        height: 14,
                        borderRadius: 7,
                        backgroundColor: opt.swatch,
                        borderWidth: 1,
                        borderColor: 'rgba(0,0,0,0.15)',
                      }}
                    />
                    <Text style={{ color: colors.text, fontSize: 12, fontWeight: '800' }}>{opt.label}</Text>
                  </AnimatedPressable>
                );
              })}
            </View>
          </View>

          {/* Sound Effects Settings */}
          <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <View style={styles.switchRow}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={[styles.sectionTitle, { color: colors.text }]}>Sound Effects</Text>
                <Text style={[styles.menuSub, { color: colors.textSecondary }]}>
                  Short, gentle cues for quiz answers, lessons and experiments.
                </Text>
              </View>
              <Switch
                value={soundSettings.enabled}
                onValueChange={(val) => {
                  updateSoundSettings({ enabled: val }).then(() => {
                    if (val) playSound('select');
                  });
                }}
                trackColor={{ false: colors.surfaceMuted, true: colors.mintDark }}
                thumbColor="#FFFFFF"
              />
            </View>
            {soundSettings.enabled && (
              <>
                <View style={{ gap: 6, marginTop: 4 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Text style={[styles.menuSub, { color: colors.textSecondary, fontWeight: '700' }]}>
                      Effect Volume
                    </Text>
                    <Text style={[styles.menuSub, { color: colors.coral, fontWeight: '800' }]}>
                      {Math.round(soundSettings.volume * 100)}%
                    </Text>
                  </View>
                  <View style={styles.modeRow}>
                    {[0.25, 0.5, 0.75, 1.0].map((v) => {
                      const active = Math.abs(soundSettings.volume - v) < 0.13;
                      return (
                        <AnimatedPressable
                          key={v}
                          onPress={() => {
                            updateSoundSettings({ volume: v }).then(() => playSound('select'));
                          }}
                          style={[
                            styles.modePill,
                            { backgroundColor: active ? colors.coral : colors.surfaceMuted },
                          ]}
                        >
                          <Text style={{ color: active ? '#FFFFFF' : colors.text, fontWeight: '700', fontSize: 12 }}>
                            {Math.round(v * 100)}%
                          </Text>
                        </AnimatedPressable>
                      );
                    })}
                  </View>
                </View>
                <View style={[styles.switchRow, { marginTop: 6 }]}>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={[styles.menuTitle, { color: colors.text, fontSize: 13.5 }]}>
                      Celebration Sounds
                    </Text>
                    <Text style={[styles.menuSub, { color: colors.textSecondary }]}>
                      Play chimes for streaks, achievements and high quiz scores.
                    </Text>
                  </View>
                  <Switch
                    value={soundSettings.celebrations}
                    onValueChange={(val) => {
                      updateSoundSettings({ celebrations: val }).then(() => {
                        if (val) playSound('celebrate');
                      });
                    }}
                    trackColor={{ false: colors.surfaceMuted, true: colors.mintDark }}
                    thumbColor="#FFFFFF"
                  />
                </View>
              </>
            )}
          </View>

          {/* Shared Learning Memory Privacy Toggle */}
          <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <View style={styles.switchRow}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={[styles.sectionTitle, { color: colors.text }]}>Shared Learning Memory</Text>
                <Text style={[styles.menuSub, { color: colors.textSecondary }]}>
                  Allow Molly and your AI Teachers to adapt explanations using your weak quiz topics & education level.
                </Text>
              </View>
              <Switch
                value={learningMemory.shareContextWithAI}
                onValueChange={(val) => updateLearningMemory({ shareContextWithAI: val })}
                trackColor={{ false: colors.surfaceMuted, true: colors.mintDark }}
                thumbColor="#FFFFFF"
              />
            </View>
            {learningMemory.weakTopics.length > 0 && (
              <View style={styles.weakBox}>
                <Text style={{ color: colors.textMuted, fontSize: 11.5, fontWeight: '700' }}>
                  Tracked weak topics: {learningMemory.weakTopics.join(', ')}
                </Text>
                <AnimatedPressable onPress={() => updateLearningMemory({ weakTopics: [] })}>
                  <Text style={{ color: colors.coral, fontSize: 12, fontWeight: '800', marginTop: 4 }}>
                    Clear tracked topics
                  </Text>
                </AnimatedPressable>
              </View>
            )}
          </View>

          {/* Settings Menu */}
          <View style={[styles.menuCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            {[
              {
                icon: 'cloud-outline' as const,
                title: 'Cloud Account & Sync',
                sub: 'Sign in or create a Supabase account',
                route: '/auth' as const,
              },
              {
                icon: 'wallet-outline' as const,
                title: 'Credit Wallet & Usage',
                sub: `${profile.credits} coins · Transparent usage log`,
                route: '/wallet' as const,
              },
              {
                icon: 'images-outline' as const,
                title: 'Generated Images',
                sub: 'View all saved diagrams & jump back to their lesson or chat',
                route: '/settings/generated-images' as const,
              },
              {
                icon: 'calendar-outline' as const,
                title: 'Study Timetable',
                sub: 'Weekly revision schedule & exam countdown',
                route: '/timetable' as const,
              },
              {
                icon: 'timer-outline' as const,
                title: 'Focus Study Timer',
                sub: 'Pomodoro 15m / 25m / 50m distraction-free exam sprints',
                route: '/tools/focus-timer' as const,
              },
              {
                icon: 'person-outline' as const,
                title: 'Account & Profile',
                sub: `${profile.displayName} · @${profile.username}`,
                route: '/settings/edit-profile' as const,
              },
              {
                icon: 'school-outline' as const,
                title: 'AI Teacher Personalization',
                sub: 'Character, voice, speed & 8 teaching personalities',
                route: '/tools/teacher-settings' as const,
              },
              {
                icon: 'sparkles-outline' as const,
                title: 'Replay Welcome Onboarding',
                sub: 'Revisit the personalized student setup flow',
                route: '/onboarding' as const,
              },
              {
                icon: 'compass-outline' as const,
                title: 'Replay Product Tour',
                sub: 'Guided spotlight walkthrough of Learnly features',
                onPress: () => replayTour(),
              },
              {
                icon: 'happy-outline' as const,
                title: 'Choose Your Molly',
                sub: `Active companion: ${companion.name} (${companion.subtitle})`,
                route: '/settings/choose-molly' as const,
              },
              {
                icon: 'notifications-outline' as const,
                title: 'Notification Preferences',
                sub: 'Study reminders, exam alerts & achievements',
                route: '/settings/notifications' as const,
              },
              {
                icon: 'grid-outline' as const,
                title: 'Android Home Screen Widgets',
                sub: 'Preview & add Study Plan, Streak, Exam & Molly widgets',
                route: '/widgets-gallery' as const,
              },
              {
                icon: 'bookmark-outline' as const,
                title: 'Saved Resources & Chats',
                sub: 'Search saved Molly chats, Live Boards & quiz history',
                route: '/saved-resources' as const,
              },
              {
                icon: 'shield-checkmark-outline' as const,
                title: 'Privacy Policy, Terms & AI Safety',
                sub: 'Data safety, community guidelines & AI notice',
                route: '/legal' as const,
              },
              ...(isAdminAccount(profile.email)
                ? [
                    {
                      icon: 'key-outline' as const,
                      title: 'Admin Control Panel',
                      sub: 'Manage weekly official quizzes, users & credits',
                      route: '/admin' as const,
                    },
                  ]
                : []),
            ].map((item, idx) => (
              <AnimatedPressable
                key={item.title}
                onPress={() => {
                  if ('onPress' in item && item.onPress) {
                    item.onPress();
                  } else if ('route' in item && item.route) {
                    router.push(item.route as never);
                  }
                }}
                style={[
                  styles.menuRow,
                  idx > 0 && { borderTopWidth: 1, borderTopColor: colors.borderSubtle },
                ]}
              >
                <Ionicons name={item.icon} size={22} color={colors.coral} />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.menuTitle, { color: colors.text }]}>{item.title}</Text>
                  <Text style={[styles.menuSub, { color: colors.textSecondary }]}>{item.sub}</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
              </AnimatedPressable>
            ))}
          </View>

          {/* About LearnyMol + Check for Updates */}
          <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <Image
                source={BrandAssets.logo}
                style={{ width: 46, height: 46 }}
                resizeMode="contain"
              />
              <View style={{ flex: 1 }}>
                <Text style={[styles.menuTitle, { color: colors.text }]}>About LearnyMol</Text>
                <Text style={[styles.menuSub, { color: colors.textSecondary }]}>
                  Version {getCurrentAppVersion()} · Test Credits: {profile.credits}
                </Text>
              </View>
            </View>
            <AnimatedPressable
              onPress={handleCheckUpdates}
              style={[styles.modePill, { backgroundColor: colors.surfaceMint, borderWidth: 1, borderColor: colors.mintDark }]}
            >
              <Text style={{ color: colors.mintDark, fontWeight: '800', fontSize: 13 }}>
                {checkingUpdate ? 'Checking for Updates...' : 'Check for App & Live Updates'}
              </Text>
            </AnimatedPressable>
          </View>

          {/* Store-Required In-App Account & Data Deletion */}
          <AnimatedPressable
            onPress={handleDeleteAccountData}
            style={[styles.aboutCard, { backgroundColor: colors.surface, borderColor: colors.coral }]}
          >
            <Ionicons name="trash-outline" size={20} color={colors.coral} />
            <View style={{ flex: 1 }}>
              <Text style={[styles.menuTitle, { color: colors.coral }]}>Delete Account & Local Data</Text>
              <Text style={[styles.menuSub, { color: colors.textSecondary }]}>
                Permanently erase saved study history, timetables & preferences on this device.
              </Text>
            </View>
          </AnimatedPressable>
        </ScrollView>
        <AppUpdateSheet manualResult={manualUpdate} onDismissManual={() => setManualUpdate(null)} />
      </SafeAreaView>
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { paddingHorizontal: 18, paddingBottom: 40, gap: 14 },
  card: { borderRadius: 20, borderWidth: 1, padding: 15, gap: 10 },
  sectionTitle: { fontSize: 15, fontWeight: '800' },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  weakBox: { paddingTop: 6 },
  modeRow: { flexDirection: 'row', gap: 8 },
  modePill: { flex: 1, paddingVertical: 10, borderRadius: 999, alignItems: 'center' },
  menuCard: { borderRadius: 20, borderWidth: 1, overflow: 'hidden' },
  menuRow: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 15 },
  menuTitle: { fontSize: 15, fontWeight: '800' },
  menuSub: { fontSize: 12, marginTop: 2 },
  aboutCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 20,
    borderWidth: 1,
    padding: 15,
  },
});
