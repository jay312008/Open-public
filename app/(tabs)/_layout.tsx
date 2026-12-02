import React, { Suspense } from 'react';
import { Tabs } from 'expo-router';
import { BlobTabBar } from '@/components/BlobTabBar';
import { RouteTransitionSkeleton } from '@/components/SkeletonLoader';
import { useTheme } from '@/theme/ThemeContext';

export default function TabsLayout() {
  const { colors } = useTheme();
  return (
    <Suspense fallback={<RouteTransitionSkeleton />}>
      <Tabs
        tabBar={(props) => <BlobTabBar {...props} />}
        screenOptions={{
          headerShown: false,
          lazy: false,
          animation: 'fade',
          sceneStyle: { backgroundColor: colors.background },
        }}
      >
        <Tabs.Screen name="index" options={{ title: 'Home' }} />
        <Tabs.Screen name="subjects" options={{ title: 'Subjects' }} />
        <Tabs.Screen name="journey" options={{ title: 'Journey' }} />
        <Tabs.Screen name="community" options={{ title: 'Community' }} />
        <Tabs.Screen name="profile" options={{ title: 'Profile' }} />
      </Tabs>
    </Suspense>
  );
}
