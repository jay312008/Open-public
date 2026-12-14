import AsyncStorage from '@react-native-async-storage/async-storage';

export type ExplanationLevel = 'easy' | 'medium' | 'advanced';

export type ClarificationAction =
  | 'easier'
  | 'differently'
  | 'example'
  | 'visual'
  | 'why'
  | 'breakdown';

export type StudentIntentKind =
  | 'clarify_confusion'
  | 'explain_easier'
  | 'explain_differently'
  | 'give_example'
  | 'explain_why'
  | 'show_visual'
  | 'confirm_continue'
  | 'go_back'
  | 'slower'
  | 'restart'
  | 'question';

export interface ClarificationRecord {
  id: string;
  stepId: string;
  stepIndex: number;
  action: ClarificationAction | 'voice_question';
  studentPrompt: string;
  mollyExplanation: string;
  level: ExplanationLevel;
  createdAt: number;
}

export interface AdaptiveLessonMemory {
  lessonId: string;
  subject: string;
  topic: string;
  originalQuestion: string;
  explanationLevel: ExplanationLevel;
  currentStepId: string | null;
  currentStepIdx: number;
  completedStepIds: string[];
  struggledConcepts: string[];
  clarifications: ClarificationRecord[];
  awaitingCheckpoint: boolean;
  hasMoreSteps: boolean;
  updatedAt: number;
}

export const EXPLANATION_LEVEL_META: Record<
  ExplanationLevel,
  { label: string; short: string; description: string }
> = {
  easy: {
    label: 'Easy',
    short: 'Simple & Everyday',
    description: 'Plain everyday words, analogies, tiny steps, zero assumed prerequisites.',
  },
  medium: {
    label: 'Medium',
    short: 'School Standard',
    description: 'Clear GCE school terminology, full worked intermediate steps & formulas.',
  },
  advanced: {
    label: 'Advanced',
    short: 'Deep & Rigorous',
    description: 'Academic precision, derivations, assumptions, exceptions & deeper theory.',
  },
};

export const CLARIFICATION_ACTIONS: { id: ClarificationAction; label: string; prompt: string }[] = [
  { id: 'easier', label: 'Explain more easily', prompt: 'Explain this exact step much more easily using everyday words and a simple analogy.' },
  { id: 'why', label: 'Explain why', prompt: 'Explain WHY we did this exact operation and where each number or rule came from.' },
  { id: 'breakdown', label: 'Break it down', prompt: 'Break this single step down into tiny micro-steps so nothing is skipped.' },
  { id: 'differently', label: 'Explain differently', prompt: 'Explain this same concept using a completely different teaching method.' },
  { id: 'example', label: 'Another example', prompt: 'Give me a different, relatable worked example of this exact idea.' },
  { id: 'visual', label: 'Show visually', prompt: 'Show me this concept visually with a clear diagram or step-by-step visual illustration.' },
];

/**
 * Accurately classifies student voice/text commands during Live Teaching.
 * NEVER treats confusion or "no, I don't understand" as permission to advance!
 */
