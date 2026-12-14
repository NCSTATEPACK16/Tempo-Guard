import type { Entity } from '../world';

/** One hero strike: a combo hit, the heavy, or the dash-strike. Times are in ticks from the strike's start. */
export interface StrikeDef {
  activeFrom: number;
  activeTo: number;
  /** Strike ends (returns to free, or charges if strike is held). */
  end: number;
  /** A buffered strike chains into the next combo hit after this tick. */
  chainFrom: number;
  range: number;
  /** Cosine of the half-arc. -1 hits all around. */
  arc: number;
  dmg: number;
  posture: number;
  /** Forward speed given at the start (units/s). */
  lunge: number;
  hitStop: number;
  heavy?: boolean;
}

/** A moveset: tap combo, hold-to-charge heavy, and the dash-strike. Mainsprings swap these. */
export interface ComboDef {
  hits: StrikeDef[];
  heavy: StrikeDef;
  /** Ticks strike must be held after a swing ends to charge the heavy. */
  chargeTicks: number;
  dashStrike: StrikeDef;
}

export type TelegraphShape = 'circle' | 'sector' | 'line';

/** A foe attack. Times are in seconds and scale with the foe's timeScale. */
export interface FoeAttackDef {
  id: string;
  windup: number;
  active: number;
  recover: number;
  range: number;
  /** Cosine of the half-arc; -1 = all around. */
  arc: number;
  dmg: number;
  posture: number;
  /** Cannot be blocked or deflected: dash it. */
  unblockable?: boolean;
  /** Forward speed at the start of the active phase. */
  lunge?: number;
  /** Fire this many projectiles instead of a melee hit (slice 5). */
  shots?: number;
  spread?: number;
  projectileSpeed?: number;
  /** Follow-up attack id, chained after recover. */
  next?: string;
  /** Telegraph shape drawn during the windup (default: sector, or circle for arc -1). */
  telegraph?: TelegraphShape;
  /** Width for line telegraphs. */
  width?: number;
}

export type HeroState = 'free' | 'swing' | 'charge' | 'heavy' | 'dash' | 'hurt' | 'broken' | 'execute' | 'dead';
export type FoeState = 'idle' | 'windup' | 'active' | 'recover' | 'guard' | 'stun' | 'broken' | 'dead';

export interface TimePower {
  /** 0..tuning.time.meterMax. */
  meter: number;
  /** Unscaled ticks left; 0 when inactive. */
  activeTicks: number;
}

export interface Hero extends Entity {
  kind: 'hero';
  vx: number;
  vz: number;
  hp: number;
  maxHp: number;
  posture: number;
  maxPosture: number;
  state: HeroState;
  /** Ticks spent in the current state. */
  stateTicks: number;
  /** Duration of the current timed state (hurt, broken, dash), in ticks. */
  stateLen: number;
  /** Current combo index. */
  combo: number;
  /** The strike in progress (swing, heavy, dash-strike). */
  strike: StrikeDef | null;
  chainQueued: boolean;
  /** Foe ids already hit by the current strike. */
  hitIds: number[];
  chargeTicks: number;
  /** Ticks left in the deflect window. */
  deflectTicks: number;
  /** Whiffed deflect presses in a row (shrinks the window). */
  guardSpam: number;
  sinceGuardPress: number;
  guarding: boolean;
  dashCooldown: number;
  iframeTicks: number;
  invulnTicks: number;
  execTarget: number;
  time: TimePower;
}

export interface Foe extends Entity {
  kind: 'foe';
  /** Game content id (e.g. 'cogling'). */
  type: string;
  vx: number;
  vz: number;
  /** Desired velocity set by the game's AI each tick. */
  wantVx: number;
  wantVz: number;
  hp: number;
  maxHp: number;
  posture: number;
  maxPosture: number;
  state: FoeState;
  /** Seconds left in the current timed state (scaled by timeScale). */
  t: number;
  attack: FoeAttackDef | null;
  attackLanded: boolean;
  /** Seconds since last taking posture damage. */
  sinceHit: number;
  /** Knockback multiplier (1 = light, 0.2 = boss). */
  mass: number;
  /** Light hits needed to flinch. 0 = never flinches from lights. */
  flinchEvery: number;
  flinchCount: number;
  /** Heavies do not stun. */
  superArmor: boolean;
  /** Extra lives: a lethal blow spends a phase instead of killing. */
  phases: number;
  /** Windup multiplier (elites, later phases). */
  windupMult: number;
  /** Base time scale before time power (e.g. hasted elites 1.25). */
  baseTimeScale: number;
  /** Damage multiplier for this foe's attacks. */
  dmgMult: number;
  /** Holds one of the limited attack tokens (windup through recover, including chains). */
  hasToken: boolean;
}

export type Faction = 'hero' | 'foe';

export interface Projectile extends Entity {
  kind: 'projectile';
  faction: Faction;
  vx: number;
  vz: number;
  dmg: number;
  posture: number;
  /** Seconds left (scaled by timeScale). */
  life: number;
  /** Foe id that fired it (0 = none). Reflections aim back at it. */
  source: number;
  /** Set after it passes through a dodging hero, so it cannot hit twice. */
  passedHero: boolean;
  /** Reflected by the hero at least once. */
  reflected: boolean;
}

export type CombatEntity = Hero | Foe | Projectile;

/** What the renderer draws for a foe winding up. Progress fills 0 → 1 as the windup completes. */
export interface Telegraph {
  foe: number;
  attack: string;
  shape: TelegraphShape;
  x: number;
  z: number;
  facing: number;
  range: number;
  /** Cosine of the half-arc for sectors. */
  arc: number;
  /** Width for lines. */
  width: number;
  progress: number;
  unblockable: boolean;
}

export type CombatEvent =
  | { type: 'swing'; combo: number; heavy: boolean }
  | { type: 'charged' }
  | { type: 'hit'; foe: number; dmg: number; posture: number; heavy: boolean; x: number; z: number }
  | { type: 'foeGuarded'; foe: number }
  | { type: 'deflect'; foe: number; x: number; z: number }
  | { type: 'block'; foe: number; x: number; z: number }
  | { type: 'guardBroken' }
  | { type: 'dodge'; foe: number }
  | { type: 'heroHurt'; dmg: number; foe: number }
  | { type: 'heroDeath' }
  | { type: 'guardPress'; window: number }
  | { type: 'dash'; dirX: number; dirZ: number }
  | { type: 'break'; foe: number }
  | { type: 'deathblowStart'; foe: number }
  | { type: 'deathblow'; foe: number }
  | { type: 'phase'; foe: number; phasesLeft: number }
  | { type: 'kill'; foe: number; deathblow: boolean; foeType: string; x: number; z: number }
  | { type: 'foeWindup'; foe: number; attack: string; unblockable: boolean }
  | { type: 'foeStrike'; foe: number; attack: string }
  | { type: 'foeFire'; foe: number; shots: number }
  | { type: 'reflect'; projectile: number; x: number; z: number }
  | { type: 'projectileCut'; projectile: number; x: number; z: number }
  | { type: 'projectileHit'; projectile: number; foe: number; x: number; z: number }
  | { type: 'timeStart' }
  | { type: 'timeEnd' };
