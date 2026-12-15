/**
 * Neon Rift tuning: overrides on the core combat defaults, plus Rift-only numbers.
 * Every tunable lives here; content (foes, weapons, timeline) lives in `src/data/`.
 */
import { COMBAT_TUNING, mergeTuning, type CombatTuning, type DeepPartial } from '@arena/core/sim';

/** Overrides for the shared combat kernel. Horde survival: long i-frames, short stuns, an unbounded arena. */
export const RIFT_COMBAT: DeepPartial<CombatTuning> = {
  hero: { maxHp: 120, speed: 6.2, accel: 14, swingMoveSpeed: 3, guardMoveMult: 0.6 },
  // Prototype: 0.9 s of i-frames after a hit, and a light shove instead of a long stun.
  hurt: { invulnTicks: 54, stunTicks: 6, knockback: 6 },
  hitStop: { hurt: 2, block: 2, deflect: 6 },
  // Dash is i-framed end to end, so it always carries you through a pack.
  dash: { iframeTicks: 12, durationTicks: 12, speed: 18 },
  // Overdrive: a 5 s slow-down at 0.35 speed, charged mostly by kills.
  time: { durationTicks: 300, foeTimeScale: 0.35, gain: { deflect: 20, hit: 1, heavyHit: 2, deathblow: 15 } },
  // Touch-first: strikes soft-lock all around.
  aim: { range: 5, cone: -1 },
  // The arena is endless; the run supplies its own bounds (the Null Sun shrinks them later).
  arena: { radius: 1e6 },
  ai: { attackTokens: 3 },
  projectile: { speed: 7, life: 5, reflectSpeedMult: 2.2, reflectDmgMult: 4 },
};

export const RIFT_TUNING_COMBAT: CombatTuning = mergeTuning(COMBAT_TUNING, RIFT_COMBAT);

export const RIFT = {
  overdrive: {
    /** Meter per fodder kill (elites count `eliteKillMult` times). */
    killGain: 0.75,
    eliteKillMult: 20,
    /** Activation burst: damage and knockback to everything within `burstRadius`, and all foe shots cut. */
    burstRadius: 7,
    burstDmg: 30,
    burstKnock: 9,
  },
  deflect: {
    /** A perfect deflect sends out a neon shockwave. */
    shockRadius: 4.5,
    shockDmg: 40,
    shockKnock: 10,
  },
  strike: {
    /** Strikes deal this multiple of their damage to elites and bosses ("heavy damage to elites"). */
    eliteMult: 2.5,
    /** Strikes always kill fodder up to this much HP; heavier fodder takes damage × `fodderMult`. */
    fodderMult: 3,
  },
  swarm: {
    /** Contact damage scales by 1 + t / dmgRampSec. */
    dmgRampSec: 600,
    /** Speed scales by 1 + t / speedRampSec. */
    speedRampSec: 900,
    /** Separation hash cell size. */
    cell: 2.5,
    /** Fodder pushed this far from the hero is recycled to the spawn ring. */
    recycleDist: 32,
    spawnRing: 17,
    /** Neighbours checked per foe for separation. */
    sepChecks: 6,
    /** Ranged foes back off inside this distance. */
    rangedHold: 7,
  },
  director: {
    /** Live fodder cap: min(cap, base + perSec * runSeconds). Same on every device so runs are fair. */
    cap: 300,
    capBase: 45,
    capPerSec: 0.6,
    /** Fodder HP multiplier: (1 + t / hpDiv) ^ hpPow. */
    hpDiv: 110,
    hpPow: 1.3,
    /** Spawn ring around the hero; z is squashed to match the camera's aspect. */
    ringMin: 17,
    ringMax: 21,
    ringZ: 0.8,
    /** Set-piece rings close in from this radius. */
    beatRing: 15,
    /** Spawns slow to this fraction while a boss is up. */
    bossRateMult: 0.35,
    eliteHpPerSector: 0.6,
  },
  xp: {
    /** XP to the next level: floor(a + b·l + c·l²). */
    a: 4,
    b: 4,
    c: 0.45,
    /** Gem value scales by 1 + t / valueRampSec. */
    valueRampSec: 400,
    /** Gems beyond this many merge into an existing one. */
    maxGems: 650,
    magnet: 2.2,
    /** Pull speed: max(pullMin, pullMax − distance). */
    pullMin: 8,
    pullMax: 20,
    pickup: 0.5,
  },
  hearts: { chance: 0.012, heal: 30 },
  hero: { regen: 0.4 },
} as const;

/** XP needed to go from level l to l + 1. */
export function xpNeed(l: number): number {
  const X = RIFT.xp;
  return Math.floor(X.a + X.b * l + X.c * l * l);
}
