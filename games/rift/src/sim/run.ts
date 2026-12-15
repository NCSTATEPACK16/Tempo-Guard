/**
 * One Neon Rift run: the shared combat kernel (hero, elites, bosses, orbs) plus the swarm of fodder.
 *
 * Each tick: the kernel steps (verbs, posture, projectiles, hit-stop), then, unless hit-stop froze the
 * tick, the Rift systems run: kernel events (deflect shockwave, Overdrive burst, elite strike bonus),
 * Strike against fodder, reflected orbs against fodder, then swarm movement and contact damage.
 * Pure: seeded rng only, no DOM, no three.js.
 */
import { Combat, FIXED_DT, Rng, inArc, type CombatEvent, type Foe, type FoeAttackDef, type InputFrame, type Projectile } from '@arena/core/sim';
import { FOE_KINDS } from '../data/foes';
import { Director } from './director';
import { Pickups, type Pickup } from './pickups';
import { Swarm, type Fodder } from './swarm';
import { RIFT, RIFT_COMBAT, xpNeed } from './tuning';

/** The elite's one attack: a telegraphed ground slam around itself. */
export const ELITE_SLAM: FoeAttackDef = { id: 'elite-slam', windup: 0.9, active: 0.12, recover: 0.8, range: 2.8, arc: -1, dmg: 18, posture: 30, telegraph: 'circle' };

export type DamageSource = 'strike' | 'weapon' | 'shot' | 'shock' | 'burst';

export type RiftEvent =
  | { type: 'shockwave'; x: number; z: number; r: number }
  | { type: 'overdriveBurst'; x: number; z: number; r: number }
  | { type: 'fodderHit'; id: number; dmg: number; x: number; z: number; source: DamageSource }
  | { type: 'fodderKill'; id: number; kind: string; x: number; z: number; source: DamageSource }
  | { type: 'shieldBreak'; id: number; x: number; z: number }
  | { type: 'fodderFire'; id: number; x: number; z: number }
  | { type: 'beat'; beat: 'ring' | 'elite' | 'breather' | 'boss'; count: number }
  | { type: 'pickup'; kind: Pickup['kind']; x: number; z: number; v: number }
  | { type: 'levelUp'; level: number };

export interface RunOptions {
  seed: number;
  /** Run the spawn director (off in verb tests). */
  director?: boolean;
}

export class RiftRun {
  readonly combat: Combat;
  readonly swarm = new Swarm();
  readonly rng: Rng;
  /** Rift events from the latest step. */
  events: RiftEvent[] = [];
  /** Rift events not yet drained by render/audio. */
  private queue: RiftEvent[] = [];
  kills = 0;
  /** Unfrozen sim seconds since the run started. */
  time = 0;
  readonly directed: boolean;
  readonly dir = new Director();
  readonly pickups = new Pickups();
  level = 1;
  xp = 0;
  /** Level-ups and chests waiting for a draft (the draft slice opens them). */
  pendingLevels = 0;
  pendingChests = 0;
  /** Magnet radius (passives widen it). */
  magnet = RIFT.xp.magnet;

  /** Fodder already hit by the current strike. */
  private strikeHit = new Set<number>();
  /** Orb id → fodder that fired it, so a reflection flies back at the shooter. */
  private orbSource = new Map<number, number>();
  private readonly scratch: Fodder[] = [];
  private eventCursor = 0;

  constructor(opts: RunOptions) {
    // The arena is endless: no bounds. (The Null Sun supplies a shrinking one in sector 3.)
    this.combat = new Combat({ seed: opts.seed, tuning: RIFT_COMBAT, bounds: (x, z) => [x, z] });
    this.rng = Rng.derive(opts.seed, 0x5a12);
    this.directed = opts.director ?? true;
    this.combat.hero.x = 0;
    this.combat.hero.z = 0;
    this.combat.hero.facing = Math.PI;
  }

  get hero() {
    return this.combat.hero;
  }

  /** Swarm speed factor: Overdrive slows fodder like kernel foes. */
  get swarmScale(): number {
    return this.combat.timeActive ? this.combat.tuning.time.foeTimeScale : 1;
  }

  drainEvents(): RiftEvent[] {
    const q = this.queue;
    this.queue = [];
    return q;
  }

  private emit(e: RiftEvent): void {
    this.events.push(e);
    this.queue.push(e);
  }

  /** An elite: a kernel foe with posture (it can be Broken and Deathblowed). */
  spawnElite(x: number, z: number, hpMult = 1): Foe {
    const def = FOE_KINDS.find((k) => k.id === 'elite')!;
    return this.combat.spawnFoe({ x, z, hp: Math.round(def.hp * hpMult), maxPosture: 140, radius: def.radius, type: 'elite', mass: 0.3, flinchEvery: 0, superArmor: true });
  }

