import { Platform } from 'react-native';
import * as Speech from 'expo-speech';
import { createAudioPlayer, AudioPlayer } from 'expo-audio';
import { formatSpeechForMath } from './MathPronunciationHelper';

const SILENT_WAV_DATA_URI =
  'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';

let unlocked = false;
let sharedWebAudio: HTMLAudioElement | null = null;
let webAudioUnlocked = false;
let activeNativePlayer: AudioPlayer | null = null;
let activeSpeechToken = 0;

// In-memory cache for optional Natural Studio Voice (Atlas Cloud) so repeated lines never double-bill
const ttsCache = new Map<string, { audioUrl: string; audioDataUrl?: string }>();

export interface InstalledVoiceOption {
  identifier: string;
  name: string;
  language: string;
  qualityScore: number;
}

export interface VoiceDiagnostics {
  ttsProvider: 'device-speech-synthesis' | 'expo-speech' | 'atlas-xai-tts-v1';
  language: string;
  voiceIdentifier?: string;
  timeToFirstAudioMs: number;
  atlasRequestCount: number;
}

let atlasRequestCounter = 0;
let lastDiagnostics: VoiceDiagnostics = {
  ttsProvider: Platform.OS === 'web' ? 'device-speech-synthesis' : 'expo-speech',
  language: 'en-US',
  timeToFirstAudioMs: 0,
  atlasRequestCount: 0,
};

export function getVoiceDiagnostics(): VoiceDiagnostics {
  return { ...lastDiagnostics, atlasRequestCount: atlasRequestCounter };
}

function resolveGatewayBase(): string {
  const configured = process.env.EXPO_PUBLIC_AI_GATEWAY_URL ?? '';
  if (configured && !configured.includes('your-ai-gateway')) {
    return configured.replace(/\/$/, '');
  }
  if (typeof window !== 'undefined' && window.location?.hostname?.endsWith('.vercel.app')) {
    return '/api/ai';
  }
  return 'https://learny-nu.vercel.app/api/ai';
}

function scoreVoiceQuality(name: string, id: string, quality?: string): number {
  const s = `${name} ${id} ${quality ?? ''}`.toLowerCase();
  let score = 0;
  if (s.includes('enhanced') || s.includes('neural') || s.includes('natural')) score += 40;
  if (s.includes('google')) score += 25;
  if (s.includes('network') || s.includes('online')) score += 15;
  if (s.includes('samantha') || s.includes('aria') || s.includes('jenny') || s.includes('thomas')) score += 10;
  return score;
}

/**
 * Retrieves available installed device/browser voices via Speech.getAvailableVoicesAsync()
 * (Android/iOS) or window.speechSynthesis.getVoices() (Web), prioritizing higher-quality
 * Google / Enhanced / Neural voices when installed.
 */
export async function getInstalledVoices(langPrefix?: string): Promise<InstalledVoiceOption[]> {
  const prefix = langPrefix ? langPrefix.split('-')[0].toLowerCase() : '';

  if (Platform.OS === 'web' && typeof window !== 'undefined' && 'speechSynthesis' in window) {
    const raw = window.speechSynthesis.getVoices() ?? [];
    return raw
      .filter((v) => !prefix || v.lang.toLowerCase().startsWith(prefix))
      .map((v) => ({
        identifier: v.voiceURI || v.name,
        name: v.name,
        language: v.lang,
        qualityScore: scoreVoiceQuality(v.name, v.voiceURI || v.name),
      }))
      .sort((a, b) => b.qualityScore - a.qualityScore || a.name.localeCompare(b.name))
      .slice(0, 20);
  }

  try {
    const raw = await Speech.getAvailableVoicesAsync();
    return (raw ?? [])
      .filter((v) => !prefix || (v.language || '').toLowerCase().startsWith(prefix))
      .map((v) => ({
        identifier: v.identifier,
        name: v.name || v.identifier,
        language: v.language || 'en-US',
        qualityScore: scoreVoiceQuality(v.name || '', v.identifier, String(v.quality ?? '')),
      }))
      .sort((a, b) => b.qualityScore - a.qualityScore || a.name.localeCompare(b.name))
      .slice(0, 25);
  } catch {
    return [];
  }
}

