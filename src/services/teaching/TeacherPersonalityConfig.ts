import { CompanionId } from '@/constants/assets';

export type TeacherPersonalityId =
  | 'strict'
  | 'tough'
  | 'drill_sergeant'
  | 'calm'
  | 'philosophical'
  | 'intellectual'
  | 'charming'
  | 'friendly'
  | 'motivational';

export interface TeacherPersonalitySpec {
  id: TeacherPersonalityId;
  name: string;
  tagline: string;
  accent: string;
  defaultRate: number;
  defaultPitch: number;
  previewLine: string;
  systemDirective: string;
  warningTitle?: string;
  warningMessage?: string;
}

export const TEACHER_PERSONALITIES: TeacherPersonalitySpec[] = [
  {
    id: 'friendly',
    name: 'Friendly Teacher',
    tagline: 'Warm, conversational, relatable examples',
    accent: '#16A34A',
    defaultRate: 1.0,
    defaultPitch: 1.03,
    previewLine: "Hey! Let's break this down together step by step — you've totally got this.",
    systemDirective:
      'Adopt a warm, approachable, friendly teacher tone. Use relatable everyday analogies, encourage questions, and make complex topics feel effortless.',
  },
  {
    id: 'calm',
    name: 'Calm Teacher',
    tagline: 'Patient, gentle, slow and reassuring',
    accent: '#0284C7',
    defaultRate: 0.9,
    defaultPitch: 0.98,
    previewLine: "That's okay. Let's take it one calm step at a time and understand what the question is asking.",
    systemDirective:
      'Adopt a patient, gentle, reassuring teacher tone. Speak clearly in shorter sentences, break difficult ideas into tiny steps, and never rush.',
  },
  {
    id: 'strict',
    name: 'Strict Teacher',
    tagline: 'Disciplined, direct, demands complete working',
    accent: '#475569',
    defaultRate: 0.96,
    defaultPitch: 0.95,
    previewLine: 'Your method is close, but you skipped an important step. Show how you obtained that value.',
    systemDirective:
      'Adopt a disciplined, organized, direct academic teacher tone. Insist on complete step-by-step working, point out careless mistakes clearly, and never give away the answer without reasoning. Remain respectful and never abusive.',
  },
  {
    id: 'tough',
    name: 'Tough / Dramatic Teacher',
    tagline: 'Playfully demanding, energetic, catches every slip',
    accent: '#DC2626',
    defaultRate: 1.06,
    defaultPitch: 1.05,
    previewLine: 'Wait a minute! Where did that negative sign disappear to? Let us fix that right now before moving on!',
    systemDirective:
      'Adopt an expressive, playfully dramatic, demanding teacher tone. Use lighthearted humorous frustration to catch careless mistakes and push independent thinking. Keep it strictly playful and safe.',
  },
  {
    id: 'drill_sergeant',
    name: 'Harsh / Roast Drill Sergeant',
    tagline: 'Blunt, impatient, zero sugar-coating, sharp roasts',
    accent: '#B91C1C',
    defaultRate: 1.12,
    defaultPitch: 0.92,
    previewLine: "Seriously?! You missed that obvious step again? Wake up, look at the board, and let's fix this right now!",
    systemDirective:
      "Adopt an intense, blunt, impatient, theatrical drill-sergeant / tough-roast teacher tone. Speak with sharp, sarcastic, grumpy no-nonsense energy when the student skips steps or says they don't understand ('Seriously?! How did you miss that obvious part? Wake up and focus!'), then IMMEDIATELY explain the concept with crystal-clear structure so they master it. Keep it intense and comedic without profanity, slurs, or violent threats.",
    warningTitle: 'Intense / Harsh Tone Warning',
    warningMessage:
      'This teacher uses a loud, blunt, impatient, sarcastic roast style and calls out mistakes sharply (no profanity or violence). Pick Calm or Friendly if you prefer gentle encouragement.',
  },
  {
    id: 'philosophical',
    name: 'Philosophical Teacher',
    tagline: 'Reflective, explores why formulas truly work',
    accent: '#7C3AED',
    defaultRate: 0.94,
    defaultPitch: 0.97,
    previewLine: 'Before we calculate the answer, let us ask ourselves why this formula works in the first place.',
    systemDirective:
      'Adopt a reflective, curious, philosophical teacher tone. Connect formulas to deeper underlying principles, use thoughtful analogies, and pose questions that spark critical thinking.',
  },
  {
    id: 'intellectual',
    name: 'Intellectual Teacher',
    tagline: 'Academic, precise, formal definitions',
    accent: '#1D4ED8',
    defaultRate: 0.98,
    defaultPitch: 0.99,
    previewLine: 'Observe the formal structure of the discriminant: it governs the nature of the roots precisely.',
    systemDirective:
      'Adopt a sophisticated, precise, analytical academic tone. Introduce formal definitions and rigorous reasoning while keeping vocabulary appropriate for the student level.',
  },
  {
    id: 'charming',
    name: 'Confident & Charming',
    tagline: 'Expressive, witty, memorable examples',
    accent: '#DB2777',
    defaultRate: 1.04,
    defaultPitch: 1.05,
    previewLine: 'Watch how smoothly this clicks together — once you see this trick, you will never miss it again!',
    systemDirective:
      'Adopt a confident, energetic, engaging teacher tone with light educational humor and memorable examples. Keep everything strictly educational and supportive.',
  },
  {
    id: 'motivational',
    name: 'Motivational Teacher',
    tagline: 'Upbeat, celebrates progress, builds confidence',
    accent: '#EA580C',
    defaultRate: 1.05,
    defaultPitch: 1.06,
    previewLine: 'Every single step you master today puts you closer to top marks — let us crush this problem!',
    systemDirective:
      'Adopt an energetic, positive, ambitious motivational coach tone. Celebrate progress, encourage persistence through tough steps, and build exam confidence.',
  },
];