  /** Silently remove the n fodder farthest from the hero (no drops). */
  cullFarthest(n: number): void {
    const h = this.hero;
    const live = this.swarm.list.filter((f) => !f.dead);
    live.sort((a, b) => (b.x - h.x) ** 2 + (b.z - h.z) ** 2 - ((a.x - h.x) ** 2 + (a.z - h.z) ** 2) || a.id - b.id);
    for (let i = 0; i < n && i < live.length; i++) live[i]!.dead = true;
    this.swarm.compact();
  }

  /** Called by the director when a set piece fires. */
  beat(b: { type: 'ring' | 'elite' | 'breather' | 'boss'; count: number }): void {
    this.emit({ type: 'beat', beat: b.type, count: b.count });
  }

  /** Called by pickups when the hero collects one. */
  collect(g: Pickup): void {
    const h = this.hero;
    if (g.kind === 'xp') {
      this.xp += g.v;
      while (this.xp >= xpNeed(this.level)) {
        this.xp -= xpNeed(this.level);
        this.level++;
        this.pendingLevels++;
        this.emit({ type: 'levelUp', level: this.level });
      }
    } else if (g.kind === 'heart') {
      h.hp = Math.min(h.maxHp, h.hp + RIFT.hearts.heal);
    } else {
      this.pendingChests++;
    }
    this.emit({ type: 'pickup', kind: g.kind, x: g.x, z: g.z, v: g.v });
  }

  /** True while the hero is alive and nothing is waiting for a draft. */
  get dead(): boolean {
    return this.hero.state === 'dead';
  }

  // ------------------------------------------------------------------ step

  step(input: InputFrame): void {
    const c = this.combat;
    const w = c.world;
    const frozen = w.freezeTicks > 0;
    this.events = [];
    this.swarm.snapshot();
    if (!frozen) this.preAim(input);
    c.step(input);
    if (frozen) return;

    this.time += FIXED_DT;
    this.swarm.rebuild();
    this.eventCursor = 0;
    this.handleKernelEvents();
    this.strikeVsFodder();
    this.shotsVsFodder();
    this.moveSwarm();
    this.eliteAi();
    this.handleKernelEvents(); // contact deflects raised during the swarm pass
    this.swarm.compact();
    if (this.directed) this.dir.tick(this, FIXED_DT, false);
    this.pickups.tick(this, this.magnet);
    const h = this.hero;
    if (h.state !== 'dead') h.hp = Math.min(h.maxHp, h.hp + RIFT.hero.regen * FIXED_DT);
  }

  /** Point a fresh strike at the nearest fodder; the kernel's own soft-lock still prefers elites. */
  private preAim(input: InputFrame): void {
    if (!input.pressed.strike) return;
    const h = this.hero;
    if (h.state !== 'free' && h.state !== 'dash' && h.state !== 'swing') return;
    this.swarm.rebuild();
    const t = this.swarm.nearest(h.x, h.z, this.combat.tuning.aim.range, this.scratch);
    if (t) h.facing = Math.atan2(t.x - h.x, t.z - h.z);
  }

  private handleKernelEvents(): void {
    const evs = this.combat.world.stepEvents;
    for (; this.eventCursor < evs.length; this.eventCursor++) this.onKernelEvent(evs[this.eventCursor]!, evs);
  }

  private onKernelEvent(e: CombatEvent, all: readonly CombatEvent[]): void {
    const h = this.hero;
    switch (e.type) {
      case 'swing':
        this.strikeHit.clear();
        break;
      case 'deflect': {
        const D = RIFT.deflect;
        this.emit({ type: 'shockwave', x: h.x, z: h.z, r: D.shockRadius });
        this.area(h.x, h.z, D.shockRadius, D.shockDmg, D.shockKnock, 'shock');
        break;
      }
      case 'timeStart': {
        const O = RIFT.overdrive;
        this.emit({ type: 'overdriveBurst', x: h.x, z: h.z, r: O.burstRadius });
        this.area(h.x, h.z, O.burstRadius, O.burstDmg, O.burstKnock, 'burst');
        for (const p of this.combat.projectiles()) {
          if (p.faction === 'foe' && !p.dead && Math.hypot(p.x - h.x, p.z - h.z) < O.burstRadius + 2) p.dead = true;
        }
        break;
      }
      case 'hit': {
        // Strikes hit elites harder. Orb hits arrive as projectileHit + hit; skip those.
        const viaShot = all.some((o) => o.type === 'projectileHit' && o.foe === e.foe);
        const f = this.combat.foeById(e.foe);
        if (!f || viaShot || !h.hitIds.includes(f.id) || f.state === 'dead') break;
        const extra = e.dmg * (RIFT.strike.eliteMult - 1);
        f.hp -= extra;
        if (f.hp <= 0) this.combat.killFoe(f, false);
        break;
      }
      case 'kill':
        this.kills++;
        this.combat.addTimeMeter(RIFT.overdrive.killGain * RIFT.overdrive.eliteKillMult);
        if (e.foeType === 'elite') {
          const xp = FOE_KINDS.find((k) => k.id === 'elite')!.xp;
          this.pickups.drop('xp', e.x, e.z, xp * (1 + this.time / RIFT.xp.valueRampSec), this);
          this.pickups.drop('heart', e.x - 0.5, e.z);
          this.pickups.drop('chest', e.x + 0.5, e.z);
        }
        break;
      case 'reflect': {
        const src = this.orbSource.get(e.projectile);
        const f = src !== undefined ? this.swarm.list.find((o) => o.id === src && !o.dead) : undefined;
        const p = this.combat.world.byId(e.projectile) as Projectile | undefined;
        if (f && p) {
          const sp = Math.hypot(p.vx, p.vz);
          const dx = f.x - p.x;
          const dz = f.z - p.z;
          const d = Math.hypot(dx, dz) || 1;
          p.vx = (dx / d) * sp;
          p.vz = (dz / d) * sp;
          p.facing = Math.atan2(p.vx, p.vz);
        }
        break;
      }
    }
  }

