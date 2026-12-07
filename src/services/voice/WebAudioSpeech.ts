import { Platform } from 'react-native';
import * as Speech from 'expo-speech';
import { createAudioPlayer, AudioPlayer } from 'expo-audio';
import { formatSpeechForMath } from './MathPronunciationHelper';

let unlocked = false;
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

/**
 * Call synchronously inside a button onPress handler (BEFORE any await)
 * so Android Chrome & iOS Safari allow audio/speech playback after async AI calls.
 */
export function unlockSpeechEngine(): void {
  if (unlocked) return;
  if (Platform.OS === 'web' && typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      const u = new SpeechSynthesisUtterance(' ');
      u.volume = 0;
      u.rate = 2;
      window.speechSynthesis.speak(u);
      window.speechSynthesis.getVoices();
      unlocked = true;
    } catch {
      // ignore
    }
  } else {
    unlocked = true;
  }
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

  if (Platform.OS === 'web' && typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {}
  } else {
    try {
      Speech.stop();
    } catch {}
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

function pickWebVoice(lang: string): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices || voices.length === 0) return null;
  const exact = voices.find((v) => v.lang.toLowerCase() === lang.toLowerCase());
  if (exact) return exact;
  const prefix = lang.split('-')[0].toLowerCase();
  return voices.find((v) => v.lang.toLowerCase().startsWith(prefix)) ?? voices[0];
}

function speakWithDeviceFallback(
  clean: string,
  sentences: string[],
  lang: string,
  pitch: number,
  rate: number,
  token: number,
  opts: SpeakOptions
): void {
  if (token !== activeSpeechToken) return;

  if (Platform.OS === 'web' && typeof window !== 'undefined' && 'speechSynthesis' in window) {
    let idx = 0;
    let cancelled = false;

    const speakNext = () => {
      if (cancelled || token !== activeSpeechToken || idx >= sentences.length) {
        if (!cancelled && token === activeSpeechToken) opts.onDone?.();
        return;
      }
      const rawSentence = sentences[idx];
      opts.onSentence?.(rawSentence);
      const spokenSentence = formatSpeechForMath(rawSentence);
      const u = new SpeechSynthesisUtterance(spokenSentence);
      u.lang = lang;
      u.pitch = pitch;
      u.rate = rate;
      const chosenVoice = pickWebVoice(lang);
      if (chosenVoice) u.voice = chosenVoice;

      u.onstart = () => {
        if (idx === 0) opts.onStart?.();
      };
      u.onend = () => {
        idx += 1;
        speakNext();
      };
      u.onerror = () => {
        cancelled = true;
        opts.onError?.();
      };
      try {
        window.speechSynthesis.speak(u);
      } catch {
        cancelled = true;
        opts.onError?.();
      }
    };

    speakNext();
    return;
  }

  // Native iOS/Android fallback via expo-speech
  opts.onSentence?.(clean);
  Speech.speak(formatSpeechForMath(clean), {
    language: lang,
    pitch,
    rate,
    onStart: () => opts.onStart?.(),
    onDone: () => {
      if (token === activeSpeechToken) opts.onDone?.();
    },
    onError: () => {
      if (token === activeSpeechToken) opts.onError?.();
    },
  });
}

async function trySpeakWithAtlasCloud(
  clean: string,
  rate: number,
  token: number,
  opts: SpeakOptions
): Promise<boolean> {
  try {
    const spokenText = formatSpeechForMath(clean).slice(0, 950);
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timeoutId = controller ? setTimeout(() => controller.abort(), 9000) : null;

    const res = await fetch(
      `${resolveGatewayBase()}?route=${encodeURIComponent('atlas/tts')}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: spokenText,
          voice: opts.voice || 'Cherry',
          rate,
        }),
        ...(controller ? { signal: controller.signal } : {}),
      }
    );
    if (timeoutId) clearTimeout(timeoutId);
    if (!res.ok || token !== activeSpeechToken) return false;

    const data = (await res.json()) as { audioUrl?: string };
    if (!data.audioUrl || token !== activeSpeechToken) return false;

    opts.onSentence?.(clean);

    // 1. Web playback
    if (Platform.OS === 'web' && typeof Audio !== 'undefined') {
      return await new Promise<boolean>((resolve) => {
        const audio = new Audio(data.audioUrl);
        audio.playbackRate = Math.max(0.75, Math.min(1.5, rate));
        activeWebAudio = audio;
        audio.onplay = () => {
          if (token === activeSpeechToken) opts.onStart?.();
        };
        audio.onended = () => {
          if (activeWebAudio === audio) activeWebAudio = null;
          if (token === activeSpeechToken) opts.onDone?.();
          resolve(true);
        };
        audio.onerror = () => {
          if (activeWebAudio === audio) activeWebAudio = null;
          resolve(false);
        };
        audio.play().catch(() => {
          if (activeWebAudio === audio) activeWebAudio = null;
          resolve(false);
        });
      });
    }

    // 2. Native Android / iOS playback via expo-audio
    const player = createAudioPlayer({ uri: data.audioUrl });
    activeNativePlayer = player;
    return await new Promise<boolean>((resolve) => {
      let started = false;
      const sub = player.addListener('playbackStatusUpdate', (status) => {
        if (token !== activeSpeechToken) {
          sub.remove();
          resolve(true);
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
          resolve(true);
        }
      });
      try {
        player.play();
      } catch {
        sub.remove();
        if (activeNativePlayer === player) {
          try {
            player.remove();
          } catch {}
          activeNativePlayer = null;
        }
        resolve(false);
      }
    });
  } catch {
    return false;
  }
}

/**
 * Speaks text using Atlas Cloud Qwen Audio 3.1 TTS Flash first (Web + Android/iOS),
 * with seamless fallback to Web speechSynthesis / expo-speech when offline.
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

  stopSpeechEngine();
  const token = activeSpeechToken;

  const sentences = clean.match(/[^.!?]+[.!?]*/g)?.map((s) => s.trim()).filter(Boolean) ?? [clean];

  void trySpeakWithAtlasCloud(clean, rate, token, opts).then((played) => {
    if (!played && token === activeSpeechToken) {
      speakWithDeviceFallback(clean, sentences, lang, pitch, rate, token, opts);
    }
  });
}
