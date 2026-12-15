import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

export interface GeneratedImageRecord {
  id: string;
  title: string;
  description: string;
  imageUrl: string;
  subject: string;
  feature: 'notes' | 'chat' | 'live_teacher' | 'practical';
  sourceId?: string;
  sourceRoute: string;
  createdAt: string;
}

const STORAGE_KEY = '@learnymol_generated_images_gallery_v1';

const API_BASE =
  Platform.OS === 'web' && typeof window !== 'undefined' && window.location?.origin
    ? `${window.location.origin}/api/ai`
    : 'https://learny-nu.vercel.app/api/ai';

export function resolveDisplayImageUrl(rawUrl: string): string {
  if (!rawUrl) return '';
  if (
    rawUrl.startsWith('https://') &&
    (rawUrl.includes('.aliyuncs.com/') || rawUrl.includes('atlascloud.ai/')) &&
    !rawUrl.includes('route=proxy-image')
  ) {
    return `${API_BASE}?route=proxy-image&url=${encodeURIComponent(rawUrl)}`;
  }
  return rawUrl;
}

export function buildSourceRoute(
  feature: GeneratedImageRecord['feature'],
  sourceId?: string
): string {
  if (feature === 'notes' && sourceId) {
    return `/lesson/${encodeURIComponent(sourceId)}`;
  }
  if (feature === 'live_teacher') return '/tools/live-teacher';
  if (feature === 'practical') return '/tools/practical-lab';
  return '/tools/ask-molly';
}

export async function listGeneratedImages(): Promise<GeneratedImageRecord[]> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function saveGeneratedImageRecord(
  record: Omit<GeneratedImageRecord, 'createdAt' | 'sourceRoute'> & {
    sourceRoute?: string;
  }
): Promise<void> {
  try {
    const existing = await listGeneratedImages();
    const full: GeneratedImageRecord = {
      ...record,
      sourceRoute: record.sourceRoute || buildSourceRoute(record.feature, record.sourceId),
      createdAt: new Date().toISOString(),
    };
    const filtered = existing.filter((item) => item.id !== full.id && item.imageUrl !== full.imageUrl);
    const next = [full, ...filtered].slice(0, 120);
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Non-fatal storage error
  }
}

export async function removeGeneratedImageRecord(id: string): Promise<GeneratedImageRecord[]> {
  try {
    const existing = await listGeneratedImages();
    const next = existing.filter((item) => item.id !== id);
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    return next;
  } catch {
    return [];
  }
}