  /** Damage and push every fodder in a circle. */
  private area(x: number, z: number, r: number, dmg: number, knock: number, source: DamageSource): void {
    for (const f of this.swarm.query(x, z, r, this.scratch).slice()) {
      const d = Math.hypot(f.x - x, f.z - z) || 1;
      f.vx += ((f.x - x) / d) * knock;
      f.vz += ((f.z - z) / d) * knock;
      this.damageFodder(f, dmg, source);
    }
  }

  private strikeVsFodder(): void {
    const h = this.hero;
    const s = h.strike;
    if (!s || (h.state !== 'swing' && h.state !== 'heavy')) return;
    if (h.stateTicks < s.activeFrom || h.stateTicks > s.activeTo) return;
    for (const f of this.swarm.query(h.x, h.z, s.range, this.scratch).slice()) {
      if (this.strikeHit.has(f.id)) continue;
      if (!inArc(h.x, h.z, h.facing, f.x, f.z, s.range + f.radius, s.arc)) continue;
      this.strikeHit.add(f.id);
      if (f.shielded) {
        f.shielded = false;
        this.emit({ type: 'shieldBreak', id: f.id, x: f.x, z: f.z });
      }
      const d = Math.hypot(f.x - h.x, f.z - h.z) || 1;
      const kb = s.heavy ? 7 : 3;
      f.vx += ((f.x - h.x) / d) * kb;
      f.vz += ((f.z - h.z) / d) * kb;
      this.damageFodder(f, s.dmg * RIFT.strike.fodderMult, 'strike');
    }
  }

  /** Reflected (hero-faction) orbs plough into fodder. */
  private shotsVsFodder(): void {
    for (const p of this.combat.projectiles()) {
      if (p.dead || p.faction !== 'hero') continue;
      const hit = this.swarm.query(p.x, p.z, p.radius, this.scratch)[0];
      if (!hit) continue;
      p.dead = true;
      this.damageFodder(hit, p.dmg, 'shot');
    }
  }

  /** Apply damage to one fodder; shields soak non-strike damage. */
  damageFodder(f: Fodder, dmg: number, source: DamageSource): void {
    if (f.dead) return;
    const def = FOE_KINDS[f.kind]!;
    const n = f.shielded && source !== 'strike' && def.shield ? dmg * def.shield.mult : dmg;
    f.hp -= n;
    f.flash = 0.08;
    this.emit({ type: 'fodderHit', id: f.id, dmg: n, x: f.x, z: f.z, source });
    if (f.hp <= 0) this.killFodder(f, source);
  }

  private killFodder(f: Fodder, source: DamageSource): void {
    f.dead = true;
    this.kills++;
    this.combat.addTimeMeter(RIFT.overdrive.killGain);
    const def = FOE_KINDS[f.kind]!;
    this.emit({ type: 'fodderKill', id: f.id, kind: def.id, x: f.x, z: f.z, source });
    this.pickups.drop('xp', f.x, f.z, def.xp * (1 + this.time / RIFT.xp.valueRampSec), this);
    if (this.rng.chance(RIFT.hearts.chance)) this.pickups.drop('heart', f.x + 0.3, f.z);
    if (def.splits) {
      // Splits only fill free room under the live cap.
      const room = Director.cap(this.time) - (this.swarm.list.filter((o) => !o.dead).length);
      for (let i = 0; i < Math.min(def.splits, room); i++) {
        const c = this.swarm.spawn('drone', f.x + this.rng.range(-0.6, 0.6), f.z + this.rng.range(-0.6, 0.6), 1, this.rng);
        c.grow = 0.6;
      }
    }
  }

