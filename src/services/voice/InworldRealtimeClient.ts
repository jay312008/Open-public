// Inworld Realtime API WebRTC Client for Molly Live AI Teacher.
// All Inworld API credentials stay strictly on the Vercel backend (/api/ai?route=inworld/*).

import {
  MOLLY_WHITEBOARD_TOOL,
  WhiteboardToolArgs,
} from '@/services/teaching/MollyRealtimePrompt';

export type InworldRealtimeState =
  | 'idle'
  | 'connecting'
  | 'listening'
  | 'thinking'
  | 'speaking'
  | 'muted'
  | 'error';

export interface InworldRealtimeCallbacks {
  onStateChange?: (state: InworldRealtimeState) => void;
  onUserTranscript?: (text: string, isFinal: boolean) => void;
  onAssistantTextDelta?: (delta: string) => void;
  onAssistantTextDone?: (fullText: string) => void;
  onWhiteboardToolCall?: (args: WhiteboardToolArgs) => void;
  onConnected?: (meta: { callId: string; model: string; ttsModel: string }) => void;
  onError?: (message: string) => void;
}

export interface InworldRealtimeStartOptions {
  apiBaseUrl: string;
  instructions: string;
  voiceId?: string;
  language?: 'en' | 'fr';
  speakingRate?: number;
  initialPrompt?: string;
}

export class InworldRealtimeClient {
  private pc: RTCPeerConnection | null = null;
  private dc: RTCDataChannel | null = null;
  private micStream: MediaStream | null = null;
  private remoteAudioEl: HTMLAudioElement | null = null;
  private callId = '';
  private apiBaseUrl = '';
  private state: InworldRealtimeState = 'idle';
  private isMuted = false;
  private assistantTextBuffer = '';
  private callbacks: InworldRealtimeCallbacks;

  constructor(callbacks: InworldRealtimeCallbacks = {}) {
    this.callbacks = callbacks;
  }

  static isSupported(): boolean {
    return (
      typeof window !== 'undefined' &&
      typeof RTCPeerConnection !== 'undefined' &&
      typeof navigator !== 'undefined' &&
      Boolean(navigator.mediaDevices?.getUserMedia)
    );
  }

  private setState(next: InworldRealtimeState) {
    if (this.state === next) return;
    this.state = next;
    this.callbacks.onStateChange?.(next);
  }

  getState(): InworldRealtimeState {
    return this.state;
  }

