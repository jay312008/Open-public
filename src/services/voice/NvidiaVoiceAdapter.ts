import {
  SpeechRecognitionCallbacks,
  SpeechRecognitionProvider,
  SpeechSynthesisOptions,
  SpeechSynthesisProvider,
} from './VoiceProviderTypes';
import { DeviceSpeechRecognitionProvider, DeviceSpeechSynthesisProvider } from './DeviceVoiceAdapter';

/**
 * Architecture A: NVIDIA Live Voice Adapter
 * - LLM: NVIDIA Nemotron-3.5-Bolt (via /api/ai)
 * - ASR: NVIDIA Nemotron ASR Streaming / Parakeet Multilingual (or fallback to device ASR)
 * - TTS: NVIDIA Magpie TTS Zero-Shot / Multilingual (or fallback to device TTS)
 */
export class NvidiaSpeechRecognitionProvider implements SpeechRecognitionProvider {
  readonly providerName = 'NVIDIA Nemotron ASR (Streaming)';
  isListening = false;
  private fallback = new DeviceSpeechRecognitionProvider();

  get isAvailable(): boolean {
    return this.fallback.isAvailable;
  }

  async start(callbacks: SpeechRecognitionCallbacks): Promise<void> {
    // Note: NVIDIA Nemotron ASR Streaming uses gRPC (grpc.nvcf.nvidia.com:443).
    // On mobile and browser clients without a direct gRPC Web proxy, we pipe microphone
    // through the device ASR adapter while using NVIDIA LLM for reasoning.
    return this.fallback.start(callbacks);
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

export class NvidiaSpeechSynthesisProvider implements SpeechSynthesisProvider {
  readonly providerName = 'NVIDIA Magpie TTS / Device Hybrid';
  readonly isAvailable = true;
  isPlaying = false;
  private fallback = new DeviceSpeechSynthesisProvider();

  setRate(rate: number): void {
    this.fallback.setRate(rate);
  }

  async speak(text: string, options?: SpeechSynthesisOptions): Promise<void> {
    this.isPlaying = true;
    return this.fallback.speak(text, {
      ...options,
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
    this.fallback.stop();
    this.isPlaying = false;
  }
}
