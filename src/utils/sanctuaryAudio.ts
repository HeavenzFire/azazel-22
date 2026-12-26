import { LandmarkId, WeatherId } from '../types/world';

/**
 * Procedural Web Audio ambient soundscape so Azazel's sanctuary reacts audibly
 * to wind, rain, water steps, hearth warmth, and the Triquetra Arch hum.
 * Strictly opt-in (created only when user toggles Sound On).
 */
export class SanctuaryAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private windGain: GainNode | null = null;
  private rainGain: GainNode | null = null;
  private archGain: GainNode | null = null;
  private hearthGain: GainNode | null = null;
  private enabled = false;

  public start(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      this.enabled = true;
      if (this.masterGain) {
        this.masterGain.gain.setTargetAtTime(0.42, this.ctx.currentTime, 0.25);
      }
      return;
    }

    const AudioCtor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtor) return;

    const ctx = new AudioCtor();
    const master = ctx.createGain();
    master.gain.value = 0.0001;
    master.connect(ctx.destination);

    // Reusable soft pink-ish noise buffer
    const bufferSize = ctx.sampleRate * 3;
    const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      data[i] = (lastOut + 0.028 * white) / 1.028;
      lastOut = data[i];
      data[i] *= 2.8;
    }

    // Wind bed
    const windSrc = ctx.createBufferSource();
    windSrc.buffer = noiseBuffer;
    windSrc.loop = true;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 340;
    windFilter.Q.value = 0.9;
    const windGain = ctx.createGain();
    windGain.gain.value = 0.14;
    windSrc.connect(windFilter).connect(windGain).connect(master);
    windSrc.start();

    // Rain bed
    const rainSrc = ctx.createBufferSource();
    rainSrc.buffer = noiseBuffer;
    rainSrc.loop = true;
    const rainFilter = ctx.createBiquadFilter();
    rainFilter.type = 'highpass';
    rainFilter.frequency.value = 1150;
    const rainGain = ctx.createGain();
    rainGain.gain.value = 0.0001;
    rainSrc.connect(rainFilter).connect(rainGain).connect(master);
    rainSrc.start();

    // Hearth warm low rumble
    const hearthSrc = ctx.createBufferSource();
    hearthSrc.buffer = noiseBuffer;
    hearthSrc.loop = true;
    const hearthFilter = ctx.createBiquadFilter();
    hearthFilter.type = 'lowpass';
    hearthFilter.frequency.value = 180;
    const hearthGain = ctx.createGain();
    hearthGain.gain.value = 0.0001;
    hearthSrc.connect(hearthFilter).connect(hearthGain).connect(master);
    hearthSrc.start();

    // Amethyst Arch ethereal harmonic pad
    const archGain = ctx.createGain();
    archGain.gain.value = 0.0001;
    archGain.connect(master);
    [146.83, 220.0, 293.66].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      osc.type = idx === 1 ? 'triangle' : 'sine';
      osc.frequency.value = freq;
      const g = ctx.createGain();
      g.gain.value = idx === 0 ? 0.06 : 0.032;
      osc.connect(g).connect(archGain);
      osc.start();
    });

    this.ctx = ctx;
    this.masterGain = master;
    this.windGain = windGain;
    this.rainGain = rainGain;
    this.archGain = archGain;
    this.hearthGain = hearthGain;
    this.enabled = true;
    master.gain.setTargetAtTime(0.42, ctx.currentTime, 0.45);
  }

  public stop(): void {
    this.enabled = false;
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.25);
    }
  }

  public update(params: {
    weather: WeatherId;
    activeLandmark: LandmarkId | null;
    distHearth: number;
    distArch: number;
  }): void {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;

    const targetWind =
      params.weather === 'wind' ? 0.34 : params.weather === 'rain' ? 0.16 : 0.11;
    const targetRain = params.weather === 'rain' ? 0.24 : 0.0001;

    const hearthNear = Math.max(0, 1 - params.distHearth / 9.5);
    const archNear = Math.max(0, 1 - params.distArch / 10.0);

    this.windGain?.gain.setTargetAtTime(targetWind, now, 0.35);
    this.rainGain?.gain.setTargetAtTime(targetRain, now, 0.35);
    this.hearthGain?.gain.setTargetAtTime(0.0001 + hearthNear * 0.28, now, 0.25);
    this.archGain?.gain.setTargetAtTime(0.0001 + archNear * 0.22, now, 0.3);
  }

  public playFootstep(surface: 'stone' | 'water' | 'moss'): void {
    if (!this.ctx || !this.enabled || !this.masterGain) return;
    const now = this.ctx.currentTime;

    if (surface === 'water') {
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      const base = 240 + Math.random() * 140;
      osc.frequency.setValueAtTime(base, now);
      osc.frequency.exponentialRampToValueAtTime(base * 1.45, now + 0.09);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.06, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
      osc.connect(gain).connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.17);
      return;
    }

    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    const startFreq = surface === 'stone' ? 160 + Math.random() * 40 : 95 + Math.random() * 25;
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.075);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(surface === 'stone' ? 0.065 : 0.04, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.085);
    osc.connect(gain).connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  public playDiscoveryChime(): void {
    if (!this.ctx || !this.enabled || !this.masterGain) return;
    const now = this.ctx.currentTime;
    [587.33, 880.0].forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, now + idx * 0.12);
      g.gain.linearRampToValueAtTime(0.07, now + idx * 0.12 + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.12 + 1.1);
      osc.connect(g).connect(this.masterGain);
      osc.start(now + idx * 0.12);
      osc.stop(now + idx * 0.12 + 1.15);
    });
  }

  public dispose(): void {
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
