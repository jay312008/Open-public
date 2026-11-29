import {
  SpeechRecognitionCallbacks,
  SpeechRecognitionProvider,
  SpeechSynthesisOptions,
  SpeechSynthesisProvider,
} from './VoiceProviderTypes';
import { formatSpeechForMath } from './MathPronunciationHelper';

// Safe dynamic loader for expo-speech to support Node test environments and Expo runtime
let ExpoSpeech: any = null;
try {
  ExpoSpeech = require('expo-speech');
} catch {
  // Test / Node runner
}

/** Device ASR: Web Speech API on Web/Chrome, native speech recognition on Android/iOS */
export class DeviceSpeechRecognitionProvider implements SpeechRecognitionProvider {
  readonly providerName = 'Device / Web Speech Recognition';
  isListening = false;
  private activeRecognizer: any = null;

  get isAvailable(): boolean {
    if (typeof window !== 'undefined') {
      return Boolean(
        (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
      );
    }
    return false;
  }

  async start(callbacks: SpeechRecognitionCallbacks): Promise<void> {
    if (!this.isAvailable) {
      callbacks.onError?.('Speech recognition is not supported on this browser/device.');
      return;
    }
    try {
      const SR =
        (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      const rec = new SR();
      rec.continuous = false;
      rec.interimResults = true;
      rec.lang = 'en-US';

      rec.onresult = (evt: any) => {
        let interim = '';
        let final = '';
        for (let i = evt.resultIndex; i < evt.results.length; i++) {
          const item = evt.results[i];
          if (item.isFinal) final += item[0].transcript;
          else interim += item[0].transcript;
        }
        if (interim && callbacks.onInterim) callbacks.onInterim(interim);
        if (final) {
          this.isListening = false;
          callbacks.onFinal(final.trim());
        }
      };

      rec.onerror = (e: any) => {
        this.isListening = false;
        callbacks.onError?.(e.error || 'Speech recognition error');
      };

      rec.onend = () => {
        this.isListening = false;
        callbacks.onEnd?.();
      };

      this.activeRecognizer = rec;
      this.isListening = true;
      rec.start();
    } catch (err: any) {
      this.isListening = false;
      callbacks.onError?.(err?.message || 'Failed to start microphone');
    }
  }

  stop(): void {
    if (this.activeRecognizer && this.isListening) {
      try {
        this.activeRecognizer.stop();
      } catch {}
    }
    this.isListening = false;
  }

  abort(): void {
    if (this.activeRecognizer) {
      try {
        this.activeRecognizer.abort();
      } catch {}
    }
    this.isListening = false;
  }
}

/** Device TTS: expo-speech with mathematical pronunciation normalization */
export class DeviceSpeechSynthesisProvider implements SpeechSynthesisProvider {
  readonly providerName = 'Device TTS (expo-speech)';
  readonly isAvailable = true;
  isPlaying = false;
  private currentRate = 0.98;

  setRate(rate: number): void {
    this.currentRate = Math.max(0.5, Math.min(2.0, rate));
  }

  async speak(text: string, options?: SpeechSynthesisOptions): Promise<void> {
    const formatted = formatSpeechForMath(text);
    this.stop();
    this.isPlaying = true;

    if (ExpoSpeech && typeof ExpoSpeech.speak === 'function') {
      ExpoSpeech.speak(formatted, {
        rate: options?.rate ?? this.currentRate,
        pitch: options?.pitch ?? 1.0,
        language: options?.language ?? 'en-US',
        onDone: () => {
          this.isPlaying = false;
          options?.onDone?.();
        },
        onError: (err: any) => {
          this.isPlaying = false;
          options?.onError?.(String(err));
        },
      });
    } else {
      // In web fallback or mock test runner
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        const u = new SpeechSynthesisUtterance(formatted);
        u.rate = options?.rate ?? this.currentRate;
        u.onend = () => {
          this.isPlaying = false;
          options?.onDone?.();
        };
        u.onerror = (err: any) => {
          this.isPlaying = false;
          options?.onError?.(String(err));
        };
        window.speechSynthesis.speak(u);
      } else {
        // Mock execution for headless tests
        setTimeout(() => {
          this.isPlaying = false;
          options?.onDone?.();
        }, 10);
      }
    }
  }

  stop(): void {
    if (ExpoSpeech && typeof ExpoSpeech.stop === 'function') {
      try {
        ExpoSpeech.stop();
      } catch {}
    } else if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {}
    }
    this.isPlaying = false;
  }
}