  private moveSwarm(): void {
    const c = this.combat;
    const h = this.hero;
    const S = RIFT.swarm;
    const edt = FIXED_DT * this.swarmScale;
    const ramp = 1 + this.time / S.speedRampSec;
    const dmgRamp = 1 + this.time / S.dmgRampSec;
    let contactDone = h.iframeTicks > 0 || h.invulnTicks > 0 || h.state === 'dead';

    for (const f of this.swarm.list) {
      if (f.dead) continue;
      const def = FOE_KINDS[f.kind]!;
      const dx = h.x - f.x;
      const dz = h.z - f.z;
      const d = Math.sqrt(dx * dx + dz * dz) || 1;
      let sp = def.speed * ramp;
      if (def.ranged && d < S.rangedHold) sp *= -0.4;
      const k = 1 - Math.exp(-3 * edt);
      f.vx += ((dx / d) * sp - f.vx) * k;
      f.vz += ((dz / d) * sp - f.vz) * k;
      f.x += f.vx * edt;
      f.z += f.vz * edt;
      f.facing = Math.atan2(f.vx, f.vz);
      f.spin += def.spin * edt;
      f.grow = Math.min(1, f.grow + edt * 3);
      f.flash = Math.max(0, f.flash - FIXED_DT);

      if (!contactDone && d < h.radius + f.radius) {
        const r = c.resolveIncoming({ dmg: def.dmg * dmgRamp, posture: 0, fromX: f.x, fromZ: f.z, source: 0 });
        if (r !== 'dodge') contactDone = true;
      }

      if (def.ranged) {
        f.shootT -= edt;
        if (f.shootT <= 0 && d < def.ranged.range) {
          f.shootT = def.ranged.every;
          const R = def.ranged;
          const p = c.spawnProjectile({ faction: 'foe', x: f.x + (dx / d) * (f.radius + 0.3), z: f.z + (dz / d) * (f.radius + 0.3), vx: (dx / d) * R.speed, vz: (dz / d) * R.speed, dmg: R.dmg * dmgRamp, posture: 0, source: 0 });
          this.orbSource.set(p.id, f.id);
          this.emit({ type: 'fodderFire', id: f.id, x: f.x, z: f.z });
        }
      }

      // Fodder left far behind rejoins from the spawn ring ahead of the hero.
      if (d > S.recycleDist) {
        const a = Math.atan2(dz, dx) + this.rng.range(-0.5, 0.5);
        f.x = h.x - Math.cos(a) * S.spawnRing;
        f.z = h.z - Math.sin(a) * S.spawnRing;
        f.prevX = f.x;
        f.prevZ = f.z;
      }
    }
    this.swarm.separate();
    if (this.orbSource.size > 256) {
      const live = new Set(c.projectiles().map((p) => p.id));
      for (const id of this.orbSource.keys()) if (!live.has(id)) this.orbSource.delete(id);
    }
  }

  /** Elites chase and slam; attack tokens keep a crowd of them readable. */
  private eliteAi(): void {
    const c = this.combat;
    const h = this.hero;
    const def = FOE_KINDS.find((k) => k.id === 'elite')!;
    const ramp = 1 + this.time / RIFT.swarm.speedRampSec;
    for (const f of c.foes()) {
      if (f.type !== 'elite' || f.state === 'dead') continue;
      const dx = h.x - f.x;
      const dz = h.z - f.z;
      const d = Math.hypot(dx, dz) || 1;
      const hold = d < 1.6;
      f.wantVx = hold ? 0 : (dx / d) * def.speed * ramp;
      f.wantVz = hold ? 0 : (dz / d) * def.speed * ramp;
      if (f.state === 'idle' || f.state === 'guard') {
        f.facing = Math.atan2(dx, dz);
        if (d < ELITE_SLAM.range - 0.4) c.tryFoeAttack(f, ELITE_SLAM);
      }
      if (d > RIFT.swarm.recycleDist) {
        f.x = h.x - (dx / d) * RIFT.swarm.spawnRing;
        f.z = h.z - (dz / d) * RIFT.swarm.spawnRing;
      }
    }
  }

  hash(): string {
    return this.combat.hash((h) => {
      h.add(this.kills).add(this.time).add(this.rng.state).add(this.swarm.count).add(this.level).add(this.xp);
      h.add(this.dir.sector).add(this.dir.sectorTime).add(this.pickups.list.length);
      for (const g of this.pickups.list) h.add(g.x).add(g.z).add(g.v);
      for (const f of this.swarm.list) h.add(f.id).add(f.kind).add(f.x).add(f.z).add(f.hp).add(f.shielded);
    });
  }
}
