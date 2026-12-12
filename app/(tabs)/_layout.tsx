import React, { Suspense, useCallback } from 'react';
import { Tabs, usePathname, useRouter } from 'expo-router';
import { BlobTabBar, emitTabRetap } from '@/components/BlobTabBar';
import { DesktopShell } from '@/components/desktop/DesktopShell';
import type { DesktopTabName } from '@/components/desktop/DesktopSidebar';
import { RouteTransitionSkeleton } from '@/components/SkeletonLoader';
import { useResponsiveLayout } from '@/hooks/useResponsiveLayout';
import { useTheme } from '@/theme/ThemeContext';

const TAB_ROUTES: Record<
  DesktopTabName,
  '/(tabs)' | '/(tabs)/subjects' | '/(tabs)/journey' | '/(tabs)/community' | '/(tabs)/profile'
> = {
  index: '/(tabs)',
  subjects: '/(tabs)/subjects',
  journey: '/(tabs)/journey',
  community: '/(tabs)/community',
  profile: '/(tabs)/profile',
};

function resolveActiveTab(pathname: string): DesktopTabName {
  const basePath = pathname.split(/[?#]/)[0] ?? '';
  const clean = basePath.replace(/^\/\(tabs\)/, '').replace(/\/+$/, '') || '/';
  if (clean === '/subjects' || clean.startsWith('/subjects/')) return 'subjects';
  if (clean === '/journey' || clean.startsWith('/journey/')) return 'journey';
  if (clean === '/community' || clean.startsWith('/community/')) return 'community';
  if (clean === '/profile' || clean.startsWith('/profile/')) return 'profile';
  return 'index';
}

export default function TabsLayout() {
  const { colors } = useTheme();
  const { isDesktop } = useResponsiveLayout();
  const pathname = usePathname();
  const router = useRouter();

  const activeTab = resolveActiveTab(pathname);

  const handleSelectTab = useCallback(
    (tab: DesktopTabName) => {
      if (tab === activeTab) {
        emitTabRetap(tab);
        return;
      }
      router.navigate(TAB_ROUTES[tab]);
    },
    [activeTab, router]
  );

  const tabsElement = (
    <Tabs
      tabBar={isDesktop ? () => null : (props) => <BlobTabBar {...props} />}
      screenOptions={{
        headerShown: false,
        lazy: false,
        animation: 'fade',
        sceneStyle: { backgroundColor: isDesktop ? 'transparent' : colors.background },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Home' }} />
      <Tabs.Screen name="subjects" options={{ title: 'Subjects' }} />
      <Tabs.Screen name="journey" options={{ title: 'Journey' }} />
      <Tabs.Screen name="community" options={{ title: 'Community' }} />
      <Tabs.Screen name="profile" options={{ title: 'Profile' }} />
    </Tabs>
  );

  if (isDesktop) {
    return (
      <Suspense fallback={<RouteTransitionSkeleton />}>
        <DesktopShell activeTab={activeTab} onSelectTab={handleSelectTab}>
          {tabsElement}
        </DesktopShell>
      </Suspense>
    );
  }

  return <Suspense fallback={<RouteTransitionSkeleton />}>{tabsElement}</Suspense>;
}
