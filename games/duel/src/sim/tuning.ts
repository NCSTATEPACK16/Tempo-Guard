import type { CombatTuning, DeepPartial } from '@arena/core/sim';

/** Clockwork Duel's overrides of the core combat defaults. */
export const DUEL_COMBAT: DeepPartial<CombatTuning> = {
  arena: { radius: 11 },
  ai: { attackTokens: 2 },
};

export const DUEL = {
  /** Foe spawn rise time (s). */
  spawnSec: 0.8,
  /** Spawn gates sit at the numerals, this far from the centre. */
  gateRadius: 9.8,
  /** Seconds between minute-hand sweeps from Hour 3, and in a boss's phase 2. */
  sweepFromHour: 3,
  sweepSec: 16,
  bossPhase2SweepSec: 10,
  /** Breather between hours (s) and the HP restored when an hour is cleared (fraction of max). */
  breatherSec: 3,
  clearHeal: 0.25,
  /** Last campaign hour playable in this build (slice 8: Hour 4; slice 11 raises it to 12). */
  finalHour: 4,
  /** Extra deflect ticks on touch (research: 10–12 on touch). */
  touchDeflectBonus: 2,
  ai: {
    /** Seconds between a foe's attacks (min, max). */
    cooldown: [0.7, 1.6] as [number, number],
    /** Melee attacks start when the hero is within range + this. */
    reach: 1.6,
    strafe: 0.35,
    strafeFlipPerSec: 0.4,
    turnRate: 6,
    guardSec: 0.7,
  },
  hands: {
    /** Minute-hand length and hit half-width. */
    length: 10.2,
    width: 0.5,
    /** Warning before a sweep (s), sweep turn time (s), damage. */
    warnSec: 1.3,
    sweepSec: 2.2,
    dmg: 16,
    /** Idle drift (rad/s). */
    idleSpeed: 0.05,
  },
};
