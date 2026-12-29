import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from '@/lib/supabase';

export interface AnnouncementSlide {
  imageUrl: string;
  caption?: string;
}

export interface RemoteAnnouncement {
  id: string;
  title: string;
  message: string;
  slides?: AnnouncementSlide[];
  videoUrl?: string;
  ctaLabel?: string;
  ctaTarget?: string; // In-app route like '/groups/manage' OR external URL (e.g. Play Store)
  isStoreUpdate?: boolean;
  allowSkip?: boolean;
  active: boolean;
  createdAt?: string;
}

const DISMISSED_KEY = 'learnymol_dismissed_announcements_v1';

export async function getDismissedAnnouncementIds(): Promise<string[]> {
  try {
    const raw = await AsyncStorage.getItem(DISMISSED_KEY);
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    return [];
  }
}

export async function dismissAnnouncement(id: string): Promise<void> {
  try {
    const prev = await getDismissedAnnouncementIds();
    if (!prev.includes(id)) {
      await AsyncStorage.setItem(DISMISSED_KEY, JSON.stringify([...prev, id]));
    }
  } catch {
    // ignore storage errors
  }
}

/**
 * Fetches the latest active announcement from Supabase `app_announcements`.
 * Returns null by default when no active announcement exists (hidden unless Admin publishes one).
 */
export async function fetchActiveAnnouncement(): Promise<RemoteAnnouncement | null> {
  if (!supabase) return null;
  try {
    const { data, error } = await supabase
      .from('app_announcements')
      .select('*')
      .eq('active', true)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error || !data) return null;

    const dismissed = await getDismissedAnnouncementIds();
    if (dismissed.includes(String(data.id))) return null;

    return {
      id: String(data.id),
      title: String(data.title || 'New Update'),
      message: String(data.message || ''),
      slides: Array.isArray(data.slides) ? data.slides : [],
      videoUrl: data.video_url || undefined,
      ctaLabel: data.cta_label || (data.is_store_update ? 'Update on Play Store' : 'Explore Now'),
      ctaTarget: data.cta_target || undefined,
      isStoreUpdate: Boolean(data.is_store_update),
      allowSkip: data.allow_skip !== false,
      active: Boolean(data.active),
      createdAt: data.created_at,
    };
  } catch {
    return null;
  }
}
