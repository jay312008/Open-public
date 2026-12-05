/**
 * Shared LearnyMol Native Android Widget Design System
 * ------------------------------------------------------------
 * Consistent typography, color palette (wallpaper-safe cream & dark cards),
 * subject tags, and Molly character assets for all 6 native Android widgets.
 */

export const WIDGET_COLORS = {
  bgCream: '#FFF9F5',
  bgWarm: '#FFF6ED',
  bgMint: '#F0FDF4',
  bgPurple: '#F5F3FF',
  bgSky: '#F0F9FF',
  surface: '#FFFFFF',
  surfaceMuted: '#F1F5F9',
  border: '#E2E8F0',
  text: '#0F172A',
  textSecondary: '#475569',
  textMuted: '#64748B',
  coral: '#F16B51',
  coralSoft: '#FFE8E2',
  mint: '#16A34A',
  mintSoft: '#DCFCE7',
  amber: '#D97706',
  amberSoft: '#FEF3C7',
  purple: '#7C3AED',
  purpleSoft: '#EDE9FE',
  blue: '#0284C7',
  blueSoft: '#E0F2FE',
} as const;

export const MOLLY_WIDGET_POSES = {
  happy: require('../../assets/images/companions/molly_happy.png'),
  studying: require('../../assets/images/logo-mascot-transparent.png'),
  celebrating: require('../../assets/images/companions/molly_celebrate.png'),
  thinking: require('../../assets/images/companions/molly_thinking.png'),
  encouraging: require('../../assets/images/companions/molly_encourage.png'),
} as const;

export const WIDGET_BACKGROUNDS = {
  timetable: require('../../assets/images/widgets/bg_timetable.jpg'),
  streak: require('../../assets/images/widgets/bg_streak.jpg'),
  exam: require('../../assets/images/widgets/bg_exam.jpg'),
  challenge: require('../../assets/images/widgets/bg_challenge.jpg'),
  progress: require('../../assets/images/widgets/bg_progress.jpg'),
  molly: require('../../assets/images/widgets/bg_molly.jpg'),
} as const;

export const WIDGET_ICONS = {
  flame: require('../../assets/images/widgets/icon_flame.png'),
  trophy: require('../../assets/images/widgets/icon_trophy.png'),
  gradcap: require('../../assets/images/widgets/icon_gradcap.png'),
} as const;

/** Clean 2-3 letter academic badge code for each subject (no random emojis). */
export function getSubjectCode(subjectName: string): { code: string; color: `#${string}`; bg: `#${string}` } {
  const n = String(subjectName || '').toLowerCase();
  if (n.includes('math') || n.includes('calc') || n.includes('alg')) {
    return { code: 'MTH', color: '#C2410C', bg: '#FFEDD5' };
  }
  if (n.includes('phys')) {
    return { code: 'PHY', color: '#0369A1', bg: '#E0F2FE' };
  }
  if (n.includes('chem')) {
    return { code: 'CHM', color: '#7C3AED', bg: '#EDE9FE' };
  }
  if (n.includes('bio')) {
    return { code: 'BIO', color: '#15803D', bg: '#DCFCE7' };
  }
  if (n.includes('comp') || n.includes('ict') || n.includes('data')) {
    return { code: 'CS', color: '#1D4ED8', bg: '#DBEAFE' };
  }
  if (n.includes('econ') || n.includes('acct') || n.includes('comm')) {
    return { code: 'ECN', color: '#B45309', bg: '#FEF3C7' };
  }
  if (n.includes('eng') || n.includes('lit') || n.includes('fren')) {
    return { code: 'ENG', color: '#BE185D', bg: '#FCE7F3' };
  }
  if (n.includes('hist') || n.includes('geo')) {
    return { code: 'HUM', color: '#4338CA', bg: '#E0E7FF' };
  }
  return { code: subjectName.slice(0, 3).toUpperCase() || 'STD', color: '#475569', bg: '#F1F5F9' };
}

export type WidgetSizeBucket = 'compact' | 'medium' | 'large';

export function getSizeBucket(width?: number, height?: number): WidgetSizeBucket {
  const w = width ?? 300;
  const h = height ?? 180;
  if (h >= 210 && w >= 250) return 'large';
  if (w >= 210 && h >= 110) return 'medium';
  return 'compact';
}
