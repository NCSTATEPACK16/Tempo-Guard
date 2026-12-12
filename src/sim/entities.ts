export type Faction = 'hero' | 'enemy';

/** Anything with a position the renderer interpolates. */
export interface Body {
  x: number;
  z: number;
  prevX: number;
  prevZ: number;
  /** Radians; 0 faces +z (toward camera). */
  facing: number;
  prevFacing: number;
  radius: number;
}

export function makeBody(x: number, z: number, radius: number, facing = Math.PI): Body {
  return { x, z, prevX: x, prevZ: z, facing, prevFacing: facing, radius };
}

export function snapshot(b: Body): void {
  b.prevX = b.x;
  b.prevZ = b.z;
  b.prevFacing = b.facing;
}

export interface Hero extends Body {
  vx: number;
  vz: number;
  halfHearts: number;
  walkPhase: number;
  moving: boolean;
  /** Ticks left in the current swing (0 = not swinging). */
  swingTicks: number;
  /** Ticks until another swing may start. */
  attackRecover: number;
  /** Ticks left to chain the next combo hit. */
  comboWindow: number;
  /** 0,1,2 = which hit of the combo the current/last swing was. */
  comboStep: number;
  /** Ticks elapsed in the current dash, or -1 when not dashing. */
  dashAge: number;
  dashCooldown: number;
  dashDirX: number;
  dashDirZ: number;
  /** Post-hit invulnerability (unscaled ticks). */
  invulnTicks: number;
  shieldUp: boolean;
  /** Tick on which the shield was raised (for the Perfect Parry window). */
  shieldRaisedAt: number;
  boltCharges: number;
  boltRecharge: number;
}

export type EnemyKind = 'slime' | 'imp' | 'mage' | 'beetle' | 'boss' | 'dummy' | 'pot';

export interface Enemy extends Body {
  id: number;
  kind: EnemyKind;
  faction: 'enemy';
  hp: number;
  maxHp: number;
  vx: number;
  vz: number;
  /** 1.0 normally; 0.25 during Chrono Slow. */
  timeScale: number;
  /** Generic AI timer in scaled seconds. */
  aiTimer: number;
  aiState: number;
  /** Flash/stagger after being hit (scaled ticks). */
  hurtTicks: number;
  animPhase: number;
  /** Charge / attack direction (beetle charge, boss lunge). */
  dirX: number;
  dirZ: number;
  /** Damage taken since the last stagger (boss). */
  staggerAccum: number;
  /** Boss attack cycle index. */
  pattern: number;
  dead: boolean;
}

export interface Projectile extends Body {
  id: number;
  faction: Faction;
  vx: number;
  vz: number;
  damage: number;
  timeScale: number;
  /** Remaining life in seconds (scaled). */
  life: number;
  reflected: boolean;
  dead: boolean;
}

export type LootKind = 'gem' | 'heart';

export interface Loot extends Body {
  id: number;
  kind: LootKind;
  value: number;
  /** Seconds until it despawns. */
  life: number;
  dead: boolean;
}

/** Telegraphed ground area attack (Wisp Mage). Detonates when `fuse` reaches 0. */
export interface Hazard {
  id: number;
  x: number;
  z: number;
  radius: number;
  damage: number;
  fuse: number;
  maxFuse: number;
  timeScale: number;
  dead: boolean;
}

export type SimEvent =
  | { type: 'swing'; step: number; x: number; z: number; facing: number }
  | { type: 'hit'; x: number; z: number; damage: number; enemyId: number }
  | { type: 'enemyDie'; x: number; z: number; kind: EnemyKind }
  | { type: 'dash'; x: number; z: number }
  | { type: 'heroHurt'; x: number; z: number; halfHearts: number }
  | { type: 'block'; x: number; z: number }
  | { type: 'parry'; x: number; z: number }
  | { type: 'slowStart' }
  | { type: 'slowEnd' }
  | { type: 'shoot'; x: number; z: number }
  | { type: 'bolt'; x: number; z: number }
  | { type: 'pickup'; x: number; z: number; kind: LootKind; value: number }
  | { type: 'hazard'; x: number; z: number; radius: number }
  | { type: 'potBreak'; x: number; z: number }
  | { type: 'cut'; x: number; z: number }
  | { type: 'armor'; x: number; z: number }
  | { type: 'bossStagger'; x: number; z: number }
  | { type: 'charge'; x: number; z: number }
  | { type: 'chain'; x: number; z: number; x2: number; z2: number }
  | { type: 'card'; id: string };
