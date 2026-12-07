import { Platform } from 'react-native';
import {
  SpeechRecognitionCallbacks,
  SpeechRecognitionProvider,
  SpeechSynthesisOptions,
  SpeechSynthesisProvider,
} from './VoiceProviderTypes';
import {
  DeviceSpeechRecognitionProvider,
  DeviceSpeechSynthesisProvider,
} from './DeviceVoiceAdapter';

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
 * Architecture B: Atlas Cloud Live Voice Adapter
 * - LLM: Atlas Cloud (deepseek-ai/deepseek-v4-flash) via /api/ai
 * - TTS: Atlas Cloud Qwen Audio 3.1 TTS Flash ($0.003 / 1k chars) via /api/ai?route=atlas/tts
 *   with seamless fallback to device TTS if offline or unconfigured.
 * - ASR: Native device ASR piped into Atlas Cloud Live Teacher reasoning.
 */
export class AtlasSpeechRecognitionProvider implements SpeechRecognitionProvider {
  readonly providerName = 'Atlas Cloud Voice (Device ASR + Atlas LLM)';
  isListening = false;
  private fallback = new DeviceSpeechRecognitionProvider();

  get isAvailable(): boolean {
    return this.fallback.isAvailable;
  }

  async start(callbacks: SpeechRecognitionCallbacks): Promise<void> {
    this.isListening = true;
    return this.fallback.start({
      ...callbacks,
      onEnd: () => {
        this.isListening = false;
        callbacks.onEnd?.();
      },
      onError: (err) => {
        this.isListening = false;
        callbacks.onError?.(err);
      },
    });
  }

  stop(): void {
    this.fallback.stop();
    this.isListening = false;
  }

  abort(): void {
    this.fallback.abort();
    this.isListening = false;
  }
}

export class AtlasSpeechSynthesisProvider implements SpeechSynthesisProvider {
  readonly providerName = 'Atlas Cloud Qwen Audio 3.1 TTS Flash';
  readonly isAvailable = true;
  isPlaying = false;
  private rate = 1.0;
  private fallback = new DeviceSpeechSynthesisProvider();
  private activeWebAudio: HTMLAudioElement | null = null;

  setRate(rate: number): void {
    this.rate = rate;
    this.fallback.setRate(rate);
  }

  async speak(text: string, options?: SpeechSynthesisOptions): Promise<void> {
    const cleanText = text.trim();
    if (!cleanText) {
      options?.onDone?.();
      return;
    }

    this.stop();
    this.isPlaying = true;

    // On Web, try Atlas Cloud server-proxied TTS first, then fall back to device TTS
    if (Platform.OS === 'web' && typeof Audio !== 'undefined') {
      try {
        const res = await fetch(
          `${resolveGatewayBase()}?route=${encodeURIComponent('atlas/tts')}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              text: cleanText.slice(0, 900),
              rate: options?.rate ?? this.rate,
              language: options?.language ?? 'en-US',
            }),
          }
        );

        if (res.ok) {
          const data = (await res.json()) as { audioUrl?: string };
          if (data.audioUrl) {
            await new Promise<void>((resolve, reject) => {
              const audio = new Audio(data.audioUrl);
              audio.playbackRate = Math.max(0.75, Math.min(1.5, options?.rate ?? this.rate));
              this.activeWebAudio = audio;
              audio.onended = () => {
                this.isPlaying = false;
                this.activeWebAudio = null;
                options?.onDone?.();
                resolve();
              };
              audio.onerror = () => {
                this.isPlaying = false;
                this.activeWebAudio = null;
                reject(new Error('Atlas audio playback failed'));
              };
              audio.play().catch(reject);
            });
            return;
          }
        }
      } catch {
        // Fall through cleanly to device TTS
      }
    }

    return this.fallback.speak(cleanText, {
      ...options,
      rate: options?.rate ?? this.rate,
      onDone: () => {
        this.isPlaying = false;
        options?.onDone?.();
      },
      onError: (err) => {
        this.isPlaying = false;
        options?.onError?.(err);
      },
    });
  }

  stop(): void {
    if (this.activeWebAudio) {
      try {
        this.activeWebAudio.pause();
        this.activeWebAudio.currentTime = 0;
      } catch {}
      this.activeWebAudio = null;
    }
    this.fallback.stop();
    this.isPlaying = false;
  }
}
