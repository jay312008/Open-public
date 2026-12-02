import { Platform } from 'react-native';

export interface VoiceInputCallbacks {
  lang?: string;
  continuous?: boolean;
  onStart?: () => void;
  onResult: (transcript: string) => void;
  onEnd?: () => void;
  onError?: (message: string) => void;
}

export interface VoiceInputSession {
  stop: () => void;
  abort: () => void;
}

/**
 * Cross-platform speech-to-text starter:
 * - On Web: uses browser SpeechRecognition / webkitSpeechRecognition.
 * - On Native Android / iOS: uses expo-speech-recognition (real device microphone!).
 */
export async function startVoiceInput(
  callbacks: VoiceInputCallbacks
): Promise<VoiceInputSession | null> {
  const lang = callbacks.lang || 'en-US';
  const continuous = Boolean(callbacks.continuous);

  // 1. Web / Chrome / Safari
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    const SR =
      (window as unknown as { SpeechRecognition?: new () => unknown; webkitSpeechRecognition?: new () => unknown })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => unknown }).webkitSpeechRecognition;
    if (!SR) {
      callbacks.onError?.('Speech recognition is not supported in this browser.');
      return null;
    }
    const rec = new SR() as {
      lang: string;
      continuous: boolean;
      interimResults: boolean;
      onstart: () => void;
      onend: () => void;
      onerror: (e: { error?: string }) => void;
      onresult: (ev: {
        resultIndex: number;
        results: { length: number; [i: number]: { isFinal: boolean; [j: number]: { transcript: string } } };
      }) => void;
      start: () => void;
      stop: () => void;
      abort: () => void;
    };
    rec.lang = lang;
    rec.continuous = continuous;
    rec.interimResults = false;
    rec.onstart = () => callbacks.onStart?.();
    rec.onend = () => callbacks.onEnd?.();
    rec.onerror = (e) => callbacks.onError?.(e?.error || 'Voice recognition error');
    rec.onresult = (ev) => {
      for (let i = ev.resultIndex ?? 0; i < ev.results.length; i++) {
        const res = ev.results[i];
        const text = res?.[0]?.transcript?.trim();
        if (text && (!continuous || res.isFinal)) {
          callbacks.onResult(text);
        }
      }
    };
    rec.start();
    return {
      stop: () => {
        try {
          rec.stop();
        } catch {}
      },
      abort: () => {
        try {
          rec.abort();
        } catch {}
      },
    };
  }

  // 2. Native Android / iOS via expo-speech-recognition
  try {
    // Dynamic require keeps Node tests & web bundling safe
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require('expo-speech-recognition') as {
      ExpoSpeechRecognitionModule?: {
        requestPermissionsAsync: () => Promise<{ granted: boolean }>;
        start: (opts: { lang: string; interimResults: boolean; continuous: boolean }) => void;
        stop: () => void;
        abort: () => void;
        addListener: (event: string, cb: (ev: any) => void) => { remove: () => void };
      };
    };
    const SRMod = mod?.ExpoSpeechRecognitionModule;
    if (!SRMod) {
      callbacks.onError?.('Native speech recognition module is unavailable on this build.');
      return null;
    }

    const perm = await SRMod.requestPermissionsAsync();
    if (!perm.granted) {
      callbacks.onError?.('Microphone permission was denied. Please allow Microphone access in Android Settings.');
      return null;
    }

    const subs: { remove: () => void }[] = [];
    const cleanup = () => {
      subs.forEach((s) => {
        try {
          s.remove();
        } catch {}
      });
      subs.length = 0;
    };

    subs.push(
      SRMod.addListener('start', () => callbacks.onStart?.()),
      SRMod.addListener('result', (ev: { results?: { transcript?: string }[]; isFinal?: boolean }) => {
        const text = ev?.results?.[0]?.transcript?.trim();
        if (text && (ev?.isFinal !== false)) {
          callbacks.onResult(text);
        }
      }),
      SRMod.addListener('error', (ev: { message?: string; error?: string }) => {
        cleanup();
        callbacks.onError?.(ev?.message || ev?.error || 'Could not recognize speech.');
      }),
      SRMod.addListener('end', () => {
        cleanup();
        callbacks.onEnd?.();
      })
    );

    SRMod.start({
      lang,
      interimResults: false,
      continuous,
    });

    return {
      stop: () => {
        try {
          SRMod.stop();
        } catch {}
        cleanup();
      },
      abort: () => {
        try {
          SRMod.abort();
        } catch {}
        cleanup();
      },
    };
  } catch (err) {
    callbacks.onError?.(err instanceof Error ? err.message : 'Native voice input failed.');
    return null;
  }
}
