/** Clockwork Duel — content tables (enemies, attacks, workshop upgrades). */

export interface AttackDef {
  name: string;
  /** seconds */
  windup: number;
  active: number;
  recover: number;
  range: number;
  /** cos of half-arc; -1 = 360° */
  arc: number;
  dmg: number;
  posture: number;
  /** red telegraph: cannot be blocked or parried — dash */
  unblockable?: boolean;
  lunge?: number;
  /** fires this many bolts instead of a melee hit */
  shots?: number;
  spread?: number;
  /** follow-up attack names chained after this one */
  next?: string;
}

export interface EnemyDef {
  kind: string;
  name: string;
  scale: number;
  hp: number;
  posture: number;
  speed: number;
  radius: number;
  cogs: number;
  cost: number;
  tint: Record<string, number>;
  attacks: string[];
  /** preferred distance to keep from the hero */
  keep: number;
  /** chance to raise guard against light hits */
  guard: number;
  minWave: number;
}

export const ATTACKS: Record<string, AttackDef> = {
  jab: { name: 'jab', windup: 0.5, active: 0.08, recover: 0.5, range: 1.7, arc: 0.3, dmg: 8, posture: 14, lunge: 3.5 },
  cut1: { name: 'cut1', windup: 0.55, active: 0.1, recover: 0.16, range: 2.1, arc: 0.1, dmg: 10, posture: 18, lunge: 4, next: 'cut2' },
  cut2: { name: 'cut2', windup: 0.32, active: 0.1, recover: 0.16, range: 2.1, arc: 0.1, dmg: 10, posture: 18, lunge: 4, next: 'cut3' },
  cut3: { name: 'cut3', windup: 0.42, active: 0.12, recover: 0.7, range: 2.3, arc: 0.0, dmg: 14, posture: 26, lunge: 6 },
  sweep: { name: 'sweep', windup: 0.85, active: 0.16, recover: 0.8, range: 2.9, arc: -0.5, dmg: 18, posture: 0, unblockable: true },
  thrust: { name: 'thrust', windup: 0.6, active: 0.1, recover: 0.6, range: 3.2, arc: 0.6, dmg: 14, posture: 30, lunge: 8 },
  volley: { name: 'volley', windup: 0.7, active: 0.05, recover: 0.9, range: 14, arc: 1, dmg: 9, posture: 22, shots: 1, spread: 0 },
  spread: { name: 'spread', windup: 0.8, active: 0.05, recover: 1.0, range: 14, arc: 1, dmg: 9, posture: 22, shots: 3, spread: 0.32 },
  // boss
  bcut1: { name: 'bcut1', windup: 0.6, active: 0.12, recover: 0.12, range: 3.6, arc: 0.0, dmg: 14, posture: 26, lunge: 6, next: 'bcut2' },
  bcut2: { name: 'bcut2', windup: 0.34, active: 0.12, recover: 0.12, range: 3.6, arc: 0.0, dmg: 14, posture: 26, lunge: 6, next: 'bcut3' },
  bcut3: { name: 'bcut3', windup: 0.5, active: 0.14, recover: 0.9, range: 3.9, arc: -0.2, dmg: 20, posture: 34, lunge: 9 },
  bsweep: { name: 'bsweep', windup: 1.0, active: 0.2, recover: 1.0, range: 4.6, arc: -1, dmg: 24, posture: 0, unblockable: true },
  bgears: { name: 'bgears', windup: 0.9, active: 0.05, recover: 1.1, range: 20, arc: 1, dmg: 10, posture: 24, shots: 10, spread: Math.PI * 2 },
  bslam: { name: 'bslam', windup: 0.75, active: 0.14, recover: 0.9, range: 3.0, arc: 0.4, dmg: 22, posture: 40, lunge: 12, next: 'bsweep' },
};

const BRASS = { M_Brass: 0xd89a3a, M_Steel: 0x8c8f99, M_Dark: 0x2b2420, M_Glow: 0xffb347 };

export const ENEMIES: Record<string, EnemyDef> = {
  cogling: {
    kind: 'cogling', name: 'Cogling', scale: 0.68, hp: 26, posture: 36, speed: 3.6, radius: 0.45, cogs: 4, cost: 1,
    tint: { ...BRASS, M_Brass: 0xb07a3a, M_Glow: 0xffd27a }, attacks: ['jab'], keep: 1.3, guard: 0, minWave: 1,
  },
  duelist: {
    kind: 'duelist', name: 'Duelist', scale: 1.0, hp: 55, posture: 70, speed: 3.0, radius: 0.6, cogs: 8, cost: 3,
    tint: { ...BRASS, M_Brass: 0xc23b2b, M_Glow: 0xffa040 }, attacks: ['cut1', 'thrust'], keep: 1.8, guard: 0.35, minWave: 2,
  },
  gunner: {
    kind: 'gunner', name: 'Gunner', scale: 0.9, hp: 32, posture: 40, speed: 2.8, radius: 0.55, cogs: 6, cost: 2,
    tint: { ...BRASS, M_Brass: 0x2f8f86, M_Glow: 0x7cf7ff }, attacks: ['volley', 'spread'], keep: 7, guard: 0, minWave: 3,
  },
  halberd: {
    kind: 'halberd', name: 'Halberdier', scale: 1.25, hp: 85, posture: 95, speed: 2.4, radius: 0.75, cogs: 10, cost: 4,
    tint: { ...BRASS, M_Brass: 0x4c5468, M_Steel: 0xb8bcc8, M_Glow: 0xff5a4a }, attacks: ['sweep', 'thrust'], keep: 2.4, guard: 0.2, minWave: 4,
  },
  boss: {
    kind: 'boss', name: 'The Clockmaker', scale: 2.1, hp: 420, posture: 170, speed: 2.7, radius: 1.3, cogs: 60, cost: 99,
    tint: { ...BRASS, M_Brass: 0xf2c14e, M_Steel: 0x3d3a48, M_Glow: 0xff6a3d }, attacks: ['bcut1', 'bsweep', 'bgears', 'bslam'], keep: 3, guard: 0.25, minWave: 99,
  },
};

