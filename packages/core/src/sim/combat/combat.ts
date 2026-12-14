import { angleDelta } from '../math';
import { mergeTuning, type DeepPartial } from '../tuning';
import { World } from '../world';
import type { InputFrame } from '../input';
import type { Hasher } from '../hash';
import { damp, inArc } from './geometry';
import { COMBAT_TUNING, DEFAULT_COMBO, type CombatTuning } from './tuning';
import type { CombatEntity, CombatEvent, ComboDef, Faction, Foe, FoeAttackDef, Hero, Projectile, StrikeDef, Telegraph } from './types';

export interface CombatOptions {
  seed: number;
  tuning?: DeepPartial<CombatTuning>;
  combo?: ComboDef;
  /** Attack table for resolving `next` chains. */
  attacks?: Record<string, FoeAttackDef>;
  /** Keeps a body inside the arena. Default: a circle of tuning.arena.radius. */
  bounds?: (x: number, z: number, radius: number) => [number, number];
  inputBufferTicks?: number;
  /** Runs inside each unfrozen tick before the combat systems (game AI, hazards). Since 0.1.1. */
  beforeTick?: () => void;
  /** Runs inside each unfrozen tick after the combat systems. Since 0.1.1. */
  afterTick?: () => void;
}

export interface FoeSpec {
  x: number;
  z: number;
  hp: number;
  maxPosture: number;
  radius: number;
  type?: string;
  facing?: number;
  mass?: number;
  flinchEvery?: number;
  superArmor?: boolean;
  phases?: number;
  windupMult?: number;
  baseTimeScale?: number;
  dmgMult?: number;
}

/** Player-facing assists the game sets from settings or device (sim-safe numbers). */
export interface CombatAssist {
  /** Extra deflect-window ticks (touch, or the "wider deflect" assist). */
  deflectWindowBonus: number;
  /** Soft-lock cone cosine; -1 locks onto anything in range (touch). */
  aimCone: number;
}

/** An incoming hit on the hero (a foe melee strike or, later, a projectile). */
export interface IncomingHit {
  dmg: number;
  posture: number;
  unblockable?: boolean;
  fromX: number;
  fromZ: number;
  /** Attacking foe id, or 0. */
  source: number;
  /** A projectile: a deflect reflects it instead of recoiling the shooter. */
  projectile?: boolean;
}

export interface ProjectileSpec {
  faction: Faction;
  x: number;
  z: number;
  vx: number;
  vz: number;
  dmg: number;
  posture: number;
  life?: number;
  radius?: number;
  source: number;
}

/** Item-driven rule switches (sim-safe booleans the game sets from the build). */
export interface CombatFlags {
  /** A plain block also reflects projectiles. */
  blockReflects: boolean;
}

export type HitResult = 'deflect' | 'block' | 'dodge' | 'hit';

/**
 * The shared combat kernel: hero verbs (strike combo / heavy, guard + deflect, dash, time power),
 * posture and Break → Deathblow on both sides, foe attack lifecycles and hit-stop.
 * Game AI drives foes through `startFoeAttack` and `wantVx/wantVz`; content comes in as data.
 */
export class Combat {
  readonly world: World<CombatEntity, CombatEvent>;
  readonly tuning: CombatTuning;
  readonly hero: Hero;
  combo: ComboDef;
  readonly assist: CombatAssist;
  readonly flags: CombatFlags = { blockReflects: false };
  private readonly attacks: Record<string, FoeAttackDef>;
  private readonly bounds: (x: number, z: number, radius: number) => [number, number];
  private input: InputFrame | null = null;
  private readonly beforeTick: (() => void) | undefined;
  private readonly afterTick: (() => void) | undefined;

  constructor(opts: CombatOptions) {
    this.beforeTick = opts.beforeTick;
    this.afterTick = opts.afterTick;
    this.tuning = opts.tuning ? mergeTuning(COMBAT_TUNING, opts.tuning) : COMBAT_TUNING;
    this.world = new World<CombatEntity, CombatEvent>(opts.seed, { inputBufferTicks: opts.inputBufferTicks });
    this.combo = opts.combo ?? DEFAULT_COMBO;
    this.attacks = opts.attacks ?? {};
    this.assist = { deflectWindowBonus: 0, aimCone: this.tuning.aim.cone };
    const r = this.tuning.arena.radius;
    this.bounds =
      opts.bounds ??
      ((x, z, rad) => {
        const d = Math.hypot(x, z);
        const max = r - rad;
        return d > max ? [(x / d) * max, (z / d) * max] : [x, z];
      });
    const t = this.tuning.hero;
    this.hero = this.world.spawn<Hero>({
      kind: 'hero',
      x: 0,
      z: 4,
      facing: Math.PI,
      radius: t.radius,
      vx: 0,
      vz: 0,
      hp: t.maxHp,
      maxHp: t.maxHp,
      posture: 0,
      maxPosture: t.maxPosture,
      state: 'free',
      stateTicks: 0,
      stateLen: 0,
      combo: 0,
      strike: null,
      chainQueued: false,
      hitIds: [],
      chargeTicks: 0,
      deflectTicks: 0,
      guardSpam: 0,
      sinceGuardPress: 999,
      guarding: false,
      dashCooldown: 0,
      iframeTicks: 0,
      invulnTicks: 0,
      execTarget: 0,
      time: { meter: 0, activeTicks: 0 },
    });
  }

