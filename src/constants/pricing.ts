export type PlanTierId = 'free' | 'scholar' | 'pro' | 'group_pass';

export interface FeatureCreditRule {
  id: string;
  label: string;
  avgTokens: string;
  credits: number; // 0 = FREE (Learnly Coins)
  category: 'free' | 'light' | 'medium' | 'heavy';
}

export interface SubscriptionTierSpec {
  id: PlanTierId;
  name: string;
  tagline: string;
  priceUsd: string;
  priceXaf: string;
  amountXaf: number;
  baseCredits: number;
  bonusCredits: number;
  monthlyCredits: number; // baseCredits + bonusCredits
  savingsLabel?: string;
  highlight?: boolean;
  badge?: string;
  perks: string[];
}

export interface OneTimeCoinPackSpec {
  id: 'mini_35' | 'quick_115' | 'exam_280';
  name: string;
  coins: number;
  priceXaf: string;
  priceUsd: string;
  amountXaf: number;
  description: string;
}

/**
 * Learnly Coins cost schedule — engineered for 79%–90%+ net profit margin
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
 * One-Time Emergency Coin Refills (Decoy Tier — NO bonuses, NO VIP perks, higher cost/coin).
 * Designed so students immediately recognize Monthly Subscriptions as 2x–2.6x better value.
 */
export const ONE_TIME_COIN_PACKS: OneTimeCoinPackSpec[] = [
  {
    id: 'mini_35',
    name: 'Mini Refill',
    coins: 35,
    priceXaf: '500 FCFA',
    priceUsd: '$0.99',
    amountXaf: 500,
    description: 'Emergency single-night refill. Standard rate (14.3 FCFA/Coin), no subscriber perks.',
  },
  {
    id: 'quick_115',
    name: 'Quick Refill',
    coins: 115,
    priceXaf: '1,500 FCFA',
    priceUsd: '$2.49',
    amountXaf: 1500,
    description: 'Pay-once refill (13.0 FCFA/Coin). No bonus coins or subscriber features.',
  },
  {
    id: 'exam_280',
    name: 'Exam Refill',
    coins: 280,
    priceXaf: '3,500 FCFA',
    priceUsd: '$5.99',
    amountXaf: 3500,
    description: 'One-time exam top-up (12.5 FCFA/Coin). Standard access without Pro perks.',
  },
];

/**
 * Monthly Subscription Tiers (Hero — Base + VIP Bonus framing, Rollover, Streak Shield & 80%+ net profit).
 */
export const SUBSCRIPTION_TIERS: SubscriptionTierSpec[] = [
  {
    id: 'free',
    name: 'Free Starter',
    tagline: 'Daily study essentials at zero cost',
    priceUsd: '$0 / mo',
    priceXaf: '0 FCFA / mo',
    amountXaf: 0,
    baseCredits: 30,
    bonusCredits: 0,
    monthlyCredits: 30,
    perks: [
      '30 Welcome Coins + 5 Daily Check-In Coins (capped at 30 max)',
      'Unlimited saved notes, flashcards, timetable & free Novels',
      'Full Community Feed & Peer Study Groups',
      'Live Board with free Device Voice',
    ],
  },
  {
    id: 'scholar',
    name: 'Scholar Plus',
    tagline: 'Nearly 3x more Coins than Quick Refill for just 500 FCFA more',
    priceUsd: '$3.49 / mo',
    priceXaf: '2,000 FCFA / mo',
    amountXaf: 2000,
    baseCredits: 250,
    bonusCredits: 50,
    monthlyCredits: 300,
    savingsLabel: 'SAVE 49% VS REFILLS',
    highlight: true,
    badge: 'MOST POPULAR',
    perks: [
      '250 Base + 50 Subscriber Bonus Coins (300 Total / month)',
      '25% Unused Coin Rollover while subscribed',
      'Natural Studio Voice, all 8 AI Teachers, Image OCR & Exam Predictor',
      '1 Streak Shield / month + Scholar Profile Badge',
    ],
  },
  {
    id: 'pro',
    name: 'Exam Pro',
    tagline: 'Maximum Coins, VIP Bonus & Teacher Studio access',
    priceUsd: '$7.49 / mo',
    priceXaf: '4,500 FCFA / mo',
    amountXaf: 4500,
    baseCredits: 600,
    bonusCredits: 200,
    monthlyCredits: 800,
    savingsLabel: 'SAVE 57% VS REFILLS',
    badge: 'VIP BONUS',
    perks: [
      '600 Base + 200 VIP Bonus Coins (800 Total / month)',
      '25% Unused Coin Rollover while subscribed',
      'Full Book Analyzer, Teacher Studio & up to 5 AI Teachers in Private Groups',
      '3 Streak Shields / month + VIP Pro Badge + Priority AI Speed',
    ],
  },
  {
    id: 'group_pass',
    name: 'Group / Class Pass',
    tagline: 'Split with up to 15 classmates (~565 FCFA each)',
    priceUsd: '$13.99 / mo',
    priceXaf: '8,500 FCFA / mo',
    amountXaf: 8500,
    baseCredits: 1200,
    bonusCredits: 400,
    monthlyCredits: 1600,
    savingsLabel: 'SAVE 60% VS REFILLS',
    badge: 'GROUP VIP',
    perks: [
      '1,200 Base + 400 Group Bonus Coins (1,600 Shared Coins / month)',
      'Up to 15 classmates & 5 AI Teachers in one Private Study Room',
      'Daily Group Quizzes & shared AI revision notes',
    ],
  },
];
