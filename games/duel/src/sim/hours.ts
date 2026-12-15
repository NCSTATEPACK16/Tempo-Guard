import type { DirectorConfig } from '@arena/core/sim';

/**
 * The twelve Hours of the Great Clock. Bosses on Hours 4, 8 and 12. Duel is a duel, not a horde:
 * small budgets and a low live cap (1–8 foes on screen).
 */
export const DUEL_DIRECTOR: DirectorConfig = {
  roster: [
    { kind: 'cogling', cost: 1, minWave: 1, weight: 1.4 },
    { kind: 'duelist', cost: 3, minWave: 2 },
    { kind: 'gunner', cost: 2, minWave: 3 },
    { kind: 'halberd', cost: 4, minWave: 5 },
  ],
  budget: (h) => 3 + 2.5 * (h - 1),
  eliteChance: (h) => (h >= 3 ? Math.min(0.35, 0.1 + 0.03 * h) : 0),
  affixes: ['armored', 'hasted'],
  bossEvery: 4,
  bosses: ['warden', 'twins', 'clockmaker'],
  bossEscort: () => 0,
  swarm: { every: 3, kind: 'cogling', count: 4 },
  liveCap: (h) => Math.min(8, 2 + Math.floor(h / 2)),
  spawnGapSec: 1.1,
  campaignLength: 12,
};

const ROMAN = ['', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
export const romanHour = (h: number): string => ROMAN[h] ?? String(h);

/** One short line under the Hour banner. */
export const HOUR_LINES: Record<number, string> = {
  1: 'The Great Clock has stopped. Climb.',
  2: 'The duelists of the second hour bow, then cut.',
  3: 'The hands begin to move again.',
  4: 'Something heavy swings in the dark.',
};
