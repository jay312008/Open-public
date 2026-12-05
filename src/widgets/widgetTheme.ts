/**
 * Shared LearnyMol Native Android Widget Design System
 * ------------------------------------------------------------
 * Consistent typography, color palette, subject tags, 3D icons,
 * illustrated backgrounds, and multi-companion bust portraits
 * (Molly, Leo, Pip, Zuri) for all 6 native Android widgets.
 */

export type WidgetCompanionId = 'molly' | 'leo' | 'pip' | 'zuri';

export const WIDGET_COLORS = {
  bgCream: '#FFF9F5',
  bgWarm: '#FFF6ED',
  bgMint: '#F0FDF4',
  bgPurple: '#F5F3FF',
  bgSky: '#F0F9FF',
  surface: '#FFFFFF',
  surfaceMuted: '#F1F5F9',
  border: '#E2E8F0',
  text: '#1E1B4B',
  textSecondary: '#475569',
  textMuted: '#64748B',
  coral: '#F16B51',
  coralSoft: '#FFE8E2',
  mint: '#22C55E',
  mintSoft: '#DCFCE7',
  amber: '#F59E0B',
  amberSoft: '#FEF3C7',
  purple: '#6D28D9',
  purpleSoft: '#EDE9FE',
  blue: '#2563EB',
  blueSoft: '#E0F2FE',
} as const;

export const COMPANION_WIDGET_POSES = {
  molly: {
    name: 'Molly',
    point: require('../../assets/images/widgets/companions/molly_point.png'),
    cheer: require('../../assets/images/widgets/companions/molly_cheer.png'),
    tutor: require('../../assets/images/widgets/companions/molly_tutor.png'),
  },
  leo: {
    name: 'Leo',
    point: require('../../assets/images/widgets/companions/leo_point.png'),
    cheer: require('../../assets/images/widgets/companions/leo_cheer.png'),
    tutor: require('../../assets/images/widgets/companions/leo_tutor.png'),
  },
  pip: {
    name: 'Pip',
    point: require('../../assets/images/widgets/companions/pip_point.png'),
    cheer: require('../../assets/images/widgets/companions/pip_cheer.png'),
    tutor: require('../../assets/images/widgets/companions/pip_tutor.png'),
  },
  zuri: {
    name: 'Zuri',
    point: require('../../assets/images/widgets/companions/zuri_point.png'),
    cheer: require('../../assets/images/widgets/companions/zuri_cheer.png'),
    tutor: require('../../assets/images/widgets/companions/zuri_tutor.png'),
  },
} as const;

export function getCompanionWidgetAssets(companionId?: string) {
  const key = (companionId || 'molly').toLowerCase() as WidgetCompanionId;
  return COMPANION_WIDGET_POSES[key] ?? COMPANION_WIDGET_POSES.molly;
}

export const MOLLY_WIDGET_POSES = {
  happy: COMPANION_WIDGET_POSES.molly.tutor,
  studying: COMPANION_WIDGET_POSES.molly.point,
  celebrating: COMPANION_WIDGET_POSES.molly.cheer,
  thinking: COMPANION_WIDGET_POSES.molly.tutor,
  encouraging: COMPANION_WIDGET_POSES.molly.point,
} as const;

export const WIDGET_BACKGROUNDS = {
  timetable: require('../../assets/images/widgets/bg_timetable.jpg'),
  streak: require('../../assets/images/widgets/bg_streak.jpg'),
  exam: require('../../assets/images/widgets/bg_exam.jpg'),
  challenge: require('../../assets/images/widgets/bg_challenge.jpg'),
  progress: require('../../assets/images/widgets/bg_progress.jpg'),
  molly: require('../../assets/images/widgets/bg_molly.jpg'),
  smallStreak: require('../../assets/images/widgets/bg_small_streak.jpg'),
  smallExam: require('../../assets/images/widgets/bg_small_exam.jpg'),
  smallMolly: require('../../assets/images/widgets/bg_small_molly.jpg'),
  smallTimetable: require('../../assets/images/widgets/bg_small_timetable.jpg'),
  smallChallenge: require('../../assets/images/widgets/bg_small_challenge.jpg'),
} as const;

export const WIDGET_ICONS = {
  appLogo: require('../../assets/images/logo-mascot-transparent.png'),
  flame: require('../../assets/images/widgets/icon_flame.png'),
  trophy: require('../../assets/images/widgets/icon_trophy.png'),
  gradcap: require('../../assets/images/widgets/icon_gradcap.png'),
  calendar: require('../../assets/images/widgets/icon_calendar.png'),
  calendarPurple: require('../../assets/images/widgets/icon_calendar_purple.png'),
  barchart: require('../../assets/images/widgets/icon_barchart.png'),
  star: require('../../assets/images/widgets/icon_star.png'),
  alarm: require('../../assets/images/widgets/icon_alarm.png'),
  chat: require('../../assets/images/widgets/icon_chat.png'),
} as const;

/** Clean 2-3 letter academic badge code for each subject (no random emojis). */
export function getSubjectCode(subjectName: string): { code: string; color: `#${string}`; bg: `#${string}` } {
  const n = String(subjectName || '').toLowerCase();
  if (n.includes('math') || n.includes('calc') || n.includes('alg')) {
    return { code: 'MTH', color: '#FFFFFF', bg: '#7C3AED' };
  }
  if (n.includes('phys')) {
    return { code: 'PHY', color: '#FFFFFF', bg: '#0EA5E9' };
  }
  if (n.includes('chem')) {
    return { code: 'CHM', color: '#FFFFFF', bg: '#22C55E' };
  }
  if (n.includes('bio')) {
    return { code: 'BIO', color: '#FFFFFF', bg: '#16A34A' };
  }
  if (n.includes('comp') || n.includes('ict') || n.includes('data')) {
    return { code: 'CS', color: '#FFFFFF', bg: '#2563EB' };
  }
  if (n.includes('econ') || n.includes('acct') || n.includes('comm')) {
    return { code: 'ECN', color: '#FFFFFF', bg: '#D97706' };
  }
  if (n.includes('eng') || n.includes('lit') || n.includes('fren')) {
    return { code: 'ENG', color: '#FFFFFF', bg: '#DB2777' };
  }
  if (n.includes('hist') || n.includes('geo')) {
    return { code: 'HUM', color: '#FFFFFF', bg: '#4F46E5' };
  }
  return { code: subjectName.slice(0, 3).toUpperCase() || 'STD', color: '#FFFFFF', bg: '#64748B' };
}

export type WidgetSizeBucket = 'compact' | 'medium' | 'large';

/**
 * Clamp widget dimensions from Android (Samsung One UI can fire WIDGET_ADDED with 0x0).
 * Ensures ImageWidget backgrounds always fill 100% of the widget without gaps or crashes.
 */
export function safeWidgetDims(width?: number, height?: number, defaultW = 340, defaultH = 190) {
  const w = width && width > 40 ? Math.ceil(width) : defaultW;
  const h = height && height > 40 ? Math.ceil(height) : defaultH;
  return { w, h };
}

export function getSizeBucket(width?: number, height?: number): WidgetSizeBucket {
  const { w, h } = safeWidgetDims(width, height);
  if (w < 210) return 'compact';
  if (h >= 210 && w >= 240) return 'large';
  return 'medium';
}
