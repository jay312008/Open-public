import AsyncStorage from '@react-native-async-storage/async-storage';
import { GeneratedTopicNotes } from '@/lib/aiGateway';
import { formatMathText } from '@/lib/formatMathText';

const CDN_BASE = 'https://cdn.jsdelivr.net/gh/jay312008/learnymol-content@main';
const RAW_BASE = 'https://raw.githubusercontent.com/jay312008/learnymol-content/main';

const DOWNLOADED_SUBJECTS_KEY = '@learnymol_downloaded_subjects_v1';
const NOTES_KEY_PREFIX = '@learnymol_lesson_notes_v1_';
const SAVED_NOTES_INDEX_KEY = '@learnymol_saved_note_ids_v1';
const OFFLINE_DIAGRAM_PREFIX = '@learnymol_offline_diagram_v1_';

export interface DownloadedSubjectRecord {
  subjectId: string;
  name: string;
  lessonIds: string[];
  sizeKB: number;
  downloadedAt: string;
}

export interface RepoDiagramMeta {
  path: string;
  title: string;
  attribution: string;
}

export interface RepoLessonPayload {
  title: string;
  subject?: string;
  level?: string;
  introduction?: string;
  objectives?: string[];
  sections?: { heading: string; body: string }[];
  summaryPoints?: string[];
  referenceSource?: string;
  sourceTitle?: string;
  sourceUrl?: string;
  diagram?: RepoDiagramMeta | null;
}

interface RepoSubjectBundle {
  subjectId: string;
  name: string;
  level: string;
  version: number;
  lessonCount: number;
  lessons: Record<string, RepoLessonPayload>;
}

export function resolveRepoAssetUrl(relPath: string): string {
  const clean = relPath.replace(/^\/+/, '');
  return `${CDN_BASE}/${clean}`;
}

async function fetchJsonWithFallback<T>(relPath: string): Promise<T | null> {
  const urls = [`${CDN_BASE}/${relPath}`, `${RAW_BASE}/${relPath}`];
  for (const url of urls) {
    try {
      const ctrl = new AbortController();
      const tid = setTimeout(() => ctrl.abort(), 12000);
      const res = await fetch(url, { signal: ctrl.signal });
      clearTimeout(tid);
      if (res.ok) {
        return (await res.json()) as T;
      }
    } catch {
      // try fallback
    }
  }
  return null;
}

const OFF_TOPIC_HEADINGS_RX =
  /\b(australia\s*\(victoria\)|singapore|international baccalaureate|additional mathematics in singapore|gcse additional mathematics|further maths igcse|areas of mathematics|in popular culture)\b/i;

