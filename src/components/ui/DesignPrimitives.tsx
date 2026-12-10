import React from 'react';
import { StyleProp, Text, View, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/theme/ThemeContext';
import { ELEVATION, RADII, SPACING, TYPOGRAPHY } from '@/theme/tokens';
import { AnimatedPressable } from '@/components/AnimatedPressable';

/**
 * Astryx-aligned reusable React Native UI primitives for Learnly.
 * All styling flows through semantic theme tokens (zero hardcoded hex colors).
 */

export function SurfaceCard({
  children,
  tone = 'default',
  padding = SPACING.lg,
  style,
}: {
  children: React.ReactNode;
  tone?: 'default' | 'muted' | 'coral' | 'sage';
  padding?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useTheme();
  const bg =
    tone === 'muted'
      ? colors.surfaceMuted
      : tone === 'coral'
        ? colors.surfaceCoralSoft
        : tone === 'sage'
          ? colors.surfaceMint
          : colors.surface;

  return (
    <View
      style={[
        {
          backgroundColor: bg,
          borderRadius: RADII.lg,
          borderWidth: 1,
          borderColor: colors.border,
          padding,
          shadowColor: colors.shadowColor,
          ...ELEVATION.card,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function ActionButton({
  label,
  icon,
  variant = 'primary',
  isDisabled = false,
  onPress,
  style,
}: {
  label: string;
  icon?: keyof typeof Ionicons.glyphMap;
  variant?: 'primary' | 'secondary' | 'subtle' | 'danger';
  isDisabled?: boolean;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useTheme();
  const bg =
    variant === 'primary'
      ? colors.coral
      : variant === 'secondary'
        ? colors.mint
        : variant === 'danger'
          ? colors.danger
          : colors.surfaceMuted;
  const fg = variant === 'subtle' ? colors.text : colors.textInverse;

  return (
    <AnimatedPressable
      onPress={isDisabled ? undefined : onPress}
      style={[
        {
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: SPACING.sm,
          paddingHorizontal: SPACING.lg,
          paddingVertical: SPACING.md,
          borderRadius: RADII.md,
          backgroundColor: bg,
          opacity: isDisabled ? 0.5 : 1,
        },
        style,
      ]}
    >
      {icon ? <Ionicons name={icon} size={16} color={fg} /> : null}
      <Text style={[TYPOGRAPHY.h3, { color: fg, fontSize: 13.5 }]}>{label}</Text>
    </AnimatedPressable>
  );
}

export function StatusBadge({
  label,
  icon,
  tone = 'neutral',
}: {
  label: string;
  icon?: keyof typeof Ionicons.glyphMap;
  tone?: 'neutral' | 'sage' | 'coral' | 'warning';
}) {
  const { colors } = useTheme();
  const bg =
    tone === 'sage'
      ? colors.surfaceMint
      : tone === 'coral'
        ? colors.surfaceCoralSoft
        : tone === 'warning'
          ? colors.surfaceAmberSoft
          : colors.surfaceMuted;
  const fg =
    tone === 'sage'
      ? colors.mintDark
      : tone === 'coral'
        ? colors.coralPressed
        : tone === 'warning'
          ? colors.gold
          : colors.textSecondary;

  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        paddingHorizontal: 9,
        paddingVertical: 4,
        borderRadius: RADII.pill,
        backgroundColor: bg,
      }}
    >
      {icon ? <Ionicons name={icon} size={12} color={fg} /> : null}
      <Text style={[TYPOGRAPHY.micro, { color: fg }]}>{label}</Text>
    </View>
  );
}

export function SectionHeader({
  title,
  subtitle,
  actionLabel,
  onAction,
}: {
  title: string;
  subtitle?: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: SPACING.sm }}>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={[TYPOGRAPHY.h2, { color: colors.text }]}>{title}</Text>
        {subtitle ? <Text style={[TYPOGRAPHY.caption, { color: colors.textMuted }]}>{subtitle}</Text> : null}
      </View>
      {actionLabel && onAction ? (
        <AnimatedPressable onPress={onAction}>
          <Text style={[TYPOGRAPHY.caption, { color: colors.coral, fontWeight: '800' }]}>{actionLabel}</Text>
        </AnimatedPressable>
      ) : null}
    </View>
  );
}