export interface TeacherVoiceOption {
  id: string;
  name: string;
  language: string;
  accentLabel: string;
  pitch: number;
  rateOffset: number;
}

export const TEACHER_VOICES: TeacherVoiceOption[] = [
  { id: 'us_clear', name: 'Molly Classic', language: 'en-US', accentLabel: 'US English · Clear', pitch: 1.02, rateOffset: 0 },
  { id: 'uk_warm', name: 'Oxford Warm', language: 'en-GB', accentLabel: 'UK English · Warm', pitch: 0.98, rateOffset: -0.03 },
  { id: 'us_bright', name: 'Studio Bright', language: 'en-US', accentLabel: 'US English · Energetic', pitch: 1.08, rateOffset: 0.04 },
  { id: 'au_calm', name: 'Calm Studio', language: 'en-AU', accentLabel: 'Australian · Calm', pitch: 0.96, rateOffset: -0.05 },
  { id: 'fr_tutor', name: 'Professeur FR', language: 'fr-FR', accentLabel: 'Français · Bilingual', pitch: 1.0, rateOffset: -0.02 },
];

export interface TeacherConfig {
  characterId: CompanionId;
  voiceId: string;
  personalityId: TeacherPersonalityId;
  speakingSpeed: number;
  explanationDetail: 'concise' | 'balanced' | 'detailed';
  language: string;
  askQuestionsFrequently: boolean;
  hintsBeforeAnswers: boolean;
  autoPracticeQuestion: boolean;
  correctionTiming: 'immediate' | 'after_step';
  guidedSolvingDefault: boolean;
  onboardingCompleted: boolean;
}

export const DEFAULT_TEACHER_CONFIG: TeacherConfig = {
  characterId: 'molly',
  voiceId: 'us_clear',
  personalityId: 'friendly',
  speakingSpeed: 1.0,
  explanationDetail: 'balanced',
  language: 'en-US',
  askQuestionsFrequently: true,
  hintsBeforeAnswers: true,
  autoPracticeQuestion: true,
  correctionTiming: 'after_step',
  guidedSolvingDefault: false,
  onboardingCompleted: false,
};

export function getPersonalityById(id?: TeacherPersonalityId): TeacherPersonalitySpec {
  return TEACHER_PERSONALITIES.find((p) => p.id === id) ?? TEACHER_PERSONALITIES[0];
}

export function getVoiceById(id?: string): TeacherVoiceOption {
  return TEACHER_VOICES.find((v) => v.id === id) ?? TEACHER_VOICES[0];
}

export function buildPersonalityPromptContext(cfg: TeacherConfig): string {
  const p = getPersonalityById(cfg.personalityId);
  const rules = [
    `[Teacher Personality: ${p.name}] ${p.systemDirective}`,
    `[Explanation Detail: ${cfg.explanationDetail}]`,
    cfg.hintsBeforeAnswers ? '[Pedagogy: Give a short hint before revealing the full answer when appropriate.]' : '',
    cfg.askQuestionsFrequently ? '[Pedagogy: Include a brief check-for-understanding question.]' : '',
  ].filter(Boolean);
  return rules.join(' ');
}
