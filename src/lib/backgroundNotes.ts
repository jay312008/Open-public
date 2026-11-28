import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { GeneratedTopicNotes, generateTopicNotesAPI } from './aiGateway';

export const NOTES_KEY_PREFIX = '@learnymol_notes_v1:';
export const SAVED_NOTE_IDS_KEY = '@learnymol_saved_note_ids_v1';

type Listener = (blocks: GeneratedTopicNotes[], loading: boolean) => void;

const inFlight = new Map<string, Promise<GeneratedTopicNotes[]>>();
const listeners = new Map<string, Set<Listener>>();

function notifyListeners(lessonId: string, blocks: GeneratedTopicNotes[], loading: boolean) {
  const set = listeners.get(lessonId);
  if (!set) return;
  set.forEach((fn) => fn(blocks, loading));
}

export function subscribeLessonNotes(lessonId: string, fn: Listener): () => void {
  if (!listeners.has(lessonId)) listeners.set(lessonId, new Set());
  listeners.get(lessonId)!.add(fn);
  return () => {
    listeners.get(lessonId)?.delete(fn);
  };
}

export function isLessonGenerating(lessonId: string): boolean {
  return inFlight.has(lessonId);
}

export async function loadSavedLessonNotes(lessonId: string): Promise<GeneratedTopicNotes[] | null> {
  try {
    const raw = await AsyncStorage.getItem(`${NOTES_KEY_PREFIX}${lessonId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : null;
  } catch {
    return null;
  }
}

export async function persistLessonNotes(lessonId: string, blocks: GeneratedTopicNotes[]) {
  try {
    await AsyncStorage.setItem(`${NOTES_KEY_PREFIX}${lessonId}`, JSON.stringify(blocks));
    const rawIds = await AsyncStorage.getItem(SAVED_NOTE_IDS_KEY);
    const ids: string[] = rawIds ? JSON.parse(rawIds) : [];
    if (!ids.includes(lessonId)) {
      ids.push(lessonId);
      await AsyncStorage.setItem(SAVED_NOTE_IDS_KEY, JSON.stringify(ids));
    }
  } catch {
    // non-fatal
  }
}

function sendBrowserReadyNotice(title: string, body: string) {
  if (Platform.OS !== 'web' || typeof window === 'undefined' || !('Notification' in window)) return;
  try {
    if (Notification.permission === 'granted') {
      new Notification(title, { body });
    }
  } catch {
    // ignore browser notification restrictions
  }
}

export function startBackgroundNoteGeneration(params: {
  lessonId: string;
  subject: string;
  level: string;
  topic: string;
  mode: 'initial' | 'continue';
  existingBlocks?: GeneratedTopicNotes[];
  onCompleteNotify?: (title: string, body: string) => void;
}): Promise<GeneratedTopicNotes[]> {
  const { lessonId, subject, level, topic, mode, existingBlocks = [], onCompleteNotify } = params;

  // If already generating in the background, reuse the same promise so we never double-generate
  const active = inFlight.get(lessonId);
  if (active) return active;

  notifyListeners(lessonId, existingBlocks, true);

  const alreadyCovered =
    mode === 'continue'
      ? existingBlocks.flatMap((b) => [b.title, ...(b.sections ?? []).map((s) => s.heading)])
      : [];

  const task = (async () => {
    try {
      const res = await generateTopicNotesAPI({
        subject,
        level,
        topic,
        mode,
        previousSections: alreadyCovered,
      });
      const updated = mode === 'initial' ? [res.data] : [...existingBlocks, res.data];
      await persistLessonNotes(lessonId, updated);
      notifyListeners(lessonId, updated, false);

      const notifTitle = 'Study Notes Ready';
      const notifBody = `Your ${level} ${subject} notes on "${topic}" are saved and ready to read.`;
      onCompleteNotify?.(notifTitle, notifBody);
      sendBrowserReadyNotice(notifTitle, notifBody);
      return updated;
    } catch {
      notifyListeners(lessonId, existingBlocks, false);
      return existingBlocks;
    } finally {
      inFlight.delete(lessonId);
    }
  })();

  inFlight.set(lessonId, task);
  return task;
}
