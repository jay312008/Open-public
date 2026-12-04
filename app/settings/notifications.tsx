import React, { useCallback, useEffect, useState } from 'react';
import { Platform, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { AppBackground } from '@/components/AppBackground';
import { BrandHeader } from '@/components/BrandHeader';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import { useTheme } from '@/theme/ThemeContext';
import { useApp } from '@/store/AppContext';
import {
  getNotificationPermissionStatus,
  getScheduledNotificationCount,
  requestNotificationPermissions,
  sendInstantNotification,
  syncScheduledNotifications,
} from '@/services/notifications/NotificationService';

export default function NotificationPrefsScreen() {
  const { colors } = useTheme();
  const {
    profile,
    notificationPrefs,
    updateNotificationPrefs,
    timetableSlots,
    learningMemory,
    journeyPlan,
    pushNotification,
  } = useApp();

  const [permStatus, setPermStatus] = useState<'granted' | 'denied' | 'undetermined'>('undetermined');
  const [scheduledCount, setScheduledCount] = useState<number>(0);
  const [testSent, setTestSent] = useState<boolean>(false);

  const refreshStatus = useCallback(async () => {
    const [status, count] = await Promise.all([
      getNotificationPermissionStatus(),
      getScheduledNotificationCount(),
    ]);
    setPermStatus(status);
    setScheduledCount(count);
  }, []);

  useEffect(() => {
    void refreshStatus();
  }, [refreshStatus, notificationPrefs, timetableSlots.length]);

  const handleEnableNotifications = async () => {
    const ok = await requestNotificationPermissions();
    if (ok) {
      await syncScheduledNotifications({
        prefs: notificationPrefs,
        timetableSlots,
        streakDays: profile.streakDays ?? 0,
        weakTopics: learningMemory?.weakTopics ?? [],
        examDate: journeyPlan?.examDate,
      });
    }
    await refreshStatus();
  };

  const handleSendTest = async () => {
    const ok = await requestNotificationPermissions();
    const sent = ok
      ? await sendInstantNotification({
          title: 'Molly is ready to study!',
          body: 'Your LearnyMol timetable, AI coach, and group notifications are working.',
          channel: 'study-timetable',
          route: '/timetable',
        })
      : false;
    pushNotification({
      title: 'Notifications Active',
      body: 'Timetable study reminders, streak alerts, AI tips, and feature updates are enabled.',
      category: 'app',
      route: '/timetable',
      sendOS: false,
    });
    setTestSent(sent || Platform.OS === 'web');
    await refreshStatus();
  };

  const items: {
    key: keyof typeof notificationPrefs;
    title: string;
    sub: string;
    icon: keyof typeof Ionicons.glyphMap;
  }[] = [
    {
      key: 'studyReminders',
      title: 'Timetable & Daily Study Reminders',
      sub: 'Alerts 10 min before every timetable session, evening streak saver & Molly AI weak-topic nudges',
      icon: 'calendar-outline',
    },
    {
      key: 'examAlerts',
      title: 'Exam Countdown Alerts',
      sub: 'Countdown alerts (7d, 3d, 1d) and weekly exam readiness check-ins',
      icon: 'alarm-outline',
    },
    {
      key: 'achievements',
      title: 'Achievements, Ranks & Streaks',
      sub: 'Quiz mastery milestones, new badges, and leaderboard rank-ups',
      icon: 'trophy-outline',
    },
    {
      key: 'communityUpdates',
      title: 'Study Groups & Community',
      sub: 'Group study check-ins, shared notes, and replies from classmates',
      icon: 'people-outline',
    },
    {
      key: 'appUpdates',
      title: 'New Features & Updates',
      sub: 'Announcements whenever new LearnyMol tools and upgrades launch',
      icon: 'sparkles-outline',
    },
  ];

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe} edges={['top']}>
        <BrandHeader showBack title="Notifications" />
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          {/* Device Permission & Active Schedule Status Card */}
          <View style={[styles.statusCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <View
                style={[
                  styles.iconBadge,
                  {
                    backgroundColor:
                      permStatus === 'granted' ? colors.surfaceMint : colors.surfaceCoralSoft,
                  },
                ]}
              >
                <Ionicons
                  name={permStatus === 'granted' ? 'notifications' : 'notifications-off-outline'}
                  size={20}
                  color={permStatus === 'granted' ? colors.mintDark : colors.coral}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.title, { color: colors.text }]}>
                  {Platform.OS === 'web'
                    ? 'In-App Notifications Active'
                    : permStatus === 'granted'
                      ? `${scheduledCount} Scheduled Reminders Active`
                      : 'Enable Device Notifications'}
                </Text>
                <Text style={[styles.sub, { color: colors.textSecondary }]}>
                  {Platform.OS === 'web'
                    ? 'Install the Android APK for push notifications synced to your timetable.'
                    : permStatus === 'granted'
                      ? `Synced with your ${timetableSlots.length} timetable sessions, streak & AI coach.`
                      : 'Allow alerts so Molly can remind you before each timetable study session.'}
                </Text>
              </View>
            </View>

            <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
              {Platform.OS !== 'web' && permStatus !== 'granted' && (
                <AnimatedPressable
                  onPress={handleEnableNotifications}
                  style={[styles.btn, { backgroundColor: colors.coral, flex: 1 }]}
                >
                  <Text style={styles.btnText}>Allow Notifications</Text>
                </AnimatedPressable>
              )}
              <AnimatedPressable
                onPress={handleSendTest}
                style={[
                  styles.btn,
                  {
                    backgroundColor: colors.surfaceMint,
                    borderWidth: 1,
                    borderColor: colors.mintDark,
                    flex: 1,
                  },
                ]}
              >
                <Text style={[styles.btnText, { color: colors.mintDark }]}>
                  {testSent ? 'Test Sent!' : 'Send Test Notification'}
                </Text>
              </AnimatedPressable>
            </View>
          </View>

          <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            {items.map((item, idx) => (
              <View
                key={item.key}
                style={[
                  styles.row,
                  idx > 0 && { borderTopWidth: 1, borderTopColor: colors.borderSubtle },
                ]}
              >
                <Ionicons name={item.icon} size={20} color={colors.coral} />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.title, { color: colors.text }]}>{item.title}</Text>
                  <Text style={[styles.sub, { color: colors.textSecondary }]}>{item.sub}</Text>
                </View>
                <Switch
                  value={notificationPrefs[item.key]}
                  onValueChange={(val) => updateNotificationPrefs({ [item.key]: val })}
                  trackColor={{ false: colors.surfaceMuted, true: colors.mintDark }}
                  thumbColor="#FFFFFF"
                />
              </View>
            ))}
          </View>
        </ScrollView>
      </SafeAreaView>
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { paddingHorizontal: 18, paddingBottom: 40, gap: 14 },
  statusCard: { borderRadius: 22, borderWidth: 1, padding: 16 },
  iconBadge: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  btn: { paddingVertical: 10, paddingHorizontal: 14, borderRadius: 999, alignItems: 'center' },
  btnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
  card: { borderRadius: 22, borderWidth: 1, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', padding: 16, gap: 12 },
  title: { fontSize: 14.5, fontWeight: '800' },
  sub: { fontSize: 12, marginTop: 2, lineHeight: 17 },
});
