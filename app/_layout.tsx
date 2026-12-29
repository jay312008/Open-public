import React, { Suspense, useEffect, useRef } from 'react';
import { AppState, Platform, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Stack, usePathname, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as Notifications from 'expo-notifications';
import * as SplashScreen from 'expo-splash-screen';
import { ThemeProvider, useTheme } from '@/theme/ThemeContext';
import { AppProvider, useApp } from '@/store/AppContext';
import { AppErrorBoundary } from '@/components/AppErrorBoundary';
import { RouteTransitionSkeleton } from '@/components/SkeletonLoader';
import { FloatingCalculator } from '@/components/FloatingCalculator';
import { AppUpdateSheet } from '@/components/AppUpdateSheet';
import { RemoteAnnouncementModal } from '@/components/RemoteAnnouncementModal';
import { scheduleDailyFreeCoinsReminder } from '@/services/notifications/NotificationService';
import { AnimatedSplashScreen } from '@/components/AnimatedSplashScreen';
import { TourProvider } from '@/tour/TourContext';
import { CommunityCloudSync } from '@/components/CommunityCloudSync';
import { ProductTourOverlay } from '@/tour/ProductTourOverlay';
import { initNotifications, requestNotificationPermissions } from '@/services/notifications/NotificationService';
import { updateDailyActivity } from '@/services/challenge/OfficialChallengeService';

if (Platform.OS !== 'web') {
  void SplashScreen.preventAutoHideAsync().catch(() => {});
}

if (Platform.OS === 'android') {
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { registerWidgetTaskHandler } = require('react-native-android-widget');
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { widgetTaskHandler } = require('@/widgets/widget-task-handler');
    registerWidgetTaskHandler(widgetTaskHandler);
  } catch {
    // Non-fatal in Expo Go / environments without native widget bridge
  }
}

