/**
 * Combat tuning — single source of truth (PRD v3 §0.1). All values are TUNABLE.
 * Durations are in sim ticks (1 tick = 1/60 s) unless suffixed otherwise.
 */
export const FIXED_DT = 1 / 60;
export const MAX_FRAME_DELTA = 0.25;
export const MAX_SUBSTEPS = 5;

export const TUNING = {
  parry: {
    windowTicks: 9, // shield pressed 0..8 ticks before contact = Perfect Parry
    inputBufferTicks: 4,
    blockDamageMult: 0.5,
    reflectSpeedMult: 1.5,
  },
  chrono: {
    gaugeMax: 100,
    gainPerfectParry: 35,
    gainMeleeHit: 5,
    gainTakeDamage: 0,
    manualCost: 100,
    slowDurationTicks: 180, // unscaled
    enemyTimeScale: 0.25,
    heroTimeScale: 1.0,
    musicRate: 0.8,
  },
  hitStop: { onHit: 4, onPerfectParry: 8, onBossStagger: 12 },
  chargedSpin: { holdTicks: 33 },
  dash: { durationTicks: 12, iFrameStart: 2, iFrameEnd: 9, cooldownTicks: 30 },
  hero: { halfHearts: 12, moveSpeed: 7.4, radius: 0.48, turnRate: 16, arenaMargin: 0.65 },
  starBolt: { charges: 3, rechargeTicks: 120 },
  gems: { bankRatio: 0.25 },
  shrine: { costs: { common: 15, rare: 25, epic: 40 }, offerCount: 3 },
  endless: { baseCount: 4, hpPerWave: 0.08, newTypeEvery: 5 },
  unlocks: { skin: 150, weapon: 250 },
} as const;

export type Tuning = typeof TUNING;
