import React, { useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/theme/ThemeContext';
import { ELEVATION, ElevationLevel, RADII, SPACING, TYPOGRAPHY } from '@/theme/tokens';

export type SurfaceCardVariant = 'default' | 'elevated' | 'muted' | 'mint' | 'coral' | 'glass';

export interface SurfaceCardProps {
  children: React.ReactNode;
  variant?: SurfaceCardVariant;
  elevation?: ElevationLevel;
  padding?: keyof typeof SPACING | number;
  radius?: keyof typeof RADII | number;
  bordered?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

export function SurfaceCard({
  children,
  variant = 'default',
  elevation = 'sm',
  padding = 'lg',
  radius = 'lg',
  bordered = true,
  style,
  testID,
}: SurfaceCardProps) {
  const { colors } = useTheme();

  const backgroundColor =
    variant === 'elevated'
      ? colors.surfaceElevated
      : variant === 'muted'
        ? colors.surfaceMuted
        : variant === 'mint'
          ? colors.surfaceMint
          : variant === 'coral'
            ? colors.surfaceCoralSoft
            : variant === 'glass'
              ? colors.navBackground
              : colors.surface;

  const resolvedPadding = typeof padding === 'number' ? padding : SPACING[padding];
  const resolvedRadius = typeof radius === 'number' ? radius : RADII[radius];

  const webGlassStyle =
    variant === 'glass' && Platform.OS === 'web'
      ? ({ backdropFilter: 'blur(16px)', WebkitBackdropFilter: 'blur(16px)' } as unknown as ViewStyle)
      : null;

  return (
    <View
      testID={testID}
      style={[
        {
          backgroundColor,
          padding: resolvedPadding,
          borderRadius: resolvedRadius,
          borderWidth: bordered ? 1 : 0,
          borderColor: bordered ? colors.border : 'transparent',
          shadowColor: colors.shadowColor,
        },
        ELEVATION[elevation],
        webGlassStyle,
        style,
      ]}
    >
      {children}
    </View>
  );
}

export type ActionButtonVariant = 'primary' | 'secondary' | 'ghost' | 'mint' | 'danger';
export type ActionButtonSize = 'sm' | 'md' | 'lg';

export interface ActionButtonProps {
  label: string;
  onPress?: () => void;
  variant?: ActionButtonVariant;
  size?: ActionButtonSize;
  icon?: keyof typeof Ionicons.glyphMap;
  iconRight?: keyof typeof Ionicons.glyphMap;
  disabled?: boolean;
  loading?: boolean;
  fullWidth?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
  testID?: string;
}

export function ActionButton({
  label,
  onPress,
  variant = 'primary',
  size = 'md',
  icon,
  iconRight,
  disabled = false,
  loading = false,
  fullWidth = false,
  style,
  accessibilityLabel,
  testID,
}: ActionButtonProps) {
  const { colors, isDark, reducedMotion } = useTheme();
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);

  const isDisabled = disabled || loading;

  const sizeConfig =
    size === 'sm'
      ? {
          paddingVertical: SPACING.xs + 2,
          paddingHorizontal: SPACING.md,
          textStyle: TYPOGRAPHY.caption,
          iconSize: 15,
        }
      : size === 'lg'
        ? {
            paddingVertical: SPACING.md,
            paddingHorizontal: SPACING.xl,
            textStyle: TYPOGRAPHY.title,
            iconSize: 19,
          }
        : {
            paddingVertical: SPACING.sm + 2,
            paddingHorizontal: SPACING.lg,
            textStyle: TYPOGRAPHY.bodyStrong,
            iconSize: 17,
          };

  const lightOnAccent = isDark ? colors.text : colors.textInverse;

  const getPalette = (pressed: boolean) => {
    const active = pressed || hovered;
    switch (variant) {
      case 'primary':
        return {
          bg: active ? colors.coralPressed : colors.coral,
          border: 'transparent',
          fg: lightOnAccent,
        };
      case 'secondary':
        return {
          bg: active ? colors.surfaceMuted : colors.surfaceElevated,
          border: colors.border,
          fg: colors.text,
        };
      case 'ghost':
        return {
          bg: active ? colors.surfaceMuted : 'transparent',
          border: 'transparent',
          fg: colors.textSecondary,
        };
      case 'mint':
        return {
          bg: active ? colors.navBlob : colors.surfaceMintStrong,
          border: colors.borderSubtle,
          fg: colors.mintDark,
        };
      case 'danger':
        return {
          bg: colors.danger,
          border: 'transparent',
          fg: lightOnAccent,
        };
    }
  };

  return (
    <Pressable
      testID={testID}
      disabled={isDisabled}
      onPress={onPress}
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      style={({ pressed }) => {
        const palette = getPalette(pressed);
        const webStyle =
          Platform.OS === 'web'
            ? ({
                cursor: isDisabled ? 'not-allowed' : 'pointer',
                transition: reducedMotion
                  ? 'none'
                  : 'background-color 150ms ease, transform 150ms ease, opacity 150ms ease',
                ...(focused
                  ? {
                      outlineStyle: 'solid',
                      outlineWidth: 2,
                      outlineColor: colors.coral,
                      outlineOffset: 2,
                    }
                  : { outlineStyle: 'none' }),
              } as unknown as ViewStyle)
            : null;

        return [
          styles.buttonBase,
          {
            backgroundColor: palette.bg,
            borderColor: palette.border,
            borderWidth: palette.border === 'transparent' ? 0 : 1,
            paddingVertical: sizeConfig.paddingVertical,
            paddingHorizontal: sizeConfig.paddingHorizontal,
            opacity: isDisabled ? 0.55 : pressed && !reducedMotion ? 0.92 : 1,
            width: fullWidth ? '100%' : undefined,
          },
          webStyle,
          style,
        ];
      }}
    >
      {({ pressed }) => {
        const { fg } = getPalette(pressed);
        return (
          <>
            {loading ? (
              <ActivityIndicator size="small" color={fg} />
            ) : icon ? (
              <Ionicons name={icon} size={sizeConfig.iconSize} color={fg} />
            ) : null}
            <Text style={[sizeConfig.textStyle, { color: fg }]} numberOfLines={1}>
              {label}
            </Text>
            {!loading && iconRight ? (
              <Ionicons name={iconRight} size={sizeConfig.iconSize} color={fg} />
            ) : null}
          </>
        );
      }}
    </Pressable>
  );
}

export type StatusBadgeTone = 'mint' | 'coral' | 'purple' | 'blue' | 'amber' | 'neutral';

export interface StatusBadgeProps {
  label: string;
  tone?: StatusBadgeTone;
  icon?: keyof typeof Ionicons.glyphMap;
  size?: 'sm' | 'md';
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

export function StatusBadge({
  label,
  tone = 'mint',
  icon,
  size = 'sm',
  style,
  testID,
}: StatusBadgeProps) {
  const { colors } = useTheme();

  const toneColors =
    tone === 'mint'
      ? { bg: colors.surfaceMint, fg: colors.mintDark }
      : tone === 'coral'
        ? { bg: colors.surfaceCoralSoft, fg: colors.coral }
        : tone === 'purple'
          ? { bg: colors.surfacePurpleSoft, fg: colors.purple }
          : tone === 'blue'
            ? { bg: colors.surfaceBlueSoft, fg: colors.blue }
            : tone === 'amber'
              ? { bg: colors.surfaceAmberSoft, fg: colors.gold }
              : { bg: colors.surfaceMuted, fg: colors.textSecondary };

  const isMd = size === 'md';

  return (
    <View
      testID={testID}
      style={[
        styles.badgeBase,
        {
          backgroundColor: toneColors.bg,
          paddingVertical: isMd ? SPACING.xs + 1 : SPACING.xs - 1,
          paddingHorizontal: isMd ? SPACING.md : SPACING.sm + 2,
        },
        style,
      ]}
    >
      {icon ? <Ionicons name={icon} size={isMd ? 14 : 12} color={toneColors.fg} /> : null}
      <Text
        style={[isMd ? TYPOGRAPHY.caption : TYPOGRAPHY.label, { color: toneColors.fg }]}
        numberOfLines={1}
      >
        {label}
      </Text>
    </View>
  );
}

export interface SectionHeaderProps {
  title: string;
  subtitle?: string;
  icon?: keyof typeof Ionicons.glyphMap;
  iconColor?: string;
  actionLabel?: string;
  onAction?: () => void;
  rightSlot?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}

export function SectionHeader({
  title,
  subtitle,
  icon,
  iconColor,
  actionLabel,
  onAction,
  rightSlot,
  style,
}: SectionHeaderProps) {
  const { colors } = useTheme();

  return (
    <View style={[styles.sectionRow, style]}>
      <View style={styles.sectionLeft}>
        {icon ? (
          <Ionicons name={icon} size={18} color={iconColor ?? colors.coral} />
        ) : null}
        <View style={styles.sectionTextWrap}>
          <Text style={[TYPOGRAPHY.h3, { color: colors.text }]} numberOfLines={1}>
            {title}
          </Text>
          {subtitle ? (
            <Text style={[TYPOGRAPHY.caption, { color: colors.textMuted }]} numberOfLines={1}>
              {subtitle}
            </Text>
          ) : null}
        </View>
      </View>

      {rightSlot ? (
        rightSlot
      ) : actionLabel && onAction ? (
        <Pressable
          onPress={onAction}
          accessibilityRole="button"
          accessibilityLabel={actionLabel}
          style={({ pressed }) => [
            styles.sectionAction,
            { opacity: pressed ? 0.72 : 1 },
            Platform.OS === 'web' ? ({ cursor: 'pointer' } as unknown as ViewStyle) : null,
          ]}
        >
          <Text style={[TYPOGRAPHY.caption, { color: colors.coral }]}>{actionLabel}</Text>
          <Ionicons name="chevron-forward" size={14} color={colors.coral} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  buttonBase: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
    borderRadius: RADII.md,
  },
  badgeBase: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: SPACING.xs,
    borderRadius: RADII.pill,
  },
  sectionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.md,
  },
  sectionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    flex: 1,
    minWidth: 0,
  },
  sectionTextWrap: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  sectionAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
});
