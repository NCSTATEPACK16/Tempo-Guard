import type { Voice } from './synth';

/** Shared SFX palette. Games pitch and layer these, or define their own Voice lists. */
export const SFX = {
  swing: (): Voice[] => [{ wave: 'sine', freq: 900, to: 300, dur: 0.09, vol: 0.06, noise: true, filter: 3000 }],
  hit: (): Voice[] => [
    { wave: 'square', freq: 220, to: 80, dur: 0.1, vol: 0.18 },
    { wave: 'sine', freq: 1200, dur: 0.06, vol: 0.12, noise: true, filter: 2400 },
  ],
  heavy: (): Voice[] => [
    { wave: 'sawtooth', freq: 140, to: 40, dur: 0.25, vol: 0.25, filter: 900 },
    { wave: 'sine', freq: 600, dur: 0.18, vol: 0.18, noise: true, filter: 1200 },
  ],
  deflect: (): Voice[] => [
    { wave: 'triangle', freq: 1568, dur: 0.35, vol: 0.22 },
    { wave: 'sine', freq: 2349, dur: 0.5, vol: 0.12, delay: 0.01 },
    { wave: 'square', freq: 3136, to: 2800, dur: 0.12, vol: 0.05 },
  ],
  block: (): Voice[] => [{ wave: 'square', freq: 330, to: 200, dur: 0.08, vol: 0.12, filter: 1400 }],
  dash: (): Voice[] => [{ wave: 'sine', freq: 3000, to: 600, dur: 0.14, vol: 0.08, noise: true, filter: 5000 }],
  hurt: (): Voice[] => [{ wave: 'sawtooth', freq: 300, to: 90, dur: 0.22, vol: 0.2, filter: 1600 }],
  coin: (): Voice[] => [
    { wave: 'square', freq: 988, dur: 0.06, vol: 0.06 },
    { wave: 'square', freq: 1319, dur: 0.12, vol: 0.06, delay: 0.05 },
  ],
  level: (): Voice[] => [523, 659, 784, 1047].map((f, i) => ({ wave: 'triangle', freq: f, dur: 0.18, vol: 0.12, delay: i * 0.06 })),
  boom: (): Voice[] => [
    { wave: 'sine', freq: 120, to: 30, dur: 0.5, vol: 0.35 },
    { wave: 'sine', freq: 400, dur: 0.4, vol: 0.2, noise: true, filter: 700 },
  ],
  break: (): Voice[] => [
    { wave: 'square', freq: 196, to: 98, dur: 0.4, vol: 0.18 },
    { wave: 'triangle', freq: 1175, dur: 0.45, vol: 0.14, delay: 0.04 },
    { wave: 'sine', freq: 900, dur: 0.3, vol: 0.18, noise: true, filter: 3000 },
  ],
  warn: (): Voice[] => [
    { wave: 'square', freq: 880, dur: 0.08, vol: 0.07 },
    { wave: 'square', freq: 880, dur: 0.08, vol: 0.07, delay: 0.12 },
  ],
  slow: (): Voice[] => [{ wave: 'sine', freq: 800, to: 160, dur: 0.6, vol: 0.2 }],
  buy: (): Voice[] => [
    { wave: 'triangle', freq: 660, dur: 0.08, vol: 0.12 },
    { wave: 'triangle', freq: 990, dur: 0.16, vol: 0.12, delay: 0.07 },
  ],
  deny: (): Voice[] => [{ wave: 'square', freq: 140, dur: 0.14, vol: 0.1 }],
  ui: (): Voice[] => [{ wave: 'triangle', freq: 880, dur: 0.05, vol: 0.08 }],
} satisfies Record<string, () => Voice[]>;

export type SfxName = keyof typeof SFX;
