/** Ember Shrine — aspects, spirits & boons, enemies. */
export type Slot = 'attack' | 'special' | 'dash' | 'cast' | 'passive';
export type Spirit = 'fox' | 'crane' | 'tortoise';

export const SPIRITS: Record<Spirit, { name: string; icon: string; color: string; hex: number; blurb: string }> = {
  fox: { name: 'Fox of Embers', icon: '🦊', color: '#ff7a2a', hex: 0xff7a2a, blurb: 'Fire · burning damage over time' },
  crane: { name: 'Crane of Gales', icon: '🕊️', color: '#7fe0ff', hex: 0x7fe0ff, blurb: 'Wind · knockback, speed, extra dashes' },
  tortoise: { name: 'Tortoise of Stone', icon: '🐢', color: '#a8e07a', hex: 0xa8e07a, blurb: 'Stone · shields, stuns, toughness' },
};

export interface Boon {
  id: string;
  spirit: Spirit | 'duo';
  slot: Slot;
  name: string;
  text: (r: number) => string;
  /** duo boons need one boon from each spirit */
  needs?: [Spirit, Spirit];
}

/** rarity multipliers: common, rare, epic */
export const RARITY = [
  { name: 'Common', mul: 1, color: '#e8e0d0' },
  { name: 'Rare', mul: 1.5, color: '#7fb3ff' },
  { name: 'Epic', mul: 2, color: '#d08bff' },
];

export const BOONS: Boon[] = [
  { id: 'fox_attack', spirit: 'fox', slot: 'attack', name: 'Fox Claw', text: (r) => `Attack deals +${Math.round(30 * r)}% damage and inflicts Burn.` },
  { id: 'fox_special', spirit: 'fox', slot: 'special', name: 'Foxfire', text: (r) => `Special deals +${Math.round(50 * r)}% damage and inflicts Burn.` },
  { id: 'fox_dash', spirit: 'fox', slot: 'dash', name: 'Fox Trail', text: (r) => `Dash leaves a fire trail dealing ${Math.round(8 * r)}/s.` },
  { id: 'fox_cast', spirit: 'fox', slot: 'cast', name: 'Kitsune Seed', text: (r) => `Ember Seed blast +${Math.round(40 * r)}% and leaves foes Burning.` },
  { id: 'fox_passive', spirit: 'fox', slot: 'passive', name: 'Smouldering Heart', text: (r) => `Burning foes take +${Math.round(15 * r)}% damage.` },
  { id: 'crane_attack', spirit: 'crane', slot: 'attack', name: 'Crane Strike', text: (r) => `Attack +${Math.round(20 * r)}% damage, sends wind slices further and knocks back.` },
  { id: 'crane_special', spirit: 'crane', slot: 'special', name: 'Gale Form', text: (r) => `Special +${Math.round(40 * r)}% damage and blasts foes away.` },
  { id: 'crane_dash', spirit: 'crane', slot: 'dash', name: 'Crane Glide', text: (r) => `+1 dash charge; dashing through foes deals ${Math.round(10 * r)}.` },
  { id: 'crane_cast', spirit: 'crane', slot: 'cast', name: 'Whirl Seed', text: (r) => `Ember Seeds pull foes in before bursting (+${Math.round(20 * r)}% blast).` },
  { id: 'crane_passive', spirit: 'crane', slot: 'passive', name: 'Feather Step', text: (r) => `+${Math.round(12 * r)}% move speed and ${Math.round(8 * r)}% chance to dodge hits.` },
  { id: 'tort_attack', spirit: 'tortoise', slot: 'attack', name: 'Shell Strike', text: (r) => `Attack +${Math.round(20 * r)}% damage; each hit grants 1 Shield.` },
  { id: 'tort_special', spirit: 'tortoise', slot: 'special', name: 'Stone Breaker', text: (r) => `Special +${Math.round(35 * r)}% damage and stuns for 0.8 s.` },
  { id: 'tort_dash', spirit: 'tortoise', slot: 'dash', name: 'Shell Roll', text: (r) => `Dashing grants ${Math.round(5 * r)} Shield (max 30).` },
  { id: 'tort_cast', spirit: 'tortoise', slot: 'cast', name: 'Boulder Seed', text: (r) => `+1 Seed ammo; blasts stun and deal +${Math.round(25 * r)}%.` },
  { id: 'tort_passive', spirit: 'tortoise', slot: 'passive', name: 'Ancient Shell', text: (r) => `+${Math.round(20 * r)} max HP and take ${Math.round(8 * r)}% less damage.` },
  // duos
  { id: 'duo_firestorm', spirit: 'duo', slot: 'passive', needs: ['fox', 'crane'], name: 'Firestorm', text: () => 'DUO · Burning foes you knock back erupt for 20 damage around them.' },
  { id: 'duo_magma', spirit: 'duo', slot: 'passive', needs: ['fox', 'tortoise'], name: 'Magma Shell', text: () => 'DUO · When your Shield breaks it erupts for 30 damage and Burns nearby foes.' },
  { id: 'duo_stonewind', spirit: 'duo', slot: 'passive', needs: ['crane', 'tortoise'], name: 'Stone Wind', text: () => 'DUO · Dashes through foes hit for your Shield + 12 and grant 3 Shield.' },
];

