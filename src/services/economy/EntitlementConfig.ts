import { PlanTierId } from '@/constants/pricing';

export type EntitlementMode = 'testing' | 'production';

export interface PlanEntitlement {
  planId: PlanTierId;
  displayName: string;
  imageGenerationEnabled: boolean;
  /** Configurable monthly image-generation allowance (separate from general coins) */
  monthlyImageAllowance: number;
  /** Daily abuse-prevention cap */
  dailyImageRateLimit: number;
  /** Monthly general Learnly Coins included with plan */
  monthlyCoins: number;
  /** Allowed AI features */
  features: {
    aiNotes: boolean;
    mollyChat: boolean;
    liveTeacher: boolean;
    studioVoice: boolean;
    imageGeneration: boolean;
    practicalLab: boolean;
    teacherStudio: boolean;
  };
}

/**
 * Single designated Atlas Cloud image-generation model across the entire app.
 * Pricing note: OpenAI published API pricing for gpt-image-1-mini at 1024x1024 is
 * ~$0.005 (low) / ~$0.011 (medium) / ~$0.036 (high). Exact Atlas Cloud pass-through
 * cost is configurable via ATLAS_IMAGE_ESTIMATED_COST_USD on the backend.
 */
export const DESIGNATED_IMAGE_MODEL = 'openai/gpt-image-1-mini/text-to-image';
export const DEFAULT_ESTIMATED_IMAGE_COST_USD = 0.011;

/**
 * Centralized subscription entitlement configuration.
 * All allowances are configurable in one place without rewriting feature logic.
 * Free users NEVER get image generation even if they hold unused general coins.
 */
export const PLAN_ENTITLEMENTS: Record<PlanTierId, PlanEntitlement> = {
  free: {
    planId: 'free',
    displayName: 'Free Starter',
    imageGenerationEnabled: false,
    monthlyImageAllowance: 0,
    dailyImageRateLimit: 0,
    monthlyCoins: 30,
    features: {
      aiNotes: true,
      mollyChat: true,
      liveTeacher: true,
      studioVoice: false,
      imageGeneration: false,
      practicalLab: true,
      teacherStudio: false,
    },
  },
  scholar: {
    planId: 'scholar',
    displayName: 'Scholar Plus',
    imageGenerationEnabled: true,
    monthlyImageAllowance: 15,
    dailyImageRateLimit: 5,
    monthlyCoins: 300,
    features: {
      aiNotes: true,
      mollyChat: true,
      liveTeacher: true,
      studioVoice: true,
      imageGeneration: true,
      practicalLab: true,
      teacherStudio: false,
    },
  },
  pro: {
    planId: 'pro',
    displayName: 'Exam Pro',
    imageGenerationEnabled: true,
    monthlyImageAllowance: 50,
    dailyImageRateLimit: 15,
    monthlyCoins: 800,
    features: {
      aiNotes: true,
      mollyChat: true,
      liveTeacher: true,
      studioVoice: true,
      imageGeneration: true,
      practicalLab: true,
      teacherStudio: true,
    },
  },
  group_pass: {
    planId: 'group_pass',
    displayName: 'Group / Class Pass',
    imageGenerationEnabled: true,
    monthlyImageAllowance: 100,
    dailyImageRateLimit: 25,
    monthlyCoins: 1600,
    features: {
      aiNotes: true,
      mollyChat: true,
      liveTeacher: true,
      studioVoice: true,
      imageGeneration: true,
      practicalLab: true,
      teacherStudio: true,
    },
  },
};

export interface ImageUsageSummary {
  planTier: PlanTierId;
  entitlementMode: EntitlementMode;
  imageGenerationEnabled: boolean;
  monthlyAllowance: number;
  usedThisMonth: number;
  remainingThisMonth: number;
  dailyLimit: number;
  usedToday: number;
  periodKey: string; // YYYY-MM
  resetLabel: string;
}

export function getPlanEntitlement(tier?: string | null): PlanEntitlement {
  if (tier === 'scholar' || tier === 'pro' || tier === 'group_pass' || tier === 'free') {
    return PLAN_ENTITLEMENTS[tier];
  }
  return PLAN_ENTITLEMENTS.free;
}

export function getCurrentMonthKey(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function getNextMonthResetLabel(d = new Date()): string {
  const next = new Date(d.getFullYear(), d.getMonth() + 1, 1);
  return next.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}
