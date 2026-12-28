import React, { useState } from 'react';
import { StyleProp, StyleSheet, Text, TextInput, View, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/theme/ThemeContext';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import { AnimatedCounterText, PulseStatusDot } from '@/components/motion/MotionPrimitives';

/** 7. EmptyStateCard — Consistent empty state with icon, title, subtitle & optional CTA */
export function EmptyStateCard({
  icon,
  title,
  subtitle,
  actionLabel,
  onAction,
  style,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  subtitle: string;
  actionLabel?: string;
  onAction?: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useTheme();
  return (
    <View
      style={[
        styles.emptyCard,
        { backgroundColor: colors.surface, borderColor: colors.border },
        style,
      ]}
    >
      <View style={[styles.emptyIconWrap, { backgroundColor: colors.surfaceMuted }]}>
        <Ionicons name={icon} size={26} color={colors.mintDark} />
      </View>
      <Text style={{ color: colors.text, fontSize: 15, fontWeight: '900', textAlign: 'center' }}>
        {title}
      </Text>
      <Text style={{ color: colors.textSecondary, fontSize: 12.5, textAlign: 'center', lineHeight: 18 }}>
        {subtitle}
      </Text>
      {actionLabel && onAction ? (
        <AnimatedPressable
          onPress={onAction}
          style={[styles.ctaPill, { backgroundColor: colors.coral }]}
        >
          <Text style={{ color: '#FFFFFF', fontSize: 13, fontWeight: '800' }}>{actionLabel}</Text>
        </AnimatedPressable>
      ) : null}
    </View>
  );
}

/** 8. InlineBanner — Semantic inline info / warning / success / error notice */
export function InlineBanner({
  tone = 'info',
  title,
  message,
  icon,
  style,
}: {
  tone?: 'info' | 'warning' | 'success' | 'error';
  title?: string;
  message: string;
  icon?: keyof typeof Ionicons.glyphMap;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useTheme();
  const palette = {
    info: { bg: colors.surfaceBlueSoft, fg: colors.blue, defaultIcon: 'information-circle-outline' as const },
    warning: { bg: colors.surfaceAmberSoft, fg: colors.gold, defaultIcon: 'warning-outline' as const },
    success: { bg: colors.surfaceMint, fg: colors.mintDark, defaultIcon: 'checkmark-circle-outline' as const },
    error: { bg: colors.surfaceCoralSoft, fg: colors.coral, defaultIcon: 'alert-circle-outline' as const },
  }[tone];

  return (
    <View style={[styles.banner, { backgroundColor: palette.bg, borderColor: palette.fg }, style]}>
      <Ionicons name={icon || palette.defaultIcon} size={18} color={palette.fg} />
      <View style={{ flex: 1, gap: 2 }}>
        {title ? (
          <Text style={{ color: palette.fg, fontSize: 13, fontWeight: '900' }}>{title}</Text>
        ) : null}
        <Text style={{ color: colors.textSecondary, fontSize: 12, lineHeight: 17 }}>{message}</Text>
      </View>
    </View>
  );
}

/** 9. MetricTile — Compact dashboard stat tile with optional animated numeric counter */
export function MetricTile({
  label,
  value,
  numericValue,
  sublabel,
  accentColor,
  style,
}: {
  label: string;
  value?: string;
  numericValue?: number;
  sublabel?: string;
  accentColor?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useTheme();
  return (
    <View style={[styles.metricTile, { backgroundColor: colors.surfaceMuted }, style]}>
      <Text style={{ color: colors.textSecondary, fontSize: 11, fontWeight: '700' }}>{label}</Text>
      {numericValue !== undefined ? (
        <AnimatedCounterText
          value={numericValue}
          style={{ color: accentColor || colors.text, fontSize: 17, fontWeight: '900' }}
        />
      ) : (
        <Text style={{ color: accentColor || colors.text, fontSize: 17, fontWeight: '900' }}>
          {value}
        </Text>
      )}
      {sublabel ? (
        <Text style={{ color: colors.textMuted, fontSize: 11, fontWeight: '600' }} numberOfLines={1}>
          {sublabel}
        </Text>
      ) : null}
    </View>
  );
}

/** 10. StepIndicator — Numbered step progress indicator for multi-step workflows */
export function StepIndicator({
  steps,
  currentIndex,
}: {
  steps: string[];
  currentIndex: number;
}) {
  const { colors } = useTheme();
  return (
    <View style={styles.stepRow}>
      {steps.map((label, idx) => {
        const done = idx < currentIndex;
        const active = idx === currentIndex;
        return (
          <View key={label} style={styles.stepItem}>
            <View
              style={[
                styles.stepDot,
                {
                  backgroundColor: done
                    ? colors.mintDark
                    : active
                      ? colors.coral
                      : colors.surfaceMuted,
                },
              ]}
            >
              {done ? (
                <Ionicons name="checkmark" size={12} color="#FFFFFF" />
              ) : (
                <Text style={{ color: active ? '#FFFFFF' : colors.textSecondary, fontSize: 11, fontWeight: '900' }}>
                  {idx + 1}
                </Text>
              )}
            </View>
            <Text
              numberOfLines={1}
              style={{
                color: active ? colors.text : colors.textSecondary,
                fontSize: 11,
                fontWeight: active ? '800' : '600',
              }}
            >
              {label}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

/** 11. SectionDividerLabel — Crisp uppercase section header with subtle hairline */
export function SectionDividerLabel({ label }: { label: string }) {
  const { colors } = useTheme();
  return (
    <View style={styles.sectionDivider}>
      <Text style={{ color: colors.textMuted, fontSize: 11, fontWeight: '800', letterSpacing: 0.7 }}>
        {label.toUpperCase()}
      </Text>
      <View style={{ flex: 1, height: 1, backgroundColor: colors.border }} />
    </View>
  );
}

/** 12. ReadingProgressTrack — Thin top reading progress bar for long lessons/notes */
export function ReadingProgressTrack({ progressPct }: { progressPct: number }) {
  const { colors } = useTheme();
  const clamped = Math.max(0, Math.min(100, progressPct));
  return (
    <View style={{ height: 3, width: '100%', backgroundColor: colors.surfaceMuted }}>
      <View style={{ height: '100%', width: `${clamped}%`, backgroundColor: colors.coral }} />
    </View>
  );
}

/** 13. ExpandableAccordion — Clean disclosure card with chevron toggle */
export function ExpandableAccordion({
  title,
  subtitle,
  children,
  defaultOpen = false,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  defaultOpen?: boolean;
}) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(defaultOpen);
  return (
    <View style={[styles.accordion, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <AnimatedPressable onPress={() => setOpen((v) => !v)} style={styles.accordionHeader}>
        <View style={{ flex: 1 }}>
          <Text style={{ color: colors.text, fontSize: 14, fontWeight: '800' }}>{title}</Text>
          {subtitle ? (
            <Text style={{ color: colors.textSecondary, fontSize: 12, marginTop: 2 }}>{subtitle}</Text>
          ) : null}
        </View>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={18} color={colors.textSecondary} />
      </AnimatedPressable>
      {open ? <View style={styles.accordionBody}>{children}</View> : null}
    </View>
  );
}

/** 14. ToastBanner — Compact transient feedback bar */
export function ToastBanner({ message, visible }: { message: string; visible: boolean }) {
  const { colors } = useTheme();
  if (!visible) return null;
  return (
    <View style={[styles.toast, { backgroundColor: colors.text }]}>
      <Ionicons name="checkmark-circle" size={16} color={colors.mint} />
      <Text style={{ color: colors.textInverse, fontSize: 12.5, fontWeight: '800' }}>{message}</Text>
    </View>
  );
}

/** 15. SwipeSheetGrabber — Standardized bottom-sheet handle pill */
export function SwipeSheetGrabber() {
  const { colors } = useTheme();
  return <View style={[styles.grabber, { backgroundColor: colors.border }]} />;
}

/** 16. QuickActionChip — Thumb-friendly action chip with icon */
export function QuickActionChip({
  icon,
  label,
  active = false,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  active?: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <AnimatedPressable
      onPress={onPress}
      style={[
        styles.chip,
        {
          backgroundColor: active ? colors.coral : colors.surfaceMuted,
          borderColor: active ? colors.coral : colors.border,
        },
      ]}
    >
      <Ionicons name={icon} size={14} color={active ? '#FFFFFF' : colors.textSecondary} />
      <Text style={{ color: active ? '#FFFFFF' : colors.text, fontSize: 12.5, fontWeight: '800' }}>
        {label}
      </Text>
    </AnimatedPressable>
  );
}

/** 17. StatusPillBadge — Semantic status pill (LIVE, SYNCED, GROUP VIP, OVERDUE) */
export function StatusPillBadge({
  label,
  tone = 'mint',
}: {
  label: string;
  tone?: 'mint' | 'coral' | 'purple' | 'amber';
}) {
  const { colors } = useTheme();
  const map = {
    mint: { bg: colors.surfaceMint, fg: colors.mintDark },
    coral: { bg: colors.surfaceCoralSoft, fg: colors.coral },
    purple: { bg: colors.surfacePurpleSoft, fg: colors.purple },
    amber: { bg: colors.surfaceAmberSoft, fg: colors.gold },
  }[tone];
  return (
    <View style={[styles.statusPill, { backgroundColor: map.bg }]}>
      <Text style={{ color: map.fg, fontSize: 10.5, fontWeight: '900' }}>{label}</Text>
    </View>
  );
}

/** 18. AvatarBadge — Initials avatar with optional live PulseStatusDot */
export function AvatarBadge({
  name,
  online = false,
  size = 38,
}: {
  name: string;
  online?: boolean;
  size?: number;
}) {
  const { colors } = useTheme();
  const initials = (name || 'U')
    .split(' ')
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
  return (
    <View style={{ width: size, height: size, position: 'relative' }}>
      <View
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: colors.surfacePurpleSoft,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Text style={{ color: colors.purple, fontSize: Math.round(size * 0.36), fontWeight: '900' }}>
          {initials}
        </Text>
      </View>
      {online ? (
        <View style={{ position: 'absolute', right: 0, bottom: 0 }}>
          <PulseStatusDot color={colors.brandGreen} size={9} />
        </View>
      ) : null}
    </View>
  );
}

/** 19. SearchBarField — Clean rounded search input with clear button */
export function SearchBarField({
  value,
  onChangeText,
  placeholder = 'Search...',
}: {
  value: string;
  onChangeText: (v: string) => void;
  placeholder?: string;
}) {
  const { colors } = useTheme();
  return (
    <View style={[styles.searchBox, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <Ionicons name="search-outline" size={16} color={colors.textMuted} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.textMuted}
        style={{ flex: 1, color: colors.text, fontSize: 13.5 }}
      />
      {value.length > 0 ? (
        <AnimatedPressable onPress={() => onChangeText('')}>
          <Ionicons name="close-circle" size={17} color={colors.textMuted} />
        </AnimatedPressable>
      ) : null}
    </View>
  );
}

/** 20. StickyFooterBar — Consistent bottom thumb-zone action bar */
export function StickyFooterBar({ children }: { children: React.ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.footerBar, { backgroundColor: colors.surface, borderTopColor: colors.border }]}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  emptyCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 24,
    alignItems: 'center',
    gap: 8,
  },
  emptyIconWrap: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  ctaPill: {
    marginTop: 6,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 999,
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
  },
  metricTile: {
    flex: 1,
    borderRadius: 12,
    padding: 12,
    gap: 3,
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  stepItem: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
  },
  stepDot: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionDivider: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginVertical: 4,
  },
  accordion: {
    borderRadius: 14,
    borderWidth: 1,
    overflow: 'hidden',
  },
  accordionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 14,
    gap: 10,
  },
  accordionBody: {
    paddingHorizontal: 14,
    paddingBottom: 14,
  },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 999,
    alignSelf: 'center',
  },
  grabber: {
    width: 40,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 10,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
  },
  statusPill: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 12,
    borderWidth: 1,
  },
  footerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderTopWidth: 1,
  },
});
