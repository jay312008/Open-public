import React from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { BrandAssets } from '@/constants/assets';
import { useTheme } from '@/theme/ThemeContext';
import { useApp } from '@/store/AppContext';
import { AnimatedPressable } from './AnimatedPressable';
import { StudentAvatar } from './StudentAvatar';
import { useResponsiveLayout } from '@/hooks/useResponsiveLayout';

export interface BrandHeaderProps {
  showAvatar?: boolean;
  showSettings?: boolean;
  showBack?: boolean;
  title?: string;
  maxWidth?: number;
}

export function BrandHeader({
  showAvatar = true,
  showSettings = false,
  showBack = false,
  title,
  maxWidth,
}: BrandHeaderProps) {
  const { colors, isDark } = useTheme();
  const { profile, notifications } = useApp();
  const { isDesktop } = useResponsiveLayout();
  const router = useRouter();
  const unreadCount = notifications.filter((n) => !n.read).length;
  const hideDesktopBrand = isDesktop && !showBack;

  const glassBtnStyle = {
    backgroundColor: isDark ? 'rgba(32, 46, 40, 0.78)' : 'rgba(255, 255, 255, 0.86)',
    borderColor: isDark ? 'rgba(255, 255, 255, 0.18)' : 'rgba(255, 255, 255, 0.96)',
    borderWidth: 1.5,
    shadowColor: isDark ? '#000000' : '#251D3A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: isDark ? 0.35 : 0.11,
    shadowRadius: 10,
    elevation: 4,
  };

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(tabs)');
    }
  };

  return (
    <View
      style={[
        styles.container,
        isDesktop && styles.desktopContainer,
        isDesktop && maxWidth ? { maxWidth, alignSelf: 'center', width: '100%' } : null,
      ]}
    >
      <View style={styles.leftRow}>
        {showBack ? (
          <AnimatedPressable
            onPress={handleBack}
            style={[styles.iconBtn, glassBtnStyle]}
            accessibilityLabel="Go back"
          >
            <Ionicons name="chevron-back" size={20} color={colors.text} />
          </AnimatedPressable>
        ) : showAvatar && !hideDesktopBrand ? (
          <AnimatedPressable
            onPress={() => router.push('/(tabs)/profile')}
            style={[
              styles.avatarCircle,
              { backgroundColor: profile.avatarBg, borderColor: colors.surface },
            ]}
            accessibilityLabel="Open Profile"
          >
            <StudentAvatar avatarId={profile.avatarEmoji} bgColor={profile.avatarBg} size={36} />
          </AnimatedPressable>
        ) : null}

        {title ? (
          <Text style={[styles.titleText, { color: colors.text }]} numberOfLines={1}>
            {title}
          </Text>
        ) : !hideDesktopBrand ? (
          <View style={styles.brandRow}>
            <Image
              source={BrandAssets.logo}
              style={styles.logoImg}
              resizeMode="contain"
            />
            <Text style={[styles.wordmark, { color: colors.text }]}>
              learny<Text style={{ color: colors.brandGreen }}>mol.</Text>
            </Text>
          </View>
        ) : null}
      </View>

      <View style={styles.rightRow}>
        {!showBack && (
          <AnimatedPressable
            onPress={() => router.push('/notifications')}
            style={[styles.iconBtn, glassBtnStyle]}
            accessibilityLabel="Notifications"
          >
            <Ionicons name="notifications-outline" size={20} color={colors.text} />
            {unreadCount > 0 && <View style={[styles.badgeDot, { backgroundColor: colors.coral }]} />}
          </AnimatedPressable>
        )}

        {showSettings && (
          <AnimatedPressable
            onPress={() => router.push('/settings')}
            style={[styles.iconBtn, glassBtnStyle]}
            accessibilityLabel="Settings"
          >
            <Ionicons name="settings-outline" size={20} color={colors.text} />
          </AnimatedPressable>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 10,
  },
  desktopContainer: {
    paddingHorizontal: 24,
    paddingVertical: 12,
  },
  leftRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  rightRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  avatarCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarEmoji: {
    fontSize: 20,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  logoImg: {
    width: 28,
    height: 28,
  },
  wordmark: {
    fontSize: 21,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  titleText: {
    fontSize: 19,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  badgeDot: {
    position: 'absolute',
    top: 7,
    right: 8,
    width: 8,
    height: 8,
    borderRadius: 4,
  },
});
