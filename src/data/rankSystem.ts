export type RankLeague =
  | 'Spark'
  | 'Bronze'
  | 'Silver'
  | 'Gold'
  | 'Sapphire'
  | 'Celestial';

export type RankEmblemShape = 'circle' | 'shield' | 'hexagon' | 'diamond' | 'crest' | 'crown';

export interface RankTier {
  level: number; // 1..30
  name: string;
  league: RankLeague;
  minXp: number;
  minLessons: number;
  milestoneLabel: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  shape: RankEmblemShape;
  icon:
    | 'sparkles'
    | 'book'
    | 'compass'
    | 'flame'
    | 'bulb'
    | 'shield'
    | 'calculator'
    | 'flask'
    | 'map'
    | 'medal'
    | 'analytics'
    | 'construct'
    | 'flash'
    | 'ribbon'
    | 'star'
    | 'trophy'
    | 'school'
    | 'planet'
    | 'prism'
    | 'diamond'
    | 'infinite'
    | 'rocket'
    | 'thunderstorm'
    | 'earth'
    | 'crown';
}

export const RANK_TIERS: RankTier[] = [
  // ==================== LEAGUE 1: SPARK (1–5) ====================
  {
    level: 1,
    name: 'Curious Novice',
    league: 'Spark',
    minXp: 0,
    minLessons: 0,
    milestoneLabel: 'Begin your LearnyMol journey',
    primaryColor: '#10B981',
    secondaryColor: '#D1FAE5',
    accentColor: '#047857',
    shape: 'circle',
    icon: 'sparkles',
  },
  {
    level: 2,
    name: 'Page Turner',
    league: 'Spark',
    minXp: 100,
    minLessons: 1,
    milestoneLabel: 'Earn 100 XP & complete 1 lesson',
    primaryColor: '#14B8A6',
    secondaryColor: '#CCFBF1',
    accentColor: '#0F766E',
    shape: 'circle',
    icon: 'book',
  },
  {
    level: 3,
    name: 'Note Seeker',
    league: 'Spark',
    minXp: 250,
    minLessons: 2,
    milestoneLabel: 'Earn 250 XP & complete 2 lessons',
    primaryColor: '#06B6D4',
    secondaryColor: '#CFFAFE',
    accentColor: '#0E7490',
    shape: 'circle',
    icon: 'compass',
  },
  {
    level: 4,
    name: 'Spark Learner',
    league: 'Spark',
    minXp: 450,
    minLessons: 3,
    milestoneLabel: 'Earn 450 XP & complete 3 lessons',
    primaryColor: '#22C55E',
    secondaryColor: '#DCFCE7',
    accentColor: '#15803D',
    shape: 'circle',
    icon: 'flame',
  },
  {
    level: 5,
    name: 'Rising Pupil',
    league: 'Spark',
    minXp: 700,
    minLessons: 5,
    milestoneLabel: 'Earn 700 XP & complete 5 lessons',
    primaryColor: '#84CC16',
    secondaryColor: '#ECFCCB',
    accentColor: '#4D7C0F',
    shape: 'shield',
    icon: 'bulb',
  },

  // ==================== LEAGUE 2: BRONZE (6–10) ====================
  {
    level: 6,
    name: 'Bronze Apprentice',
    league: 'Bronze',
    minXp: 1000,
    minLessons: 7,
    milestoneLabel: 'Earn 1,000 XP & complete 7 lessons',
    primaryColor: '#CD7F32',
    secondaryColor: '#FEF3C7',
    accentColor: '#92400E',
    shape: 'shield',
    icon: 'shield',
  },
  {
    level: 7,
    name: 'Formula Scout',
    league: 'Bronze',
    minXp: 1350,
    minLessons: 9,
    milestoneLabel: 'Earn 1,350 XP & complete 9 lessons',
    primaryColor: '#D97706',
    secondaryColor: '#FEF3C7',
    accentColor: '#92400E',
    shape: 'shield',
    icon: 'calculator',
  },
  {
    level: 8,
    name: 'Lab Explorer',
    league: 'Bronze',
    minXp: 1750,
    minLessons: 12,
    milestoneLabel: 'Earn 1,750 XP & complete 12 lessons',
    primaryColor: '#EA580C',
    secondaryColor: '#FFEDD5',
    accentColor: '#9A3412',
    shape: 'shield',
    icon: 'flask',
  },
  {
    level: 9,
    name: 'Syllabus Pathfinder',
    league: 'Bronze',
    minXp: 2200,
    minLessons: 15,
    milestoneLabel: 'Earn 2,200 XP & complete 15 lessons',
    primaryColor: '#C2410C',
    secondaryColor: '#FFEDD5',
    accentColor: '#7C2D12',
    shape: 'shield',
    icon: 'map',
  },
  {
    level: 10,
    name: 'Bronze Scholar',
    league: 'Bronze',
    minXp: 2700,
    minLessons: 18,
    milestoneLabel: 'Earn 2,700 XP & complete 18 lessons',
    primaryColor: '#B45309',
    secondaryColor: '#FDE68A',
    accentColor: '#78350F',
    shape: 'hexagon',
    icon: 'medal',
  },

  // ==================== LEAGUE 3: SILVER (11–15) ====================
  {
    level: 11,
    name: 'Silver Analyst',
    league: 'Silver',
    minXp: 3300,
    minLessons: 22,
    milestoneLabel: 'Earn 3,300 XP & complete 22 lessons',
    primaryColor: '#64748B',
    secondaryColor: '#E2E8F0',
    accentColor: '#334155',
    shape: 'hexagon',
    icon: 'analytics',
  },
  {
    level: 12,
    name: 'Equation Architect',
    league: 'Silver',
    minXp: 4000,
    minLessons: 26,
    milestoneLabel: 'Earn 4,000 XP & complete 26 lessons',
    primaryColor: '#475569',
    secondaryColor: '#E2E8F0',
    accentColor: '#1E293B',
    shape: 'hexagon',
    icon: 'construct',
  },
  {
    level: 13,
    name: 'Theorem Breaker',
    league: 'Silver',
    minXp: 4800,
    minLessons: 30,
    milestoneLabel: 'Earn 4,800 XP & complete 30 lessons',
    primaryColor: '#0284C7',
    secondaryColor: '#E0F2FE',
    accentColor: '#0369A1',
    shape: 'hexagon',
    icon: 'flash',
  },
  {
    level: 14,
    name: 'Exam Tactician',
    league: 'Silver',
    minXp: 5700,
    minLessons: 35,
    milestoneLabel: 'Earn 5,700 XP & complete 35 lessons',
    primaryColor: '#0EA5E9',
    secondaryColor: '#E0F2FE',
    accentColor: '#075985',
    shape: 'hexagon',
    icon: 'ribbon',
  },
  {
    level: 15,
    name: 'Silver Savant',
    league: 'Silver',
    minXp: 6700,
    minLessons: 40,
    milestoneLabel: 'Earn 6,700 XP & complete 40 lessons',
    primaryColor: '#3B82F6',
    secondaryColor: '#DBEAFE',
    accentColor: '#1D4ED8',
    shape: 'diamond',
    icon: 'star',
  },

  // ==================== LEAGUE 4: GOLD (16–20) ====================
  {
    level: 16,
    name: 'Gold Vanguard',
    league: 'Gold',
    minXp: 7800,
    minLessons: 46,
    milestoneLabel: 'Earn 7,800 XP & complete 46 lessons',
    primaryColor: '#EAB308',
    secondaryColor: '#FEF9C3',
    accentColor: '#A16207',
    shape: 'diamond',
    icon: 'trophy',
  },
  {
    level: 17,
    name: 'Distinction Chaser',
    league: 'Gold',
    minXp: 9000,
    minLessons: 52,
    milestoneLabel: 'Earn 9,000 XP & complete 52 lessons',
    primaryColor: '#F59E0B',
    secondaryColor: '#FEF3C7',
    accentColor: '#B45309',
    shape: 'diamond',
    icon: 'school',
  },
  {
    level: 18,
    name: 'Science Alchemist',
    league: 'Gold',
    minXp: 10400,
    minLessons: 60,
    milestoneLabel: 'Earn 10,400 XP & complete 60 lessons',
    primaryColor: '#CA8A04',
    secondaryColor: '#FEF08A',
    accentColor: '#854D0E',
    shape: 'diamond',
    icon: 'flask',
  },
  {
    level: 19,
    name: 'GCE Strategist',
    league: 'Gold',
    minXp: 12000,
    minLessons: 68,
    milestoneLabel: 'Earn 12,000 XP & complete 68 lessons',
    primaryColor: '#D97706',
    secondaryColor: '#FDE68A',
    accentColor: '#78350F',
    shape: 'diamond',
    icon: 'planet',
  },
  {
    level: 20,
    name: 'Gold Laureate',
    league: 'Gold',
    minXp: 13800,
    minLessons: 76,
    milestoneLabel: 'Earn 13,800 XP & complete 76 lessons',
    primaryColor: '#F59E0B',
    secondaryColor: '#FEF3C7',
    accentColor: '#92400E',
    shape: 'crest',
    icon: 'ribbon',
  },

  // ==================== LEAGUE 5: SAPPHIRE (21–25) ====================
  {
    level: 21,
    name: 'Emerald Polymath',
    league: 'Sapphire',
    minXp: 15800,
    minLessons: 85,
    milestoneLabel: 'Earn 15,800 XP & complete 85 lessons',
    primaryColor: '#059669',
    secondaryColor: '#D1FAE5',
    accentColor: '#065F46',
    shape: 'crest',
    icon: 'prism',
  },
  {
    level: 22,
    name: 'Quantum Thinker',
    league: 'Sapphire',
    minXp: 18000,
    minLessons: 95,
    milestoneLabel: 'Earn 18,000 XP & complete 95 lessons',
    primaryColor: '#2563EB',
    secondaryColor: '#DBEAFE',
    accentColor: '#1E3A8A',
    shape: 'crest',
    icon: 'infinite',
  },
  {
    level: 23,
    name: 'Sapphire Mentor',
    league: 'Sapphire',
    minXp: 20500,
    minLessons: 108,
    milestoneLabel: 'Earn 20,500 XP & complete 108 lessons',
    primaryColor: '#4F46E5',
    secondaryColor: '#E0E7FF',
    accentColor: '#312E81',
    shape: 'crest',
    icon: 'diamond',
  },
  {
    level: 24,
    name: 'Apex Researcher',
    league: 'Sapphire',
    minXp: 23500,
    minLessons: 122,
    milestoneLabel: 'Earn 23,500 XP & complete 122 lessons',
    primaryColor: '#7C3AED',
    secondaryColor: '#EDE9FE',
    accentColor: '#4C1D95',
    shape: 'crest',
    icon: 'rocket',
  },
  {
    level: 25,
    name: 'Grand Dean',
    league: 'Sapphire',
    minXp: 27000,
    minLessons: 138,
    milestoneLabel: 'Earn 27,000 XP & complete 138 lessons',
    primaryColor: '#9333EA',
    secondaryColor: '#F3E8FF',
    accentColor: '#581C87',
    shape: 'crown',
    icon: 'school',
  },

  // ==================== LEAGUE 6: CELESTIAL (26–30) ====================
  {
    level: 26,
    name: 'Obsidian Sage',
    league: 'Celestial',
    minXp: 31000,
    minLessons: 155,
    milestoneLabel: 'Earn 31,000 XP & complete 155 lessons',
    primaryColor: '#1E293B',
    secondaryColor: '#CBD5E1',
    accentColor: '#F59E0B',
    shape: 'crown',
    icon: 'thunderstorm',
  },
  {
    level: 27,
    name: 'Celestial Luminary',
    league: 'Celestial',
    minXp: 36000,
    minLessons: 175,
    milestoneLabel: 'Earn 36,000 XP & complete 175 lessons',
    primaryColor: '#DB2777',
    secondaryColor: '#FCE7F3',
    accentColor: '#831843',
    shape: 'crown',
    icon: 'planet',
  },
  {
    level: 28,
    name: 'Sovereign Prodigy',
    league: 'Celestial',
    minXp: 42000,
    minLessons: 200,
    milestoneLabel: 'Earn 42,000 XP & complete 200 lessons',
    primaryColor: '#E11D48',
    secondaryColor: '#FFE4E6',
    accentColor: '#881337',
    shape: 'crown',
    icon: 'earth',
  },
  {
    level: 29,
    name: 'Eternal Grandmaster',
    league: 'Celestial',
    minXp: 50000,
    minLessons: 230,
    milestoneLabel: 'Earn 50,000 XP & complete 230 lessons',
    primaryColor: '#7C2D12',
    secondaryColor: '#FDE68A',
    accentColor: '#F59E0B',
    shape: 'crown',
    icon: 'trophy',
  },
  {
    level: 30,
    name: 'LearnyMol Immortal',
    league: 'Celestial',
    minXp: 60000,
    minLessons: 270,
    milestoneLabel: 'Earn 60,000 XP & complete 270 lessons',
    primaryColor: '#FF6B4A',
    secondaryColor: '#FEF3C7',
    accentColor: '#7C3AED',
    shape: 'crown',
    icon: 'crown',
  },
];

