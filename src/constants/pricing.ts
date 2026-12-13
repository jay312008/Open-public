export type PlanTierId = 'free' | 'scholar' | 'pro' | 'group_pass';

export interface FeatureCreditRule {
  id: string;
  label: string;
  avgTokens: string;
  credits: number; // 0 = FREE (Learnly Coins)
  category: 'free' | 'light' | 'medium' | 'heavy';
  estApiCostUsd?: string;
}

export interface SubscriptionTierSpec {
  id: PlanTierId;
  name: string;
  tagline: string;
  priceUsd: string;
  priceXaf: string;
  amountXaf: number;
  monthlyCredits: number;
  highlight?: boolean;
  badge?: string;
  perks: string[];
}

export interface OneTimeCoinPackSpec {
  id: 'pocket_60' | 'exam_220' | 'term_650';
  name: string;
  coins: number;
  priceXaf: string;
  priceUsd: string;
  amountXaf: number;
  bonusLabel?: string;
  highlight?: boolean;
  description: string;
}

/**
 * Learnly Coins cost schedule — engineered for 75%–88%+ net profit margin
 * across Gemini Flash-Lite text, Gemini Flash vision, and Inworld Studio Voice TTS.
 */
export const FEATURE_CREDIT_RULES: FeatureCreditRule[] = [
  { id: 'notes_read', label: 'Saved Notes, Flashcards, Timetable & Novels', avgTokens: 'Unlimited free study', credits: 0, category: 'free' },
  { id: 'peer_chat', label: 'Community Feed & Peer Study Groups', avgTokens: 'Unlimited peer chat', credits: 0, category: 'free' },
  { id: 'ask_molly', label: 'Ask Molly AI Chat (Text Answer)', avgTokens: '~800–1,400 tokens', credits: 1, category: 'light' },
  { id: 'smart_hint', label: 'Practice Smart Hint & AI Lesson Notes', avgTokens: '~600–1,200 tokens', credits: 1, category: 'light' },
  { id: 'group_ai', label: 'Study Group AI Teacher Reply', avgTokens: '~1,000 tokens', credits: 1, category: 'light' },
  { id: 'quiz_gen', label: 'AI Quiz Generator & Exam Predictor', avgTokens: '~1,800 tokens', credits: 2, category: 'medium' },
  { id: 'live_lesson_device', label: 'Live Teacher Board (Device Voice)', avgTokens: '6-step interactive lesson', credits: 2, category: 'medium' },
  { id: 'image_analyze', label: 'Image / Past Paper & Practical Lab OCR', avgTokens: 'Vision AI analysis', credits: 3, category: 'heavy' },
  { id: 'book_notes', label: 'Book Analyzer & Teacher Studio Exam Gen', avgTokens: 'Full chapter / exam paper', credits: 4, category: 'heavy' },
  { id: 'live_lesson_studio', label: 'Live Teacher Board (Natural Studio Voice)', avgTokens: '6-step lesson + Inworld TTS', credits: 6, category: 'heavy' },
];

/**
 * One-time Coin Packs (never expire — ideal for MTN MoMo / Orange Money pocket-money top-ups).
 */
export const ONE_TIME_COIN_PACKS: OneTimeCoinPackSpec[] = [
  {
    id: 'pocket_60',
    name: 'Pocket Pack',
    coins: 60,
    priceXaf: '500 FCFA',
    priceUsd: '$0.99',
    amountXaf: 500,
    description: 'Quick homework help & revision before a class test.',
  },
  {
    id: 'exam_220',
    name: 'Exam Pack',
    coins: 220,
    priceXaf: '1,500 FCFA',
    priceUsd: '$2.49',
    amountXaf: 1500,
    bonusLabel: '+22% BONUS',
    highlight: true,
    description: 'Most popular one-time pack for mocks, past-paper OCR & quizzes.',
  },
  {
    id: 'term_650',
    name: 'Term Vault',
    coins: 650,
    priceXaf: '4,000 FCFA',
    priceUsd: '$6.99',
    amountXaf: 4000,
    bonusLabel: '+35% BONUS',
    description: 'Full GCE or university semester prep with zero monthly commitment.',
  },
];

/**
 * Monthly Subscription Tiers (USD + Cameroon FCFA).
 * Anchored against Pocket Pack for high conversion and >80% blended gross margin.
 */
export const SUBSCRIPTION_TIERS: SubscriptionTierSpec[] = [
  {
    id: 'free',
    name: 'Free Starter',
    tagline: 'Try Learnly free every day',
    priceUsd: '$0 / mo',
    priceXaf: '0 FCFA / mo',
    amountXaf: 0,
    monthlyCredits: 30,
    perks: [
      '30 Welcome Coins + 5 Free Daily Check-In Coins (up to 30)',
      'Unlimited saved notes, flashcards, timetable & free Novels',
      'Full Community Feed & Peer Study Groups',
      'Live Board with free Device Voice',
    ],
  },
  {
    id: 'scholar',
    name: 'Scholar Plus',
    tagline: 'Everything an exam student needs',
    priceUsd: '$3.49 / mo',
    priceXaf: '2,000 FCFA / mo',
    amountXaf: 2000,
    monthlyCredits: 350,
    highlight: true,
    badge: 'BEST VALUE',
    perks: [
      '350 Learnly Coins every month (+45% more value vs Pocket Pack)',
      'All 8 AI Teacher personalities & Practice Step-by-Step Marking',
      'Image Analyzer, Practical Lab OCR & Exam Predictor included',
      'Natural Studio Voice access on Live Teacher Board',
    ],
  },
  {
    id: 'pro',
    name: 'Exam Pro',
    tagline: 'For heavy GCE, Uni & Teacher Studio users',
    priceUsd: '$7.49 / mo',
    priceXaf: '4,500 FCFA / mo',
    amountXaf: 4500,
    monthlyCredits: 900,
    badge: 'POWER USER',
    perks: [
      '900 Learnly Coins / month for intensive exam prep',
      'Full Book Analyzer & Teacher Studio (Scheme of Work & Exams)',
      'Host up to 5 AI Teachers in Private Study Groups',
      'Priority AI speed & Studio Voice lessons',
    ],
  },
  {
    id: 'group_pass',
    name: 'Group / Class Pass',
    tagline: 'Split with up to 15 classmates (~530 FCFA each)',
    priceUsd: '$12.99 / mo',
    priceXaf: '8,000 FCFA / mo',
    amountXaf: 8000,
    monthlyCredits: 1800,
    perks: [
      '1,800 Shared Group Coins / month for your Study Group',
      'Up to 15 students & 5 AI Teachers in one Private Room',
      'Daily Group Quizzes & shared AI revision notes',
    ],
  },
];