function getSharedWebAudio(): HTMLAudioElement | null {
  if (Platform.OS !== 'web' || typeof Audio === 'undefined') return null;
  if (!sharedWebAudio) {
    sharedWebAudio = new Audio();
    sharedWebAudio.preload = 'auto';
  }
  return sharedWebAudio;
}

/**
 * Call synchronously inside a button onPress handler (BEFORE any await)
 * so Android Chrome & iOS Safari allow speechSynthesis and optional HTMLAudioElement playback.
 */
export function unlockSpeechEngine(): void {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    if (!unlocked && 'speechSynthesis' in window) {
      try {
        const u = new SpeechSynthesisUtterance(' ');
        u.volume = 0;
        u.rate = 2;
        window.speechSynthesis.speak(u);
        window.speechSynthesis.getVoices();
        unlocked = true;
      } catch {}
    }
    if (!webAudioUnlocked) {
      const audio = getSharedWebAudio();
      if (audio) {
        try {
          audio.muted = true;
          audio.src = SILENT_WAV_DATA_URI;
          const p = audio.play();
          if (p && typeof p.then === 'function') {
            p.then(() => {
              audio.pause();
              audio.muted = false;
              webAudioUnlocked = true;
            }).catch(() => {
              audio.muted = false;
            });
          } else {
            audio.muted = false;
            webAudioUnlocked = true;
          }
        } catch {
          audio.muted = false;
        }
      }
    }
  } else {
    unlocked = true;
  }
}

/**
 * Immediately stops all active speech (device TTS, browser speechSynthesis,
 * and optional Atlas Studio audio) and invalidates any pending sentence queues.
 */
export function stopSpeechEngine(): void {
  activeSpeechToken += 1;

  if (Platform.OS === 'web' && typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {}
  } else {
    try {
      Speech.stop();
    } catch {}
  }

  if (sharedWebAudio) {
    try {
      sharedWebAudio.onplay = null;
      sharedWebAudio.onended = null;
      sharedWebAudio.onerror = null;
      sharedWebAudio.pause();
      sharedWebAudio.currentTime = 0;
    } catch {}
  }

  if (activeNativePlayer) {
    try {
      activeNativePlayer.pause();
      activeNativePlayer.remove();
    } catch {}
    activeNativePlayer = null;
  }
}

export interface SpeakOptions {
  language?: string;
  pitch?: number;
  rate?: number;
  /** Optional installed device/browser voice identifier */
  deviceVoiceIdentifier?: string;
  /** Opt-in Atlas Cloud Studio Voice (default false -> 0 Atlas TTS calls) */
  naturalStudioVoice?: boolean;
  /** Opt-in Inworld AI ultra-low-latency Voice (inworld-tts-2-flash, 20ms TTFB) */
  inworldVoiceEnabled?: boolean;
  /** Selected Inworld character voice ID (e.g. Sarah, Dennis, Clive, or workspace custom voice) */
  inworldVoiceId?: string;
  /** Optional Atlas Cloud voice ID when naturalStudioVoice is ON */
  voice?: string;
  onStart?: () => void;
  onSentence?: (sentence: string) => void;
  onDone?: () => void;
  onError?: () => void;
}

export interface InworldVoiceOption {
  voiceId: string;
  displayName: string;
  description: string;
  languages: string[];
  tags: string[];
  isCustom: boolean;
  provider?: string;
}

