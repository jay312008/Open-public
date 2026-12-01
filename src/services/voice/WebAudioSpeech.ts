import { Platform } from 'react-native';
import * as Speech from 'expo-speech';
import { formatSpeechForMath } from './MathPronunciationHelper';

let unlocked = false;

/**
 * Call synchronously inside a button onPress handler (BEFORE any await)
 * so Android Chrome & iOS Safari allow speechSynthesis after async AI calls.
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

/**
 * Speaks text cleanly on both Web (Android Chrome / Desktop / Safari) and Native (expo-speech),
 * normalizing math symbols and updating the floating speech bubble per sentence.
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

  // Split into short readable sentences so the floating speech bubble updates naturally
  const sentences = clean.match(/[^.!?]+[.!?]*/g)?.map((s) => s.trim()).filter(Boolean) ?? [clean];

  if (Platform.OS === 'web' && typeof window !== 'undefined' && 'speechSynthesis' in window) {
    let idx = 0;
    let cancelled = false;

    const speakNext = () => {
      if (cancelled || idx >= sentences.length) {
        if (!cancelled) opts.onDone?.();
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

  // Native iOS / Android via expo-speech
  opts.onStart?.();
  opts.onSentence?.(sentences[0]);
  Speech.speak(formatSpeechForMath(clean), {
    language: lang,
    pitch,
    rate,
    onDone: () => opts.onDone?.(),
    onError: () => opts.onError?.(),
  });
}