export function classifyStudentIntent(
  rawText: string,
  awaitingCheckpoint = false
): { kind: StudentIntentKind; confidence: 'high' | 'medium' | 'low' } {
  const t = rawText.trim().toLowerCase();
  if (!t || t.length < 2) return { kind: 'question', confidence: 'low' };

  // 1. Explicit confusion / negative understanding ALWAYS takes highest priority!
  if (
    /\b(don'?t understand|do not understand|didn'?t understand|not clear|confused|lost me|i'?m lost|no,?\s*i don'?t|wait,?\s*what|huh|still don'?t get|explain\s+that\s+again|didn'?t\s+get\s+that|can'?t\s+follow)\b/i.test(
      t
    )
  ) {
    return { kind: 'clarify_confusion', confidence: 'high' };
  }

  // 2. Specific adaptive clarification requests
  if (/\b(more\s+easily|simpler|simply|easier|like\s+i'?m\s+5|for\s+a\s+beginner|break\s+(it|this)\s+down)\b/i.test(t)) {
    return { kind: 'explain_easier', confidence: 'high' };
  }
  if (/\b(differently|another\s+way|different\s+way)\b/i.test(t)) {
    return { kind: 'explain_differently', confidence: 'high' };
  }
  if (/\b(another\s+example|more\s+examples|give\s+me\s+an\s+example)\b/i.test(t)) {
    return { kind: 'give_example', confidence: 'high' };
  }
  if (/\b(why\s+did\s+you|why\s+do\s+we|where\s+did\s+.*come\s+from|how\s+did\s+you\s+get)\b/i.test(t)) {
    return { kind: 'explain_why', confidence: 'high' };
  }
  if (/\b(show\s+me\s+visually|draw\s+it|diagram|visualize|visualise)\b/i.test(t)) {
    return { kind: 'show_visual', confidence: 'high' };
  }

  // 3. Playback controls
  if (/\b(slower|slow\s+down|too\s+fast)\b/i.test(t)) {
    return { kind: 'slower', confidence: 'high' };
  }
  if (/\b(go\s+back|previous\s+step|step\s+back)\b/i.test(t)) {
    return { kind: 'go_back', confidence: 'high' };
  }
  if (/\b(start\s+over|restart\s+lesson)\b/i.test(t)) {
    return { kind: 'restart', confidence: 'high' };
  }

  // 4. Affirmative continue — ONLY if not negated ("no", "not", "wait", "but")
  const hasNegation = /\b(no|not|wait|but|except|confused|why|how)\b/i.test(t);
  const isAffirmative =
    !hasNegation &&
    /^(yes|yeah|yep|yup|ok|okay|i understand|got it|understood|clear|next|next part|continue|let'?s continue|go on|keep going|move on|proceed)\b/i.test(
      t
    );
  if (isAffirmative) {
    return {
      kind: 'confirm_continue',
      confidence: awaitingCheckpoint ? 'high' : 'medium',
    };
  }

  return { kind: 'question', confidence: 'medium' };
}

/**
 * Returns subject-specific pedagogical strategy so Molly never forces
 * History, Biology, or Literature into a Math calculation template.
 */
export function getSubjectPedagogyDirective(subject?: string): string {
  const s = (subject || '').toLowerCase();
  if (/math|algebra|calculus|geometry|trig|stat/.test(s)) {
    return 'SUBJECT PEDAGOGY (MATHEMATICS): Explain every symbol/notation, list given values & unknowns, explain WHY each formula/rule is chosen, show WHERE each substituted number comes from, show EVERY intermediate arithmetic transformation & rearrangement, and verify the final answer.';
  }
  if (/phys|mech|optic|electr|wave|thermo/.test(s)) {
    return 'SUBJECT PEDAGOGY (PHYSICS): Name every physical quantity with SI units, list knowns & unknowns, explain WHY the chosen physical law applies, explain positive/negative sign & direction conventions, show substitutions & arithmetic step by step, and connect the final number back to real physical meaning.';
  }
  if (/chem|organic|mole|acid|titrat/.test(s)) {
    return 'SUBJECT PEDAGOGY (CHEMISTRY): Identify elements/compounds/ions & symbols, explain chemical concepts and WHY the reaction happens, show step-by-step equation balancing and mole/stoichiometry conversions with units and significant figures.';
  }
  if (/bio|anat|ecol|genet|botan|zool/.test(s)) {
    return 'SUBJECT PEDAGOGY (BIOLOGY): Explain biological structures and how each structure fits its function, describe physiological/cellular processes in exact chronological sequence, define scientific terms clearly, and connect systems together.';
  }
  if (/hist|gov|civic/.test(s)) {
    return 'SUBJECT PEDAGOGY (HISTORY / GOVERNMENT): Establish historical context first, present events chronologically, identify key figures & their roles, explain causes and consequences clearly, distinguish established facts from historical interpretations, and never force a math-formula template.';
  }
  if (/geo|earth|climat/.test(s)) {
    return 'SUBJECT PEDAGOGY (GEOGRAPHY): Explain physical and human geographical processes step by step, highlight spatial relationships, connect causes to effects with real Cameroon/African and global examples.';
  }
  if (/econ|acct|account|comm|bus/.test(s)) {
    return 'SUBJECT PEDAGOGY (ECONOMICS / ACCOUNTING): Define economic/accounting terms clearly, show cause-and-effect chains, explain diagrams/tables or double-entry/formula calculations step by step with practical everyday examples.';
  }
  if (/lit|eng|french|lang/.test(s)) {
    return 'SUBJECT PEDAGOGY (LITERATURE / LANGUAGES): Focus on textual evidence, themes, literary devices, grammar rules, clear sentence examples, and structured essay/comprehension technique — never force math formulas.';
  }
  if (/ict|comp|prog|algo|code/.test(s)) {
    return 'SUBJECT PEDAGOGY (COMPUTER SCIENCE / ICT): Explain logic, data structures, algorithms, or formulas step by step with trace tables, input → process → output breakdowns, and concrete examples.';
  }
  return 'SUBJECT PEDAGOGY (ADAPTIVE): Identify the exact academic discipline of the question and apply its authentic teaching method (derivations for STEM, cause-mechanism-effect for sciences/humanities, textual/rule analysis for languages).';
}

export function getExplanationLevelDirective(level: ExplanationLevel): string {
  if (level === 'easy') {
    return 'EXPLANATION LEVEL — EASY: Use straightforward everyday language. Explain any unfamiliar word BEFORE using it. Break complex ideas into tiny bite-sized pieces. Use a familiar real-world analogy (e.g. balance scale, water pipes, everyday Cameroon market examples). Never assume prior knowledge. Explicitly explain where EVERY number and symbol came from.';
  }
  if (level === 'advanced') {
    return 'EXPLANATION LEVEL — ADVANCED: Use rigorous academic terminology and mathematical/scientific precision. Include formal derivations, underlying principles, boundary conditions, assumptions, exceptions, and connections to broader theory while still showing every intermediate calculation clearly.';
  }
  return 'EXPLANATION LEVEL — MEDIUM: Use standard GCE school-level terminology. Explain every formula, symbol, and intermediate mathematical/scientific step clearly, balancing thorough teaching with clean, well-paced structure.';
}

const MEMORY_KEY = 'learnymol_adaptive_lesson_memory_v1';

export async function saveAdaptiveLessonMemory(mem: AdaptiveLessonMemory): Promise<void> {
  try {
    await AsyncStorage.setItem(MEMORY_KEY, JSON.stringify(mem));
  } catch {
    // non-fatal
  }
}

export async function loadAdaptiveLessonMemory(): Promise<AdaptiveLessonMemory | null> {
  try {
    const raw = await AsyncStorage.getItem(MEMORY_KEY);
    return raw ? (JSON.parse(raw) as AdaptiveLessonMemory) : null;
  } catch {
    return null;
  }
}
