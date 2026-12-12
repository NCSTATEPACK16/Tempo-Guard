import type { AudioEngine, AudioVolumes, MusicId, SfxId } from './types';

type Wave = OscillatorType;

/** Minimal surface of navigator we touch (injectable for tests). */
export interface AudioNavigator {
  audioSession?: { type: string };
}

interface Track {
  stepSec: number;
  lead: number[];
  bass: number[];
  leadWave: Wave;
  hatEvery: number;
}

/** Original 32-step patterns (MIDI note numbers, 0 = rest). */
const TRACKS: Record<MusicId, Track> = {
  stage: {
    stepSec: 0.155,
    leadWave: 'square',
    hatEvery: 4,
    lead: [69, 0, 72, 74, 76, 0, 74, 72, 69, 0, 67, 69, 72, 0, 71, 67, 69, 0, 72, 74, 79, 0, 76, 74, 72, 74, 76, 72, 74, 0, 71, 67],
    bass: [45, 45, 57, 45, 48, 48, 60, 48, 43, 43, 55, 43, 45, 45, 52, 43, 45, 45, 57, 45, 50, 50, 62, 50, 48, 48, 43, 43, 45, 45, 43, 40],
  },
  boss: {
    stepSec: 0.125,
    leadWave: 'sawtooth',
    hatEvery: 2,
    lead: [64, 0, 64, 67, 0, 65, 64, 62, 64, 0, 64, 70, 0, 69, 67, 65, 64, 0, 64, 67, 0, 72, 71, 67, 65, 64, 62, 64, 65, 0, 62, 59],
    bass: [40, 40, 52, 40, 40, 40, 52, 40, 41, 41, 53, 41, 41, 41, 53, 41, 43, 43, 55, 43, 43, 43, 55, 43, 38, 38, 50, 38, 47, 47, 45, 43],
  },
};

const LOOKAHEAD_SEC = 0.12;
const SCHEDULE_MS = 25;

function midiHz(n: number): number {
  return 440 * Math.pow(2, (n - 69) / 12);
}

/**
 * Procedural chiptune audio (PRD §0 asset kit, §3.3 iOS rules). The AudioContext is created
 * lazily on the first user gesture (`unlock`).
 */
export class ChiptuneAudio implements AudioEngine {
  ctx: AudioContext | null = null;
  private master!: GainNode;
  private music!: GainNode;
  private sfx!: GainNode;
  private noiseBuf: AudioBuffer | null = null;
  private vol: AudioVolumes = { master: 0.8, sfx: 0.8, music: 0.6 };
  private track: MusicId | null = null;
  private step = 0;
  private nextTime = 0;
  private rate = 1;
  private timer: ReturnType<typeof setInterval> | null = null;

  constructor(
    private readonly createContext: () => AudioContext = () => new AudioContext(),
    private readonly nav: AudioNavigator = navigator as unknown as AudioNavigator,
  ) {}

  async unlock(): Promise<void> {
    if (!this.ctx) {
      this.ctx = this.createContext();
      this.master = this.ctx.createGain();
      this.music = this.ctx.createGain();
      this.sfx = this.ctx.createGain();
      this.music.connect(this.master);
      this.sfx.connect(this.master);
      this.master.connect(this.ctx.destination);
      this.applyVolumes();
    }
    // iOS reports 'interrupted' after calls/Siri/lock; both need resume() from a gesture.
    const st = this.ctx.state as string;
    if (st === 'suspended' || st === 'interrupted') {
      try {
        await this.ctx.resume();
      } catch {
        /* resume can reject outside a gesture; retried on the next one */
      }
    }
  }

  setSoundInSilentMode(on: boolean): void {
    // PRD §3.3: leave audioSession.type unset unless the player opts in.
    if (!this.nav.audioSession) return;
    if (on) this.nav.audioSession.type = 'playback';
    else if (this.nav.audioSession.type === 'playback') this.nav.audioSession.type = 'auto';
  }

  setVolumes(v: AudioVolumes): void {
    this.vol = { ...v };
    this.applyVolumes();
  }