  async connect(opts: InworldRealtimeStartOptions): Promise<void> {
    if (!InworldRealtimeClient.isSupported()) {
      const msg = 'WebRTC is not available in this runtime.';
      this.setState('error');
      this.callbacks.onError?.(msg);
      throw new Error(msg);
    }

    await this.disconnect();
    this.apiBaseUrl = opts.apiBaseUrl.replace(/\/$/, '');
    this.setState('connecting');

    try {
      // 1. Fetch ICE servers from our secure Vercel backend (no API key on client)
      const iceRes = await fetch(`${this.apiBaseUrl}/api/ai?route=inworld/ice-servers`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      const iceData = await iceRes.json().catch(() => ({}));
      if (!iceRes.ok) {
        throw new Error(iceData?.error || `Failed to load ICE servers (${iceRes.status})`);
      }

      const iceServers = Array.isArray(iceData.ice_servers) ? iceData.ice_servers : [];

      // 2. Capture microphone with echo cancellation & noise suppression for clean barge-in
      this.micStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });

      // 3. Create PeerConnection & attach mic track + remote audio playback
      const pc = new RTCPeerConnection({ iceServers });
      this.pc = pc;

      this.micStream.getAudioTracks().forEach((track) => {
        pc.addTrack(track, this.micStream!);
      });

      pc.ontrack = (event) => {
        const audio = document.createElement('audio');
        audio.autoplay = true;
        (audio as any).playsInline = true;
        audio.srcObject = new MediaStream([event.track]);
        audio.style.display = 'none';
        document.body.appendChild(audio);
        this.remoteAudioEl = audio;
        audio.play().catch(() => {
          // Autoplay already unlocked by user tap on Start Lesson
        });
      };

      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'failed' || pc.connectionState === 'disconnected') {
          this.setState('error');
          this.callbacks.onError?.('Live teacher connection interrupted. Tap Reconnect to resume.');
        }
      };

      // 4. Open oai-events DataChannel for Realtime JSON events & tool calls
      const dc = pc.createDataChannel('oai-events', { ordered: true });
      this.dc = dc;

      let resolvedModel = typeof iceData.model === 'string' && iceData.model ? iceData.model : 'openai/gpt-4o-mini';
      let resolvedTtsModel =
        typeof iceData.ttsModel === 'string' && iceData.ttsModel ? iceData.ttsModel : 'inworld-tts-2-flash';

      dc.onopen = () => {
        this.setState(this.isMuted ? 'muted' : 'listening');
        // Configure session over DataChannel (official Inworld WebRTC Quickstart pattern)
        this.sendEvent({
          type: 'session.update',
          session: {
            type: 'realtime',
            model: resolvedModel,
            instructions: opts.instructions,
            output_modalities: ['audio', 'text'],
            audio: {
              input: {
                transcription: { model: 'inworld/inworld-stt-1' },
                turn_detection: {
                  type: 'semantic_vad',
                  eagerness: 'high',
                  create_response: true,
                  interrupt_response: true,
                },
              },
              output: {
                model: resolvedTtsModel,
                voice: opts.voiceId || 'Sarah',
                speed: typeof opts.speakingRate === 'number' ? opts.speakingRate : 1.0,
              },
            },
            tools: [MOLLY_WHITEBOARD_TOOL],
          },
        });
        if (opts.initialPrompt) {
          this.sendTextMessage(opts.initialPrompt);
        }
      };

      dc.onmessage = (event) => {
        this.handleServerEvent(event.data);
      };

      dc.onerror = () => {
        this.callbacks.onError?.('Realtime data channel error.');
      };

      // 5. Create SDP offer & gather ICE candidates (max 2.5s)
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);

      await new Promise<void>((resolve) => {
        if (pc.iceGatheringState === 'complete') {
          resolve();
          return;
        }
        let timer: ReturnType<typeof setTimeout> | null = null;
        const done = () => {
          if (timer) clearTimeout(timer);
          resolve();
        };
        pc.onicecandidate = (e) => {
          if (e.candidate) {
            if (timer) clearTimeout(timer);
            timer = setTimeout(done, 400);
          }
        };
        pc.onicegatheringstatechange = () => {
          if (pc.iceGatheringState === 'complete') done();
        };
        setTimeout(done, 2500);
      });

      const localSdp = pc.localDescription?.sdp || offer.sdp || '';

      // 6. Negotiate WebRTC call through our Vercel backend (clean SDP-only, keeps INWORLD key server-side)
      const callRes = await fetch(`${this.apiBaseUrl}/api/ai?route=inworld/realtime-call`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sdp: localSdp }),
      });

      const callData = await callRes.json().catch(() => ({}));
      if (!callRes.ok || !callData?.sdp) {
        throw new Error(callData?.error || `Failed to create Inworld Realtime call (${callRes.status})`);
      }

      if (typeof callData.model === 'string' && callData.model) resolvedModel = callData.model;
      if (typeof callData.ttsModel === 'string' && callData.ttsModel) resolvedTtsModel = callData.ttsModel;
      this.callId = callData.id || '';
      await pc.setRemoteDescription({ type: 'answer', sdp: callData.sdp });

      this.callbacks.onConnected?.({
        callId: this.callId,
        model: resolvedModel,
        ttsModel: resolvedTtsModel,
      });
    } catch (err: any) {
      await this.disconnect();
      const msg = err?.message || 'Could not connect to Inworld Realtime.';
      this.setState('error');
      this.callbacks.onError?.(msg);
      throw err;
    }
  }

  private sendEvent(payload: Record<string, unknown>) {
    if (this.dc && this.dc.readyState === 'open') {
      this.dc.send(JSON.stringify(payload));
    }
  }

  private handleServerEvent(raw: string) {
    let msg: any;
    try {
      msg = JSON.parse(raw);
    } catch {
      return;
    }

    switch (msg.type) {
      case 'input_audio_buffer.speech_started':
        // Student started speaking (including interrupting Molly mid-sentence)
        this.assistantTextBuffer = '';
        this.setState(this.isMuted ? 'muted' : 'listening');
        break;

      case 'input_audio_buffer.speech_stopped':
        this.setState('thinking');
        break;

      case 'conversation.item.input_audio_transcription.delta':
        if (typeof msg.delta === 'string') {
          this.callbacks.onUserTranscript?.(msg.delta, false);
        }
        break;

      case 'conversation.item.input_audio_transcription.completed':
        if (typeof msg.transcript === 'string' && msg.transcript.trim()) {
          this.callbacks.onUserTranscript?.(msg.transcript.trim(), true);
        }
        break;

      case 'response.created':
        this.assistantTextBuffer = '';
        this.setState('thinking');
        break;

      case 'output_audio_buffer.started':
        this.setState('speaking');
        break;

      case 'response.output_text.delta':
      case 'response.output_audio_transcript.delta':
        if (typeof msg.delta === 'string') {
          this.assistantTextBuffer += msg.delta;
          this.callbacks.onAssistantTextDelta?.(msg.delta);
          if (this.state !== 'speaking') this.setState('speaking');
        }
        break;

      case 'response.function_call_arguments.done':
        if (msg.name === 'update_whiteboard' && typeof msg.arguments === 'string') {
          try {
            const parsed = JSON.parse(msg.arguments) as WhiteboardToolArgs;
            if (parsed && parsed.label && parsed.content) {
              this.callbacks.onWhiteboardToolCall?.(parsed);
            }
          } catch {
            // Ignore malformed tool JSON
          }
          // Acknowledge tool execution so Molly continues her spoken explanation smoothly
          if (msg.call_id) {
            this.sendEvent({
              type: 'conversation.item.create',
              item: {
                type: 'function_call_output',
                call_id: msg.call_id,
                output: JSON.stringify({ status: 'displayed_on_whiteboard' }),
              },
            });
            this.sendEvent({ type: 'response.create' });
          }
        }
        break;

      case 'output_audio_buffer.stopped':
      case 'response.done':
        if (this.assistantTextBuffer.trim()) {
          this.callbacks.onAssistantTextDone?.(this.assistantTextBuffer.trim());
          this.assistantTextBuffer = '';
        }
        this.setState(this.isMuted ? 'muted' : 'listening');
        break;

      case 'error':
        if (msg.error?.message) {
          this.callbacks.onError?.(msg.error.message);
        }
        break;
    }
  }

  sendTextMessage(text: string) {
    const clean = text.trim();
    if (!clean) return;
    this.sendEvent({
      type: 'conversation.item.create',
      item: {
        type: 'message',
        role: 'user',
        content: [{ type: 'input_text', text: clean }],
      },
    });
    this.sendEvent({ type: 'response.create' });
  }

  interrupt() {
    this.sendEvent({ type: 'response.cancel' });
    this.sendEvent({ type: 'output_audio_buffer.clear' });
    this.assistantTextBuffer = '';
    this.setState(this.isMuted ? 'muted' : 'listening');
  }

  setMuted(muted: boolean) {
    this.isMuted = muted;
    if (this.micStream) {
      this.micStream.getAudioTracks().forEach((t) => {
        t.enabled = !muted;
      });
    }
    if (this.state !== 'idle' && this.state !== 'connecting' && this.state !== 'error') {
      this.setState(muted ? 'muted' : 'listening');
    }
  }

  async disconnect(): Promise<void> {
    const prevCallId = this.callId;
    const baseUrl = this.apiBaseUrl;
    this.callId = '';
    this.assistantTextBuffer = '';

    try {
      if (this.dc) {
        this.dc.close();
        this.dc = null;
      }
    } catch {}

    try {
      if (this.micStream) {
        this.micStream.getTracks().forEach((t) => t.stop());
        this.micStream = null;
      }
    } catch {}

    try {
      if (this.pc) {
        this.pc.close();
        this.pc = null;
      }
    } catch {}

    try {
      if (this.remoteAudioEl) {
        this.remoteAudioEl.pause();
        this.remoteAudioEl.srcObject = null;
        this.remoteAudioEl.remove();
        this.remoteAudioEl = null;
      }
    } catch {}

    this.setState('idle');

    if (prevCallId && baseUrl) {
      fetch(`${baseUrl}/api/ai?route=inworld/realtime-hangup`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ callId: prevCallId }),
      }).catch(() => {});
    }
  }
}
