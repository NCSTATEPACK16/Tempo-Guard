/**
 * Foe roster: render look and combat stats in one table. Fodder (every role but `elite`) lives in the
 * swarm; elites are combat-kernel foes with posture. Stats are the prototype's tuned numbers.
 */
export type FoeGeo = 'box' | 'tetra' | 'octa' | 'dodeca' | 'icosa' | 'torus' | 'knot';
export type FoeRole = 'swarm' | 'fast' | 'heavy' | 'split' | 'ranged' | 'charge' | 'shield' | 'mine' | 'elite';

export interface FoeKind {
  id: string;
  role: FoeRole;
  geo: FoeGeo;
  /** Non-uniform model scale (x, y, z) applied before the instance transform. */
  shape: readonly [number, number, number];
  color: number;
  radius: number;
  speed: number;
  /** Spin rate in radians per second (visual only, but stepped in the sim so replays match). */
  spin: number;
  /** Relative weight in the stub swarm's mix. */
  weight: number;
  hp: number;
  /** Contact damage. */
  dmg: number;
  xp: number;
  /** Fires deflectable orbs: every `every` s when within `range`. */
  ranged?: { every: number; range: number; speed: number; dmg: number };
  /** Bursts into this many drones on death. */
  splits?: number;
  /** Shield that only a Strike breaks; other damage is multiplied by `mult` while it holds. */
  shield?: { mult: number };
}

/** Colour by role: magenta swarm, cyan fast, orange heavy, green split, yellow ranged, red charge, ice shield, amber mine, white elite. */
export const FOE_KINDS: readonly FoeKind[] = [
  { id: 'drone', role: 'swarm', geo: 'box', shape: [0.7, 0.7, 0.7], color: 0xff3fd0, radius: 0.42, speed: 2.6, spin: 2, weight: 10, hp: 8, dmg: 5, xp: 1 },
  { id: 'dart', role: 'fast', geo: 'tetra', shape: [0.55, 0.55, 0.55], color: 0x3ff6ff, radius: 0.36, speed: 4.4, spin: 6, weight: 6, hp: 5, dmg: 4, xp: 1 },
  { id: 'brute', role: 'heavy', geo: 'octa', shape: [0.85, 0.85, 0.85], color: 0xff8a2a, radius: 0.85, speed: 1.7, spin: 1.2, weight: 2, hp: 60, dmg: 10, xp: 5 },
  { id: 'splitter', role: 'split', geo: 'dodeca', shape: [0.6, 0.6, 0.6], color: 0x6dff7a, radius: 0.6, speed: 2.2, spin: 1.6, weight: 3, hp: 26, dmg: 8, xp: 3, splits: 3 },
  { id: 'turret', role: 'ranged', geo: 'icosa', shape: [0.55, 0.55, 0.55], color: 0xffe23f, radius: 0.5, speed: 1.4, spin: 1, weight: 2, hp: 18, dmg: 6, xp: 3, ranged: { every: 3.2, range: 11, speed: 4.5, dmg: 7 } },
  { id: 'charger', role: 'charge', geo: 'tetra', shape: [0.45, 0.45, 1.1], color: 0xff3048, radius: 0.5, speed: 2.0, spin: 0, weight: 2, hp: 30, dmg: 12, xp: 4 },
  { id: 'shielder', role: 'shield', geo: 'torus', shape: [0.6, 0.6, 0.6], color: 0xa8d8ff, radius: 0.65, speed: 1.9, spin: 0.8, weight: 2, hp: 34, dmg: 7, xp: 4, shield: { mult: 0.15 } },
  { id: 'miner', role: 'mine', geo: 'octa', shape: [0.7, 0.35, 0.7], color: 0xffa020, radius: 0.55, speed: 2.1, spin: 3, weight: 2, hp: 24, dmg: 6, xp: 3 },
  { id: 'elite', role: 'elite', geo: 'knot', shape: [0.7, 0.7, 0.7], color: 0xffffff, radius: 1.1, speed: 2.2, spin: 1.5, weight: 0.3, hp: 420, dmg: 10, xp: 40 },
];

export const FOE_INDEX: Record<string, number> = Object.fromEntries(FOE_KINDS.map((k, i) => [k.id, i]));
