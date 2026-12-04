/**
 * QuizReactionEngine
 * ------------------------------------------------------------
 * Score-aware, first-person Molly feedback & animation selector.
 * Molly ALWAYS speaks directly to the student in first person
 * ("I'm proud of you!"), never third person ("Molly says...").
 * Thresholds are configurable via `QUIZ_SCORE_TIERS`.
 */
import type { MollyAnimationState } from '@/components/molly/MollyCharacter';
import type { SoundEvent } from '@/services/sound/SoundManager';

export type QuizTierId = 'excellent' | 'veryGood' | 'progress' | 'encourage' | 'supportive';

export interface QuizScoreTierConfig {
  id: QuizTierId;
  minPct: number;
  animation: MollyAnimationState;
  sound: SoundEvent;
  accentTone: 'mint' | 'coral' | 'purple';
  headlines: string[];
  encouragements: string[];
}

export const QUIZ_SCORE_TIERS: QuizScoreTierConfig[] = [
  {
    id: 'excellent',
    minPct: 90,
    animation: 'celebrate',
    sound: 'celebrate',
    accentTone: 'mint',
    headlines: [
      'Wow! You absolutely smashed it!',
      'Brilliant work! I am so proud of you!',
      'Outstanding! You really know this topic!',
    ],
    encouragements: [
      "You're ready for tougher exam-style questions whenever you want a challenge.",
      'Keep this momentum going — your grasp of the concepts is rock solid.',
    ],
  },
  {
    id: 'veryGood',
    minPct: 75,
    animation: 'happy',
    sound: 'quiz_complete',
    accentTone: 'mint',
    headlines: [
      "That's really good! You're getting stronger!",
      "Great job! I'm proud of how well you did!",
      'Nice and sharp! Almost a clean sweep!',
    ],
    encouragements: [
      "Let's quickly polish the few things you missed so you're at 100%.",
      'A quick look at the missed answers will lock this topic in completely.',
    ],
  },
  {
    id: 'progress',
    minPct: 60,
    animation: 'thumbsUp',
    sound: 'quiz_complete',
    accentTone: 'mint',
    headlines: [
      "Nice work! You're making real progress!",
      "Good going! You've got the core ideas down!",
      "You're on the right track — well done!",
    ],
    encouragements: [
      "Let's fix the questions that gave you trouble so next time is even smoother.",
      'Review the explanations below with me and you will jump to the next level.',
    ],
  },
  {
    id: 'encourage',
    minPct: 40,
    animation: 'nod',
    sound: 'quiz_complete',
    accentTone: 'purple',
    headlines: [
      "That's okay! Every mistake is a chance to learn.",
      "You're getting closer — let's build on what you got right!",
      "Good start! Let's turn those tricky ones into easy wins.",
    ],
    encouragements: [
      "Let's go through the missed questions together step by step.",
      'Check the breakdown below — once you see the pattern, it will click.',
    ],
  },
  {
    id: 'supportive',
    minPct: 0,
    animation: 'reassure',
    sound: 'quiz_complete',
    accentTone: 'purple',
    headlines: [
      "Don't worry — I'm right here to help you master this.",
      "It's totally fine! We'll take this step by step together.",
      "No stress at all — let's unpack this topic calmly together.",
    ],
    encouragements: [
      "We're going to walk through each explanation until it makes complete sense.",
      'Tap below to review with me 1-on-1, then give it another try whenever you feel ready.',
    ],
  },
];

export function classifyQuizScore(
  scorePct: number,
  tiers: QuizScoreTierConfig[] = QUIZ_SCORE_TIERS
): QuizScoreTierConfig {
  const sorted = [...tiers].sort((a, b) => b.minPct - a.minPct);
  for (const t of sorted) {
    if (scorePct >= t.minPct) return t;
  }
  return sorted[sorted.length - 1];
}

export interface QuizResultFeedback {
  tier: QuizScoreTierConfig;
  headline: string;
  body: string;
  encouragement: string;
  animation: MollyAnimationState;
  sound: SoundEvent;
}

/**
 * Picks stable, personalized first-person feedback for a quiz result.
 * `seed` keeps the chosen variant stable across re-renders for the same attempt.
 */
export function buildQuizResultFeedback(params: {
  scorePct: number;
  correctCount: number;
  totalCount: number;
  seed?: number;
  tiers?: QuizScoreTierConfig[];
}): QuizResultFeedback {
  const { scorePct, correctCount, totalCount, seed = 0, tiers = QUIZ_SCORE_TIERS } = params;
  const tier = classifyQuizScore(scorePct, tiers);
  const missed = Math.max(0, totalCount - correctCount);

  const headline = tier.headlines[Math.abs(seed) % tier.headlines.length];
  const encouragement = tier.encouragements[Math.abs(seed) % tier.encouragements.length];

  let body: string;
  if (missed === 0 && totalCount > 0) {
    body = `You got all ${totalCount} out of ${totalCount} right (${scorePct}%)! Every single answer was spot on.`;
  } else if (missed === 1) {
    body = `You got ${correctCount} out of ${totalCount} right (${scorePct}%). Let's look at the one question you missed.`;
  } else {
    body = `You got ${correctCount} out of ${totalCount} right (${scorePct}%). Let's look at the ${missed} questions you missed.`;
  }

  return {
    tier,
    headline,
    body,
    encouragement,
    animation: tier.animation,
    sound: tier.sound,
  };
}

export interface AnswerReaction {
  animation: MollyAnimationState;
  sound: SoundEvent;
  message: string;
}

/** Per-question immediate feedback (when instant check or streak occurs). */
export function getAnswerReaction(isCorrect: boolean, currentStreak: number): AnswerReaction {
  if (isCorrect) {
    if (currentStreak >= 3) {
      return {
        animation: 'celebrate',
        sound: 'streak',
        message: `${currentStreak} in a row! You're on fire!`,
      };
    }
    return {
      animation: 'happy',
      sound: 'correct',
      message: 'Spot on! Nice job!',
    };
  }
  return {
    animation: 'concerned',
    sound: 'incorrect',
    message: "Not quite — check the explanation and we'll nail the next one!",
  };
}