function RootNavigator() {
  const { isDark, colors } = useTheme();
  const { hydrated, awardActivityXp, applyPurchase, pushNotification } = useApp();
  const router = useRouter();
  const pathname = usePathname();
  const pathnameRef = useRef(pathname);
  const visitedLessonsRef = useRef<Set<string>>(new Set());
  pathnameRef.current = pathname;

  useEffect(() => {
    if (Platform.OS === 'web') return;
    void initNotifications().then(() => requestNotificationPermissions());
    const sub = Notifications.addNotificationResponseReceivedListener((response) => {
      const route = response.notification.request.content.data?.route;
      if (typeof route === 'string' && route.startsWith('/')) {
        router.push(route as never);
      }
    });
    return () => sub.remove();
  }, [router]);

  // Track unique topics read per day (2 topics/day -> +80 XP milestone)
  useEffect(() => {
    if (!hydrated || !pathname?.startsWith('/lesson/')) return;
    if (visitedLessonsRef.current.has(pathname)) return;
    visitedLessonsRef.current.add(pathname);
    void updateDailyActivity((cur) => ({ ...cur, topicsReadToday: cur.topicsReadToday + 1 })).then(
      ({ newlyAwardedXp, milestoneLabels }) => {
        if (newlyAwardedXp > 0) {
          awardActivityXp(newlyAwardedXp, milestoneLabels[0] || 'Read 2 Topics Today');
          pushNotification({
            title: `Daily Reading Milestone (+${newlyAwardedXp} XP)!`,
            body: milestoneLabels.join(' · '),
            category: 'achievement',
            route: '/leaderboard',
          });
        }
      }
    );
  }, [hydrated, pathname, awardActivityXp, pushNotification]);

  // Activity-based XP heartbeat: +2 XP per active foreground minute + 10m Molly + 60m (+50 XP & +2 Coins)
  useEffect(() => {
    if (!hydrated) return;
    void scheduleDailyFreeCoinsReminder();
    const interval = setInterval(() => {
      if (AppState.currentState !== 'active') return;
      const p = pathnameRef.current || '';
      const isMollyScreen = p.includes('ask-molly') || p.includes('live-teacher');
      void updateDailyActivity((cur) => ({
        ...cur,
        activeMinutes: cur.activeMinutes + 1,
        mollyMinutes: cur.mollyMinutes + (isMollyScreen ? 1 : 0),
      })).then(({ newlyAwardedXp, newlyAwardedCoins, milestoneLabels }) => {
        if (newlyAwardedXp > 0) {
          awardActivityXp(newlyAwardedXp, milestoneLabels[0] || 'Active study time');
        }
        if (newlyAwardedCoins > 0) {
          applyPurchase(newlyAwardedCoins, '1-Hour Daily Study Bonus (+2 Coins)');
        }
        if (milestoneLabels.length > 0) {
          pushNotification({
            title: `Daily Study Milestone (+${newlyAwardedXp} XP${newlyAwardedCoins > 0 ? ` & +${newlyAwardedCoins} Coins` : ''})!`,
            body: milestoneLabels.join(' · '),
            category: 'achievement',
            route: '/leaderboard',
          });
        }
      });
    }, 60_000);
    return () => clearInterval(interval);
  }, [hydrated, awardActivityXp, applyPurchase, pushNotification]);

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <Suspense fallback={<RouteTransitionSkeleton />}>
        <Stack
          screenOptions={{
            headerShown: false,
            animation: Platform.OS === 'web' ? 'none' : 'fade',
            animationDuration: 120,
            contentStyle: { backgroundColor: colors.background },
          }}
        >
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="onboarding" />
        <Stack.Screen name="auth" />
        <Stack.Screen name="teachers/index" />
        <Stack.Screen name="teachers/create" />
        <Stack.Screen name="teachers/[id]" />
        <Stack.Screen name="lesson/[id]" />
        <Stack.Screen name="leaderboard" />
        <Stack.Screen name="notifications" />
        <Stack.Screen name="saved-resources" />
        <Stack.Screen name="tools/ask-molly" />
        <Stack.Screen name="tools/live-teacher" />
        <Stack.Screen name="tools/teacher-settings" />
        <Stack.Screen name="tools/focus-timer" />
        <Stack.Screen name="tools/exam-predictor" />
        <Stack.Screen name="tools/quiz-generator" />
        <Stack.Screen name="tools/book-analyzer" />
        <Stack.Screen name="tools/image-analyzer" />
        <Stack.Screen name="tools/subject-generator" />
        <Stack.Screen name="settings/index" />
        <Stack.Screen name="settings/choose-molly" />
        <Stack.Screen name="settings/notifications" />
        <Stack.Screen name="settings/edit-profile" />
        <Stack.Screen name="profile/[username]" />
        <Stack.Screen name="community/group/[id]" />
        <Stack.Screen name="groups/index" />
          <Stack.Screen name="timetable" />
          <Stack.Screen name="wallet" />
          <Stack.Screen name="legal" />
          <Stack.Screen name="admin" />
          <Stack.Screen name="widgets-gallery" />
          <Stack.Screen name="brainplay/index" />
          <Stack.Screen name="brainplay/[gameId]" />
          <Stack.Screen name="learnstream" />
          <Stack.Screen name="academy/index" />
          <Stack.Screen name="referral" />
          <Stack.Screen name="moments" />
          <Stack.Screen name="subscription-success" />
        </Stack>
      </Suspense>
      <FloatingCalculator />
      <AppUpdateSheet />
      <RemoteAnnouncementModal />
      <ProductTourOverlay />
      <CommunityCloudSync />
      <AnimatedSplashScreen ready={hydrated} />
    </View>
  );
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: '#FFF5F8' }}>
      <SafeAreaProvider>
        <ThemeProvider>
          <AppErrorBoundary>
            <AppProvider>
              <TourProvider>
                <RootNavigator />
              </TourProvider>
            </AppProvider>
          </AppErrorBoundary>
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
