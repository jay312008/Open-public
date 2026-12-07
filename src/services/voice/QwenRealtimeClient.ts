import { Platform } from 'react-native';

export type QwenSessionState =
  | 'disconnected'
  | 'connecting'
  | 'connected'
  | 'listening'
  | 'speaking'
  | 'error';

export interface QwenRealtimeUsage {
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  turns: number;
}

export interface QwenVisualToolCall {
  callId: string;
  title: string;
  formula?: string;
  explanation: string;
  visualType?: 'formula' | 'diagram' | 'chart' | 'steps';
}

export interface QwenRealtimeCallbacks {
  onStateChange?: (state: QwenSessionState) => void;
  onTranscriptDelta?: (delta: string, fullText: string) => void;
  onTranscriptDone?: (fullText: string) => void;
  onUserSpeechStarted?: () => void;
  onVisualToolCall?: (tool: QwenVisualToolCall) => void;
  onUsageUpdate?: (usage: QwenRealtimeUsage) => void;
  onError?: (message: string, code?: string) => void;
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

export async function testQwenCloudConnection(): Promise<{
  ok: boolean;
  status: 'connected' | 'missing_key' | 'billing_or_auth_error' | 'network_error';
  message: string;
  model?: string;
  region?: string;
}> {
  try {
    const res = await fetch(
      `${resolveGatewayBase()}?route=${encodeURIComponent('qwen/test-connection')}`,
      { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }
    );
    const data = (await res.json()) as {
      ok?: boolean;
      status?: 'connected' | 'missing_key' | 'billing_or_auth_error' | 'network_error';
      message?: string;
      error?: string;
      model?: string;
      region?: string;
    };
    return {
      ok: Boolean(data.ok),
      status: data.status ?? (res.ok ? 'connected' : 'billing_or_auth_error'),
      message: data.message || data.error || `HTTP ${res.status}`,
      model: data.model,
      region: data.region,
    };
  } catch (err) {
    return {
      ok: false,
      status: 'network_error',
      message: err instanceof Error ? err.message : 'Network error reaching Learnly gateway.',
    };
  }
}

function float32ToPcm16Base64(float32: Float32Array): string {
  const pcm16 = new Int16Array(float32.length);
  for (let i = 0; i < float32.length; i++) {
    const s = Math.max(-1, Math.min(1, float32[i]));
    pcm16[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
  }
  const bytes = new Uint8Array(pcm16.buffer);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function pcm16Base64ToFloat32(base64: string): Float32Array {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const view = new DataView(bytes.buffer);
  const samples = Math.floor(len / 2);
  const out = new Float32Array(samples);
  for (let i = 0; i < samples; i++) {
    out[i] = view.getInt16(i * 2, true) / 32768;
  }
  return out;
}

/**
 * QwenCloud Real-Time Speech-to-Speech WebSocket Client (Singapore ap-southeast-1).
 * - Never holds or sees the permanent QWENCLOUD_API_KEY.
 * - Requests a short-lived ephemeral token from /api/ai?route=qwen/realtime-session.
 * - Streams 16kHz PCM16 mic audio -> receives 24kHz PCM16 audio + synchronized transcript
 *   + optional tool calls to trigger Learnly's existing whiteboard visualization engine.
 */
export class QwenRealtimeClient {
  private ws: WebSocket | null = null;
  private state: QwenSessionState = 'disconnected';
  private callbacks: QwenRealtimeCallbacks;
  private currentTranscript = '';
  private usage: QwenRealtimeUsage = { inputTokens: 0, outputTokens: 0, totalTokens: 0, turns: 0 };

  // Web Audio capture & low-latency PCM playback
  private playbackCtx: AudioContext | null = null;
  private nextPlayTime = 0;
  private activeSources: AudioBufferSourceNode[] = [];
  private micStream: MediaStream | null = null;
  private micCtx: AudioContext | null = null;
  private micProcessor: ScriptProcessorNode | null = null;

  constructor(callbacks: QwenRealtimeCallbacks = {}) {
    this.callbacks = callbacks;
  }

  getState(): QwenSessionState {
    return this.state;
  }

  getUsage(): QwenRealtimeUsage {
    return { ...this.usage };
  }

  private setState(next: QwenSessionState) {
    this.state = next;
    this.callbacks.onStateChange?.(next);
  }

  async connect(opts: {
    instructions: string;
    voice?: string;
    language?: string;
  }): Promise<boolean> {
    this.disconnect();
    this.setState('connecting');

    try {
      const res = await fetch(
        `${resolveGatewayBase()}?route=${encodeURIComponent('qwen/realtime-session')}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            voice: opts.voice || 'Cherry',
            language: opts.language || 'en',
          }),
        }
      );

      const data = (await res.json()) as {
        token?: string;
        wsUrl?: string;
        model?: string;
        error?: string;
        code?: string;
      };

      if (!res.ok || !data.token || !data.wsUrl) {
        const msg =
          data.error ||
          'QwenCloud Real-Time session unavailable (verify QWENCLOUD_API_KEY & billing).';
        this.setState('error');
        this.callbacks.onError?.(msg, data.code);
        return false;
      }

      // Connect WebSocket with ephemeral token (browsers pass auth via subprotocol or query)
      const wsUrlWithToken = `${data.wsUrl}${data.wsUrl.includes('?') ? '&' : '?'}api_key=${encodeURIComponent(data.token)}`;
      const ws = new WebSocket(wsUrlWithToken);
      this.ws = ws;

      return await new Promise<boolean>((resolve) => {
        const connectTimeout = setTimeout(() => {
          this.setState('error');
          this.callbacks.onError?.('QwenCloud WebSocket connection timed out.');
          this.disconnect();
          resolve(false);
        }, 10000);

        ws.onopen = () => {
          clearTimeout(connectTimeout);
          this.setState('connected');
          this.sendSessionUpdate(opts.instructions, opts.voice);
          resolve(true);
        };

        ws.onmessage = (ev) => {
          this.handleServerEvent(ev.data);
        };

        ws.onerror = () => {
          clearTimeout(connectTimeout);
          this.setState('error');
          this.callbacks.onError?.(
            'QwenCloud Real-Time WebSocket error. Falling back to fast device voice.'
          );
          resolve(false);
        };

        ws.onclose = () => {
          clearTimeout(connectTimeout);
          if (this.state !== 'disconnected') {
            this.setState('disconnected');
          }
          this.stopMicCapture();
        };
      });
    } catch (err) {
      this.setState('error');
      this.callbacks.onError?.(
        err instanceof Error ? err.message : 'Failed to initialize QwenCloud session.'
      );
      return false;
    }
  }

  private sendJson(payload: Record<string, unknown>) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload));
    }
  }

  private sendSessionUpdate(instructions: string, voice?: string) {
    const safeVoice = voice && voice !== 'Cherry' ? voice : 'longanqian_v3.1';
    this.sendJson({
      event_id: `evt_session_${Date.now()}`,
      type: 'session.update',
      session: {
        modalities: ['text', 'audio'],
        voice: safeVoice,
        instructions,
        input_audio_format: 'pcm16',
        output_audio_format: 'pcm16',
        turn_detection: {
          type: 'server_vad',
          threshold: 0.5,
          silence_duration_ms: 600,
        },
        tools: [
          {
            type: 'function',
            name: 'render_whiteboard_visual',
            description:
              'Display a formula, step-by-step derivation, diagram, or chart on Learnly whiteboard ONLY when a visual genuinely helps the student understand.',
            parameters: {
              type: 'object',
              properties: {
                title: { type: 'string', description: 'Short card title' },
                formula: { type: 'string', description: 'Optional math/science formula' },
                explanation: { type: 'string', description: 'Concise visual explanation' },
                visualType: {
                  type: 'string',
                  enum: ['formula', 'diagram', 'chart', 'steps'],
                },
              },
              required: ['title', 'explanation'],
            },
          },
        ],
      },
    });
  }

  async startMicCapture(): Promise<boolean> {
    if (Platform.OS !== 'web' || typeof navigator === 'undefined' || !navigator.mediaDevices) {
      return false;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { sampleRate: 16000, channelCount: 1, echoCancellation: true, noiseSuppression: true },
      });
      this.micStream = stream;
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx({ sampleRate: 16000 });
      this.micCtx = ctx;
      const source = ctx.createMediaStreamSource(stream);
      const processor = ctx.createScriptProcessor(4096, 1, 1);
      this.micProcessor = processor;

      processor.onaudioprocess = (e) => {
        if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
        const input = e.inputBuffer.getChannelData(0);
        const b64 = float32ToPcm16Base64(input);
        this.sendJson({
          event_id: `evt_aud_${Date.now()}`,
          type: 'input_audio_buffer.append',
          audio: b64,
        });
      };

      source.connect(processor);
      processor.connect(ctx.destination);
      this.setState('listening');
      return true;
    } catch {
      this.callbacks.onError?.('Microphone permission denied or unavailable.');
      return false;
    }
  }

  stopMicCapture() {
    if (this.micProcessor) {
      try {
        this.micProcessor.disconnect();
      } catch {}
      this.micProcessor = null;
    }
    if (this.micCtx) {
      try {
        void this.micCtx.close();
      } catch {}
      this.micCtx = null;
    }
    if (this.micStream) {
      this.micStream.getTracks().forEach((t) => t.stop());
      this.micStream = null;
    }
  }

  sendTextMessage(text: string) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.interrupt();
    this.sendJson({
      event_id: `evt_msg_${Date.now()}`,
      type: 'conversation.item.create',
      item: {
        type: 'message',
        role: 'user',
        content: [{ type: 'input_text', text }],
      },
    });
    this.sendJson({
      event_id: `evt_resp_${Date.now()}`,
      type: 'response.create',
    });
  }

  interrupt() {
    this.flushPlayback();
    this.sendJson({
      event_id: `evt_cancel_${Date.now()}`,
      type: 'response.cancel',
    });
  }

  private flushPlayback() {
    for (const src of this.activeSources) {
      try {
        src.stop();
      } catch {}
    }
    this.activeSources = [];
    if (this.playbackCtx) {
      this.nextPlayTime = this.playbackCtx.currentTime;
    }
  }

  private enqueuePcm24kAudio(base64Delta: string) {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!this.playbackCtx) {
        this.playbackCtx = new AudioCtx({ sampleRate: 24000 });
        this.nextPlayTime = this.playbackCtx.currentTime;
      }
      if (this.playbackCtx.state === 'suspended') {
        void this.playbackCtx.resume();
      }
      const samples = pcm16Base64ToFloat32(base64Delta);
      if (samples.length === 0) return;
      const buffer = this.playbackCtx.createBuffer(1, samples.length, 24000);
      buffer.getChannelData(0).set(samples);
      const src = this.playbackCtx.createBufferSource();
      src.buffer = buffer;
      src.connect(this.playbackCtx.destination);
      const startAt = Math.max(this.playbackCtx.currentTime, this.nextPlayTime);
      src.start(startAt);
      this.nextPlayTime = startAt + buffer.duration;
      this.activeSources.push(src);
      src.onended = () => {
        this.activeSources = this.activeSources.filter((s) => s !== src);
      };
    } catch {
      // non-fatal audio decode
    }
  }

  private handleServerEvent(raw: unknown) {
    if (typeof raw !== 'string') return;
    let evt: Record<string, any>;
    try {
      evt = JSON.parse(raw);
    } catch {
      return;
    }

    switch (evt.type) {
      case 'input_audio_buffer.speech_started':
        this.flushPlayback();
        this.setState('listening');
        this.callbacks.onUserSpeechStarted?.();
        break;

      case 'response.audio.delta':
        if (typeof evt.delta === 'string') {
          if (this.state !== 'speaking') this.setState('speaking');
          this.enqueuePcm24kAudio(evt.delta);
        }
        break;

      case 'response.audio_transcript.delta':
      case 'response.text.delta':
        if (typeof evt.delta === 'string') {
          this.currentTranscript += evt.delta;
          this.callbacks.onTranscriptDelta?.(evt.delta, this.currentTranscript);
        }
        break;

      case 'response.audio_transcript.done':
      case 'response.text.done': {
        const finalTxt = typeof evt.transcript === 'string' ? evt.transcript : this.currentTranscript;
        this.callbacks.onTranscriptDone?.(finalTxt);
        this.currentTranscript = '';
        break;
      }

      case 'response.function_call_arguments.done':
        if (evt.name === 'render_whiteboard_visual' && typeof evt.arguments === 'string') {
          try {
            const args = JSON.parse(evt.arguments);
            this.callbacks.onVisualToolCall?.({
              callId: String(evt.call_id || Date.now()),
              title: String(args.title || 'Visual Explanation'),
              formula: args.formula ? String(args.formula) : undefined,
              explanation: String(args.explanation || ''),
              visualType: args.visualType,
            });
            // Send tool acknowledgment so Qwen continues speaking smoothly
            this.sendJson({
              type: 'conversation.item.create',
              item: {
                type: 'function_call_output',
                call_id: evt.call_id,
                output: JSON.stringify({ displayed: true }),
              },
            });
            this.sendJson({ type: 'response.create' });
          } catch {}
        }
        break;

      case 'response.done': {
        const u = evt.response?.usage;
        if (u) {
          this.usage = {
            inputTokens: this.usage.inputTokens + (Number(u.input_tokens) || 0),
            outputTokens: this.usage.outputTokens + (Number(u.output_tokens) || 0),
            totalTokens: this.usage.totalTokens + (Number(u.total_tokens) || 0),
            turns: this.usage.turns + 1,
          };
          this.callbacks.onUsageUpdate?.(this.getUsage());
        }
        if (this.state === 'speaking') this.setState('listening');
        break;
      }

      case 'error': {
        const errMsg = evt.error?.message || 'QwenCloud Real-Time error';
        const errCode = evt.error?.code ? String(evt.error.code) : undefined;
        this.callbacks.onError?.(errMsg, errCode);
        break;
      }
    }
  }

  disconnect() {
    this.stopMicCapture();
    this.flushPlayback();
    if (this.playbackCtx) {
      try {
        void this.playbackCtx.close();
      } catch {}
      this.playbackCtx = null;
    }
    if (this.ws) {
      try {
        this.ws.onopen = null;
        this.ws.onmessage = null;
        this.ws.onerror = null;
        this.ws.onclose = null;
        this.ws.close();
      } catch {}
      this.ws = null;
    }
    this.currentTranscript = '';
    this.state = 'disconnected';
  }
}
