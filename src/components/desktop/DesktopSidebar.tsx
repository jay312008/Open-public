import React, { useMemo, useState } from 'react';
import {
  Image,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { BrandAssets } from '@/constants/assets';
import { useTheme } from '@/theme/ThemeContext';
import { ELEVATION, RADII, SPACING, TYPOGRAPHY } from '@/theme/tokens';
import { useApp } from '@/store/AppContext';
import { StudentAvatar } from '@/components/StudentAvatar';
import { TourTarget } from '@/tour/TourTarget';
import { emitTabRetap } from '@/components/BlobTabBar';

export type DesktopTabName = 'index' | 'subjects' | 'journey' | 'community' | 'profile';

export interface DesktopSidebarProps {
  activeTab: DesktopTabName;
  onSelectTab: (tab: DesktopTabName) => void;
  onOpenSearch: () => void;
}

interface SidebarNavItem {
  id: string;
  label: string;
  testID: string;
  icon: keyof typeof Ionicons.glyphMap;
  activeIcon: keyof typeof Ionicons.glyphMap;
  tab?: DesktopTabName;
  route?: '/tools/live-teacher';
  tourTargetId?: React.ComponentProps<typeof TourTarget>['id'];
}

const NAV_ITEMS: SidebarNavItem[] = [
  {
    id: 'home',
    label: 'Home',
    testID: 'desktop-nav-home',
    icon: 'home-outline',
    activeIcon: 'home',
    tab: 'index',
  },
  {
    id: 'subjects',
    label: 'Subjects',
    testID: 'desktop-nav-subjects',
    icon: 'book-outline',
    activeIcon: 'book',
    tab: 'subjects',
    tourTargetId: 'tab_subjects',
  },
  {
    id: 'journey',
    label: 'Learning Journey',
    testID: 'desktop-nav-journey',
    icon: 'map-outline',
    activeIcon: 'map',
    tab: 'journey',
  },
  {
    id: 'live-teacher',
    label: 'Live Teacher',
    testID: 'desktop-nav-live-teacher',
    icon: 'mic-outline',
    activeIcon: 'mic',
    route: '/tools/live-teacher',
  },
  {
    id: 'community',
    label: 'Community',
    testID: 'desktop-nav-community',
    icon: 'people-outline',
    activeIcon: 'people',
    tab: 'community',
  },
  {
    id: 'profile',
    label: 'Profile',
    testID: 'desktop-nav-profile',
    icon: 'person-outline',
    activeIcon: 'person',
    tab: 'profile',
  },
];

function getShortcutHint(): string {
  if (Platform.OS === 'web' && typeof navigator !== 'undefined') {
    const platform = navigator.platform || navigator.userAgent || '';
    return /Mac|iPhone|iPad/i.test(platform) ? '⌘K' : 'Ctrl+K';
  }
  return '⌘K';
}

export function DesktopSidebar({ activeTab, onSelectTab, onOpenSearch }: DesktopSidebarProps) {
  const { colors, isDark, reducedMotion, setMode } = useTheme();
  const { profile } = useApp();
  const router = useRouter();

  const [hoveredKey, setHoveredKey] = useState<string | null>(null);
  const [focusedKey, setFocusedKey] = useState<string | null>(null);

  const shortcutHint = useMemo(() => getShortcutHint(), []);

  const webGlassStyle =
    Platform.OS === 'web'
      ? ({
          backdropFilter: 'blur(18px)',
          WebkitBackdropFilter: 'blur(18px)',
        } as unknown as ViewStyle)
      : null;

  const getWebInteractiveStyle = (key: string): ViewStyle | null => {
    if (Platform.OS !== 'web') return null;
    const isFocused = focusedKey === key;
    return {
      cursor: 'pointer',
      transition: reducedMotion
        ? 'none'
        : 'background-color 150ms ease, border-color 150ms ease, transform 150ms ease',
      ...(isFocused
        ? {
            outlineStyle: 'solid',
            outlineWidth: 2,
            outlineColor: colors.coral,
            outlineOffset: 2,
          }
        : { outlineStyle: 'none' }),
    } as unknown as ViewStyle;
  };

  const handleNavPress = (item: SidebarNavItem) => {
    if (item.route) {
      router.push(item.route);
      return;
    }
    if (!item.tab) return;
    if (item.tab === activeTab) {
      emitTabRetap(item.tab);
      return;
    }
    onSelectTab(item.tab);
  };

  return (
    <View
      testID="desktop-sidebar"
      accessibilityRole="none"
      style={[
        styles.rail,
        ELEVATION.md,
        {
          backgroundColor: colors.navBackground,
          borderColor: colors.border,
          shadowColor: colors.shadowColor,
        },
        webGlassStyle,
      ]}
    >
      {/* Top Section: Brand + Quick Search + Nav */}
      <View style={styles.topSection}>
        {/* Brand Header */}
        <Pressable
          onPress={() => {
            if (activeTab === 'index') {
              emitTabRetap('index');
            } else {
              onSelectTab('index');
            }
          }}
          onFocus={() => setFocusedKey('brand')}
          onBlur={() => setFocusedKey(null)}
          accessibilityRole="button"
          accessibilityLabel="Learnly Home"
          style={[styles.brandBtn, getWebInteractiveStyle('brand')]}
        >
          <Image source={BrandAssets.logo} style={styles.brandLogo} resizeMode="contain" />
          <Text style={[TYPOGRAPHY.h2, { color: colors.text }]}>Learnly</Text>
        </Pressable>

        {/* Cmd+K Quick Search Trigger */}
        <Pressable
          testID="desktop-search-trigger"
          onPress={onOpenSearch}
          onHoverIn={() => setHoveredKey('search')}
          onHoverOut={() => setHoveredKey(null)}
          onFocus={() => setFocusedKey('search')}
          onBlur={() => setFocusedKey(null)}
          accessibilityRole="button"
          accessibilityLabel="Open quick search"
          style={[
            styles.searchTrigger,
            {
              backgroundColor: hoveredKey === 'search' ? colors.surface : colors.surfaceMuted,
              borderColor: hoveredKey === 'search' ? colors.border : colors.borderSubtle,
            },
            getWebInteractiveStyle('search'),
          ]}
        >
          <View style={styles.searchLeft}>
            <Ionicons name="search-outline" size={16} color={colors.textMuted} />
            <Text style={[TYPOGRAPHY.body, { color: colors.textMuted }]} numberOfLines={1}>
              Search...
            </Text>
          </View>
          <View
            style={[
              styles.shortcutBadge,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
              },
            ]}
          >
            <Text style={[TYPOGRAPHY.label, { color: colors.textSecondary }]}>{shortcutHint}</Text>
          </View>
        </Pressable>

        {/* Navigation Rail Items */}
        <ScrollView
          style={styles.navScroll}
          contentContainerStyle={styles.navList}
          showsVerticalScrollIndicator={false}
        >
          {NAV_ITEMS.map((item) => {
            const isActive = item.tab !== undefined && item.tab === activeTab;
            const isHovered = hoveredKey === item.id;
            const rowButton = (
              <Pressable
                key={item.id}
                testID={item.testID}
                onPress={() => handleNavPress(item)}
                onHoverIn={() => setHoveredKey(item.id)}
                onHoverOut={() => setHoveredKey(null)}
                onFocus={() => setFocusedKey(item.id)}
                onBlur={() => setFocusedKey(null)}
                accessibilityRole="button"
                accessibilityLabel={item.label}
                accessibilityState={{ selected: isActive }}
                style={[
                  styles.navItem,
                  {
                    backgroundColor: isActive
                      ? colors.navBlob
                      : isHovered
                        ? colors.surfaceMuted
                        : 'transparent',
                  },
                  getWebInteractiveStyle(item.id),
                ]}
              >
                <Ionicons
                  name={isActive ? item.activeIcon : item.icon}
                  size={19}
                  color={isActive ? colors.navIconActive : colors.navIconInactive}
                />
                <Text
                  style={[
                    styles.navLabel,
                    {
                      color: isActive ? colors.navIconActive : colors.navIconInactive,
                      fontWeight: isActive ? '700' : '500',
                    },
                  ]}
                  numberOfLines={1}
                >
                  {item.label}
                </Text>
              </Pressable>
            );

            if (item.tourTargetId) {
              return (
                <TourTarget key={item.id} id={item.tourTargetId}>
                  {rowButton}
                </TourTarget>
              );
            }
            return rowButton;
          })}
        </ScrollView>
      </View>

      {/* Bottom Section: Light/Dark Switch + Profile Chip */}
      <View style={styles.bottomSection}>
        <View
          style={[
            styles.themeSwitchTrack,
            {
              backgroundColor: colors.surfaceMuted,
              borderColor: colors.borderSubtle,
            },
          ]}
        >
          <Pressable
            testID="desktop-theme-light"
            onPress={() => setMode('light')}
            onFocus={() => setFocusedKey('theme-light')}
            onBlur={() => setFocusedKey(null)}
            accessibilityRole="button"
            accessibilityLabel="Light mode"
            accessibilityState={{ selected: !isDark }}
            style={[
              styles.themeSegment,
              !isDark && [
                styles.themeSegmentActive,
                ELEVATION.sm,
                {
                  backgroundColor: colors.surface,
                  shadowColor: colors.shadowColor,
                },
              ],
              getWebInteractiveStyle('theme-light'),
            ]}
          >
            <Ionicons
              name={!isDark ? 'sunny' : 'sunny-outline'}
              size={17}
              color={!isDark ? colors.text : colors.textMuted}
            />
          </Pressable>

          <Pressable
            testID="desktop-theme-dark"
            onPress={() => setMode('dark')}
            onFocus={() => setFocusedKey('theme-dark')}
            onBlur={() => setFocusedKey(null)}
            accessibilityRole="button"
            accessibilityLabel="Dark mode"
            accessibilityState={{ selected: isDark }}
            style={[
              styles.themeSegment,
              isDark && [
                styles.themeSegmentActive,
                ELEVATION.sm,
                {
                  backgroundColor: colors.surface,
                  shadowColor: colors.shadowColor,
                },
              ],
              getWebInteractiveStyle('theme-dark'),
            ]}
          >
            <Ionicons
              name={isDark ? 'moon' : 'moon-outline'}
              size={17}
              color={isDark ? colors.text : colors.textMuted}
            />
          </Pressable>
        </View>

        <View style={[styles.divider, { backgroundColor: colors.borderSubtle }]} />

        <Pressable
          testID="desktop-profile-chip"
          onPress={() => onSelectTab('profile')}
          onHoverIn={() => setHoveredKey('profile-chip')}
          onHoverOut={() => setHoveredKey(null)}
          onFocus={() => setFocusedKey('profile-chip')}
          onBlur={() => setFocusedKey(null)}
          accessibilityRole="button"
          accessibilityLabel={`Open profile for ${profile.displayName}`}
          style={[
            styles.profileChip,
            {
              backgroundColor:
                hoveredKey === 'profile-chip' ? colors.surfaceMuted : 'transparent',
            },
            getWebInteractiveStyle('profile-chip'),
          ]}
        >
          <StudentAvatar
            avatarId={profile.avatarEmoji}
            bgColor={profile.avatarBg}
            size={36}
          />
          <View style={styles.profileMeta}>
            <Text style={[TYPOGRAPHY.bodyStrong, { color: colors.text }]} numberOfLines={1}>
              {profile.displayName}
            </Text>
            <Text style={[TYPOGRAPHY.label, { color: colors.textMuted }]} numberOfLines={1}>
              {`Level ${profile.level} · ${profile.levelTitle}`}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  rail: {
    width: 240,
    flexShrink: 0,
    marginVertical: SPACING.lg,
    marginLeft: SPACING.lg,
    borderRadius: RADII.lg + 2,
    borderWidth: 1,
    padding: SPACING.lg,
    justifyContent: 'space-between',
  },
  topSection: {
    flex: 1,
    minHeight: 0,
  },
  brandBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm + 2,
    paddingHorizontal: SPACING.xs,
    paddingVertical: SPACING.xs,
    borderRadius: RADII.sm,
    marginBottom: SPACING.md,
  },
  brandLogo: {
    width: 28,
    height: 28,
  },
  searchTrigger: {
    height: 40,
    borderRadius: RADII.sm + 2,
    borderWidth: 1,
    paddingHorizontal: SPACING.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
    marginBottom: SPACING.md,
  },
  searchLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    flex: 1,
    minWidth: 0,
  },
  shortcutBadge: {
    borderRadius: 6,
    borderWidth: 1,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  navScroll: {
    flex: 1,
    minHeight: 0,
  },
  navList: {
    gap: SPACING.xs,
    paddingVertical: 2,
  },
  navItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    borderRadius: RADII.md - 2,
    paddingVertical: 11,
    paddingHorizontal: SPACING.md,
  },
  navLabel: {
    fontSize: 14.5,
    lineHeight: 20,
    flex: 1,
  },
  bottomSection: {
    paddingTop: SPACING.md,
  },
  themeSwitchTrack: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: RADII.md - 2,
    borderWidth: 1,
    padding: 3,
    gap: 3,
  },
  themeSegment: {
    flex: 1,
    height: 34,
    borderRadius: RADII.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  themeSegmentActive: {
    // Active elevation + surface color applied dynamically
  },
  divider: {
    height: 1,
    marginVertical: SPACING.md,
  },
  profileChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm + 2,
    paddingVertical: SPACING.xs + 2,
    paddingHorizontal: SPACING.xs + 2,
    borderRadius: RADII.md - 2,
  },
  profileMeta: {
    flex: 1,
    minWidth: 0,
    gap: 1,
  },
});