  // ------------------------------------------------------------------ queries

  foes(): Foe[] {
    return this.world.entities.filter((e): e is Foe => e.kind === 'foe');
  }

  projectiles(): Projectile[] {
    return this.world.entities.filter((e): e is Projectile => e.kind === 'projectile');
  }

  foeById(id: number): Foe | undefined {
    const e = this.world.byId(id);
    return e && e.kind === 'foe' ? e : undefined;
  }

  /** Current perfect-deflect window in ticks, after assists and the spam penalty. */
  deflectWindow(): number {
    const d = this.tuning.deflect;
    return Math.max(d.minWindowTicks, d.windowTicks + this.assist.deflectWindowBonus - this.hero.guardSpam * d.spamPenaltyTicks);
  }

  get timeActive(): boolean {
    return this.hero.time.activeTicks > 0;
  }

  nearestFoe(range: number, filter?: (f: Foe) => boolean): Foe | null {
    let best: Foe | null = null;
    let bd = range;
    for (const f of this.foes()) {
      if (f.state === 'dead' || (filter && !filter(f))) continue;
      const d = Math.hypot(f.x - this.hero.x, f.z - this.hero.z) - f.radius;
      if (d < bd) {
        bd = d;
        best = f;
      }
    }
    return best;
  }

  /** The foe a strike would lock onto right now (for the aim highlight). */
  aimTarget(): Foe | null {
    const h = this.hero;
    const r = this.tuning.aim.range;
    return this.nearestFoe(r, (f) => inArc(h.x, h.z, h.facing, f.x, f.z, r + f.radius, this.assist.aimCone));
  }

  /** Telegraphs for every foe winding up. */
  telegraphs(): Telegraph[] {
    const out: Telegraph[] = [];
    for (const f of this.foes()) {
      const a = f.attack;
      if (f.state !== 'windup' || !a) continue;
      const total = a.windup * f.windupMult;
      const shape = a.telegraph ?? (a.arc <= -1 ? 'circle' : 'sector');
      out.push({
        foe: f.id,
        attack: a.id,
        shape,
        x: f.x,
        z: f.z,
        facing: f.facing,
        range: a.range,
        arc: a.arc,
        width: a.width ?? (shape === 'line' ? 0.6 : 0),
        progress: total > 0 ? Math.min(1, Math.max(0, 1 - f.t / total)) : 1,
        unblockable: !!a.unblockable,
      });
    }
    return out;
  }

  /** Foes currently holding an attack token. */
  tokensInUse(): number {
    let n = 0;
    for (const f of this.foes()) if (f.hasToken) n++;
    return n;
  }

  /** Start an attack only if a token is free (or the foe already holds one). */
  tryFoeAttack(f: Foe, a: FoeAttackDef): boolean {
    if (f.state !== 'idle' && f.state !== 'guard') return false;
    if (!f.hasToken && this.tokensInUse() >= this.tuning.ai.attackTokens) return false;
    this.startFoeAttack(f, a);
    return true;
  }

  // ------------------------------------------------------------------ spawning

  spawnFoe(s: FoeSpec): Foe {
    return this.world.spawn<Foe>({
      kind: 'foe',
      type: s.type ?? 'foe',
      x: s.x,
      z: s.z,
      facing: s.facing ?? 0,
      radius: s.radius,
      vx: 0,
      vz: 0,
      wantVx: 0,
      wantVz: 0,
      hp: s.hp,
      maxHp: s.hp,
      posture: 0,
      maxPosture: s.maxPosture,
      state: 'idle',
      t: 0,
      attack: null,
      attackLanded: false,
      sinceHit: 99,
      mass: s.mass ?? 1,
      flinchEvery: s.flinchEvery ?? 1,
      flinchCount: 0,
      superArmor: s.superArmor ?? false,
      phases: s.phases ?? 1,
      windupMult: s.windupMult ?? 1,
      baseTimeScale: s.baseTimeScale ?? 1,
      dmgMult: s.dmgMult ?? 1,
      hasToken: false,
      timeScale: (s.baseTimeScale ?? 1) * (this.timeActive ? this.tuning.time.foeTimeScale : 1),
    });
  }

