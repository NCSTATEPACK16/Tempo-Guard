import { Rng } from '../../sim/rng';
import type { AudioEngine, AudioState, AudioVolumes } from './engine';

/** One synthesized voice. Times in seconds, frequencies in Hz. */
export interface Voice {
  wave: OscillatorType;
  freq: number;
  /** Glide target frequency. */
  to?: number;
  dur: number;
  vol?: number;
  /** Use filtered noise instead of an oscillator (freq sets the playback rate, /1000). */
  noise?: boolean;
  /** Low-pass cutoff. */
  filter?: number;
  delay?: number;
}

/** A music step: notes as [midi, wave, durationInSteps, volume]. */
export type MusicStep = [number, OscillatorType, number, number][];

export interface AudioNavigator {
  audioSession?: { type: string };
}

export interface SynthOptions {
  createContext?: () => AudioContext;
  nav?: AudioNavigator;
}

const LOOKAHEAD = 0.2;
const SCHEDULE_MS = 50;

function defaultContext(): AudioContext {
  const w = window as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext };
  const Ctx = w.AudioContext ?? w.webkitAudioContext;
  if (!Ctx) throw new Error('Web Audio unsupported');
  return new Ctx();
}

export function midiHz(n: number): number {
  return 440 * Math.pow(2, (n - 69) / 12);
}

/**
 * Code-generated audio: one-shot voices on an SFX bus and a step-sequenced loop on a music bus.
 * Silent until `unlock()` runs from a user gesture (iOS). Suspends when the tab is hidden.
 */