export interface RankProgressInfo {
  current: RankTier;
  next: RankTier | null;
  xpProgressPct: number;
  lessonProgressPct: number;
  overallPct: number;
  xpRemaining: number;
  lessonsRemaining: number;
}

/**
 * Computes the student's current Rank Tier (1..30) based on BOTH XP and Completed Lessons milestones.
 * For leaderboard peer entries that only expose XP, pass completedLessons = undefined to rank by XP.
 */
export function getRankProgress(xp: number, completedLessons?: number): RankProgressInfo {
  let current = RANK_TIERS[0];
  for (const tier of RANK_TIERS) {
    const xpOk = xp >= tier.minXp;
    const lessonsOk = completedLessons === undefined ? true : completedLessons >= tier.minLessons;
    if (xpOk && lessonsOk) {
      current = tier;
    } else {
      break;
    }
  }
  const next = RANK_TIERS.find((t) => t.level === current.level + 1) ?? null;
  if (!next) {
    return {
      current,
      next: null,
      xpProgressPct: 100,
      lessonProgressPct: 100,
      overallPct: 100,
      xpRemaining: 0,
      lessonsRemaining: 0,
    };
  }
  const xpSpan = Math.max(1, next.minXp - current.minXp);
  const xpProgressPct = Math.min(100, Math.max(0, Math.round(((xp - current.minXp) / xpSpan) * 100)));
  const lessonSpan = Math.max(1, next.minLessons - current.minLessons);
  const lessonProgressPct =
    completedLessons === undefined
      ? xpProgressPct
      : Math.min(100, Math.max(0, Math.round(((completedLessons - current.minLessons) / lessonSpan) * 100)));

  const overallPct = Math.round((xpProgressPct + lessonProgressPct) / 2);
  return {
    current,
    next,
    xpProgressPct,
    lessonProgressPct,
    overallPct,
    xpRemaining: Math.max(0, next.minXp - xp),
    lessonsRemaining: completedLessons === undefined ? 0 : Math.max(0, next.minLessons - completedLessons),
  };
}