  spawnProjectile(s: ProjectileSpec): Projectile {
    const P = this.tuning.projectile;
    return this.world.spawn<Projectile>({
      kind: 'projectile',
      faction: s.faction,
      x: s.x,
      z: s.z,
      vx: s.vx,
      vz: s.vz,
      facing: Math.atan2(s.vx, s.vz),
      radius: s.radius ?? P.radius,
      dmg: s.dmg,
      posture: s.posture,
      life: s.life ?? P.life,
      source: s.source,
      passedHero: false,
      reflected: false,
      timeScale: s.faction === 'foe' && this.timeActive ? this.tuning.time.foeTimeScale : 1,
    });
  }

  // ------------------------------------------------------------------ step

  /** One fixed tick. */
  step(input: InputFrame): void {
    this.world.step(input, () => {
      this.input = input;
      this.beforeTick?.();
      this.updateTime();
      this.updateHero(input);
      for (const f of this.foes()) this.updateFoe(f);
      for (const p of this.projectiles()) this.updateProjectile(p);
      this.afterTick?.();
      this.input = null;
    });
  }

  private updateTime(): void {
    const tp = this.hero.time;
    if (tp.activeTicks > 0) {
      tp.activeTicks--;
      if (tp.activeTicks === 0) {
        this.applyTimeScales();
        this.world.emit({ type: 'timeEnd' });
      }
    }
  }

  private applyTimeScales(): void {
    const s = this.timeActive ? this.tuning.time.foeTimeScale : 1;
    for (const f of this.foes()) f.timeScale = f.baseTimeScale * s;
    for (const p of this.projectiles()) p.timeScale = p.faction === 'foe' ? s : 1;
    this.hero.timeScale = 1; // time power never slows the hero
  }

  /** Add time meter (ignored while the power is active). */
  addTimeMeter(v: number): void {
    const tp = this.hero.time;
    if (tp.activeTicks > 0) return;
    tp.meter = Math.min(this.tuning.time.meterMax, tp.meter + v);
  }

  // ------------------------------------------------------------------ hero

  private setHeroState(state: Hero['state'], len = 0): void {
    const h = this.hero;
    h.state = state;
    h.stateTicks = 0;
    h.stateLen = len;
  }

  private canAct(): boolean {
    const s = this.hero.state;
    return s === 'free' || s === 'swing' || s === 'charge' || s === 'hurt';
  }