  private applyVolumes(): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(this.vol.master * 0.7, t, 0.02);
    this.music.gain.setTargetAtTime(this.vol.music * 0.4, t, 0.02);
    this.sfx.gain.setTargetAtTime(this.vol.sfx * 0.7, t, 0.02);
  }

  // ---- music -------------------------------------------------------------

  playMusic(id: MusicId): void {
    if (this.track === id) return;
    this.track = id;
    this.step = 0;
    this.nextTime = 0;
    this.timer ??= setInterval(() => this.schedule(), SCHEDULE_MS);
  }

  stopMusic(): void {
    this.track = null;
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  /** Chrono Slow drops music pitch and tempo (PRD §2.2: 0.8×, audio only). */
  setMusicRate(rate: number): void {
    this.rate = rate;
  }

  private schedule(): void {
    const ctx = this.ctx;
    if (!ctx || !this.track || ctx.state !== 'running') return;
    const tr = TRACKS[this.track];
    if (this.nextTime < ctx.currentTime) this.nextTime = ctx.currentTime + 0.02;
    while (this.nextTime < ctx.currentTime + LOOKAHEAD_SEC) {
      const i = this.step % tr.lead.length;
      const dur = (tr.stepSec / this.rate) * 0.85;
      const lead = tr.lead[i] ?? 0;
      const bass = tr.bass[i] ?? 0;
      if (lead) this.tone(midiHz(lead) * this.rate, dur, tr.leadWave, 0.11, this.music, undefined, this.nextTime);
      if (bass) this.tone(midiHz(bass) * this.rate, dur, 'triangle', 0.2, this.music, undefined, this.nextTime);
      if (i % tr.hatEvery === tr.hatEvery - 1) this.noise(0.03, 0.05, 5500, this.music, this.nextTime);
      this.nextTime += tr.stepSec / this.rate;
      this.step++;
    }
  }

  // ---- sfx ---------------------------------------------------------------

  playSfx(id: SfxId): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    const t = ctx.currentTime;
    const s = this.sfx;
    switch (id) {
      case 'slash':
        this.tone(460, 0.09, 'sawtooth', 0.22, s, 140);
        this.noise(0.08, 0.16, 1800, s);
        break;
      case 'hit':
        this.tone(170, 0.08, 'square', 0.26, s, 65);
        this.noise(0.06, 0.2, 600, s);
        break;
      case 'parry':
        this.tone(1318, 0.06, 'square', 0.22, s);
        this.tone(1760, 0.22, 'square', 0.2, s, 2637, t + 0.05);
        this.noise(0.12, 0.18, 3000, s);
        break;
      case 'block':
        this.tone(220, 0.1, 'square', 0.2, s, 180);
        this.noise(0.08, 0.14, 1200, s);
        break;
      case 'dash':
        this.tone(260, 0.12, 'triangle', 0.22, s, 520);
        this.noise(0.11, 0.14, 900, s);
        break;
      case 'bolt':
        this.tone(640, 0.14, 'sine', 0.22, s, 1280);
        this.tone(960, 0.16, 'triangle', 0.16, s, 480);
        break;
      case 'chrono':
        this.tone(880, 0.5, 'sine', 0.2, s, 220);
        this.tone(440, 0.5, 'triangle', 0.16, s, 110);
        break;
      case 'hurt':
        this.tone(240, 0.18, 'sawtooth', 0.3, s, 75);
        this.noise(0.12, 0.2, 400, s);
        break;
      case 'gem':
        this.tone(988, 0.06, 'square', 0.15, s);
        this.tone(1319, 0.12, 'square', 0.17, s, undefined, t + 0.055);
        break;
      case 'pot':
        this.noise(0.1, 0.24, 1500, s);
        this.tone(280, 0.07, 'triangle', 0.16, s, 110);
        break;
      case 'enemyDie':
        this.tone(300, 0.09, 'square', 0.22, s, 720);
        this.tone(540, 0.11, 'triangle', 0.18, s, 180, t + 0.05);
        break;
      case 'shoot':
        this.tone(520, 0.08, 'square', 0.12, s, 260);
        break;
      case 'ui':
        this.tone(660, 0.05, 'square', 0.12, s);
        break;
      case 'win':
        [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.18, 'square', 0.2, s, undefined, t + i * 0.095));
        break;
      case 'lose':
        [392, 330, 262, 196].forEach((f, i) => this.tone(f, 0.22, 'triangle', 0.22, s, undefined, t + i * 0.14));
        break;
    }
  }

  private tone(freq: number, dur: number, type: Wave, vol: number, out: AudioNode, slideTo?: number, at?: number): void {
    const ctx = this.ctx as AudioContext;
    const t = at ?? ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo !== undefined) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g);
    g.connect(out);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  private noise(dur: number, vol: number, highpass: number, out: AudioNode, at?: number): void {
    const ctx = this.ctx as AudioContext;
    if (!this.noiseBuf) {
      // One shared second of white noise; cosmetic, so Math.random is fine outside src/sim.
      const len = ctx.sampleRate;
      this.noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    }
    const t = at ?? ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = 'highpass';
    f.frequency.value = highpass;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f);
    f.connect(g);
    g.connect(out);
    src.start(t, Math.random() * 0.5, dur + 0.02);
  }

  dispose(): void {
    this.stopMusic();
    void this.ctx?.close();
    this.ctx = null;
  }
}
