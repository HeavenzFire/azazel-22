/**
 * Web Audio WAV playback with real-time RMS lip-sync envelope + MediaRecorder mic helper.
 */

export interface VoicePlaybackCallbacks {
  onMouthLevel: (level: number) => void;
  onStart?: () => void;
  onEnd?: () => void;
  onError?: (message: string) => void;
}

class VoiceEngine {
  private ctx: AudioContext | null = null;
  private activeSource: AudioBufferSourceNode | null = null;
  private rafId = 0;
  private smoothedLevel = 0;

  private ensureContext(): AudioContext {
    if (!this.ctx || this.ctx.state === 'closed') {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public stop(): void {
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
    if (this.activeSource) {
      try {
        this.activeSource.onended = null;
        this.activeSource.stop();
      } catch {
        // already stopped
      }
      this.activeSource.disconnect();
      this.activeSource = null;
    }
    this.smoothedLevel = 0;
  }

  public async playWavBase64(
    audioBase64: string,
    rate: number,
    callbacks: VoicePlaybackCallbacks
  ): Promise<void> {
    this.stop();
    try {
      const ctx = this.ensureContext();
      const binary = atob(audioBase64);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
      }

      const audioBuffer = await ctx.decodeAudioData(bytes.buffer.slice(0));
      const source = ctx.createBufferSource();
      source.buffer = audioBuffer;
      source.playbackRate.value = Math.max(0.75, Math.min(1.35, rate));

      const analyser = ctx.createAnalyser();
      analyser.fftSize = 512;
      analyser.smoothingTimeConstant = 0.55;
      const samples = new Uint8Array(analyser.fftSize);

      source.connect(analyser);
      analyser.connect(ctx.destination);
      this.activeSource = source;

      const pump = () => {
        if (this.activeSource !== source) return;
        analyser.getByteTimeDomainData(samples);
        let sumSq = 0;
        for (let i = 0; i < samples.length; i++) {
          const v = (samples[i] - 128) / 128;
          sumSq += v * v;
        }
        const rms = Math.sqrt(sumSq / samples.length);
        // Speech RMS typically sits in 0.02..0.28 -> scale smoothly into 0..1 jaw/lip openness
        const target = Math.max(0, Math.min(1, (rms - 0.015) * 4.4));
        const coeff = target > this.smoothedLevel ? 0.55 : 0.25;
        this.smoothedLevel += (target - this.smoothedLevel) * coeff;
        callbacks.onMouthLevel(this.smoothedLevel);
        this.rafId = requestAnimationFrame(pump);
      };

      source.onended = () => {
        if (this.activeSource === source) {
          this.stop();
          callbacks.onMouthLevel(0);
          callbacks.onEnd?.();
        }
      };

      callbacks.onStart?.();
      source.start(0);
      this.rafId = requestAnimationFrame(pump);
    } catch (err) {
      this.stop();
      callbacks.onMouthLevel(0);
      callbacks.onError?.(err instanceof Error ? err.message : 'Unable to play generated speech.');
    }
  }
}

export const voiceEngine = new VoiceEngine();

export interface MicRecordingHandle {
  stop: () => Promise<{ audioBase64: string; mimeType: string }>;
  cancel: () => void;
}

function pickSupportedAudioMime(): string {
  const candidates = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'];
  if (typeof MediaRecorder === 'undefined') return 'audio/webm';
  for (const mime of candidates) {
    if (MediaRecorder.isTypeSupported(mime)) return mime;
  }
  return '';
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const comma = result.indexOf(',');
      resolve(comma >= 0 ? result.slice(comma + 1) : result);
    };
    reader.onerror = () => reject(new Error('Failed to read recorded audio.'));
    reader.readAsDataURL(blob);
  });
}

export async function startMicRecording(): Promise<MicRecordingHandle> {
  if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
    throw new Error('Microphone recording is not supported in this browser.');
  }

  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const mime = pickSupportedAudioMime();
  const recorder = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
  const chunks: BlobPart[] = [];

  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) chunks.push(ev.data);
  };

  recorder.start();

  const stopTracks = () => {
    stream.getTracks().forEach((t) => t.stop());
  };

  return {
    stop: () =>
      new Promise<{ audioBase64: string; mimeType: string }>((resolve, reject) => {
        recorder.onerror = () => {
          stopTracks();
          reject(new Error('Microphone recording error.'));
        };
        recorder.onstop = async () => {
          stopTracks();
          try {
            const actualMime = recorder.mimeType || mime || 'audio/webm';
            const blob = new Blob(chunks, { type: actualMime });
            const audioBase64 = await blobToBase64(blob);
            resolve({ audioBase64, mimeType: actualMime });
          } catch (err) {
            reject(err instanceof Error ? err : new Error('Failed to encode audio.'));
          }
        };
        if (recorder.state !== 'inactive') {
          recorder.stop();
        } else {
          stopTracks();
          reject(new Error('Recorder was already stopped.'));
        }
      }),
    cancel: () => {
      recorder.onstop = null;
      if (recorder.state !== 'inactive') {
        try {
          recorder.stop();
        } catch {
          // ignore
        }
      }
      stopTracks();
    },
  };
}
