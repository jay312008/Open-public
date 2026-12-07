import { Platform } from 'react-native';
import { createAudioPlayer, AudioPlayer } from 'expo-audio';
import { formatSpeechForMath } from './MathPronunciationHelper';

const SILENT_WAV_DATA_URI =
  'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';

let sharedWebAudio: HTMLAudioElement | null = null;
let webAudioUnlocked = false;
let activeNativePlayer: AudioPlayer | null = null;
let activeSpeechToken = 0;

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
 * so Chrome, Safari & Android Chrome allow Atlas Cloud MP3 playback after async fetch().
 */
export function unlockSpeechEngine(): void {
  if (Platform.OS !== 'web' || webAudioUnlocked) return;
  const audio = getSharedWebAudio();
  if (!audio) return;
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

export function stopSpeechEngine(): void {
  activeSpeechToken += 1;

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
  voice?: string;
  onStart?: () => void;
  onSentence?: (sentence: string) => void;
  onDone?: () => void;
  onError?: () => void;
}

/**
 * Atlas Cloud Exclusive Speech Engine (xai/tts-v1 via /api/ai?route=atlas/tts).
 * Uses a pre-unlocked shared HTMLAudioElement on Web (so Chrome/Safari never block
 * async playback) and expo-audio on Android/iOS native.
 */
export function speakTextEngine(rawText: string, opts: SpeakOptions = {}): void {
  const clean = rawText.replace(/\s+/g, ' ').trim();
  if (!clean) {
    opts.onDone?.();
    return;
  }

  const lang = (opts.language ?? 'en-US').slice(0, 2).toLowerCase() || 'en';
  const rate = Math.max(0.7, Math.min(1.5, opts.rate ?? 1.0));

  stopSpeechEngine();
  const token = activeSpeechToken;
  opts.onSentence?.(clean);

  void (async () => {
    try {
      const spokenText = formatSpeechForMath(clean).slice(0, 1200);
      const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timeoutId = controller ? setTimeout(() => controller.abort(), 14000) : null;

      const res = await fetch(
        `${resolveGatewayBase()}?route=${encodeURIComponent('atlas/tts')}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text: spokenText,
            voice: opts.voice || 'ara',
            language: lang,
            rate,
          }),
          ...(controller ? { signal: controller.signal } : {}),
        }
      );
      if (timeoutId) clearTimeout(timeoutId);
      if (!res.ok || token !== activeSpeechToken) {
        if (token === activeSpeechToken) opts.onError?.();
        return;
      }

      const data = (await res.json()) as { audioUrl?: string };
      if (!data.audioUrl || token !== activeSpeechToken) {
        if (token === activeSpeechToken) opts.onError?.();
        return;
      }

      // 1. Web playback using pre-unlocked shared HTMLAudioElement
      if (Platform.OS === 'web') {
        const audio = getSharedWebAudio();
        if (!audio) {
          if (token === activeSpeechToken) opts.onError?.();
          return;
        }
        audio.muted = false;
        audio.volume = 1.0;
        audio.src = data.audioUrl;
        audio.playbackRate = rate;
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

      // 2. Native Android / iOS playback (expo-audio)
      const player = createAudioPlayer({ uri: data.audioUrl });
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
  })();
}
