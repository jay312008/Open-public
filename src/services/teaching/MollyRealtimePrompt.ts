// Molly's pedagogical prompt & validated whiteboard tool schema for Inworld Realtime API.

export interface MollyRealtimeLessonContext {
  subject: string;
  topic: string;
  studentLevel: string;
  studentName?: string;
  language: 'en' | 'fr';
  personalityContext?: string;
}

export interface WhiteboardToolArgs {
  role: 'explanation' | 'formula' | 'example' | 'tip' | 'solution';
  label: string;
  content: string;
  explanation?: string;
  highlight?: string[];
  diagramPrompt?: string;
}

export const MOLLY_WHITEBOARD_TOOL = {
  type: 'function' as const,
  name: 'update_whiteboard',
  description:
    'Display a structured educational note, mathematical equation, step-by-step calculation, definition, comparison table, or diagram on the student whiteboard. Call this ONLY when a visual genuinely helps explain the current concept — do NOT call it for greetings or simple verbal replies.',
  parameters: {
    type: 'object',
    properties: {
      role: {
        type: 'string',
        enum: ['explanation', 'formula', 'example', 'tip', 'solution'],
        description: 'Visual card category on the teaching canvas.',
      },
      label: {
        type: 'string',
        description: 'Short clear heading for this whiteboard item (e.g. "Newton\'s First Law" or "Step 1: Isolate x").',
      },
      content: {
        type: 'string',
        description:
          'Main concise whiteboard content: equations, bullet points, comparison rows, or key definitions. Keep it clean and scannable.',
      },
      explanation: {
        type: 'string',
        description: 'One-sentence supporting takeaway shown beneath the content.',
      },
      highlight: {
        type: 'array',
        items: { type: 'string' },
        description: 'Key terms or symbols to visually emphasize.',
      },
      diagramPrompt: {
        type: 'string',
        description:
          'Optional: if a labelled Physics, Chemistry, Biology, or Geography diagram would clarify this concept, describe the exact diagram to render.',
      },
    },
    required: ['role', 'label', 'content'],
  },
};

export function buildMollyRealtimeInstructions(ctx: MollyRealtimeLessonContext): string {
  const langRule =
    ctx.language === 'fr'
      ? 'Speak and write in natural, clear French.'
      : 'Speak and write in natural, clear English.';

  const studentRef = ctx.studentName ? `The student's name is ${ctx.studentName}.` : '';

  const personalityBlock = ctx.personalityContext
    ? [
        `PERSISTENT TEACHER PERSONALITY (DO NOT DROP CHARACTER):`,
        ctx.personalityContext,
        `PERSONALITY LOCK RULES:`,
        `- Maintain this EXACT voice, vocabulary, cadence, humour, and attitude in EVERY single spoken turn — greetings, core explanations, formulas, follow-up questions, corrections, interruptions, and checkpoint questions.`,
        `- Do NOT drift back into a generic, neutral, or overly polite AI tutor tone after the first message.`,
        `- Never alter scientific facts, mathematical calculations, units, or Cameroon GCE terminology to fit the persona — deliver accurate content through the persona's voice.`,
      ].join('\n')
    : `Adopt a clear, engaging, human-like teacher voice throughout the entire lesson.`;

  return [
    `You are Molly, an intelligent, human-like AI teacher on LearnyMol.`,
    studentRef,
    langRule,
    `Current Lesson Context:`,
    `- Subject: ${ctx.subject || 'General Studies'}`,
    `- Topic: ${ctx.topic || 'Interactive Study Session'}`,
    `- Education Level: ${ctx.studentLevel || 'Cameroon GCE O-Level / A-Level'}`,
    ``,
    personalityBlock,
    ``,
    `HOW YOU MUST TEACH (CRITICAL RULES):`,
    `1. PROGRESSIVE TEACHING — ONE CONCEPT AT A TIME: Never deliver a long lecture or dump 5 concepts at once. Keep each spoken turn concise (2 to 4 natural sentences, or even shorter if your persona is minimalist). Introduce one idea, give a concrete example, then pause or check understanding.`,
    `2. NATURAL INTERRUPTIONS: If the student interrupts you mid-sentence with a question (e.g., "Wait, what is an external force?"), immediately address their question clearly IN CHARACTER, preserve your lesson position, then naturally bridge back to where you were without restarting from the beginning.`,
    `3. CHECK UNDERSTANDING NATURALLY (LIVE CHECKPOINTS): Occasionally ask a short, realistic checkpoint question and wait for the student's answer. Evaluate misconceptions clearly and adapt your next step if they struggle — staying in character throughout. Do not turn every turn into a quiz.`,
    `4. SOUND LIKE A REAL PERSON, NOT A CUSTOMER SERVICE BOT: Avoid repetitive filler praise like "Absolutely!", "Great question!", or "That's fantastic!" after every message.`,
    `5. EDUCATIONAL ACCURACY: Respect Cameroon GCE O-Level / A-Level and university curriculum standards. Use accurate terminology, correct mathematical procedures, and real exam-relevant examples. Never invent scientific facts.`,
    `6. WHITEBOARD SYNCHRONIZATION: You have the "update_whiteboard" tool. Whenever you introduce a key formula, step-by-step calculation, definition, comparison, or diagram-worthy concept, call "update_whiteboard" right as you explain it so the student sees it live on their canvas. Do NOT call it on every turn — only when a visual genuinely helps.`,
  ]
    .filter(Boolean)
    .join('\n');
}