  private updateHero(input: InputFrame): void {
    const h = this.hero;
    const T = this.tuning;
    const w = this.world;
    const dt = w.dt(h);
    h.stateTicks++;
    if (h.invulnTicks > 0) h.invulnTicks--;
    if (h.iframeTicks > 0) h.iframeTicks--;
    if (h.dashCooldown > 0) h.dashCooldown--;
    if (h.deflectTicks > 0) {
      h.deflectTicks--;
      if (h.deflectTicks === 0) h.guardSpam = Math.min(T.deflect.spamMax, h.guardSpam + 1);
    }
    h.sinceGuardPress++;
    if (h.sinceGuardPress > T.deflect.spamResetTicks) h.guardSpam = 0;
    h.posture = Math.max(0, h.posture - dt * (h.guarding ? T.hero.postureRecoverGuarding : T.hero.postureRecover));

    if (h.state === 'dead') {
      h.vx = h.vz = 0;
      return;
    }

    const mx = input.moveX;
    const mz = input.moveZ;
    const moving = Math.hypot(mx, mz) > 0.1;
    h.guarding = input.held.guard && h.state !== 'dash' && h.state !== 'broken' && h.state !== 'execute';

    if (this.canAct() && w.consume('guard')) {
      h.deflectTicks = this.deflectWindow();
      h.sinceGuardPress = 0;
      if (h.state === 'swing' || h.state === 'charge') this.setHeroState('free');
      w.emit({ type: 'guardPress', window: h.deflectTicks });
    }

    if (w.buffered('time') && h.time.meter >= T.time.meterMax && h.time.activeTicks === 0) {
      w.consume('time');
      h.time.meter = 0;
      h.time.activeTicks = T.time.durationTicks;
      this.applyTimeScales();
      w.emit({ type: 'timeStart' });
    }

    if (h.dashCooldown === 0 && this.canAct() && w.consume('dash')) {
      const dir = moving ? Math.atan2(mx, mz) : h.facing;
      this.setHeroState('dash', T.dash.durationTicks);
      h.strike = null;
      h.iframeTicks = T.dash.iframeTicks;
      h.dashCooldown = T.dash.cooldownTicks;
      h.facing = dir;
      h.vx = Math.sin(dir) * T.dash.speed;
      h.vz = Math.cos(dir) * T.dash.speed;
      w.emit({ type: 'dash', dirX: Math.sin(dir), dirZ: Math.cos(dir) });
    }

    switch (h.state) {
      case 'free': {
        const sp = h.guarding ? T.hero.speed * T.hero.guardMoveMult : T.hero.speed;
        h.vx = damp(h.vx, mx * sp, T.hero.accel, dt);
        h.vz = damp(h.vz, mz * sp, T.hero.accel, dt);
        if (moving) h.facing += angleDelta(h.facing, Math.atan2(mx, mz)) * (1 - Math.exp(-T.hero.turnRate * dt));
        if (w.consume('strike')) this.strikePressed();
        break;
      }
      case 'swing': {
        const s = h.strike as StrikeDef;
        h.vx = damp(h.vx, mx * T.hero.swingMoveSpeed, 10, dt);
        h.vz = damp(h.vz, mz * T.hero.swingMoveSpeed, 10, dt);
        if (w.consume('strike')) h.chainQueued = true;
        if (h.stateTicks >= s.activeFrom && h.stateTicks <= s.activeTo) this.strikeHits(s);
        if (h.state !== 'swing') break; // a hit on a broken foe turned into a deathblow
        if (h.stateTicks > s.chainFrom && h.chainQueued && h.combo < this.combo.hits.length - 1) {
          this.startSwing(h.combo + 1);
        } else if (h.stateTicks >= s.end) {
          if (input.held.strike && !h.chainQueued) {
            this.setHeroState('charge');
            h.chargeTicks = 0;
          } else {
            this.setHeroState('free');
            h.combo = 0;
          }
        }
        break;
      }
      case 'charge': {
        h.chargeTicks++;
        if (h.chargeTicks === this.combo.chargeTicks) w.emit({ type: 'charged' });
        h.vx = damp(h.vx, mx * 2, 10, dt);
        h.vz = damp(h.vz, mz * 2, 10, dt);
        if (moving) h.facing += angleDelta(h.facing, Math.atan2(mx, mz)) * (1 - Math.exp(-10 * dt));
        if (!input.held.strike) {
          if (h.chargeTicks >= this.combo.chargeTicks) this.startStrike('heavy', this.combo.heavy, -1);
          else this.setHeroState('free');
        }
        break;
      }
      case 'heavy': {
        const s = h.strike as StrikeDef;
        h.vx = damp(h.vx, 0, 6, dt);
        h.vz = damp(h.vz, 0, 6, dt);
        if (h.stateTicks >= s.activeFrom && h.stateTicks <= s.activeTo) this.strikeHits(s);
        if (h.state === 'heavy' && h.stateTicks >= s.end) this.setHeroState('free');
        break;
      }
      case 'dash': {
        if (w.consume('strike')) {
          this.startStrike('heavy', this.combo.dashStrike, -1);
          break;
        }
        if (h.stateTicks >= h.stateLen) {
          this.setHeroState('free');
          h.vx *= T.dash.endSpeedMult;
          h.vz *= T.dash.endSpeedMult;
        }
        break;
      }
      case 'hurt':
      case 'broken': {
        h.vx = damp(h.vx, 0, 8, dt);
        h.vz = damp(h.vz, 0, 8, dt);
        if (h.stateTicks >= h.stateLen) this.setHeroState('free');
        break;
      }
      case 'execute': {
        h.vx = h.vz = 0;
        const tgt = this.foeById(h.execTarget);
        if (h.stateTicks === T.deathblow.landTicks && tgt && tgt.state === 'broken') this.landDeathblow(tgt);
        if (h.stateTicks >= T.deathblow.endTicks) this.setHeroState('free');
        break;
      }
    }

    h.x += h.vx * dt;
    h.z += h.vz * dt;
    [h.x, h.z] = this.bounds(h.x, h.z, h.radius);
  }

  private strikePressed(): void {
    const broken = this.nearestFoe(this.tuning.deathblow.range, (f) => f.state === 'broken');
    if (broken) this.beginDeathblow(broken);
    else this.startSwing(0);
  }

