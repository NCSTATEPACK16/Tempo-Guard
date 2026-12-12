import type { EnemyKind } from '../entities';

/** Enemy table (PRD §0.1: one row per enemy, tuned in playtests). Speeds in units/s, times in seconds. */
export interface EnemyDef {
  hp: number;
  speed: number;
  radius: number;
  /** Half-hearts dealt on body contact. */
  contactDamage: number;
  /** Ranged attacks. */
  shotSpeed?: number;
  shotDamage?: number;
  shotCooldown?: [number, number];
  /** Telegraph before firing. */
  windup?: number;
  /** Preferred distance from the hero for ranged enemies. */
  keepAway?: number;
  gems: number;
  score: number;
}

export const ENEMIES: Record<EnemyKind, EnemyDef> = {
  dummy: { hp: 999, speed: 0, radius: 0.5, contactDamage: 0, gems: 0, score: 0 },
  slime: { hp: 3, speed: 2.8, radius: 0.52, contactDamage: 1, gems: 1, score: 100 },
  imp: {
    hp: 4,
    speed: 3.2,
    radius: 0.48,
    contactDamage: 1,
    shotSpeed: 8,
    shotDamage: 2,
    shotCooldown: [1.6, 2.6],
    windup: 0.5,
    keepAway: 6,
    gems: 2,
    score: 160,
  },
  mage: {
    hp: 4,
    speed: 2.4,
    radius: 0.48,
    contactDamage: 1,
    shotSpeed: 6.5,
    shotDamage: 2,
    shotCooldown: [2.4, 3.2],
    windup: 0.8,
    keepAway: 7.5,
    gems: 3,
    score: 200,
  },
  beetle: { hp: 8, speed: 2.0, radius: 0.7, contactDamage: 2, gems: 4, score: 320 },
  boss: { hp: 60, speed: 3.1, radius: 1.15, contactDamage: 2, gems: 30, score: 2000 },
};

export const PROJECTILE_RADIUS = 0.26;
export const PROJECTILE_LIFE = 3.2;
