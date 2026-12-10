export type ThemeMode = 'light' | 'dark' | 'system';

export interface ThemeColors {
  // Backgrounds
  background: string;
  backgroundSecondary: string;
  waveTint1: string;
  waveTint2: string;
  waveTint3: string;

  // Surfaces
  surface: string;
  surfaceElevated: string;
  surfaceMint: string;
  surfaceMintStrong: string;
  surfaceMuted: string;
  surfaceCoralSoft: string;
  surfacePurpleSoft: string;
  surfaceBlueSoft: string;
  surfaceAmberSoft: string;

  // Text
  text: string;
  textSecondary: string;
  textMuted: string;
  textInverse: string;

  // Brand & Accents
  coral: string;
  coralPressed: string;
  mint: string;
  mintDark: string;
  brandGreen: string;
  gold: string;
  purple: string;
  blue: string;
  danger: string;

  // Borders & Shadows
  border: string;
  borderSubtle: string;
  shadowColor: string;

  // Bottom Navigation
  navBackground: string;
  navBlob: string;
  navIconInactive: string;
  navIconActive: string;

  // Journey Sky & Road
  skyTop: string;
  skyBottom: string;
  hillBack: string;
  hillMid: string;
  hillFront: string;
  roadFill: string;
  roadBorder: string;
  roadCompleted: string;
  starMuted: string;
  starFilled: string;
}

export const LIGHT_COLORS: ThemeColors = {
  background: '#FFF9F5',
  backgroundSecondary: '#F8F2EE',
  waveTint1: '#FCEBE6',
  waveTint2: '#F6EFEA',
  waveTint3: '#FFF4EC',

  surface: '#FFFFFF',
  surfaceElevated: '#FFFFFF',
  surfaceMint: '#E5F1E6',
  surfaceMintStrong: '#D2E7D5',
  surfaceMuted: '#F4F0ED',
  surfaceCoralSoft: '#FFF0EC',
  surfacePurpleSoft: '#F3EEFF',
  surfaceBlueSoft: '#EAF4FF',
  surfaceAmberSoft: '#FFF6E5',

  text: '#25242B',
  textSecondary: '#5F5C66',
  textMuted: '#77747B',
  textInverse: '#FFFFFF',

  coral: '#F07867',
  coralPressed: '#E96355',
  mint: '#579A70',
  mintDark: '#3E7A55',
  brandGreen: '#579A70',
  gold: '#E5A93B',
  purple: '#7C6AE6',
  blue: '#4A89DC',
  danger: '#DC4C4C',

  border: '#EEE8E3',
  borderSubtle: 'rgba(37, 36, 43, 0.06)',
  shadowColor: '#25242B',

  navBackground: 'rgba(255, 255, 255, 0.96)',
  navBlob: '#FFF0EC',
  navIconInactive: '#77747B',
  navIconActive: '#E96355',

  skyTop: '#D4ECFA',
  skyBottom: '#F7FBFF',
  hillBack: '#A9D6B5',
  hillMid: '#7BB88D',
  hillFront: '#579A70',
  roadFill: '#FFF7EA',
  roadBorder: '#E7D6BC',
  roadCompleted: '#579A70',
  starMuted: '#DDD7D2',
  starFilled: '#F2B84B',
};

export const DARK_COLORS: ThemeColors = {
  background: '#13161A',
  backgroundSecondary: '#191D23',
  waveTint1: 'rgba(240, 120, 103, 0.08)',
  waveTint2: 'rgba(87, 154, 112, 0.10)',
  waveTint3: 'rgba(240, 120, 103, 0.05)',

  surface: '#1C2128',
  surfaceElevated: '#232A33',
  surfaceMint: '#1D3127',
  surfaceMintStrong: '#254233',
  surfaceMuted: '#222730',
  surfaceCoralSoft: 'rgba(240, 120, 103, 0.18)',
  surfacePurpleSoft: 'rgba(139, 120, 246, 0.18)',
  surfaceBlueSoft: 'rgba(74, 137, 220, 0.18)',
  surfaceAmberSoft: 'rgba(229, 169, 59, 0.16)',

  text: '#F7F5F2',
  textSecondary: '#C2BFC7',
  textMuted: '#8F8C96',
  textInverse: '#13161A',

  coral: '#F07867',
  coralPressed: '#E96355',
  mint: '#6BB887',
  mintDark: '#86CCA0',
  brandGreen: '#6BB887',
  gold: '#F2C15A',
  purple: '#9F91F5',
  blue: '#6EA8F0',
  danger: '#F27474',

  border: 'rgba(247, 245, 242, 0.10)',
  borderSubtle: 'rgba(247, 245, 242, 0.06)',
  shadowColor: '#000000',

  navBackground: 'rgba(28, 33, 40, 0.96)',
  navBlob: 'rgba(240, 120, 103, 0.22)',
  navIconInactive: '#8F8C96',
  navIconActive: '#F07867',

  skyTop: '#0E1926',
  skyBottom: '#182C42',
  hillBack: '#1D382B',
  hillMid: '#182F24',
  hillFront: '#13261D',
  roadFill: '#2A2520',
  roadBorder: '#433A32',
  roadCompleted: '#6BB887',
  starMuted: '#323945',
  starFilled: '#F2C15A',
};

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
} as const;

export const RADII = {
  sm: 10,
  md: 14,
  lg: 18,
  xl: 24,
  pill: 999,
} as const;

export const TYPOGRAPHY = {
  h1: { fontSize: 24, lineHeight: 30, fontWeight: '800' as const, letterSpacing: -0.3 },
  h2: { fontSize: 18, lineHeight: 24, fontWeight: '800' as const, letterSpacing: -0.2 },
  h3: { fontSize: 15, lineHeight: 20, fontWeight: '700' as const },
  body: { fontSize: 14, lineHeight: 20, fontWeight: '500' as const },
  caption: { fontSize: 12, lineHeight: 16, fontWeight: '600' as const },
  micro: { fontSize: 11, lineHeight: 14, fontWeight: '700' as const },
} as const;

export const ELEVATION = {
  card: {
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 2,
  },
  floating: {
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.1,
    shadowRadius: 18,
    elevation: 5,
  },
} as const;
