import AsyncStorage from '@react-native-async-storage/async-storage';

export interface EducationalDiagramAsset {
  id: string;
  topicKey: string;
  title: string;
  imageUrl: string;
  source: 'cache' | 'wikimedia-stock' | 'ai-generated';
  attribution?: string;
  createdAt: string;
}

const DIAGRAM_CACHE_KEY = '@learnymol_diagram_cache_v1';

async function loadCache(): Promise<Record<string, EducationalDiagramAsset>> {
  try {
    const raw = await AsyncStorage.getItem(DIAGRAM_CACHE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, EducationalDiagramAsset>) : {};
  } catch {
    return {};
  }
}

async function saveToCache(asset: EducationalDiagramAsset): Promise<void> {
  try {
    const cache = await loadCache();
    cache[asset.topicKey] = asset;
    // Keep up to 60 cached educational diagrams locally
    const keys = Object.keys(cache);
    if (keys.length > 60) {
      delete cache[keys[0]];
    }
    await AsyncStorage.setItem(DIAGRAM_CACHE_KEY, JSON.stringify(cache));
  } catch {
    // non-fatal
  }
}

/**
 * Agent 2 — Asynchronous Visual Diagram Coordinator.
 * Runs in the background while Agent 1 (Live Teacher) is already speaking:
 *   1. Checks persistent diagram cache (never regenerates saved diagrams).
 *   2. Searches Wikimedia Commons open educational diagram library (free, no key needed).
 *   3. Provides a clean integration boundary for a future AI image-generation model.
 */
export async function fetchOrGenerateDiagramAsync(request: {
  query: string;
  title?: string;
  imageGenPrompt?: string;
}): Promise<EducationalDiagramAsset | null> {
  const topicKey = request.query.trim().toLowerCase().replace(/\s+/g, '_').slice(0, 64);
  if (!topicKey) return null;

  // 1. Check persistent cache first
  const cache = await loadCache();
  if (cache[topicKey]) {
    return { ...cache[topicKey], source: 'cache' };
  }

  // 2. Search Wikimedia Commons open educational diagrams (free stock repository)
  try {
    const searchQuery = `${request.query} diagram`;
    const url =
      `https://commons.wikimedia.org/w/api.php?action=query&generator=search` +
      `&gsrsearch=${encodeURIComponent(searchQuery)}&gsrnamespace=6&gsrlimit=4` +
      `&prop=imageinfo&iiprop=url|mime&iiurlwidth=640&format=json&origin=*`;
    const res = await fetch(url);
    if (res.ok) {
      const json = (await res.json()) as {
        query?: {
          pages?: Record<
            string,
            {
              title?: string;
              imageinfo?: { thumburl?: string; url?: string; mime?: string }[];
            }
          >;
        };
      };
      const pages = Object.values(json.query?.pages ?? {});
      const match = pages.find((p) => {
        const info = p.imageinfo?.[0];
        const mime = info?.mime ?? '';
        return Boolean(
          info &&
            (info.thumburl || info.url) &&
            (mime.startsWith('image/png') || mime.startsWith('image/jpeg') || mime.startsWith('image/svg'))
        );
      });
      if (match?.imageinfo?.[0]) {
        const imgUrl = match.imageinfo[0].thumburl || match.imageinfo[0].url || '';
        if (imgUrl) {
          const asset: EducationalDiagramAsset = {
            id: `diag-${Date.now()}`,
            topicKey,
            title: request.title || request.query,
            imageUrl: imgUrl,
            source: 'wikimedia-stock',
            attribution: 'Wikimedia Commons Educational Archive',
            createdAt: new Date().toISOString(),
          };
          await saveToCache(asset);
          return asset;
        }
      }
    }
  } catch {
    // Stock lookup failed silently — never disrupts live teaching
  }

  // 3. Future AI Image Generation Model integration point:
  // When EXPO_PUBLIC_IMAGE_GEN_URL is configured, Agent 2 will dispatch request.imageGenPrompt
  // and persist the generated diagram URL into cache + Supabase for reuse.
  return null;
}
