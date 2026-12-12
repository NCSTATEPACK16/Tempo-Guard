/** Neon Rift — upgrade tables. Weapons and passives level 1–5; evolutions need weapon Lv5 + paired passive. */
export type Kind = 'weapon' | 'passive' | 'evo';
export interface Upg {
  id: string;
  kind: Kind;
  name: string;
  icon: string;
  color: string;
  text: (lvl: number) => string;
  /** for evolutions: [weapon, passive] it consumes */
  from?: [string, string];
}

export const MAX_LVL = 5;
export const SLOTS = 4;

export const UPGRADES: Upg[] = [
  // weapons
  { id: 'arc', kind: 'weapon', name: 'Arc Blade', icon: '🗡', color: '#5ff3ff', text: (l) => (l === 1 ? 'Auto-slash a wide arc at the nearest foe.' : l === 3 ? 'Adds a back-slash.' : '+25% damage, +10% arc size.') },
  { id: 'orbit', kind: 'weapon', name: 'Orbit Shards', icon: '✦', color: '#ff5fd2', text: (l) => (l === 1 ? 'Two neon shards circle you.' : `+1 shard, +15% damage (now ${l + 1}).`) },
  { id: 'nova', kind: 'weapon', name: 'Pulse Nova', icon: '◎', color: '#ffe45f', text: (l) => (l === 1 ? 'Every 2.4 s a shockwave pushes foes back.' : '+30% radius and damage.') },
  { id: 'chain', kind: 'weapon', name: 'Chain Spark', icon: 'ϟ', color: '#9d7bff', text: (l) => (l === 1 ? 'Lightning jumps between 3 foes.' : `+1 jump, +20% damage.`) },
  { id: 'lance', kind: 'weapon', name: 'Prism Lance', icon: '⟋', color: '#7dff8a', text: (l) => (l === 1 ? 'A piercing beam at the toughest foe in range.' : '+1 beam, +25% damage.') },
  { id: 'mines', kind: 'weapon', name: 'Echo Mines', icon: '✺', color: '#ff8a3d', text: (l) => (l === 1 ? 'Drop mines as you move; they burst on contact.' : '+1 mine per drop, +20% blast.') },
  // passives
  { id: 'might', kind: 'passive', name: 'Might', icon: '💪', color: '#ff6b6b', text: () => '+12% damage.' },
  { id: 'haste', kind: 'passive', name: 'Haste', icon: '⏩', color: '#5ff3ff', text: () => '−8% weapon cooldowns.' },
  { id: 'reach', kind: 'passive', name: 'Reach', icon: '⤢', color: '#ffe45f', text: () => '+12% area.' },
  { id: 'velocity', kind: 'passive', name: 'Velocity', icon: '👟', color: '#7dff8a', text: () => '+8% move speed.' },
  { id: 'magnet', kind: 'passive', name: 'Magnet', icon: '🧲', color: '#9d7bff', text: () => '+35% pickup range.' },
  { id: 'vitality', kind: 'passive', name: 'Vitality', icon: '❤', color: '#ff5fd2', text: () => '+20 max HP, +0.3 HP/s regen.' },
  { id: 'luck', kind: 'passive', name: 'Luck', icon: '🍀', color: '#7dff8a', text: (l) => `+6% crit chance${l === 1 ? '; a 4th choice on level-ups' : ''}.` },
  { id: 'overclock', kind: 'passive', name: 'Overclock', icon: '⚡', color: '#ffe45f', text: () => '+25% Rift charge from kills.' },
  // evolutions
  { id: 'evo_arc', kind: 'evo', name: 'Rift Cleaver', icon: '⚔', color: '#5ff3ff', from: ['arc', 'reach'], text: () => 'EVOLUTION · full-circle twin slashes that rip space and pull foes in.' },
  { id: 'evo_orbit', kind: 'evo', name: 'Halo Storm', icon: '❂', color: '#ff5fd2', from: ['orbit', 'haste'], text: () => 'EVOLUTION · eight shards in a widening, spinning halo.' },
  { id: 'evo_nova', kind: 'evo', name: 'Supernova', icon: '☀', color: '#ffe45f', from: ['nova', 'might'], text: () => 'EVOLUTION · a huge burst every 1.4 s that leaves burning rings.' },
  { id: 'evo_chain', kind: 'evo', name: 'Storm Lattice', icon: '⌁', color: '#9d7bff', from: ['chain', 'overclock'], text: () => 'EVOLUTION · chains jump 10 times and never fade during Rift.' },
  { id: 'evo_lance', kind: 'evo', name: 'Prism Overload', icon: '✳', color: '#7dff8a', from: ['lance', 'luck'], text: () => 'EVOLUTION · beams split into a fan of 6 that always crit.' },
  { id: 'evo_mines', kind: 'evo', name: 'Gravity Well', icon: '◉', color: '#ff8a3d', from: ['mines', 'magnet'], text: () => 'EVOLUTION · mines become singularities that drag foes before detonating.' },
];

