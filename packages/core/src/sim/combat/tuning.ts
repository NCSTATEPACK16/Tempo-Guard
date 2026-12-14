import type { ComboDef } from './types';

/**
 * Combat defaults, ported from the Clockwork Duel prototype. Games override with mergeTuning.
 * Hero timings are in unscaled ticks; foe timings (in attack data) are seconds scaled by timeScale.
 */
export const COMBAT_TUNING = {
  hero: {
    maxHp: 100,
    maxPosture: 100,
    radius: 0.5,
    speed: 6.4,
    accel: 18,
    guardMoveMult: 0.45,
    swingMoveSpeed: 1.2,
    turnRate: 16,
    /** Posture recovery per second while not guarding / while guarding. */
    postureRecover: 22,
    postureRecoverGuarding: 6,
  },
  deflect: {
    /** Perfect-deflect window after a guard press (research: 10–12 on touch). */
    windowTicks: 10,
    minWindowTicks: 3,
    /** Each whiffed press in a row shrinks the next window by this much. */
    spamPenaltyTicks: 4,
    spamMax: 2,
    /** The penalty clears after this long without a guard press. */
    spamResetTicks: 40,
    /** Attacker takes attack posture × this on a deflect. */
    reflectPostureMult: 1.4,
    /** Hero posture refunded on a deflect. */
    postureRefund: 12,
    recoilSpeed: 4,
  },
  guard: {
    /** Fraction of damage taken through a block. */
    chipMult: 0.12,
    postureMult: 1,
    pushback: 4,
    brokenTicks: 60,
    /** Hero posture after a guard break, as a fraction of max. */
    brokenPostureReset: 0.4,
  },
  hurt: { invulnTicks: 33, stunTicks: 19, knockback: 9 },
  dash: { durationTicks: 12, iframeTicks: 9, cooldownTicks: 25, speed: 17, endSpeedMult: 0.3 },
  hitStop: { block: 3, deflect: 7, hurt: 5, break: 8, deathblow: 14 },
  posture: {
    /** Seconds after a posture hit before a foe recovers. */
    foeRecoverDelay: 1.4,
    /** Fraction of max posture recovered per second. */
    foeRecoverRate: 0.12,
    foeBrokenSec: 2.4,
    /** Foe posture after a Break wears off, as a fraction of max. */
    foeBrokenReset: 0.5,
    /** Front-guarding foes take this fraction of light-hit posture and no damage. */
    foeGuardPostureMult: 0.5,
  },
  deathblow: { range: 2.8, landTicks: 17, endTicks: 36 },
  foe: { accel: 6, knockLight: 3, knockHeavy: 7, heavyStunSec: 0.5, lightStunSec: 0.22, trackFraction: 0.7, turnRate: 8 },
  time: {
    meterMax: 100,
    durationTicks: 240,
    foeTimeScale: 0.3,
    gain: { deflect: 24, hit: 4, heavyHit: 6, deathblow: 15 },
  },
  aim: {
    /** Soft-lock range for strikes. */
    range: 4,
    /** Cosine of the soft-lock cone (assist widens it). */
    cone: 0.2,
  },
  arena: { radius: 12 },
  ai: {
    /** Foes that may be winding up or attacking at once (research: read every attack). */
    attackTokens: 2,
  },
  projectile: {
    radius: 0.25,
    speed: 12,
    life: 3,
    /** Spawn distance beyond the shooter's radius. */
    muzzle: 0.3,
    reflectSpeedMult: 1.5,
    /** Posture a reflected bolt deals to the foe it hits. */
    reflectPosture: 50,
    reflectDmgMult: 1,
  },
};

export type CombatTuning = typeof COMBAT_TUNING;

/** The prototype sword: 10/10/16 combo, 24-damage heavy thrust, dash-strike lunge. */
export const DEFAULT_COMBO: ComboDef = {
  hits: [
    { activeFrom: 4, activeTo: 9, end: 18, chainFrom: 11, range: 2.3, arc: 0.15, dmg: 10, posture: 9, lunge: 4, hitStop: 3 },
    { activeFrom: 4, activeTo: 9, end: 18, chainFrom: 11, range: 2.3, arc: 0.15, dmg: 10, posture: 9, lunge: 4, hitStop: 3 },
    { activeFrom: 6, activeTo: 12, end: 25, chainFrom: 99, range: 2.6, arc: -0.1, dmg: 16, posture: 16, lunge: 7, hitStop: 5 },
  ],
  heavy: { activeFrom: 0, activeTo: 13, end: 27, chainFrom: 99, range: 2.8, arc: 0.5, dmg: 24, posture: 34, lunge: 15, hitStop: 7, heavy: true },
  chargeTicks: 30,
  dashStrike: { activeFrom: 0, activeTo: 10, end: 24, chainFrom: 99, range: 2.8, arc: 0.5, dmg: 18, posture: 24, lunge: 13, hitStop: 6, heavy: true },
};
