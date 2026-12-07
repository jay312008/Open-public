import { Platform } from 'react-native';
import { createAudioPlayer, AudioPlayer } from 'expo-audio';
import { formatSpeechForMath } from './MathPronunciationHelper';

let activeWebAudio: HTMLAudioElement | null = null;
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

export function unlockSpeechEngine(): void {
  // No-op: Atlas Cloud audio plays via HTMLAudioElement / expo-audio directly
}

export function stopSpeechEngine(): void {
  activeSpeechToken += 1;

  if (activeWebAudio) {
    try {
      activeWebAudio.pause();
      activeWebAudio.currentTime = 0;
    } catch {}
    activeWebAudio = null;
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
 * Legacy robotic browser/device TTS fallback has been removed as requested.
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

      // 1. Web playback (HTML5 Audio)
      if (Platform.OS === 'web' && typeof Audio !== 'undefined') {
        const audio = new Audio(data.audioUrl);
        audio.playbackRate = rate;
        activeWebAudio = audio;
        audio.onplay = () => {
          if (token === activeSpeechToken) opts.onStart?.();
        };
        audio.onended = () => {
          if (activeWebAudio === audio) activeWebAudio = null;
          if (token === activeSpeechToken) opts.onDone?.();
        };
        audio.onerror = () => {
          if (activeWebAudio === audio) activeWebAudio = null;
          if (token === activeSpeechToken) opts.onError?.();
        };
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
