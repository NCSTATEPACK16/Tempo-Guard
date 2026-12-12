/**
 * Tiny synthesized SFX + step-sequenced music for the prototypes.
 * Unlocks on first gesture (iOS); silent until then.
 */
type Wave = OscillatorType;

export interface Voice {
  wave: Wave;
  freq: number;
  to?: number;
  dur: number;
  vol?: number;
  noise?: boolean;
  filter?: number;
  delay?: number;
}

export class Synth {
  ctx: AudioContext | null = null;
  private master!: GainNode;
  private musicBus!: GainNode;
  private noiseBuf!: AudioBuffer;
  private seqTimer = 0;
  private step = 0;
  private nextTime = 0;
  rate = 1;
  muted = false;

  constructor() {
    const unlock = (): void => {
      this.init();
      void this.ctx?.resume();
    };
    addEventListener('pointerdown', unlock);
    addEventListener('keydown', unlock);
  }

  private init(): void {
    if (this.ctx) return;
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    this.ctx = new Ctx();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    const comp = this.ctx.createDynamicsCompressor();
    this.master.connect(comp).connect(this.ctx.destination);
    this.musicBus = this.ctx.createGain();
    this.musicBus.gain.value = 0.32;
    this.musicBus.connect(this.master);
    const len = this.ctx.sampleRate * 0.5;
    this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  }

  play(voices: Voice[] | Voice, bus?: GainNode, at?: number): void {
    if (!this.ctx || this.muted || this.ctx.state !== 'running') return;
    const ctx = this.ctx;
    for (const v of Array.isArray(voices) ? voices : [voices]) {
      const t0 = (at ?? ctx.currentTime) + (v.delay ?? 0);
      const g = ctx.createGain();
      const vol = v.vol ?? 0.3;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(vol, t0 + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + v.dur);
      let src: AudioScheduledSourceNode;
      if (v.noise) {
        const n = ctx.createBufferSource();
        n.buffer = this.noiseBuf;
        n.playbackRate.value = v.freq / 1000;
        src = n;
      } else {
        const o = ctx.createOscillator();
        o.type = v.wave;
        o.frequency.setValueAtTime(v.freq, t0);
        if (v.to) o.frequency.exponentialRampToValueAtTime(v.to, t0 + v.dur);
        src = o;
      }
      let node: AudioNode = src;
      if (v.filter) {
        const f = ctx.createBiquadFilter();
        f.type = 'lowpass';
        f.frequency.value = v.filter;
        node.connect(f);
        node = f;
      }
      node.connect(g).connect(bus ?? this.master);
      src.start(t0);
      src.stop(t0 + v.dur + 0.02);
    }
  }

  /**
   * Loop a pattern: each step is a list of [midi, wave, dur, vol] notes.
   * bpm is scaled by `rate` (time-slow lowers it).
   */
  music(pattern: [number, Wave, number, number][][], bpm: number): void {
    clearInterval(this.seqTimer);
    this.step = 0;
    this.nextTime = 0;
    this.seqTimer = window.setInterval(() => {
      if (!this.ctx || this.ctx.state !== 'running' || document.hidden) return;
      const spb = 60 / bpm / 4 / this.rate;
      if (this.nextTime < this.ctx.currentTime) this.nextTime = this.ctx.currentTime + 0.05;
      while (this.nextTime < this.ctx.currentTime + 0.2) {
        const notes = pattern[this.step % pattern.length] ?? [];
        for (const [m, wave, dur, vol] of notes) {
          const f = 440 * Math.pow(2, (m - 69) / 12) * (this.rate < 1 ? 0.94 : 1);
          this.play({ wave, freq: f, dur: dur * spb, vol, filter: wave === 'sawtooth' ? 1800 : undefined }, this.musicBus, this.nextTime);
        }
        this.nextTime += spb;
        this.step++;
      }
    }, 50);
  }

  stopMusic(): void {
    clearInterval(this.seqTimer);
  }
}

/** Shared SFX palette; games mix and pitch these. */
export const SFX = {
  swing: (p = 1): Voice[] => [{ wave: 'sine', freq: 900 * p, to: 300 * p, dur: 0.09, vol: 0.06, noise: true, filter: 3000 }],
  hit: (p = 1): Voice[] => [
    { wave: 'square', freq: 220 * p, to: 80 * p, dur: 0.1, vol: 0.18 },
    { wave: 'sine', freq: 1200, dur: 0.06, vol: 0.12, noise: true, filter: 2400 },
  ],
  heavy: (): Voice[] => [
    { wave: 'sawtooth', freq: 140, to: 40, dur: 0.25, vol: 0.25, filter: 900 },
    { wave: 'sine', freq: 600, dur: 0.18, vol: 0.18, noise: true, filter: 1200 },
  ],
  parry: (): Voice[] => [
    { wave: 'triangle', freq: 1568, dur: 0.35, vol: 0.22 },
    { wave: 'sine', freq: 2349, dur: 0.5, vol: 0.12, delay: 0.01 },
    { wave: 'square', freq: 3136, to: 2800, dur: 0.12, vol: 0.05 },
  ],
  block: (): Voice[] => [{ wave: 'square', freq: 330, to: 200, dur: 0.08, vol: 0.12, filter: 1400 }],
  dash: (): Voice[] => [{ wave: 'sine', freq: 3000, to: 600, dur: 0.14, vol: 0.08, noise: true, filter: 5000 }],
  hurt: (): Voice[] => [
    { wave: 'sawtooth', freq: 300, to: 90, dur: 0.22, vol: 0.2, filter: 1600 },
  ],
  coin: (p = 1): Voice[] => [
    { wave: 'square', freq: 988 * p, dur: 0.06, vol: 0.06 },
    { wave: 'square', freq: 1319 * p, dur: 0.12, vol: 0.06, delay: 0.05 },
  ],
  level: (): Voice[] => [523, 659, 784, 1047].map((f, i) => ({ wave: 'triangle' as Wave, freq: f, dur: 0.18, vol: 0.12, delay: i * 0.06 })),
  boom: (): Voice[] => [
    { wave: 'sine', freq: 120, to: 30, dur: 0.5, vol: 0.35 },
    { wave: 'sine', freq: 400, dur: 0.4, vol: 0.2, noise: true, filter: 700 },
  ],
  break: (): Voice[] => [
    { wave: 'square', freq: 196, to: 98, dur: 0.4, vol: 0.18 },
    { wave: 'triangle', freq: 1175, dur: 0.45, vol: 0.14, delay: 0.04 },
    { wave: 'sine', freq: 900, dur: 0.3, vol: 0.18, noise: true, filter: 3000 },
  ],
  warn: (): Voice[] => [{ wave: 'square', freq: 880, dur: 0.08, vol: 0.07 }, { wave: 'square', freq: 880, dur: 0.08, vol: 0.07, delay: 0.12 }],
  slow: (): Voice[] => [{ wave: 'sine', freq: 800, to: 160, dur: 0.6, vol: 0.2 }],
  buy: (): Voice[] => [{ wave: 'triangle', freq: 660, dur: 0.08, vol: 0.12 }, { wave: 'triangle', freq: 990, dur: 0.16, vol: 0.12, delay: 0.07 }],
  deny: (): Voice[] => [{ wave: 'square', freq: 140, dur: 0.14, vol: 0.1 }],
};
