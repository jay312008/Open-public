/**
 * Learnly Native Android Widget Visual Design System
 * ------------------------------------------------------------
 * Cohesive Warm Ivory, Refined Coral, and Soft Sage design tokens
 * with full Light & Dark mode support, shared typography hierarchy,
 * spacing scale, and 4 responsive launcher size classes:
 *   - small    (~2x2)
 *   - medium   (~4x2)
 *   - large    (~4x3)
 *   - expanded (~4x4+)
 */

export type WidgetThemeMode = 'light' | 'dark';
export type WidgetSizeClass = 'small' | 'medium' | 'large' | 'expanded';

export interface WidgetPalette {
  mode: WidgetThemeMode;
  bg: `#${string}`;
  surface: `#${string}`;
  surfaceNeutral: `#${string}`;
  surfaceCoral: `#${string}`;
  surfaceSage: `#${string}`;
  coral: `#${string}`;
  deepCoral: `#${string}`;
  sage: `#${string}`;
  amberWarm: `#${string}`;
  text: `#${string}`;
  textSecondary: `#${string}`;
  textMuted: `#${string}`;
  onAccent: `#${string}`;
  border: `#${string}`;
  track: `#${string}`;
}

export const LIGHT_WIDGET_PALETTE: WidgetPalette = {
  mode: 'light',
  bg: '#FFF9F5',
  surface: '#FFFFFF',
  surfaceNeutral: '#F4F0ED',
  surfaceCoral: '#FFF0EC',
  surfaceSage: '#E5F1E6',
  coral: '#F07867',
  deepCoral: '#E96355',
  sage: '#579A70',
  amberWarm: '#E5994B',
  text: '#25242B',
  textSecondary: '#77747B',
  textMuted: '#9A969E',
  onAccent: '#FFFFFF',
  border: '#EEE8E3',
  track: '#EBE4DE',
};

export const DARK_WIDGET_PALETTE: WidgetPalette = {
  mode: 'dark',
  bg: '#191A1F',
  surface: '#22242B',
  surfaceNeutral: '#2B2E37',
  surfaceCoral: '#372423',
  surfaceSage: '#213328',
  coral: '#F07867',
  deepCoral: '#E96355',
  sage: '#6AB083',
  amberWarm: '#ECA65C',
  text: '#F5F2EE',
  textSecondary: '#A8A5B0',
  textMuted: '#7E7B87',
  onAccent: '#FFFFFF',
  border: '#30333D',
  track: '#333642',
};

export function getWidgetPalette(mode: WidgetThemeMode = 'light'): WidgetPalette {
  return mode === 'dark' ? DARK_WIDGET_PALETTE : LIGHT_WIDGET_PALETTE;
}

/** Backwards-compatible flat export for existing app screens referencing WIDGET_COLORS */
export const WIDGET_COLORS = {
  bgCream: LIGHT_WIDGET_PALETTE.bg,
  bgWarm: LIGHT_WIDGET_PALETTE.bg,
  bgMint: LIGHT_WIDGET_PALETTE.surfaceSage,
  bgPurple: LIGHT_WIDGET_PALETTE.surfaceNeutral,
  bgSky: LIGHT_WIDGET_PALETTE.surfaceNeutral,
  surface: LIGHT_WIDGET_PALETTE.surface,
  surfaceMuted: LIGHT_WIDGET_PALETTE.surfaceNeutral,
  border: LIGHT_WIDGET_PALETTE.border,
  text: LIGHT_WIDGET_PALETTE.text,
  textSecondary: LIGHT_WIDGET_PALETTE.textSecondary,
  textMuted: LIGHT_WIDGET_PALETTE.textMuted,
  coral: LIGHT_WIDGET_PALETTE.coral,
  coralSoft: LIGHT_WIDGET_PALETTE.surfaceCoral,
  deepCoral: LIGHT_WIDGET_PALETTE.deepCoral,
  mint: LIGHT_WIDGET_PALETTE.sage,
  mintSoft: LIGHT_WIDGET_PALETTE.surfaceSage,
  sage: LIGHT_WIDGET_PALETTE.sage,
  sageSoft: LIGHT_WIDGET_PALETTE.surfaceSage,
  amber: LIGHT_WIDGET_PALETTE.amberWarm,
  amberSoft: LIGHT_WIDGET_PALETTE.surfaceCoral,
  purple: LIGHT_WIDGET_PALETTE.deepCoral,
  purpleSoft: LIGHT_WIDGET_PALETTE.surfaceCoral,
  blue: LIGHT_WIDGET_PALETTE.sage,
  blueSoft: LIGHT_WIDGET_PALETTE.surfaceSage,
} as const;