export type Rarity = 0 | 1 | 2 | 3;
export interface UpgradeDef {
  id: string;
  name: string;
  icon: string;
  rarity: Rarity;
  max: number;
  text: (lvl: number) => string;
  tag: string;
}

/** 22 workshop parts in four families + trade-offs (research: ≥20 pool, levels, trade-offs). */
export const UPGRADES: UpgradeDef[] = [
  // Edge (damage)
  { id: 'mainspring', name: 'Mainspring', icon: '⚙️', rarity: 0, max: 3, tag: 'Edge', text: (l) => `+${15 * l}% sword damage.` },
  { id: 'tempered', name: 'Tempered Edge', icon: '🔥', rarity: 1, max: 2, tag: 'Edge · Parry', text: (l) => `After a perfect deflect your next hit deals +${50 * l}% damage.` },
  { id: 'pendulum', name: 'Pendulum Swing', icon: '🌀', rarity: 1, max: 1, tag: 'Edge', text: () => 'The 3rd combo hit cleaves all around you.' },
  { id: 'counterweight', name: 'Counterweight', icon: '🔩', rarity: 0, max: 2, tag: 'Edge', text: (l) => `Heavy thrust charges ${30 * l}% faster.` },
  { id: 'shrapnel', name: 'Shrapnel Toll', icon: '💥', rarity: 2, max: 1, tag: 'Edge · Break', text: () => 'Deathblows explode for 30 damage around the target.' },
  // Guard (parry)
  { id: 'escapement', name: 'Escapement', icon: '⏱️', rarity: 1, max: 2, tag: 'Parry', text: (l) => `Perfect-deflect window +${2 * l} frames.` },
  { id: 'ratchet', name: 'Ratchet Guard', icon: '🛡️', rarity: 0, max: 2, tag: 'Parry', text: (l) => `Blocking costs ${30 * l}% less of your posture.` },
  { id: 'recoil', name: 'Recoil Spring', icon: '📯', rarity: 1, max: 2, tag: 'Parry', text: (l) => `Perfect deflects release a shockwave for ${8 * l} damage.` },
  { id: 'chime', name: 'Healing Chime', icon: '🔔', rarity: 1, max: 2, tag: 'Parry', text: (l) => `Perfect deflects restore ${2 * l} HP.` },
  { id: 'riposte', name: 'Riposte', icon: '🗡️', rarity: 2, max: 1, tag: 'Parry · Break', text: () => 'For 0.6 s after a deflect, hits ignore guard and deal double posture.' },
  // Motion (dash)
  { id: 'heels', name: 'Spring Heels', icon: '👢', rarity: 0, max: 2, tag: 'Motion', text: (l) => `Dash cooldown −${25 * l}%.` },
  { id: 'afterimage', name: 'Afterimage', icon: '👥', rarity: 1, max: 1, tag: 'Motion', text: () => 'Dashing through an attack slows time briefly and crits your next hit.' },
  { id: 'gyro', name: 'Gyro Stride', icon: '🌪️', rarity: 0, max: 2, tag: 'Motion', text: (l) => `+${10 * l}% move speed.` },
  // Clockwork (tempo / economy / body)
  { id: 'overwind', name: 'Overwind', icon: '🔋', rarity: 0, max: 3, tag: 'Tempo', text: (l) => `Tempo gauge fills ${35 * l}% faster.` },
  { id: 'echo', name: 'Chrono Echo', icon: '🕰️', rarity: 1, max: 1, tag: 'Tempo · Break', text: () => 'While Tempo is active your hits deal +60% posture damage.' },
  { id: 'plating', name: 'Brass Plating', icon: '🧱', rarity: 0, max: 3, tag: 'Body', text: (l) => `+${20 * l} max HP.` },
  { id: 'toll', name: "Executioner's Toll", icon: '⚱️', rarity: 1, max: 2, tag: 'Body · Break', text: (l) => `Deathblows restore ${6 * l} HP.` },
  { id: 'magnet', name: 'Magnet Coil', icon: '🧲', rarity: 0, max: 2, tag: 'Economy', text: (l) => `+${15 * l}% cogs from foes.` },
  { id: 'familiar', name: 'Clockwork Familiar', icon: '🦉', rarity: 2, max: 2, tag: 'Edge', text: (l) => `A brass owl strikes a nearby foe every ${(1.6 - 0.4 * (l - 1)).toFixed(1)} s.` },
  { id: 'mirror', name: 'Mirror Buckler', icon: '🪞', rarity: 1, max: 1, tag: 'Parry', text: () => 'Blocked (not deflected) bolts still reflect.' },
  // trade-offs
  { id: 'glass', name: 'Glass Mainspring', icon: '🍷', rarity: 1, max: 1, tag: 'Trade-off', text: () => '+45% damage, but −30% max HP.' },
  { id: 'overclock', name: 'Overclock', icon: '⚠️', rarity: 0, max: 1, tag: 'Trade-off', text: () => 'Foes move 20% faster; you earn 50% more cogs.' },
];

export const RARITY_NAMES = ['Common', 'Rare', 'Epic', 'Legendary'];
export const RARITY_COST = [10, 18, 30, 45];
