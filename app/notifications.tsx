import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { AppBackground } from '@/components/AppBackground';
import { BrandHeader } from '@/components/BrandHeader';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import { useTheme } from '@/theme/ThemeContext';
import { useApp } from '@/store/AppContext';
import type { NotificationItem } from '@/types/models';

function getCategoryMeta(cat: NotificationItem['category']): {
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
  defaultRoute: string;
} {
  switch (cat) {
    case 'study':
      return { icon: 'calendar', color: '#F16B51', defaultRoute: '/timetable' };
    case 'exam':
      return { icon: 'alarm', color: '#D97706', defaultRoute: '/tools/exam-predictor' };
    case 'achievement':
      return { icon: 'trophy', color: '#16A34A', defaultRoute: '/leaderboard' };
    case 'community':
      return { icon: 'people', color: '#7C3AED', defaultRoute: '/groups' };
    case 'app':
    default:
      return { icon: 'sparkles', color: '#0284C7', defaultRoute: '/tools/live-teacher' };
  }
}

export default function NotificationsInboxScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const { notifications, markAllNotificationsRead } = useApp();

  return (
    <AppBackground>
      <SafeAreaView style={styles.safe} edges={['top']}>
        <BrandHeader showBack title="Notifications" />
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          <View style={styles.topActions}>
            <AnimatedPressable
              onPress={() => router.push('/settings/notifications' as never)}
              style={[styles.chip, { backgroundColor: colors.surface, borderColor: colors.border }]}
            >
              <Ionicons name="settings-outline" size={14} color={colors.text} />
              <Text style={{ color: colors.text, fontWeight: '700', fontSize: 12.5 }}>Alert Settings</Text>
            </AnimatedPressable>
            <AnimatedPressable onPress={markAllNotificationsRead}>
              <Text style={{ color: colors.coral, fontWeight: '800', fontSize: 13 }}>Mark all read</Text>
            </AnimatedPressable>
          </View>

          {notifications.length === 0 ? (
            <View style={[styles.emptyCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Ionicons name="notifications-outline" size={34} color={colors.textMuted} />
              <Text style={[styles.title, { color: colors.text }]}>You&apos;re all caught up!</Text>
              <Text style={[styles.body, { color: colors.textSecondary, textAlign: 'center' }]}>
                Timetable reminders, Molly AI study tips, achievements, and new feature alerts will appear here.
              </Text>
            </View>
          ) : (
            notifications.map((n) => {
              const meta = getCategoryMeta(n.category);
              const targetRoute = n.route || meta.defaultRoute;
              return (
                <AnimatedPressable
                  key={n.id}
                  onPress={() => {
                    markAllNotificationsRead();
                    router.push(targetRoute as never);
                  }}
                  style={[
                    styles.card,
                    {
                      backgroundColor: colors.surface,
                      borderColor: n.read ? colors.border : meta.color,
                    },
                  ]}
                >
                  <View style={[styles.iconWrap, { backgroundColor: `${meta.color}18` }]}>
                    <Ionicons name={meta.icon} size={20} color={meta.color} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <Text style={[styles.title, { color: colors.text, flex: 1 }]}>{n.title}</Text>
                      {!n.read && <View style={[styles.dot, { backgroundColor: meta.color }]} />}
                    </View>
                    <Text style={[styles.body, { color: colors.textSecondary }]}>{n.body}</Text>
                    <Text style={[styles.time, { color: colors.textMuted }]}>{n.createdAt}</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={16} color={colors.textMuted} style={{ alignSelf: 'center' }} />
                </AnimatedPressable>
              );
            })
          )}
        </ScrollView>
      </SafeAreaView>
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { paddingHorizontal: 18, paddingBottom: 40, gap: 10 },
  topActions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
  },
  emptyCard: { padding: 28, borderRadius: 20, borderWidth: 1, alignItems: 'center', gap: 8 },
  card: { flexDirection: 'row', gap: 12, padding: 14, borderRadius: 18, borderWidth: 1 },
  iconWrap: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 8, height: 8, borderRadius: 4 },
  title: { fontSize: 14.5, fontWeight: '800' },
  body: { fontSize: 13, marginTop: 2, lineHeight: 18 },
  time: { fontSize: 11, marginTop: 4 },
});