  private startSwing(n: number): void {
    const s = this.combo.hits[n] ?? this.combo.hits[0];
    if (!s) return;
    this.startStrike('swing', s, n);
  }

  private startStrike(state: 'swing' | 'heavy', s: StrikeDef, combo: number): void {
    const h = this.hero;
    this.setHeroState(state);
    h.strike = s;
    if (combo >= 0) h.combo = combo;
    h.chainQueued = false;
    h.hitIds = [];
    this.softLock(this.tuning.aim.range);
    h.vx = Math.sin(h.facing) * s.lunge;
    h.vz = Math.cos(h.facing) * s.lunge;
    this.world.emit({ type: 'swing', combo: combo >= 0 ? combo : -1, heavy: !!s.heavy });
  }

  /** Face the nearest foe inside the assist cone. */
  softLock(range: number): void {
    const h = this.hero;
    const cone = this.assist.aimCone;
    const t = this.nearestFoe(range, (f) => inArc(h.x, h.z, h.facing, f.x, f.z, range + f.radius, cone));
    if (t) h.facing = Math.atan2(t.x - h.x, t.z - h.z);
  }

  private strikeHits(s: StrikeDef): void {
    const h = this.hero;
    for (const p of this.projectiles()) {
      if (p.faction !== 'foe' || p.dead) continue;
      if (!inArc(h.x, h.z, h.facing, p.x, p.z, s.range + p.radius, s.arc)) continue;
      p.dead = true;
      this.world.emit({ type: 'projectileCut', projectile: p.id, x: p.x, z: p.z });
    }
    for (const f of this.foes()) {
      if (f.state === 'dead' || h.hitIds.includes(f.id)) continue;
      if (!inArc(h.x, h.z, h.facing, f.x, f.z, s.range + f.radius, s.arc)) continue;
      h.hitIds.push(f.id);
      if (f.state === 'broken') {
        this.beginDeathblow(f);
        return;
      }
      this.damageFoe(f, s.dmg, s.posture, !!s.heavy);
      this.addTimeMeter(s.heavy ? this.tuning.time.gain.heavyHit : this.tuning.time.gain.hit);
      this.world.hitStop(s.hitStop);
    }
  }

  private beginDeathblow(f: Foe): void {
    const h = this.hero;
    this.setHeroState('execute');
    h.strike = null;
    h.execTarget = f.id;
    h.facing = Math.atan2(f.x - h.x, f.z - h.z);
    this.world.emit({ type: 'deathblowStart', foe: f.id });
  }

  private landDeathblow(f: Foe): void {
    this.world.emit({ type: 'deathblow', foe: f.id });
    this.world.hitStop(this.tuning.hitStop.deathblow);
    this.addTimeMeter(this.tuning.time.gain.deathblow);
    this.hero.dashCooldown = 0;
    this.killFoe(f, true);
  }

  // ------------------------------------------------------------------ incoming

  /** Resolve a hit landing on the hero: deflect, block, dodge (i-frames) or hurt. */
  resolveIncoming(hit: IncomingHit): HitResult {
    const h = this.hero;
    const T = this.tuning;
    const w = this.world;
    if (h.state === 'dead' || h.state === 'execute') return 'dodge';
    if (h.iframeTicks > 0) {
      w.emit({ type: 'dodge', foe: hit.source });
      return 'dodge';
    }
    const face = Math.atan2(hit.fromX - h.x, hit.fromZ - h.z);
    if (!hit.unblockable && h.deflectTicks > 0) {
      h.facing = face;
      h.deflectTicks = 0;
      h.guardSpam = 0;
      h.posture = Math.max(0, h.posture - T.deflect.postureRefund);
      this.addTimeMeter(T.time.gain.deflect);
      w.hitStop(T.hitStop.deflect);
      w.emit({ type: 'deflect', foe: hit.source, x: (h.x + hit.fromX) / 2, z: (h.z + hit.fromZ) / 2 });
      const src = hit.projectile ? undefined : this.foeById(hit.source);
      if (src && src.state !== 'dead') {
        this.addPosture(src, hit.posture * T.deflect.reflectPostureMult);
        src.vx += Math.sin(h.facing) * T.deflect.recoilSpeed;
        src.vz += Math.cos(h.facing) * T.deflect.recoilSpeed;
      }
      return 'deflect';
    }
    if (!hit.unblockable && h.guarding && (h.state === 'free' || h.state === 'hurt')) {
      h.facing = face;
      h.posture += hit.posture * T.guard.postureMult;
      h.hp -= Math.round(hit.dmg * T.guard.chipMult);
      h.vx -= Math.sin(face) * T.guard.pushback;
      h.vz -= Math.cos(face) * T.guard.pushback;
      w.hitStop(T.hitStop.block);
      w.emit({ type: 'block', foe: hit.source, x: (h.x + hit.fromX) / 2, z: (h.z + hit.fromZ) / 2 });
      if (h.posture >= h.maxPosture) {
        h.posture = h.maxPosture * T.guard.brokenPostureReset;
        h.guarding = false;
        this.setHeroState('broken', T.guard.brokenTicks);
        w.emit({ type: 'guardBroken' });
      }
      if (h.hp <= 0) this.heroDies();
      return 'block';
    }
    if (h.invulnTicks > 0) return 'dodge';
    const dmg = Math.round(hit.dmg);
    h.hp -= dmg;
    h.invulnTicks = T.hurt.invulnTicks;
    const d = Math.hypot(h.x - hit.fromX, h.z - hit.fromZ) || 1;
    h.vx = ((h.x - hit.fromX) / d) * T.hurt.knockback;
    h.vz = ((h.z - hit.fromZ) / d) * T.hurt.knockback;
    h.strike = null;
    this.setHeroState('hurt', T.hurt.stunTicks);
    w.hitStop(T.hitStop.hurt);
    w.emit({ type: 'heroHurt', dmg, foe: hit.source });
    if (h.hp <= 0) this.heroDies();
    return 'hit';
  }