export class SynthAudio implements AudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private noiseBuf: AudioBuffer | null = null;
  private vol: AudioVolumes = { master: 0.8, sfx: 0.9, music: 0.5 };
  private rate = 1;
  private pattern: MusicStep[] | null = null;
  private bpm = 120;
  private step = 0;
  private nextTime = 0;
  private timer: ReturnType<typeof setInterval> | null = null;
  private readonly createContext: () => AudioContext;
  private readonly nav: AudioNavigator;
  private savedSessionType: string | null = null;
  private visHooked = false;

  constructor(opts: SynthOptions = {}) {
    this.createContext = opts.createContext ?? defaultContext;
    this.nav = opts.nav ?? (typeof navigator !== 'undefined' ? (navigator as unknown as AudioNavigator) : {});
  }

  get state(): AudioState {
    if (!this.ctx) return 'locked';
    return this.ctx.state === 'running' ? 'running' : 'suspended';
  }

  /** Install one-time listeners that unlock on the first pointer or key gesture. */
  unlockOnFirstGesture(target: EventTarget = window): void {
    const go = (): void => {
      void this.unlock();
    };
    target.addEventListener('pointerdown', go);
    target.addEventListener('keydown', go);
    target.addEventListener('touchend', go);
  }

  async unlock(): Promise<void> {
    if (!this.ctx) {
      const ctx = this.createContext();
      this.ctx = ctx;
      this.master = ctx.createGain();
      const comp = ctx.createDynamicsCompressor();
      this.master.connect(comp).connect(ctx.destination);
      this.sfxBus = ctx.createGain();
      this.musicBus = ctx.createGain();
      this.sfxBus.connect(this.master);
      this.musicBus.connect(this.master);
      const len = Math.floor(ctx.sampleRate * 0.5);
      this.noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = this.noiseBuf.getChannelData(0);
      const rng = new Rng(1234);
      for (let i = 0; i < d.length; i++) d[i] = rng.next() * 2 - 1;
      this.applyVolumes();
      this.hookVisibility();
    }
    // iOS reports 'interrupted' after calls, Siri or lock; both need resume() from a gesture.
    const st = this.ctx.state as string;
    if (st === 'suspended' || st === 'interrupted') {
      try {
        await this.ctx.resume();
      } catch {
        /* a later gesture retries */
      }
    }
  }

  private hookVisibility(): void {
    if (this.visHooked || typeof document === 'undefined') return;
    this.visHooked = true;
    document.addEventListener('visibilitychange', this.onVisibility);
  }

  private onVisibility = (): void => {
    if (!this.ctx) return;
    if (document.hidden) void this.ctx.suspend();
    else void this.ctx.resume().catch(() => undefined);
  };

  setVolumes(v: AudioVolumes): void {
    this.vol = { ...v };
    this.applyVolumes();
  }

  private applyVolumes(): void {
    if (!this.ctx || !this.master || !this.sfxBus || !this.musicBus) return;
    const t = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(this.vol.master * 0.6, t, 0.02);
    this.sfxBus.gain.setTargetAtTime(this.vol.sfx, t, 0.02);
    this.musicBus.gain.setTargetAtTime(this.vol.music * 0.5, t, 0.02);
  }

  setMusicRate(rate: number): void {
    this.rate = Math.max(0.25, rate);
  }

  setSoundInSilentMode(on: boolean): void {
    const s = this.nav.audioSession;
    if (!s) return;
    if (on) {
      if (this.savedSessionType === null) this.savedSessionType = s.type;
      s.type = 'playback';
    } else if (this.savedSessionType !== null) {
      s.type = this.savedSessionType;
      this.savedSessionType = null;
    }
  }

  /** Play voices on the SFX bus now (or at `at`). Silent while locked or suspended. */
  play(voices: Voice | Voice[], pitch = 1, at?: number): void {
    this.playOn(this.sfxBus, voices, pitch, at);
  }

  private playOn(bus: GainNode | null, voices: Voice | Voice[], pitch: number, at?: number): void {
    const ctx = this.ctx;
    if (!ctx || !bus || ctx.state !== 'running') return;
    for (const v of Array.isArray(voices) ? voices : [voices]) {
      const t0 = (at ?? ctx.currentTime) + (v.delay ?? 0);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(v.vol ?? 0.3, t0 + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + v.dur);
      let src: AudioScheduledSourceNode;
      if (v.noise && this.noiseBuf) {
        const n = ctx.createBufferSource();
        n.buffer = this.noiseBuf;
        n.playbackRate.value = (v.freq * pitch) / 1000;
        src = n;
      } else {
        const o = ctx.createOscillator();
        o.type = v.wave;
        o.frequency.setValueAtTime(v.freq * pitch, t0);
        if (v.to) o.frequency.exponentialRampToValueAtTime(v.to * pitch, t0 + v.dur);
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
      node.connect(g).connect(bus);
      src.start(t0);
      src.stop(t0 + v.dur + 0.02);
    }
  }

  /** Loop a step pattern on the music bus. Each step is a sixteenth note at `bpm`, scaled by the music rate. */
  playMusic(pattern: MusicStep[], bpm: number): void {
    this.pattern = pattern;
    this.bpm = bpm;
    this.step = 0;
    this.nextTime = 0;
    if (this.timer === null) this.timer = setInterval(this.schedule, SCHEDULE_MS);
  }

  stopMusic(): void {
    this.pattern = null;
    if (this.timer !== null) clearInterval(this.timer);
    this.timer = null;
  }

  private schedule = (): void => {
    const ctx = this.ctx;
    const pattern = this.pattern;
    if (!ctx || !pattern || pattern.length === 0 || ctx.state !== 'running') return;
    const spb = 60 / this.bpm / 4 / this.rate;
    if (this.nextTime < ctx.currentTime) this.nextTime = ctx.currentTime + 0.05;
    while (this.nextTime < ctx.currentTime + LOOKAHEAD) {
      const notes = pattern[this.step % pattern.length] ?? [];
      for (const [m, wave, dur, vol] of notes) {
        this.playOn(this.musicBus, { wave, freq: midiHz(m), dur: dur * spb, vol, filter: wave === 'sawtooth' ? 1800 : undefined }, this.rate < 1 ? 0.94 : 1, this.nextTime);
      }
      this.nextTime += spb;
      this.step++;
    }
  };

  dispose(): void {
    this.stopMusic();
    if (this.visHooked) document.removeEventListener('visibilitychange', this.onVisibility);
    void this.ctx?.close();
    this.ctx = null;
  }
}