export async function fetchInworldVoices(
  langPrefix?: string,
  preferredProvider: 'inworld' | 'atlascloud' | 'device' = 'inworld',
  forceRecheck = false
): Promise<{
  voices: InworldVoiceOption[];
  activeProvider?: 'inworld' | 'atlascloud' | 'device';
  providerLabel?: string;
  model?: string;
  fallbackReason?: string;
  error?: string;
}> {
  try {
    const res = await fetch(
      `${resolveGatewayBase()}?route=${encodeURIComponent('inworld/voices')}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          language: langPrefix || '',
          preferredProvider,
          forceRecheck,
        }),
      }
    );
    const data = (await res.json()) as {
      voices?: InworldVoiceOption[];
      activeProvider?: 'inworld' | 'atlascloud' | 'device';
      providerLabel?: string;
      model?: string;
      fallbackReason?: string;
      error?: string;
    };
    if (!res.ok) {
      return { voices: [], activeProvider: 'device', providerLabel: 'Device Built-in Voice', error: data.error || `HTTP ${res.status}` };
    }
    return {
      voices: Array.isArray(data.voices) ? data.voices : [],
      activeProvider: data.activeProvider,
      providerLabel: data.providerLabel,
      model: data.model,
      fallbackReason: data.fallbackReason,
    };
  } catch (err) {
    return {
      voices: [],
      activeProvider: 'device',
      providerLabel: 'Device Built-in Voice',
      error: err instanceof Error ? err.message : 'Could not load cloud voices.',
    };
  }
}

function pickWebVoice(lang: string, preferredId?: string): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices || voices.length === 0) return null;
  if (preferredId) {
    const chosen = voices.find((v) => v.voiceURI === preferredId || v.name === preferredId);
    if (chosen) return chosen;
  }
  const prefix = lang.split('-')[0].toLowerCase();
  const matching = voices.filter(
    (v) => v.lang.toLowerCase() === lang.toLowerCase() || v.lang.toLowerCase().startsWith(prefix)
  );
  if (matching.length > 0) {
    matching.sort(
      (a, b) =>
        scoreVoiceQuality(b.name, b.voiceURI) - scoreVoiceQuality(a.name, a.voiceURI)
    );
    return matching[0];
  }
  return voices[0];
}

/**
 * Only prefetches Atlas Cloud MP3 when Natural Studio Voice is explicitly enabled.
 * Strict no-op in default fast device-voice mode (0 Atlas TTS requests).
 */
export function prefetchSpeechEngine(
  rawText: string,
  opts: { language?: string; voice?: string; rate?: number; naturalStudioVoice?: boolean } = {}
): void {
  if (!opts.naturalStudioVoice) return;
  const clean = rawText.replace(/\s+/g, ' ').trim();
  if (!clean) return;
  const lang = (opts.language ?? 'en-US').slice(0, 2).toLowerCase() || 'en';
  const voice = opts.voice || 'ara';
  const spokenText = formatSpeechForMath(clean).slice(0, 1200);
  const cacheKey = `${voice}|${lang}|${spokenText}`;
  if (ttsCache.has(cacheKey)) return;

  atlasRequestCounter += 1;
  void fetch(`${resolveGatewayBase()}?route=${encodeURIComponent('atlas/tts')}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text: spokenText, voice, language: lang, rate: opts.rate ?? 1.0 }),
  })
    .then((res) => (res.ok ? res.json() : null))
    .then((data: { audioUrl?: string; audioDataUrl?: string } | null) => {
      if (!data || (!data.audioUrl && !data.audioDataUrl)) return;
      ttsCache.set(cacheKey, {
        audioUrl: data.audioUrl || data.audioDataUrl || '',
        audioDataUrl: data.audioDataUrl,
      });
    })
    .catch(() => {});
}