export interface FoeDef {
  id: string;
  geo: 'box' | 'tetra' | 'octa' | 'dodeca' | 'icosa' | 'torus';
  color: number;
  hp: number;
  speed: number;
  radius: number;
  dmg: number;
  xp: number;
  /** fires orbs */
  ranged?: boolean;
  /** splits into drones */
  splits?: boolean;
}

export const FOES: Record<string, FoeDef> = {
  drone: { id: 'drone', geo: 'box', color: 0xff3fd0, hp: 8, speed: 2.6, radius: 0.42, dmg: 5, xp: 1 },
  dart: { id: 'dart', geo: 'tetra', color: 0x3ff6ff, hp: 5, speed: 4.4, radius: 0.36, dmg: 4, xp: 1 },
  brute: { id: 'brute', geo: 'octa', color: 0xff8a2a, hp: 60, speed: 1.7, radius: 0.85, dmg: 10, xp: 5 },
  splitter: { id: 'splitter', geo: 'dodeca', color: 0x6dff7a, hp: 26, speed: 2.2, radius: 0.6, dmg: 8, xp: 3, splits: true },
  spitter: { id: 'spitter', geo: 'icosa', color: 0xffe23f, hp: 18, speed: 2.0, radius: 0.5, dmg: 6, xp: 3, ranged: true },
  elite: { id: 'elite', geo: 'torus', color: 0xffffff, hp: 420, speed: 2.2, radius: 1.1, dmg: 10, xp: 40 },
};

/** Spawn timeline: per minute, weights of foe types and spawns per second. */
export const TIMELINE: { t: number; rate: number; mix: Record<string, number> }[] = [
  { t: 0, rate: 1.1, mix: { drone: 1 } },
  { t: 45, rate: 2.0, mix: { drone: 3, dart: 1 } },
  { t: 90, rate: 2.6, mix: { drone: 3, dart: 2, splitter: 1 } },
  { t: 150, rate: 3.4, mix: { drone: 3, dart: 2, splitter: 2, spitter: 1 } },
  { t: 210, rate: 4.4, mix: { drone: 3, dart: 3, splitter: 2, spitter: 2, brute: 1 } },
  { t: 300, rate: 4.0, mix: { drone: 2, dart: 2, spitter: 1 } },
  { t: 330, rate: 6.5, mix: { drone: 3, dart: 3, splitter: 2, spitter: 2, brute: 2 } },
  { t: 420, rate: 8.0, mix: { drone: 2, dart: 4, splitter: 3, spitter: 3, brute: 3 } },
  { t: 510, rate: 10, mix: { drone: 3, dart: 4, splitter: 3, spitter: 3, brute: 4 } },
];
export const RUN_SECONDS = 600;
export const BOSS_TIMES = [300, 600];
