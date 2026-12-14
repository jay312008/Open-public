import { ImageSourcePropType } from 'react-native';

export type GameCategory =
  | 'all'
  | 'mathematics'
  | 'science'
  | 'languages'
  | 'geography'
  | 'humanities'
  | 'arts'
  | 'logic';

export type GameDifficulty = 'easy' | 'medium' | 'hard';

export type BrainPlayGameId =
  | 'number-quest'
  | 'equation-master'
  | 'geometry-challenge'
  | 'math-detective'
  | 'word-hunt'
  | 'word-builder'
  | 'grammar-fix'
  | 'sentence-master'
  | 'literature-quest'
  | 'language-switch'
  | 'science-lab'
  | 'body-explorer'
  | 'chemistry-quest'
  | 'physics-builder'
  | 'biology-challenge'
  | 'world-explorer'
  | 'history-timeline'
  | 'economy-simulator'
  | 'art-studio'
  | 'brain-rush'
  | 'match-master'
  | 'mystery-solver';

export interface GameDefinition {
  id: BrainPlayGameId;
  name: string;
  tagline: string;
  description: string;
  instructions: string[];
  category: Exclude<GameCategory, 'all'>;
  subject: string;
  topics: string[];
  skills: string[];
  accentColor: string;
  artwork: ImageSourcePropType;
  difficulties: GameDifficulty[];
  estimatedMinutes: number;
  status: 'playable' | 'coming_soon';
  featuredPriority?: number;
}

export interface GameProgressRecord {
  gameId: BrainPlayGameId;
  highestLevel: number;
  completedLevels: number[];
  bestScore: number;
  bestAccuracy: number;
  gamesPlayed: number;
  gamesCompleted: number;
  lastPlayedAt: number;
  preferredDifficulty: GameDifficulty;
  savedState?: Record<string, unknown> | null;
}

export interface BrainPlayStats {
  userId: string;
  records: Partial<Record<BrainPlayGameId, GameProgressRecord>>;
  totalCompleted: number;
  currentStreakDays: number;
  lastActiveDate: string; // YYYY-MM-DD
  skillsPractised: string[];
  unlockedAchievements: string[];
}

export interface GameSessionResult {
  gameId: BrainPlayGameId;
  difficulty: GameDifficulty;
  score: number;
  maxScore: number;
  correctCount: number;
  totalCount: number;
  durationSeconds: number;
  completed: boolean;
  summaryNote?: string;
}

export interface BalanceModeState {
  dateKey: string;
  baseAllowanceSeconds: number;
  earnedBonusSeconds: number;
  usedSeconds: number;
  remainingSeconds: number;
  warned10Min: boolean;
  warned2Min: boolean;
  isExpired: boolean;
}

export interface GameComponentProps {
  difficulty: GameDifficulty;
  savedState?: Record<string, unknown> | null;
  onSaveState: (state: Record<string, unknown> | null) => void;
  onScoreChange: (score: number, streak?: number) => void;
  onComplete: (result: Omit<GameSessionResult, 'gameId' | 'difficulty' | 'durationSeconds'>) => void;
  isPaused: boolean;
}