async function speakWithAtlasStudio(
  clean: string,
  lang: string,
  rate: number,
  token: number,
  startedAt: number,
  opts: SpeakOptions
): Promise<void> {
  try {
    const shortLang = lang.slice(0, 2).toLowerCase() || 'en';
    const voice = opts.voice || 'ara';
    const spokenText = formatSpeechForMath(clean).slice(0, 1200);
    const cacheKey = `${voice}|${shortLang}|${spokenText}`;
    let audioPayload = ttsCache.get(cacheKey);

    if (!audioPayload) {
      atlasRequestCounter += 1;
      const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timeoutId = controller ? setTimeout(() => controller.abort(), 14000) : null;
      const res = await fetch(`${resolveGatewayBase()}?route=${encodeURIComponent('atlas/tts')}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: spokenText, voice, language: shortLang, rate }),
        ...(controller ? { signal: controller.signal } : {}),
      });
      if (timeoutId) clearTimeout(timeoutId);
      if (!res.ok || token !== activeSpeechToken) {
        if (token === activeSpeechToken) opts.onError?.();
        return;
      }
      const data = (await res.json()) as { audioUrl?: string; audioDataUrl?: string };
      if (!data.audioUrl && !data.audioDataUrl) {
        if (token === activeSpeechToken) opts.onError?.();
        return;
      }
      audioPayload = {
        audioUrl: data.audioUrl || data.audioDataUrl || '',
        audioDataUrl: data.audioDataUrl,
      };
      ttsCache.set(cacheKey, audioPayload);
    }

    if (token !== activeSpeechToken) return;
    lastDiagnostics = {
      ttsProvider: 'atlas-xai-tts-v1',
      language: lang,
      voiceIdentifier: voice,
      timeToFirstAudioMs: Date.now() - startedAt,
      atlasRequestCount: atlasRequestCounter,
    };

    if (Platform.OS === 'web') {
      const audio = getSharedWebAudio();
      if (!audio) {
        opts.onError?.();
        return;
      }
      audio.muted = false;
      audio.volume = 1.0;
      audio.src = audioPayload.audioDataUrl || audioPayload.audioUrl;
      audio.playbackRate = Math.max(0.7, Math.min(1.5, rate));
      audio.onplay = () => {
        if (token === activeSpeechToken) opts.onStart?.();
      };
      audio.onended = () => {
        if (token === activeSpeechToken) opts.onDone?.();
      };
      audio.onerror = () => {
        if (token === activeSpeechToken) opts.onError?.();
      };
      audio.load();
      await audio.play();
      return;
    }

    const player = createAudioPlayer({ uri: audioPayload.audioUrl });
    activeNativePlayer = player;
    let started = false;
    const sub = player.addListener('playbackStatusUpdate', (status) => {
      if (token !== activeSpeechToken) {
        sub.remove();
        return;
      }
      if (status.playing && !started) {
        started = true;
        opts.onStart?.();
      }
      if (status.didJustFinish) {
        sub.remove();
        if (activeNativePlayer === player) {
          try {
            player.remove();
          } catch {}
          activeNativePlayer = null;
        }
        opts.onDone?.();
      }
    });
    player.play();
  } catch {
    if (token === activeSpeechToken) opts.onError?.();
  }
}

async function speakWithInworld(
  clean: string,
  rate: number,
  token: number,
  opts: SpeakOptions
): Promise<void> {
  try {
    const voiceId = opts.inworldVoiceId || 'Sarah';
    const spokenText = formatSpeechForMath(clean).slice(0, 1600);
    const cacheKey = `inworld|${voiceId}|${spokenText}`;
    let audioPayload = ttsCache.get(cacheKey);

    if (!audioPayload) {
      const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timeoutId = controller ? setTimeout(() => controller.abort(), 12000) : null;
      const res = await fetch(`${resolveGatewayBase()}?route=${encodeURIComponent('inworld/tts')}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: spokenText,
          voiceId,
          rate: Math.max(0.5, Math.min(1.5, rate)),
        }),
        ...(controller ? { signal: controller.signal } : {}),
      });
      if (timeoutId) clearTimeout(timeoutId);
      if (!res.ok || token !== activeSpeechToken) {
        if (token === activeSpeechToken) {
          speakTextEngine(clean, { ...opts, inworldVoiceEnabled: false, naturalStudioVoice: false });
        }
        return;
      }
      const data = (await res.json()) as { audioUrl?: string; audioDataUrl?: string };
      if (!data.audioDataUrl && !data.audioUrl) {
        if (token === activeSpeechToken) {
          speakTextEngine(clean, { ...opts, inworldVoiceEnabled: false, naturalStudioVoice: false });
        }
        return;
      }
      audioPayload = {
        audioUrl: data.audioUrl || data.audioDataUrl || '',
        audioDataUrl: data.audioDataUrl,
      };
      ttsCache.set(cacheKey, audioPayload);
    }

    if (token !== activeSpeechToken) return;

    const fallbackToDevice = () => {
      if (token === activeSpeechToken) {
        speakTextEngine(clean, { ...opts, inworldVoiceEnabled: false, naturalStudioVoice: false });
      }
    };

    if (Platform.OS === 'web') {
      const audio = getSharedWebAudio();
      if (!audio) {
        fallbackToDevice();
        return;
      }
      audio.muted = false;
      audio.volume = 1.0;
      audio.src = audioPayload.audioDataUrl || audioPayload.audioUrl;
      audio.playbackRate = Math.max(0.7, Math.min(1.5, rate));
      audio.onplay = () => {
        if (token === activeSpeechToken) opts.onStart?.();
      };
      audio.onended = () => {
        if (token === activeSpeechToken) opts.onDone?.();
      };
      audio.onerror = () => {
        fallbackToDevice();
      };
      audio.load();
      try {
        await audio.play();
      } catch {
        fallbackToDevice();
      }
      return;
    }

    const nativeUri = audioPayload.audioUrl || audioPayload.audioDataUrl || '';
    if (!nativeUri) {
      fallbackToDevice();
      return;
    }
    const player = createAudioPlayer({ uri: nativeUri });
    activeNativePlayer = player;
    let started = false;
    const startWatchdog = setTimeout(() => {
      if (!started && token === activeSpeechToken) {
        try {
          player.pause();
          player.remove();
        } catch {}
        if (activeNativePlayer === player) activeNativePlayer = null;
        fallbackToDevice();
      }
    }, 5500);
    const sub = player.addListener('playbackStatusUpdate', (status) => {
      if (token !== activeSpeechToken) {
        clearTimeout(startWatchdog);
        sub.remove();
        return;
      }
      if (status.playing && !started) {
        started = true;
        clearTimeout(startWatchdog);
        opts.onStart?.();
      }
      if (status.didJustFinish) {
        clearTimeout(startWatchdog);
        sub.remove();
        if (activeNativePlayer === player) {
          try {
            player.remove();
          } catch {}
          activeNativePlayer = null;
        }
        opts.onDone?.();
      }
    });
    player.play();
  } catch {
    if (token === activeSpeechToken) {
      speakTextEngine(clean, { ...opts, inworldVoiceEnabled: false, naturalStudioVoice: false });
    }
  }
}

