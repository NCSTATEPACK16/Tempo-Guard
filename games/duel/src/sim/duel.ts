import { Combat, type CombatEvent, type Foe, type InputFrame } from '@arena/core/sim';
import { ATTACKS, isRanged } from './attacks';
import { FOES, type FoeDef } from './foes';
import { ClockHands } from './hands';
import { DUEL, DUEL_COMBAT } from './tuning';

/** Per-foe AI memory kept beside the core Foe. */
interface Brain {
  def: FoeDef;
  /** Seconds until the next attack may start. */
  cd: number;
  /** Spawn rise time left (s); the foe cannot act until 0. */
  spawnT: number;
  strafe: 1 | -1;
  elite: boolean;
  affix?: string;
  /** Boss phase (1 or 2). */
  phase: number;
  /** Seconds until the next summon (phase 2 bosses). */
  summonT: number;
}

export interface SpawnOpts {
  /** Numeral gate 0–11 (XII = 0); default: picked by rng. */
  gate?: number;
  elite?: boolean;
  /** Elite affix: 'armored' (tougher posture/hp) or 'hasted' (×1.25 time scale). More in slice 11. */
  affix?: string;
  /** Wave scaling multipliers. */
  hpMult?: number;
  dmgMult?: number;
}

/**
 * Clockwork Duel's pure simulation: the core Combat kernel plus Duel foe AI and the clock-hand
 * hazard. No DOM, no three.js. The renderer reads it; `step` advances one fixed tick.
 */
export class DuelSim {
  readonly combat: Combat;
  readonly hands: ClockHands;
  readonly brains = new Map<number, Brain>();
  /** Events since the last drain (renderer/audio consume these). */
  private events: CombatEvent[] = [];

  constructor(readonly seed: number) {
    this.combat = new Combat({ seed, tuning: DUEL_COMBAT, attacks: ATTACKS, beforeTick: () => this.think() });
    this.hands = new ClockHands(this.combat);
    this.combat.hero.x = 0;
    this.combat.hero.z = 3;
  }

  get world() {
    return this.combat.world;
  }

  get hero() {
    return this.combat.hero;
  }

  /** Numeral gate position: gate 0 = XII at the far side (−z), clockwise from above. */
  static gatePos(gate: number): { x: number; z: number } {
    const a = (gate / 12) * Math.PI * 2;
    return { x: Math.sin(a) * DUEL.gateRadius, z: -Math.cos(a) * DUEL.gateRadius };
  }

  spawn(kind: string, opts: SpawnOpts = {}): Foe {
    const def = FOES[kind];
    if (!def) throw new Error(`unknown foe ${kind}`);
    const rng = this.world.rng;
    const gate = opts.gate ?? rng.int(0, 11);
    const p = DuelSim.gatePos(gate);
    const elite = !!opts.elite;
    const armored = opts.affix === 'armored';
    const hpM = (opts.hpMult ?? 1) * (elite ? 1.6 : 1) * (armored ? 1.3 : 1);
    const boss = !!def.boss;
    const f = this.combat.spawnFoe({
      type: def.kind,
      x: p.x,
      z: p.z,
      facing: Math.atan2(this.hero.x - p.x, this.hero.z - p.z),
      hp: Math.round(def.hp * hpM),
      maxPosture: def.posture * (elite ? 1.5 : 1) * (armored ? 1.4 : 1),
      radius: def.radius * (elite ? 1.12 : 1),
      mass: def.mass,
      flinchEvery: def.flinchEvery > 0 ? def.flinchEvery + (elite ? 1 : 0) : 0,
      superArmor: def.superArmor,
      phases: def.phases,
      windupMult: elite ? 0.85 : 1,
      dmgMult: (opts.dmgMult ?? 1) * (elite ? 1.25 : 1),
      baseTimeScale: opts.affix === 'hasted' ? 1.25 : 1,
    });
    this.brains.set(f.id, { def, cd: rng.range(0.6, 1.4), spawnT: boss ? DUEL.spawnSec * 2 : DUEL.spawnSec, strafe: rng.chance(0.5) ? 1 : -1, elite, affix: opts.affix, phase: 1, summonT: def.summon?.everySec ?? 0 });
    return f;
  }

