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
