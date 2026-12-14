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
}

export interface SpawnOpts {
  /** Numeral gate 0–11 (XII = 0); default: picked by rng. */
  gate?: number;
  elite?: boolean;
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
    const f = this.combat.spawnFoe({
      type: def.kind,
      x: p.x,
      z: p.z,
      facing: Math.atan2(this.hero.x - p.x, this.hero.z - p.z),
      hp: def.hp * (elite ? 1.6 : 1),
      maxPosture: def.posture * (elite ? 1.5 : 1),
      radius: def.radius * (elite ? 1.12 : 1),
      mass: def.mass,
      flinchEvery: def.flinchEvery + (elite ? 1 : 0),
      windupMult: elite ? 0.85 : 1,
      dmgMult: elite ? 1.25 : 1,
    });
    this.brains.set(f.id, { def, cd: rng.range(0.6, 1.4), spawnT: DUEL.spawnSec, strafe: rng.chance(0.5) ? 1 : -1, elite });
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
    }
  }

  drainEvents(): CombatEvent[] {
    const e = this.events;
    this.events = [];
    return e;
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
      const sp = b.def.speed;
      f.wantVx = (dx / dist) * radial * sp + (-dz / dist) * b.strafe * sp * A.strafe;
      f.wantVz = (dz / dist) * radial * sp + (dx / dist) * b.strafe * sp * A.strafe;
      if (rng.next() < dt * A.strafeFlipPerSec) b.strafe = b.strafe === 1 ? -1 : 1;
      if (b.def.guard > 0 && h.state === 'swing' && dist < 3 && rng.next() < b.def.guard * dt * 6) {
        this.combat.foeGuard(f, A.guardSec);
        continue;
      }
      b.cd -= dt;
      if (b.cd > 0 || h.state === 'dead') continue;
      const opts = b.def.attacks.map((n) => ATTACKS[n]).filter((a): a is NonNullable<typeof a> => !!a && (isRanged(a) || dist < a.range + A.reach));
      if (opts.length === 0) continue;
      const a = rng.pick(opts);
      if (this.combat.tryFoeAttack(f, a)) b.cd = rng.range(A.cooldown[0], A.cooldown[1]) * (b.def.kind === 'gunner' ? 1.4 : 1);
    }
    this.hands.step();
  }

  hash(): string {
    return this.combat.hash((x) => {
      x.add(this.hands.angle).add(this.hands.phase).add(this.hands.t);
      for (const [id, b] of this.brains) x.add(id).add(b.cd).add(b.spawnT).add(b.strafe);
    });
  }
}