  private heroDies(): void {
    this.hero.hp = 0;
    this.setHeroState('dead');
    this.world.emit({ type: 'heroDeath' });
  }

  // ------------------------------------------------------------------ foes

  /** Add posture damage; a full bar Breaks the foe (open to a Deathblow). */
  addPosture(f: Foe, p: number): void {
    if (f.state === 'broken' || f.state === 'dead') return;
    f.posture += p;
    f.sinceHit = 0;
    if (f.posture >= f.maxPosture) {
      f.posture = f.maxPosture;
      f.state = 'broken';
      f.t = this.tuning.posture.foeBrokenSec;
      f.attack = null;
      f.hasToken = false;
      this.world.hitStop(this.tuning.hitStop.break);
      this.world.emit({ type: 'break', foe: f.id });
    }
  }

  /** Hero damage on a foe. Front guards soak light hits; heavies stun unless super-armored. */
  damageFoe(f: Foe, dmg: number, posture: number, heavy: boolean): void {
    if (f.state === 'dead') return;
    const T = this.tuning;
    const h = this.hero;
    const fromFront = (h.x - f.x) * Math.sin(f.facing) + (h.z - f.z) * Math.cos(f.facing) > 0;
    if (f.state === 'guard' && fromFront && !heavy) {
      this.addPosture(f, posture * T.posture.foeGuardPostureMult);
      this.world.emit({ type: 'foeGuarded', foe: f.id });
      return;
    }
    f.hp -= dmg;
    this.world.emit({ type: 'hit', foe: f.id, dmg, posture, heavy, x: f.x, z: f.z });
    this.addPosture(f, posture);
    const kb = heavy ? T.foe.knockHeavy : T.foe.knockLight;
    const d = Math.hypot(f.x - h.x, f.z - h.z) || 1;
    f.vx += ((f.x - h.x) / d) * kb * f.mass;
    f.vz += ((f.z - h.z) / d) * kb * f.mass;
    if (f.hp <= 0) {
      this.killFoe(f, false);
      return;
    }
    if (f.state === 'broken') return;
    const armoured = f.state === 'windup' || f.state === 'active';
    if (heavy && !f.superArmor) {
      this.stunFoe(f, T.foe.heavyStunSec);
    } else if (!heavy && f.flinchEvery > 0 && !armoured && ++f.flinchCount >= f.flinchEvery) {
      f.flinchCount = 0;
      this.stunFoe(f, T.foe.lightStunSec);
    }
  }

  private stunFoe(f: Foe, sec: number): void {
    f.state = 'stun';
    f.t = sec;
    f.attack = null;
    f.hasToken = false;
  }

  /** Kill a foe, or spend one of its phases. */
  killFoe(f: Foe, deathblow: boolean): void {
    if (f.phases > 1) {
      f.phases--;
      f.hp = f.maxHp;
      f.posture = 0;
      f.state = 'recover';
      f.t = 1.2;
      f.attack = null;
      f.hasToken = false;
      this.world.emit({ type: 'phase', foe: f.id, phasesLeft: f.phases });
      return;
    }
    f.state = 'dead';
    f.dead = true;
    f.hasToken = false;
    this.world.emit({ type: 'kill', foe: f.id, deathblow, foeType: f.type, x: f.x, z: f.z });
  }