  brain(id: number): Brain | undefined {
    return this.brains.get(id);
  }

  step(input: InputFrame): void {
    this.combat.step(input);
    for (const e of this.world.drainEvents()) {
      this.events.push(e);
      if (e.type === 'kill') this.brains.delete(e.foe);
      if (e.type === 'phase') this.enterPhase2(e.foe);
    }
  }

  private enterPhase2(id: number): void {
    const b = this.brains.get(id);
    const f = this.combat.foeById(id);
    if (!b || !f || b.phase >= 2) return;
    b.phase = 2;
    b.cd = 1.5;
    f.windupMult *= 0.85;
    this.hands.sweepEvery = DUEL.bossPhase2SweepSec;
  }

  drainEvents(): CombatEvent[] {
    const e = this.events;
    this.events = [];
    this.peeked = 0;
    return e;
  }

  private peeked = 0;

  /** Events added since the last peek (does not drain; the renderer still drains them). */
  peekEvents(): CombatEvent[] {
    const out = this.events.slice(this.peeked);
    this.peeked = this.events.length;
    return out;
  }

  /** Foe AI and the clock hands: runs inside each unfrozen tick, before the combat systems. */
  private think(): void {
    const rng = this.world.rng;
    const h = this.hero;
    const A = DUEL.ai;
    for (const f of this.combat.foes()) {
      const b = this.brains.get(f.id);
      if (!b) continue;
      const dt = this.world.dt(f);
      f.wantVx = f.wantVz = 0;
      if (b.spawnT > 0) {
        b.spawnT -= dt;
        continue;
      }
      if (f.state !== 'idle') continue;
      const dx = h.x - f.x;
      const dz = h.z - f.z;
      const dist = Math.hypot(dx, dz) || 0.001;
      const toHero = Math.atan2(dx, dz);
      let d = toHero - f.facing;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      f.facing += d * (1 - Math.exp(-A.turnRate * dt));
      const radial = dist > b.def.keep + 0.4 ? 1 : dist < b.def.keep - 0.6 ? -0.8 : 0;
      const sp = b.def.speed * (b.phase >= 2 ? 1.25 : 1);
      f.wantVx = (dx / dist) * radial * sp + (-dz / dist) * b.strafe * sp * A.strafe;
      f.wantVz = (dz / dist) * radial * sp + (dx / dist) * b.strafe * sp * A.strafe;
      if (rng.next() < dt * A.strafeFlipPerSec) b.strafe = b.strafe === 1 ? -1 : 1;
      if (b.def.guard > 0 && h.state === 'swing' && dist < 3 && rng.next() < b.def.guard * dt * 6) {
        this.combat.foeGuard(f, A.guardSec);
        continue;
      }
      if (b.phase >= 2 && b.def.summon) {
        b.summonT -= dt;
        const s = b.def.summon;
        if (b.summonT <= 0) {
          b.summonT = s.everySec;
          for (let i = 0; i < s.count && this.combat.foes().length < s.cap; i++) this.spawn(s.kind);
        }
      }
      b.cd -= dt;
      if (b.cd > 0 || h.state === 'dead') continue;
      const list = b.phase >= 2 && b.def.phase2Attacks ? b.def.phase2Attacks : b.def.attacks;
      const opts = list.map((n) => ATTACKS[n]).filter((a): a is NonNullable<typeof a> => !!a && (isRanged(a) || dist < a.range + A.reach));
      if (opts.length === 0) continue;
      const a = rng.pick(opts);
      if (this.combat.tryFoeAttack(f, a)) b.cd = rng.range(A.cooldown[0], A.cooldown[1]) * (b.def.kind === 'gunner' ? 1.4 : 1) * (b.phase >= 2 ? 0.6 : 1);
    }
    this.hands.step();
  }

  hash(): string {
    return this.combat.hash((x) => {
      x.add(this.hands.angle).add(this.hands.phase).add(this.hands.t);
      for (const [id, b] of this.brains) x.add(id).add(b.cd).add(b.spawnT).add(b.strafe).add(b.phase).add(b.summonT);
    });
  }
}
