import type { EnemyKind } from '../entities';

/** Enemy table (PRD §0.1: one row per enemy, tuned in playtests). Speeds in units/s, times in seconds. */
export interface EnemyDef {
  hp: number;
  speed: number;
  radius: number;
  /** Half-hearts dealt on body contact. */
  contactDamage: number;
  /** Pots and other props: no AI, not counted for wave clears. */
  prop?: boolean;
  /** Ranged attack style. */
  attack?: 'projectile' | 'area' | 'charge' | 'boss';
  /** Area attack radius and fuse (seconds). */
  areaRadius?: number;
  areaFuse?: number;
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
  pot: { hp: 1, speed: 0, radius: 0.4, contactDamage: 0, gems: 1, score: 10, prop: true },
  slime: { hp: 3, speed: 2.8, radius: 0.52, contactDamage: 1, gems: 2, score: 100 },
  imp: {
    hp: 4,
    speed: 3.2,
    radius: 0.48,
    contactDamage: 1,
    shotSpeed: 8,
    shotDamage: 2,
    attack: 'projectile',
    shotCooldown: [1.6, 2.6],
    windup: 0.5,
    keepAway: 6,
    gems: 3,
    score: 160,
  },
  mage: {
    hp: 4,
    speed: 2.4,
    radius: 0.48,
    contactDamage: 1,
    attack: 'area',
    shotDamage: 2,
    areaRadius: 1.6,
    areaFuse: 1.0,
    shotCooldown: [2.6, 3.4],
    windup: 0.6,
    keepAway: 7.5,
    gems: 4,
    score: 200,
  },
  beetle: { hp: 7, speed: 2.0, radius: 0.7, contactDamage: 2, attack: 'charge', gems: 5, score: 320 },
  boss: { hp: 60, speed: 2.6, radius: 1.15, contactDamage: 2, attack: 'boss', shotDamage: 2, gems: 30, score: 2000 },
};

export const PROJECTILE_RADIUS = 0.26;
export const PROJECTILE_LIFE = 3.2;
export const LOOT_LIFE = 12;
export const LOOT_MAGNET = 2.4;
export const LOOT_PICKUP = 0.7;
export const HEART_DROP_CHANCE = 0.12;