  /** Begin a foe attack (game AI decides when). */
  startFoeAttack(f: Foe, a: FoeAttackDef): void {
    if (f.state === 'dead' || f.state === 'broken' || f.state === 'stun') return;
    f.attack = a;
    f.state = 'windup';
    f.t = a.windup * f.windupMult;
    f.attackLanded = false;
    f.hasToken = true;
    this.world.emit({ type: 'foeWindup', foe: f.id, attack: a.id, unblockable: !!a.unblockable });
  }

  /** Set a foe guarding for `sec` (AI reaction to the hero's swings). */
  foeGuard(f: Foe, sec: number): void {
    if (f.state !== 'idle') return;
    f.state = 'guard';
    f.t = sec;
  }

  private updateFoe(f: Foe): void {
    const T = this.tuning;
    const h = this.hero;
    const dt = this.world.dt(f);
    const EPS = 1e-9;
    f.sinceHit += dt;
    if (f.state !== 'broken' && f.sinceHit > T.posture.foeRecoverDelay) f.posture = Math.max(0, f.posture - dt * f.maxPosture * T.posture.foeRecoverRate);
    const toHero = Math.atan2(h.x - f.x, h.z - f.z);
    let want = f.state === 'idle' || f.state === 'guard';
    f.t -= dt;
    switch (f.state) {
      case 'windup': {
        const a = f.attack as FoeAttackDef;
        // Track the hero for most of the windup, then commit (so a dash past it works).
        if (f.t > a.windup * f.windupMult * (1 - T.foe.trackFraction)) f.facing += angleDelta(f.facing, toHero) * (1 - Math.exp(-T.foe.turnRate * dt));
        if (f.t <= EPS) {
          f.state = 'active';
          f.t += a.active;
          if (a.lunge) {
            const reach = Math.max(0, Math.min(a.lunge, (Math.hypot(h.x - f.x, h.z - f.z) - h.radius - f.radius) * 4));
            f.vx = Math.sin(f.facing) * reach;
            f.vz = Math.cos(f.facing) * reach;
          }
          this.world.emit({ type: 'foeStrike', foe: f.id, attack: a.id });
          if (a.shots) this.fireShots(f, a);
          else this.foeMeleeCheck(f, a);
        }
        break;
      }
      case 'active': {
        const a = f.attack as FoeAttackDef;
        this.foeMeleeCheck(f, a);
        if (f.t <= EPS) {
          f.state = 'recover';
          f.t += a.recover;
        }
        break;
      }
      case 'recover': {
        if (f.t <= EPS) {
          const nxt = f.attack?.next ? this.attacks[f.attack.next] : undefined;
          f.state = 'idle';
          f.attack = null;
          f.hasToken = false;
          if (nxt) this.startFoeAttack(f, nxt);
        }
        break;
      }
      case 'guard':
        f.facing += angleDelta(f.facing, toHero) * (1 - Math.exp(-10 * dt));
        if (f.t <= EPS) f.state = 'idle';
        break;
      case 'stun':
        if (f.t <= EPS) f.state = 'idle';
        break;
      case 'broken':
        if (f.t <= EPS) {
          f.state = 'idle';
          f.posture = f.maxPosture * T.posture.foeBrokenReset;
        }
        break;
      case 'idle':
        f.t = 0;
        break;
      case 'dead':
        want = false;
        break;
    }
    const tvx = want ? f.wantVx : 0;
    const tvz = want ? f.wantVz : 0;
    f.vx = damp(f.vx, tvx, T.foe.accel, dt);
    f.vz = damp(f.vz, tvz, T.foe.accel, dt);
    f.x += f.vx * dt;
    f.z += f.vz * dt;
    [f.x, f.z] = this.bounds(f.x, f.z, f.radius);
  }

  private fireShots(f: Foe, a: FoeAttackDef): void {
    const P = this.tuning.projectile;
    const n = a.shots ?? 1;
    const spread = a.spread ?? 0;
    const full = spread >= Math.PI * 2 - 1e-6;
    const speed = a.projectileSpeed ?? P.speed;
    for (let i = 0; i < n; i++) {
      const off = n > 1 ? spread * (i / (n - 1) - 0.5) * (full ? 1 - 1 / n : 1) : 0;
      const ang = f.facing + off;
      const sx = Math.sin(ang);
      const sz = Math.cos(ang);
      const muzzle = f.radius + P.muzzle;
      this.spawnProjectile({ faction: 'foe', x: f.x + sx * muzzle, z: f.z + sz * muzzle, vx: sx * speed, vz: sz * speed, dmg: a.dmg * f.dmgMult, posture: a.posture, source: f.id });
    }
    this.world.emit({ type: 'foeFire', foe: f.id, shots: n });
  }