const MANGLED_FLAT_MATRIX_RX =
  /\[[0-9\-+−]{5,}\]|a11a12|a21a22|\[\d+\+\d+\d+\+\d+/;

/**
 * Detects corrupted Wikipedia flat-MathML matrices (e.g. [131100]+[005750], a11a12)
 * or off-topic syllabus/country meta articles (e.g. "Further Mathematics" -> Singapore / Australia / Support)
 * so LearnyMol automatically discards them and generates clean, accurate AI textbook notes instead.
 */
export function isCorruptedOrOffTopicNote(note: GeneratedTopicNotes | null | undefined): boolean {
  if (!note || !Array.isArray(note.sections) || note.sections.length === 0) return true;
  const headings = note.sections.map((s) => String(s?.heading ?? ''));
  const combinedText = [
    note.introduction ?? '',
    ...note.sections.map((s) => `${s?.heading ?? ''} ${s?.body ?? ''}`),
  ].join(' ');

  if (MANGLED_FLAT_MATRIX_RX.test(combinedText)) return true;

  const badHeadingHits = headings.filter((h) => OFF_TOPIC_HEADINGS_RX.test(h)).length;
  if (badHeadingHits >= 1) return true;

  // Catch UK AMSP / Further Maths "Support" meta-article
  if (headings.some((h) => /^support$/i.test(h.trim())) && /\bAMSP\b|\bFMSP\b|\bMEI\b|\bNRICH\b/.test(combinedText)) {
    return true;
  }

  // Catch raw JSON keys leaked into section body from truncated AI responses
  if (/objectives\s*:\s*\[|keyTerms\s*:\s*\[|summaryPoints\s*:\s*\[|workedExample\s*:/i.test(combinedText)) {
    return true;
  }

  return false;
}

function repoPayloadToGeneratedNotes(payload: RepoLessonPayload): GeneratedTopicNotes {
  const cleanSections = (Array.isArray(payload.sections) ? payload.sections : [])
    .map((s) => ({
      heading: formatMathText(s?.heading ?? '').trim(),
      body: formatMathText(s?.body ?? '').trim(),
    }))
    .filter((s) => s.body.length > 0);

  return {
    title: formatMathText(payload.title || 'Study Notes'),
    introduction: payload.introduction ? formatMathText(payload.introduction) : undefined,
    objectives: Array.isArray(payload.objectives)
      ? payload.objectives.map((o) => formatMathText(o)).filter(Boolean)
      : undefined,
    sections: cleanSections,
    summaryPoints: Array.isArray(payload.summaryPoints)
      ? payload.summaryPoints.map((sp) => formatMathText(sp)).filter(Boolean)
      : undefined,
    referenceSource: payload.referenceSource || 'Wikipedia Open Knowledge (CC BY-SA 4.0)',
  };
}

export async function getDownloadedSubjectsMap(): Promise<Record<string, DownloadedSubjectRecord>> {
  try {
    const raw = await AsyncStorage.getItem(DOWNLOADED_SUBJECTS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

async function addSavedNoteIds(ids: string[]): Promise<void> {
  try {
    const raw = await AsyncStorage.getItem(SAVED_NOTES_INDEX_KEY);
    const prev: string[] = raw ? JSON.parse(raw) : [];
    const merged = Array.from(new Set([...prev, ...ids]));
    await AsyncStorage.setItem(SAVED_NOTES_INDEX_KEY, JSON.stringify(merged));
  } catch {
    // non-fatal
  }
}

export async function getOfflineDiagramForLesson(
  lessonId: string
): Promise<{ imageUrl: string; title: string; attribution: string } | null> {
  try {
    const raw = await AsyncStorage.getItem(`${OFFLINE_DIAGRAM_PREFIX}${lessonId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { imageUrl?: string; title?: string; attribution?: string };
    if (parsed?.imageUrl) {
      return {
        imageUrl: parsed.imageUrl,
        title: parsed.title || 'Educational Diagram',
        attribution: parsed.attribution || 'Wikimedia Commons / Wikipedia (CC BY-SA 4.0)',
      };
    }
  } catch {
    // ignore
  }
  return null;
}

/**
 * Downloads an entire subject bundle ONCE from jay312008/learnymol-content via jsDelivr CDN
 * and persists every topic note & diagram link permanently in the user's device storage.
 */
export async function downloadSubjectOffline(
  subjectId: string,
  subjectName: string
): Promise<{ ok: boolean; lessonCount: number; sizeKB: number; error?: string }> {
  const bundle = await fetchJsonWithFallback<RepoSubjectBundle>(`subjects/${subjectId}/bundle.json`);
  if (!bundle || !bundle.lessons || Object.keys(bundle.lessons).length === 0) {
    return {
      ok: false,
      lessonCount: 0,
      sizeKB: 0,
      error: 'Could not reach the LearnyMol offline content repository. Check your internet connection and try again.',
    };
  }

  const entries = Object.entries(bundle.lessons);
  const pairs: [string, string][] = [];
  const lessonIds: string[] = [];

  for (const [lessonId, payload] of entries) {
    const noteBlock = repoPayloadToGeneratedNotes(payload);
    if (!noteBlock.sections.length || isCorruptedOrOffTopicNote(noteBlock)) continue;
    lessonIds.push(lessonId);
    pairs.push([`${NOTES_KEY_PREFIX}${lessonId}`, JSON.stringify([noteBlock])]);
    if (payload.diagram?.path) {
      pairs.push([
        `${OFFLINE_DIAGRAM_PREFIX}${lessonId}`,
        JSON.stringify({
          imageUrl: resolveRepoAssetUrl(payload.diagram.path),
          title: payload.diagram.title,
          attribution: payload.diagram.attribution,
        }),
      ]);
    }
  }

  if (pairs.length > 0) {
    await AsyncStorage.multiSet(pairs);
    await addSavedNoteIds(lessonIds);
  }

  const sizeKB = Math.max(1, Math.round(JSON.stringify(bundle).length / 1024));
  const map = await getDownloadedSubjectsMap();
  map[subjectId] = {
    subjectId,
    name: subjectName,
    lessonIds,
    sizeKB,
    downloadedAt: new Date().toISOString(),
  };
  await AsyncStorage.setItem(DOWNLOADED_SUBJECTS_KEY, JSON.stringify(map));

  return { ok: true, lessonCount: lessonIds.length, sizeKB };
}

/**
 * Fetches a single lesson from the remote content repo (when user taps a single topic),
 * persists it permanently on-device so it never needs to be downloaded again.
 */
export async function fetchAndCacheLessonFromRepo(
  subjectId: string,
  lessonId: string
): Promise<{
  note: GeneratedTopicNotes;
  diagram: { imageUrl: string; title: string; attribution: string } | null;
} | null> {
  const payload = await fetchJsonWithFallback<RepoLessonPayload>(`subjects/${subjectId}/${lessonId}.json`);
  if (!payload || !payload.sections || payload.sections.length === 0) return null;

  const note = repoPayloadToGeneratedNotes(payload);
  if (!note.sections.length || isCorruptedOrOffTopicNote(note)) return null;

  let diagram: { imageUrl: string; title: string; attribution: string } | null = null;
  if (payload.diagram?.path) {
    diagram = {
      imageUrl: resolveRepoAssetUrl(payload.diagram.path),
      title: payload.diagram.title,
      attribution: payload.diagram.attribution,
    };
  }

  try {
    await AsyncStorage.setItem(`${NOTES_KEY_PREFIX}${lessonId}`, JSON.stringify([note]));
    await addSavedNoteIds([lessonId]);
    if (diagram) {
      await AsyncStorage.setItem(`${OFFLINE_DIAGRAM_PREFIX}${lessonId}`, JSON.stringify(diagram));
    }
  } catch {
    // non-fatal
  }

  return { note, diagram };
}

/**
 * Deletes a previously downloaded subject's offline notes & diagram metadata from the user's device.
 */
export async function deleteDownloadedSubject(subjectId: string): Promise<void> {
  const map = await getDownloadedSubjectsMap();
  const rec = map[subjectId];
  if (rec?.lessonIds?.length) {
    const keysToRemove: string[] = [];
    for (const lid of rec.lessonIds) {
      keysToRemove.push(`${NOTES_KEY_PREFIX}${lid}`);
      keysToRemove.push(`${OFFLINE_DIAGRAM_PREFIX}${lid}`);
    }
    try {
      await AsyncStorage.multiRemove(keysToRemove);
    } catch {
      // non-fatal
    }
    try {
      const raw = await AsyncStorage.getItem(SAVED_NOTES_INDEX_KEY);
      if (raw) {
        const prev: string[] = JSON.parse(raw);
        const removeSet = new Set(rec.lessonIds);
        await AsyncStorage.setItem(
          SAVED_NOTES_INDEX_KEY,
          JSON.stringify(prev.filter((id) => !removeSet.has(id)))
        );
      }
    } catch {
      // non-fatal
    }
  }
  delete map[subjectId];
  await AsyncStorage.setItem(DOWNLOADED_SUBJECTS_KEY, JSON.stringify(map));
}
