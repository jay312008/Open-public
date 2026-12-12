import React, { useEffect, useState } from 'react';
import { LayoutChangeEvent, Platform, StyleSheet, Text, View } from 'react-native';
import type { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/theme/ThemeContext';
import { AnimatedPressable } from './AnimatedPressable';
import { TourTarget } from '@/tour/TourTarget';

const TAB_CONFIG: Record<
  string,
  { label: string; icon: keyof typeof Ionicons.glyphMap; activeIcon: keyof typeof Ionicons.glyphMap }
> = {
  index: { label: 'Home', icon: 'home-outline', activeIcon: 'home' },
  subjects: { label: 'Subjects', icon: 'book-outline', activeIcon: 'book' },
  journey: { label: 'Journey', icon: 'git-network-outline', activeIcon: 'git-network' },
  community: { label: 'Community', icon: 'people-outline', activeIcon: 'people' },
  profile: { label: 'Profile', icon: 'person-outline', activeIcon: 'person' },
};

type TabRetapListener = () => void;
const tabRetapListeners = new Map<string, Set<TabRetapListener>>();

export function subscribeTabRetap(tabName: string, listener: TabRetapListener): () => void {
  if (!tabRetapListeners.has(tabName)) {
    tabRetapListeners.set(tabName, new Set());
  }
  tabRetapListeners.get(tabName)!.add(listener);
  return () => {
    tabRetapListeners.get(tabName)?.delete(listener);
  };
}

export function emitTabRetap(tabName: string): void {
  tabRetapListeners.get(tabName)?.forEach((fn) => {
    try {
      fn();
    } catch {}
  });
}

type BottomTabBarProps = Parameters<NonNullable<React.ComponentProps<typeof Tabs>['tabBar']>>[0];

export function BlobTabBar({ state, navigateToTab }: BottomTabBarProps) {
  const { colors, reducedMotion } = useTheme();
  const insets = useSafeAreaInsets();
  const [barWidth, setBarWidth] = useState(0);
  const initializedRef = React.useRef(false);

  const tabCount = Math.max(state.routes.length, 1);
  const tabWidth = barWidth > 0 ? barWidth / tabCount : 0;

  const blobX = useSharedValue(0);
  const blobScaleX = useSharedValue(1);
  const blobScaleY = useSharedValue(1);

  useEffect(() => {
    if (tabWidth <= 0) return;
    const targetX = state.index * tabWidth;
    if (reducedMotion || !initializedRef.current) {
      initializedRef.current = true;
      blobX.value = targetX;
      blobScaleX.value = 1;
      blobScaleY.value = 1;
      return;
    }
    // Smooth liquid jelly glide with stretch & rebound
    blobX.value = withSpring(targetX, { damping: 14, stiffness: 185, mass: 0.78 });
    blobScaleX.value = withSequence(
      withTiming(1.22, { duration: 110 }),
      withSpring(0.95, { damping: 12, stiffness: 210 }),
      withSpring(1, { damping: 14, stiffness: 200 })
    );
    blobScaleY.value = withSequence(
      withTiming(0.84, { duration: 110 }),
      withSpring(1.06, { damping: 12, stiffness: 210 }),
      withSpring(1, { damping: 14, stiffness: 200 })
    );
  }, [state.index, tabWidth, reducedMotion, blobX, blobScaleX, blobScaleY]);

  const blobStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: blobX.value },
      { scaleX: blobScaleX.value },
      { scaleY: blobScaleY.value },
    ],
  }));

  const onLayout = (e: LayoutChangeEvent) => {
    const nextWidth = e.nativeEvent.layout.width;
    if (nextWidth > 0 && Math.abs(nextWidth - barWidth) > 0.5) {
      setBarWidth(nextWidth);
    }
  };

  return (
    <View
      style={[
        styles.wrapper,
        {
          paddingBottom: Math.max(insets.bottom, 10),
        },
      ]}
    >
      <View
        onLayout={onLayout}
        style={[
          styles.bar,
          {
            backgroundColor: colors.navBackground,
            borderColor: colors.border,
            shadowColor: colors.shadowColor,
          },
        ]}
      >
        {Platform.OS === 'web' ? (
          <View
            pointerEvents="none"
            style={[
              styles.blobContainer,
              {
                width: `${100 / tabCount}%` as any,
                left: `${(state.index * 100) / tabCount}%` as any,
                paddingHorizontal: 5,
                // @ts-ignore web-only liquid jelly easing
                transition: reducedMotion ? 'none' : 'left 340ms cubic-bezier(0.34, 1.56, 0.64, 1), transform 340ms cubic-bezier(0.34, 1.56, 0.64, 1)',
              },
            ]}
          >
            <View style={[styles.blobShape, { backgroundColor: colors.navBlob }]} />
          </View>
        ) : (
          tabWidth > 0 && (
            <Animated.View
              pointerEvents="none"
              style={[
                styles.blobContainer,
                { width: Math.max(tabWidth - 10, 0), left: 5 },
                blobStyle,
              ]}
            >
              <View style={[styles.blobShape, { backgroundColor: colors.navBlob }]} />
            </Animated.View>
          )
        )}

        {state.routes.map((route, index) => {
          const isFocused = state.index === index;
          const cfg = TAB_CONFIG[route.name] ?? {
            label: route.name,
            icon: 'ellipse-outline' as const,
            activeIcon: 'ellipse' as const,
          };

          const onPress = () => {
            if (!isFocused) {
              navigateToTab(route.key);
            } else {
              emitTabRetap(route.name);
            }
          };

          const tabEl = (
            <AnimatedPressable
              key={route.key}
              haptic={false}
              scaleTo={0.92}
              onPress={onPress}
              style={styles.tabItem}
              accessibilityRole="button"
              accessibilityState={isFocused ? { selected: true } : {}}
              accessibilityLabel={cfg.label}
            >
              <View
                style={
                  Platform.OS === 'web'
                    ? {
                        // @ts-ignore web-only smooth icon lift
                        transition: 'transform 280ms cubic-bezier(0.34, 1.56, 0.64, 1)',
                        transform: [{ translateY: isFocused ? -2 : 0 }, { scale: isFocused ? 1.08 : 1 }],
                      }
                    : { transform: [{ translateY: isFocused ? -1.5 : 0 }] }
                }
              >
                <Ionicons
                  name={isFocused ? cfg.activeIcon : cfg.icon}
                  size={22}
                  color={isFocused ? colors.navIconActive : colors.navIconInactive}
                />
              </View>
              <Text
                style={[
                  styles.label,
                  {
                    color: isFocused ? colors.navIconActive : colors.navIconInactive,
                    fontWeight: isFocused ? '700' : '500',
                  },
                ]}
                numberOfLines={1}
              >
                {cfg.label}
              </Text>
            </AnimatedPressable>
          );

          return route.name === 'subjects' ? (
            <TourTarget key={route.key} id="tab_subjects" style={{ flex: 1 }}>
              {tabEl}
            </TourTarget>
          ) : (
            tabEl
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingTop: 6,
  },
  bar: {
    width: '100%',
    maxWidth: 480,
    flexDirection: 'row',
    alignItems: 'center',
    height: 66,
    borderRadius: 28,
    borderWidth: 1,
    position: 'relative',
    overflow: 'hidden',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.12,
    shadowRadius: 18,
    elevation: 10,
    ...(Platform.OS === 'web' ? ({ backdropFilter: 'blur(14px)' } as any) : null),
  },
  blobContainer: {
    position: 'absolute',
    top: 6,
    bottom: 6,
    left: 5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  blobShape: {
    width: '100%',
    height: '100%',
    borderRadius: 24,
    borderTopLeftRadius: 28,
    borderBottomRightRadius: 26,
  },
  tabItem: {
    flex: 1,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  label: {
    fontSize: 11,
  },
});
