import { Platform } from 'react-native';

export const ONBOARDING_COLORS = {
  coral: '#F07867',
  deepCoral: '#E96355',
  ivory: '#FFF9F5',
  text: '#25242B',
  textSecondary: '#77747B',
  textMuted: '#9A969E',
  softSage: '#E5F1E6',
  sage: '#579A70',
  softCoral: '#FFF0EC',
  softNeutral: '#F4F0ED',
  border: '#EEE8E3',
  white: '#FFFFFF',
  error: '#DC2626',
  errorSoft: '#FEF2F2',
} as const;

export const ONBOARDING_DARK_COLORS = {
  coral: '#F07867',
  deepCoral: '#E96355',
  ivory: '#16171C',
  text: '#F5F2EE',
  textSecondary: '#A8A5B0',
  textMuted: '#7E7B87',
  softSage: '#213328',
  sage: '#6AB083',
  softCoral: '#372423',
  softNeutral: '#252730',
  border: '#30333D',
  white: '#20222A',
  error: '#F87171',
  errorSoft: '#3B1F22',
} as const;

export function getOnboardingPalette(isDark: boolean) {
  return isDark ? ONBOARDING_DARK_COLORS : ONBOARDING_COLORS;
}

export const ONBOARDING_SPACING = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

export const ONBOARDING_RADII = {
  sm: 10,
  md: 16,
  lg: 22,
  pill: 999,
} as const;

export const ONBOARDING_FONT = {
  display: {
    fontSize: 28,
    lineHeight: 34,
    fontWeight: '800' as const,
    letterSpacing: -0.5,
  },
  h1: {
    fontSize: 24,
    lineHeight: 30,
    fontWeight: '800' as const,
    letterSpacing: -0.4,
  },
  h2: {
    fontSize: 18,
    lineHeight: 24,
    fontWeight: '700' as const,
    letterSpacing: -0.2,
  },
  body: {
    fontSize: 15,
    lineHeight: 22,
    fontWeight: '400' as const,
  },
  bodyStrong: {
    fontSize: 15,
    lineHeight: 22,
    fontWeight: '600' as const,
  },
  caption: {
    fontSize: 12.5,
    lineHeight: 18,
    fontWeight: '500' as const,
  },
  eyebrow: {
    fontSize: 11,
    lineHeight: 14,
    fontWeight: '800' as const,
    letterSpacing: 0.8,
    textTransform: 'uppercase' as const,
  },
  mono: Platform.select({
    ios: 'Menlo',
    android: 'monospace',
    default: 'monospace',
  }),
};
