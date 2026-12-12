export type SfxId =
  | 'slash' | 'hit' | 'parry' | 'block' | 'dash' | 'bolt' | 'chrono' | 'hurt'
  | 'gem' | 'pot' | 'enemyDie' | 'shoot' | 'ui' | 'win' | 'lose';
export type MusicId = 'stage' | 'boss';

export interface AudioVolumes {
  master: number;
  sfx: number;
  music: number;
}

/** Audio engine interface (PRD §1 web-first discipline, §3.3 iOS rules). */
export interface AudioEngine {
  /** Call from a user gesture; resumes a 'suspended' or 'interrupted' context. */
  unlock(): Promise<void>;
  playSfx(id: SfxId): void;
  playMusic(id: MusicId): void;
  stopMusic(): void;
  /** Music playback rate (0.8 during Chrono Slow). */
  setMusicRate(rate: number): void;
  setVolumes(v: AudioVolumes): void;
  /** iOS: when true sets navigator.audioSession.type = 'playback'; otherwise leaves it unset. */
  setSoundInSilentMode(on: boolean): void;
  dispose(): void;
}

/** Silent implementation for tests and for before audio is unlocked. */
export class NullAudio implements AudioEngine {
  async unlock(): Promise<void> {}
  playSfx(): void {}
  playMusic(): void {}
  stopMusic(): void {}
  setMusicRate(): void {}
  setVolumes(): void {}
  setSoundInSilentMode(): void {}
  dispose(): void {}
}