  private reflect(p: Projectile): void {
    const P = this.tuning.projectile;
    const h = this.hero;
    const speed = Math.hypot(p.vx, p.vz) * P.reflectSpeedMult;
    const src = this.foeById(p.source);
    let dx = -p.vx;
    let dz = -p.vz;
    if (src && src.state !== 'dead') {
      dx = src.x - p.x;
      dz = src.z - p.z;
    } else {
      const t = this.aimTarget();
      if (t) {
        dx = t.x - p.x;
        dz = t.z - p.z;
      }
    }
    const d = Math.hypot(dx, dz) || 1;
    p.faction = 'hero';
    p.reflected = true;
    p.vx = (dx / d) * speed;
    p.vz = (dz / d) * speed;
    p.facing = Math.atan2(p.vx, p.vz);
    p.dmg *= P.reflectDmgMult;
    p.posture = P.reflectPosture;
    p.life = P.life;
    p.timeScale = 1;
    // Step it clear of the hero so it cannot collide again this tick.
    p.x = h.x + (p.vx / speed) * (h.radius + p.radius + 0.05);
    p.z = h.z + (p.vz / speed) * (h.radius + p.radius + 0.05);
    this.world.emit({ type: 'reflect', projectile: p.id, x: p.x, z: p.z });
  }

  private updateProjectile(p: Projectile): void {
    if (p.dead) return;
    const dt = this.world.dt(p);
    p.life -= dt;
    p.x += p.vx * dt;
    p.z += p.vz * dt;
    const lim = this.tuning.arena.radius + 2;
    if (p.life <= 0 || Math.hypot(p.x, p.z) > lim) {
      p.dead = true;
      return;
    }
    const h = this.hero;
    if (p.faction === 'foe') {
      if (p.passedHero || Math.hypot(p.x - h.x, p.z - h.z) > p.radius + h.radius) return;
      const r = this.resolveIncoming({ dmg: p.dmg, posture: p.posture, fromX: p.x - p.vx * 0.05, fromZ: p.z - p.vz * 0.05, source: p.source, projectile: true });
      if (r === 'deflect' || (r === 'block' && this.flags.blockReflects)) this.reflect(p);
      else if (r === 'dodge') p.passedHero = true;
      else p.dead = true;
      return;
    }
    for (const f of this.foes()) {
      if (f.state === 'dead' || Math.hypot(p.x - f.x, p.z - f.z) > p.radius + f.radius) continue;
      p.dead = true;
      this.world.emit({ type: 'projectileHit', projectile: p.id, foe: f.id, x: p.x, z: p.z });
      f.hp -= p.dmg;
      this.world.emit({ type: 'hit', foe: f.id, dmg: p.dmg, posture: p.posture, heavy: false, x: f.x, z: f.z });
      this.addPosture(f, p.posture);
      if (f.hp <= 0) this.killFoe(f, false);
      return;
    }
  }

  private foeMeleeCheck(f: Foe, a: FoeAttackDef): void {
    if (f.attackLanded || a.shots) return;
    const h = this.hero;
    if (!inArc(f.x, f.z, f.facing, h.x, h.z, a.range + h.radius, a.arc)) return;
    f.attackLanded = true;
    const r = this.resolveIncoming({ dmg: a.dmg * f.dmgMult, posture: a.posture, unblockable: a.unblockable, fromX: f.x, fromZ: f.z, source: f.id });
    if (r === 'deflect') {
      f.vx *= -0.3;
      f.vz *= -0.3;
    }
  }

  // ------------------------------------------------------------------ hash

  /** Replay hash including hero and foe combat state. */
  hash(extra?: (h: Hasher) => void): string {
    return this.world.hash((x) => {
      const h = this.hero;
      x.add(h.hp).add(h.posture).add(h.state).add(h.stateTicks).add(h.combo).add(h.deflectTicks).add(h.guardSpam);
      x.add(h.dashCooldown).add(h.iframeTicks).add(h.invulnTicks).add(h.time.meter).add(h.time.activeTicks).add(h.vx).add(h.vz);
      for (const f of this.foes()) x.add(f.hp).add(f.posture).add(f.state).add(f.t).add(f.vx).add(f.vz).add(f.attack?.id ?? '').add(f.hasToken);
      for (const p of this.projectiles()) x.add(p.faction).add(p.vx).add(p.vz).add(p.life).add(p.dmg).add(p.passedHero);
      extra?.(x);
    });
  }
}
