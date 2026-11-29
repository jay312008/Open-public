export type VoiceArchitecture = 'device' | 'nvidia' | 'atlas';

export interface SpeechRecognitionCallbacks {
  onInterim?: (transcript: string) => void;
  onFinal: (transcript: string) => void;
  onError?: (error: string) => void;
  onEnd?: () => void;
}

export interface SpeechRecognitionProvider {
  readonly providerName: string;
  readonly isAvailable: boolean;
  isListening: boolean;
  start(callbacks: SpeechRecognitionCallbacks): Promise<void>;
  stop(): void;
  abort(): void;
}

export interface SpeechSynthesisOptions {
  rate?: number;
  pitch?: number;
  language?: string;
  onDone?: () => void;
  onError?: (error: string) => void;
}

export interface SpeechSynthesisProvider {
  readonly providerName: string;
  readonly isAvailable: boolean;
  isPlaying: boolean;
  speak(text: string, options?: SpeechSynthesisOptions): Promise<void>;
  stop(): void;
  setRate(rate: number): void;
}

export interface VoiceArchitectureAdapters {
  architecture: VoiceArchitecture;
  asr: SpeechRecognitionProvider;
  tts: SpeechSynthesisProvider;
}
