import AsyncStorage from '@react-native-async-storage/async-storage';

export interface SharedNoteSourceContext {
  id: string;
  subject: string;
  topic: string;
  noteTitle: string;
  level: string;
  fullText: string;
  headings: string[];
  definitions: { term: string; definition: string }[];
  formulas: string[];
  workedExamples: string[];
  keyPoints: string[];
  updatedAt: number;
}

const STORAGE_KEY = 'learnymol_active_note_context_v1';
let memoryCache: SharedNoteSourceContext | null = null;

export async function setActiveMollyNoteContext(ctx: SharedNoteSourceContext | null): Promise<void> {
  memoryCache = ctx;
  try {
    if (!ctx) {
      await AsyncStorage.removeItem(STORAGE_KEY);
    } else {
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(ctx));
    }
  } catch {
    // non-fatal
  }
}

export function getActiveMollyNoteContextSync(): SharedNoteSourceContext | null {
  return memoryCache;
}

export async function loadActiveMollyNoteContext(): Promise<SharedNoteSourceContext | null> {
  if (memoryCache) return memoryCache;
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    memoryCache = JSON.parse(raw) as SharedNoteSourceContext;
    return memoryCache;
  } catch {
    return null;
  }
}

/**
 * Formats the complete note source context cleanly for AI prompts,
 * preserving headings, definitions, formulas, and worked examples
 * with smart chunking so Molly teaches directly FROM the notes.
 */
export function buildNotePromptBlock(ctx: SharedNoteSourceContext | null, maxChars = 6500): string {
  if (!ctx) return '';
  const parts: string[] = [
    `[PRIMARY SOURCE NOTES — TEACH DIRECTLY FROM THESE NOTES]`,
    `Subject: ${ctx.subject} (${ctx.level}) | Topic: ${ctx.topic} | Note Title: ${ctx.noteTitle}`,
  ];
  if (ctx.headings.length > 0) {
    parts.push(`Headings: ${ctx.headings.join(' → ')}`);
  }
  if (ctx.definitions.length > 0) {
    parts.push(
      `Definitions:\n${ctx.definitions.map((d) => `- ${d.term}: ${d.definition}`).join('\n')}`
    );
  }
  if (ctx.formulas.length > 0) {
    parts.push(`Key Formulas in Notes:\n${ctx.formulas.map((f) => `- ${f}`).join('\n')}`);
  }
  if (ctx.workedExamples.length > 0) {
    parts.push(
      `Worked Examples in Notes (TEACH EVERY SINGLE ONE STEP BY STEP):\n${ctx.workedExamples
        .map((ex, i) => `Example ${i + 1}: ${ex}`)
        .join('\n')}`
    );
  }
  if (ctx.fullText) {
    parts.push(`Full Note Content:\n${ctx.fullText}`);
  }
  if (ctx.keyPoints.length > 0) {
    parts.push(`Summary Points:\n${ctx.keyPoints.map((k) => `- ${k}`).join('\n')}`);
  }
  parts.push(
    `NOTES TEACHING RULE: Treat the notes above as your primary source. Follow their terminology, sequence, and worked examples. If you add helpful background context not in the notes, explicitly label it as "(Extra background)".`
  );
  return parts.join('\n\n').slice(0, maxChars);
}