export interface Aspect {
  id: 'sword' | 'spear' | 'fists';
  name: string;
  icon: string;
  color: string;
  blurb: string;
  attack: string;
  special: string;
  dashStrike: string;
}

export const ASPECTS: Aspect[] = [
  { id: 'sword', name: 'Emberbrand', icon: '🗡️', color: '#ff9a4a', blurb: 'Balanced 3-hit blade. Special: a piercing flame wave.', attack: '3-hit combo, wide arcs', special: 'Flame Wave (pierces)', dashStrike: 'Lunge slash' },
  { id: 'spear', name: 'Galecaller', icon: '🔱', color: '#7fe0ff', blurb: 'Long reach thrusts, 3rd hit spins. Special: throw it — it flies back.', attack: 'Long thrusts, spin finisher', special: 'Throw & recall', dashStrike: 'Piercing lunge' },
  { id: 'fists', name: 'Stonefist', icon: '👊', color: '#a8e07a', blurb: 'Fast 5-hit flurry. Special: leap and slam the ground.', attack: '5-hit flurry', special: 'Leaping Slam (AoE)', dashStrike: 'Rising uppercut' },
];

export interface FoeDef {
  kind: string;
  name: string;
  scale: number;
  hp: number;
  speed: number;
  radius: number;
  tint: Record<string, number>;
  gems: number;
  /** behaviour */
  ai: 'melee' | 'archer' | 'brute' | 'bomber' | 'shaman' | 'boss';
  float?: boolean;
}

const SHADE = { M_Shade: 0x4a2f6a, M_Bone: 0xe8dcc4, M_Ember: 0xff7a2a, M_Dark: 0x15101c };
export const FOES: Record<string, FoeDef> = {
  shade: { kind: 'shade', name: 'Shade', scale: 0.85, hp: 34, speed: 3.1, radius: 0.55, gems: 3, ai: 'melee', tint: SHADE },
  archer: { kind: 'archer', name: 'Wisp Archer', scale: 0.7, hp: 24, speed: 2.6, radius: 0.45, gems: 3, ai: 'archer', float: true, tint: { ...SHADE, M_Shade: 0x2a3a5a, M_Ember: 0x7fe0ff } },
  brute: { kind: 'brute', name: 'Ash Brute', scale: 1.35, hp: 110, speed: 2.0, radius: 0.9, gems: 7, ai: 'brute', tint: { ...SHADE, M_Shade: 0x3a3430, M_Bone: 0xb8a890, M_Ember: 0xffb02a } },
  bomber: { kind: 'bomber', name: 'Cinder Imp', scale: 0.6, hp: 14, speed: 5.0, radius: 0.4, gems: 2, ai: 'bomber', tint: { ...SHADE, M_Shade: 0x5a1a10, M_Ember: 0xffe14a } },
  shaman: { kind: 'shaman', name: 'Shell Shaman', scale: 0.8, hp: 30, speed: 2.4, radius: 0.5, gems: 4, ai: 'shaman', float: true, tint: { ...SHADE, M_Shade: 0x1a3a2a, M_Ember: 0xa8e07a } },
  miniboss: { kind: 'miniboss', name: 'The Ashen Brute', scale: 2.0, hp: 520, speed: 2.4, radius: 1.3, gems: 30, ai: 'brute', tint: { ...SHADE, M_Shade: 0x2a1a14, M_Bone: 0xd8c098, M_Ember: 0xff4a1a } },
  boss: { kind: 'boss', name: 'Ashen Warden', scale: 2.5, hp: 1250, speed: 2.6, radius: 1.5, gems: 80, ai: 'boss', tint: { ...SHADE, M_Shade: 0x1a0f1f, M_Bone: 0xffd27a, M_Ember: 0xff3a1a } },
};

/** room → encounter waves (enemy kinds); room 4 mini-boss, room 8 boss, then endless with Heat. */
export function encounter(room: number): string[][] {
  if (room === 4) return [['miniboss'], ['shade', 'shade', 'bomber']];
  if (room === 8) return [['boss']];
  const pool = ['shade', 'shade', 'archer', 'bomber', ...(room >= 2 ? ['brute', 'shaman'] : []), ...(room >= 5 ? ['brute', 'archer', 'bomber'] : [])];
  const waves = room <= 1 ? 2 : 3;
  const out: string[][] = [];
  for (let w = 0; w < waves; w++) {
    const n = 3 + Math.floor(room * 0.6) + w + (room > 8 ? Math.floor((room - 8) * 0.8) : 0);
    const wave: string[] = [];
    for (let i = 0; i < n; i++) wave.push(pool[Math.floor(Math.random() * pool.length)] as string);
    out.push(wave);
  }
  return out;
}