export const WIDGET_SPACING = {
  cardPadSmall: 12,
  cardPadMedium: 14,
  cardPadLarge: 16,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
} as const;

export const WIDGET_RADII = {
  card: 22,
  row: 12,
  badge: 8,
  pill: 999,
} as const;

export const WIDGET_TYPE = {
  eyebrow: 10,
  caption: 10.5,
  body: 12,
  bodyStrong: 12.5,
  subhead: 14,
  title: 15.5,
  statMedium: 22,
  statLarge: 28,
  statSmallHero: 24,
} as const;

/** Static established Molly illustration assets (used sparingly in Learn with Molly only). */
export const MOLLY_WIDGET_POSES = {
  happy: require('../../assets/images/companions/molly_happy.png'),
  studying: require('../../assets/images/logo-mascot-transparent.png'),
  celebrating: require('../../assets/images/companions/molly_celebrate.png'),
  thinking: require('../../assets/images/companions/molly_thinking.png'),
  encouraging: require('../../assets/images/companions/molly_encourage.png'),
} as const;

/** Subtle subject accent chips aligned with the warm academic palette (no neon colors). */
export function getSubjectAccent(
  subjectName: string,
  mode: WidgetThemeMode = 'light'
): { code: string; fg: `#${string}`; bg: `#${string}` } {
  const n = String(subjectName || '').toLowerCase();
  const dark = mode === 'dark';
  if (n.includes('math') || n.includes('calc') || n.includes('alg') || n.includes('mech')) {
    return {
      code: 'MTH',
      fg: dark ? '#F5A296' : '#C94E3E',
      bg: dark ? '#3A2524' : '#FDECE8',
    };
  }
  if (n.includes('chem') || n.includes('bio') || n.includes('human')) {
    return {
      code: n.includes('bio') ? 'BIO' : 'CHM',
      fg: dark ? '#82C79A' : '#3E7E57',
      bg: dark ? '#213529' : '#E5F1E6',
    };
  }
  if (n.includes('phys') || n.includes('comp') || n.includes('ict') || n.includes('data')) {
    return {
      code: n.includes('phys') ? 'PHY' : 'CSC',
      fg: dark ? '#92B8D8' : '#3B6588',
      bg: dark ? '#22303D' : '#E9F0F6',
    };
  }
  if (n.includes('econ') || n.includes('acct') || n.includes('comm')) {
    return {
      code: n.includes('acct') ? 'ACC' : 'ECN',
      fg: dark ? '#E7B97E' : '#946224',
      bg: dark ? '#362D21' : '#F8EFE2',
    };
  }
  const raw = String(subjectName || '').replace(/[^a-zA-Z]/g, '').slice(0, 3).toUpperCase() || 'STD';
  return {
    code: raw,
    fg: dark ? '#D4D0DA' : '#535059',
    bg: dark ? '#2E313B' : '#EFEBE7',
  };
}

/**
 * Clamp Android widget dimensions (protects against initial 0x0 launcher passes)
 * and classify into Small (~2x2), Medium (~4x2), Large (~4x3), or Expanded (~4x4+).
 */
export function resolveWidgetDimensions(
  width?: number,
  height?: number,
  fallbackW = 320,
  fallbackH = 165
): { w: number; h: number; sizeClass: WidgetSizeClass } {
  const w = width && width > 48 ? Math.round(width) : fallbackW;
  const h = height && height > 48 ? Math.round(height) : fallbackH;

  let sizeClass: WidgetSizeClass;
  if (w < 205 || h < 126) {
    sizeClass = 'small';
  } else if (h >= 295 && w >= 230) {
    sizeClass = 'expanded';
  } else if (h >= 205 && w >= 220) {
    sizeClass = 'large';
  } else {
    sizeClass = 'medium';
  }

  return { w, h, sizeClass };
}