/**
 * Hybrid Speech Engine:
 * - DEFAULT (all cloud toggles OFF): Fast device TTS (speechSynthesis / expo-speech).
 * - INWORLD (inworldVoiceEnabled = true): Ultra-low-latency Inworld TTS-2 Flash (20ms TTFB).
 * - ATLAS STUDIO (naturalStudioVoice = true): Atlas Cloud xai/tts-v1.
 */
export function speakTextEngine(rawText: string, opts: SpeakOptions = {}): void {
  const clean = rawText.replace(/\s+/g, ' ').trim();
  if (!clean) {
    opts.onDone?.();
    return;
  }

  const lang = opts.language ?? 'en-US';
  const pitch = Math.max(0.75, Math.min(1.4, opts.pitch ?? 1.02));
  const rate = Math.max(0.6, Math.min(1.6, opts.rate ?? 1.0));
  const startedAt = Date.now();

  stopSpeechEngine();
  const token = activeSpeechToken;

  // Optional Inworld AI Voice (20ms TTFB, selectable character voices)
  if (opts.inworldVoiceEnabled === true) {
    opts.onSentence?.(clean);
    void speakWithInworld(clean, rate, token, opts);
    return;
  }

  // Optional Atlas Cloud Studio Voice (ONLY when explicitly enabled by user)
  if (opts.naturalStudioVoice === true) {
    opts.onSentence?.(clean);
    void speakWithAtlasStudio(clean, lang, rate, token, startedAt, opts);
    return;
  }

  // DEFAULT FAST MODE: Restored 7713a96~1 sentence-by-sentence device TTS (ZERO Atlas calls)
  const sentences = clean.match(/[^.!?]+[.!?]*/g)?.map((s) => s.trim()).filter(Boolean) ?? [clean];

  if (Platform.OS === 'web' && typeof window !== 'undefined' && 'speechSynthesis' in window) {
    let idx = 0;

    const speakNext = () => {
      if (token !== activeSpeechToken || idx >= sentences.length) {
        if (token === activeSpeechToken) opts.onDone?.();
        return;
      }
      const rawSentence = sentences[idx];
      opts.onSentence?.(rawSentence);
      const spokenSentence = formatSpeechForMath(rawSentence);
      const u = new SpeechSynthesisUtterance(spokenSentence);
      u.lang = lang;
      u.pitch = pitch;
      u.rate = rate;
      const chosenVoice = pickWebVoice(lang, opts.deviceVoiceIdentifier);
      if (chosenVoice) u.voice = chosenVoice;

      u.onstart = () => {
        if (token !== activeSpeechToken) return;
        if (idx === 0) {
          lastDiagnostics = {
            ttsProvider: 'device-speech-synthesis',
            language: lang,
            voiceIdentifier: chosenVoice?.voiceURI || chosenVoice?.name,
            timeToFirstAudioMs: Date.now() - startedAt,
            atlasRequestCount: atlasRequestCounter,
          };
          opts.onStart?.();
        }
      };
      u.onend = () => {
        if (token !== activeSpeechToken) return;
        idx += 1;
        speakNext();
      };
      u.onerror = () => {
        if (token === activeSpeechToken) opts.onError?.();
      };
      try {
        window.speechSynthesis.speak(u);
      } catch {
        if (token === activeSpeechToken) opts.onError?.();
      }
    };

    speakNext();
    return;
  }

  // Native iOS / Android via expo-speech (sentence-by-sentence for instant start & clean interruption)
  let idx = 0;
  const speakNativeNext = () => {
    if (token !== activeSpeechToken || idx >= sentences.length) {
      if (token === activeSpeechToken) opts.onDone?.();
      return;
    }
    const rawSentence = sentences[idx];
    opts.onSentence?.(rawSentence);
    Speech.speak(formatSpeechForMath(rawSentence), {
      language: lang,
      pitch,
      rate,
      ...(opts.deviceVoiceIdentifier ? { voice: opts.deviceVoiceIdentifier } : {}),
      onStart: () => {
        if (token !== activeSpeechToken) return;
        if (idx === 0) {
          lastDiagnostics = {
            ttsProvider: 'expo-speech',
            language: lang,
            voiceIdentifier: opts.deviceVoiceIdentifier,
            timeToFirstAudioMs: Date.now() - startedAt,
            atlasRequestCount: atlasRequestCounter,
          };
          opts.onStart?.();
        }
      },
      onDone: () => {
        if (token !== activeSpeechToken) return;
        idx += 1;
        speakNativeNext();
      },
      onError: () => {
        if (token === activeSpeechToken) opts.onError?.();
      },
    });
  };

  speakNativeNext();
}
