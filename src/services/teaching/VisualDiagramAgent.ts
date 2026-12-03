import AsyncStorage from '@react-native-async-storage/async-storage';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';

export interface EducationalDiagramAsset {
  id: string;
  topicKey: string;
  title: string;
  imageUrl: string;
  source: 'cache' | 'pubchem' | 'wikimedia-stock' | 'wikipedia' | 'ai-generated';
  attribution?: string;
  createdAt: string;
}

const DIAGRAM_CACHE_KEY = '@learnymol_diagram_cache_v2';

const KNOWN_COMPOUNDS = [
  'glucose',
  'fructose',
  'sucrose',
  'ethanol',
  'methanol',
  'propanol',
  'butanol',
  'benzene',
  'toluene',
  'phenol',
  'methane',
  'ethane',
  'propane',
  'butane',
  'ethene',
  'ethylene',
  'ethyne',
  'acetylene',
  'ammonia',
  'sulfuric acid',
  'sulphuric acid',
  'hydrochloric acid',
  'nitric acid',
  'acetic acid',
  'ethanoic acid',
  'methanoic acid',
  'propanoic acid',
  'citric acid',
  'aspirin',
  'caffeine',
  'urea',
  'acetone',
  'propanone',
  'glycerol',
  'water',
  'carbon dioxide',
  'hydrogen peroxide',
  'sodium chloride',
  'chlorophyll',
  'adenosine triphosphate',
  'dna',
  'amino acid',
  'ester',
];

function extractCompoundName(query: string, subject?: string): string | null {
  const lower = query.toLowerCase();
  for (const c of KNOWN_COMPOUNDS) {
    if (lower.includes(c)) {
      return c === 'sulphuric acid' ? 'sulfuric acid' : c;
    }
  }
  if (subject && /chem/i.test(subject)) {
    const clean = lower
      .replace(/\b(structure|diagram|formula|molecule|of|the|chemistry|organic|foundations)\b/g, '')
      .trim();
    if (clean.length >= 4 && clean.length <= 28 && !clean.includes(':')) {
      return clean;
    }
  }
  return null;
}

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
    const keys = Object.keys(cache);
    if (keys.length > 80) {
      delete cache[keys[0]];
    }
    await AsyncStorage.setItem(DIAGRAM_CACHE_KEY, JSON.stringify(cache));
  } catch {
    // non-fatal
  }
  // Best-effort shared Supabase cache so other students get it instantly
  if (isSupabaseConfigured && supabase) {
    try {
      await supabase.from('shared_diagrams').upsert(
        {
          topic_key: asset.topicKey,
          title: asset.title,
          image_url: asset.imageUrl,
          source: asset.source,
          attribution: asset.attribution ?? null,
        },
        { onConflict: 'topic_key' }
      );
    } catch {
      // Optional table may not be created yet
    }
  }
}

/**
 * Agent 2 — Free Multi-Source Educational Diagram Engine (Zero API Key Required):
 *   1. Persistent local AsyncStorage + optional Supabase shared cache.
 *   2. PubChem REST API (official 2D chemical structure PNGs for Chemistry).
 *   3. Wikimedia Commons API (labeled open-licensed educational diagrams).
 *   4. Wikipedia REST API Summary visual (verified encyclopedia diagrams/photos).
 */
export async function fetchOrGenerateDiagramAsync(request: {
  query: string;
  title?: string;
  subject?: string;
  imageGenPrompt?: string;
}): Promise<EducationalDiagramAsset | null> {
  const cleanQuery = request.query
    .replace(/^foundations\s+of\s+/i, '')
    .replace(/[:()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const topicKey = cleanQuery.toLowerCase().replace(/\s+/g, '_').slice(0, 64);
  if (!topicKey) return null;

  // 1. Check local persistent cache first
  const cache = await loadCache();
  if (cache[topicKey]) {
    return { ...cache[topicKey], source: 'cache' };
  }

  // 1b. Check optional shared Supabase diagram cache
  if (isSupabaseConfigured && supabase) {
    try {
      const { data } = await supabase
        .from('shared_diagrams')
        .select('topic_key,title,image_url,source,attribution,created_at')
        .eq('topic_key', topicKey)
        .maybeSingle();
      if (data?.image_url) {
        const asset: EducationalDiagramAsset = {
          id: `sb-${topicKey}`,
          topicKey,
          title: data.title || request.title || cleanQuery,
          imageUrl: data.image_url,
          source: 'cache',
          attribution: data.attribution || 'LearnyMol Shared Diagram Library',
          createdAt: data.created_at || new Date().toISOString(),
        };
        await saveToCache(asset);
        return asset;
      }
    } catch {
      // Table not created yet — fall through cleanly
    }
  }

  // 2. PubChem REST API (100% Free, No API Key) — Crisp 2D Chemistry Molecular Structures
  const compound = extractCompoundName(cleanQuery, request.subject);
  if (compound) {
    try {
      const pubchemUrl = `https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/name/${encodeURIComponent(
        compound
      )}/PNG?image_size=large`;
      const check = await fetch(pubchemUrl, { method: 'GET' });
      if (check.ok && (check.headers.get('content-type') ?? '').includes('image')) {
        const asset: EducationalDiagramAsset = {
          id: `pubchem-${Date.now()}`,
          topicKey,
          title: `${request.title || compound} (2D Chemical Structure)`,
          imageUrl: pubchemUrl,
          source: 'pubchem',
          attribution: 'PubChem National Library of Medicine (Open Data)',
          createdAt: new Date().toISOString(),
        };
        await saveToCache(asset);
        return asset;
      }
    } catch {
      // Fall through to Wikimedia / Wikipedia
    }
  }

  // 3. Wikimedia Commons API (100% Free, No API Key) — Open Educational Diagrams
  const wikimediaQueries = [
    `${cleanQuery} diagram`,
    request.subject ? `${cleanQuery} ${request.subject}` : '',
    cleanQuery,
  ].filter(Boolean);

  for (const searchQuery of wikimediaQueries) {
    try {
      const url =
        `https://commons.wikimedia.org/w/api.php?action=query&generator=search` +
        `&gsrsearch=${encodeURIComponent(searchQuery)}&gsrnamespace=6&gsrlimit=5` +
        `&prop=imageinfo&iiprop=url|mime&iiurlwidth=720&format=json&origin=*`;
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
          const t = (p.title ?? '').toLowerCase();
          if (t.includes('icon') || t.includes('logo') || t.includes('flag')) return false;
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
              title: request.title || cleanQuery,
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
      // Try next fallback query
    }
  }

  // 4. Wikipedia REST Summary API (100% Free, No API Key) — Official Topic Illustration
  try {
    const wikiTerm = cleanQuery.split(/\s+and\s+|,|—|-/i)[0].trim();
    if (wikiTerm.length >= 3) {
      const wikiRes = await fetch(
        `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(wikiTerm.replace(/\s+/g, '_'))}`
      );
      if (wikiRes.ok) {
        const data = (await wikiRes.json()) as {
          title?: string;
          thumbnail?: { source?: string };
          originalimage?: { source?: string };
        };
        const imgUrl = data.thumbnail?.source || data.originalimage?.source || '';
        if (imgUrl) {
          const asset: EducationalDiagramAsset = {
            id: `wiki-${Date.now()}`,
            topicKey,
            title: data.title || request.title || cleanQuery,
            imageUrl: imgUrl,
            source: 'wikipedia',
            attribution: 'Wikipedia Open Knowledge Archive',
            createdAt: new Date().toISOString(),
          };
          await saveToCache(asset);
          return asset;
        }
      }
    }
  } catch {
    // Silent fallback
  }

  return null;
}
