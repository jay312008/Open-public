export interface FeatureCreditRule {
  id: string;
  label: string;
  avgTokens: string;
  credits: number; // 0 = FREE
  category: 'free' | 'light' | 'medium' | 'heavy';
}

export interface SubscriptionTierSpec {
  id: 'free' | 'scholar' | 'pro' | 'group_pass';
  name: string;
  priceUsd: string;
  priceXaf: string;
  monthlyCredits: number;
  highlight?: boolean;
  perks: string[];
}

/**
 * Token-weighted credit schedule (1 credit ≈ ~1,000–1,500 LLM tokens).
 * Keeps core study & revision FREE while pricing heavy AI features fairly.
 */
export const FEATURE_CREDIT_RULES: FeatureCreditRule[] = [
  { id: 'notes_read', label: 'Saved Notes, Flashcards & Timetable', avgTokens: '0 tokens', credits: 0, category: 'free' },
  { id: 'peer_chat', label: 'Community Feed & Peer Study Groups', avgTokens: '0 tokens', credits: 0, category: 'free' },
  { id: 'ask_molly', label: 'Ask Molly AI Chat (Text Answer)', avgTokens: '~800–1,400 tokens', credits: 1, category: 'light' },
  { id: 'smart_hint', label: 'Practice Workspace Smart Hint (Lv 1–3)', avgTokens: '~600 tokens', credits: 1, category: 'light' },
  { id: 'group_ai', label: 'Study Group AI Teacher Reply', avgTokens: '~1,000 tokens', credits: 1, category: 'light' },
  { id: 'quiz_gen', label: 'AI Quiz Generator (5–10 Questions)', avgTokens: '~1,800 tokens', credits: 2, category: 'medium' },
  { id: 'live_lesson', label: 'Live Board Progressive Lesson (4–5 Steps)', avgTokens: '~2,200 tokens', credits: 2, category: 'medium' },
  { id: 'practice_mark', label: 'Submit Work to Molly (Step-by-Step Marking)', avgTokens: '~1,800 tokens', credits: 2, category: 'medium' },
  { id: 'image_analyze', label: 'Image / Past Paper Vision Analysis', avgTokens: '~2,500+ vision tokens', credits: 3, category: 'heavy' },
  { id: 'book_notes', label: 'Full Textbook Chapter / Book Analyzer', avgTokens: '~3,500+ tokens', credits: 4, category: 'heavy' },
];

/**
 * Student-friendly pricing tiers (USD + Cameroon XAF equivalents).
 * Designed for >75% gross margin on fast open-weight / NIM inference.
 */
export const SUBSCRIPTION_TIERS: SubscriptionTierSpec[] = [
  {
    id: 'free',
    name: 'Free Starter',
    priceUsd: '$0 / mo',
    priceXaf: '0 FCFA / mo',
    monthlyCredits: 40,
    perks: [
      '40 AI credits every month (~10–15 credits/week)',
      'Unlimited saved notes, flashcards & timetable',
      'Full Community & Peer Study Groups',
    ],
  },
  {
    id: 'scholar',
    name: 'Scholar Plus',
    priceUsd: '$3.99 / mo',
    priceXaf: '2,500 FCFA / mo',
    monthlyCredits: 350,
    highlight: true,
    perks: [
      '350 AI credits / month (~150+ Live lessons or 350 chats)',
      'All 8 AI Teacher personalities & Practice Marking',
      'Image Analyzer & Exam Predictor included',
    ],
  },
  {
    id: 'pro',
    name: 'Exam Pro',
    priceUsd: '$7.99 / mo',
    priceXaf: '5,000 FCFA / mo',
    monthlyCredits: 900,
    perks: [
      '900 AI credits / month for heavy GCE / Uni exam prep',
      'Priority AI speed & full Book Analyzer chapters',
      'Up to 5 AI Teachers in private Study Groups',
    ],
  },
];
