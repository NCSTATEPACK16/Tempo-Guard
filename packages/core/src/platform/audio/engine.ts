/** Audio surface games use. `SynthAudio` implements it; `NullAudio` is silent. */
export interface AudioVolumes {
  master: number;
  sfx: number;
  music: number;
}

export type AudioState = 'locked' | 'running' | 'suspended';

export interface AudioEngine {
  readonly state: AudioState;
  /** Call from a user gesture. Creates the context on first call; resumes 'suspended' or iOS 'interrupted'. */
  unlock(): Promise<void>;
  setVolumes(v: AudioVolumes): void;
  /** Music tempo/pitch multiplier (time power lowers it). */
  setMusicRate(rate: number): void;
  /** iOS: 'playback' audio session so sound plays with the ringer off. */
  setSoundInSilentMode(on: boolean): void;
  dispose(): void;
}

export class NullAudio implements AudioEngine {
  readonly state: AudioState = 'locked';
  async unlock(): Promise<void> {}
  setVolumes(): void {}
  setMusicRate(): void {}
  setSoundInSilentMode(): void {}
  dispose(): void {}
}
