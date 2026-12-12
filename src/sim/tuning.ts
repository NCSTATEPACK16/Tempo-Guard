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
  dash: { durationTicks: 12, iFrameStart: 2, iFrameEnd: 9, cooldownTicks: 30, speed: 16.5 },
  combo: {
    swingTicks: 11,
    recoverTicks: 14, // min ticks between swings
    chainWindowTicks: 33, // next press within this continues the combo
    damage: [1, 1, 2],
    range: [2.0, 2.0, 2.4],
    arcCos: [0.25, 0.25, -0.2], // hit if dot(facing, toTarget) >= arcCos
    knockback: [4, 4, 9],
    finisherLunge: 0.6,
    /** Owner request (2026-12-11): any swing destroys enemy shots inside the sword arc, no damage. */
    cutsProjectiles: true,
  },
  hurt: { invulnTicks: 60, knockback: 9 },
  beetle: { windup: 0.7, chargeSpeed: 11, chargeTime: 1.4, stun: 1.6, parryStun: 2.2, frontArmorCos: 0.35, cooldown: [1.2, 2.0] as [number, number] },
  boss: {
    idle: [1.0, 1.6] as [number, number],
    ringWindup: 0.8,
    ringCount: 12,
    ringSpeed: 6.5,
    lungeWindup: 0.6,
    lungeImpulse: 17,
    slamWindup: 0.5,
    slamCount: 3,
    slamRadius: 1.7,
    slamFuse: 1.0,
    staggerEvery: 12,
    staggerTime: 2.0,
  },
  hero: { halfHearts: 12, moveSpeed: 7.4, attackMoveMult: 0.35, shieldMoveMult: 0.45, radius: 0.48, turnRate: 16, arenaMargin: 0.65 },
  starBolt: { charges: 3, rechargeTicks: 120, speed: 14, damage: 2 },
  gems: { bankRatio: 0.25 },
  shrine: { costs: { common: 15, rare: 25, epic: 40 }, offerCount: 3 },
  cards: {
    twinSpread: 0.18,
    chainRange: 5,
    chainDamage: 1,
    mirrorSpeedMult: 1.0,
    heartContainerHalfHearts: 2,
    swiftBootsMult: 1.15,
    keenEdgeBonus: 2,
    chronoBatteryMult: 1.5,
    quickDrawMult: 0.6,
  },
  endless: { baseCount: 4, hpPerWave: 0.08, newTypeEvery: 5 },
  unlocks: { skin: 150, weapon: 250 },
} as const;

export type Tuning = typeof TUNING;
