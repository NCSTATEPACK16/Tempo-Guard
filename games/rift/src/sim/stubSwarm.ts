/**
 * Stub swarm sim for the art slices (R2–R3). It feeds the swarm renderer something deterministic to draw.
 * It's not the real swarm sim (that's R5): no damage and no weapons. Foes chase a hero that runs a
 * scripted loop, push each other apart through a coarse spatial hash, and churn (die and respawn) at a
 * steady rate so the instance pools see slots freed and reused. Pure: seeded rng, no DOM, no three.js.
 */
import { World, emptyInput, type Entity, type InputFrame } from '@arena/core/sim';
import { FOE_KINDS } from '../data/foes';

export interface StubFoe extends Entity {
  kind: number;
  spin: number;
  prevSpin: number;
  /** Seconds of hit-flash left (drives the render flash). */
  flash: number;
  /** 0..1 spawn-in scale. */
  grow: number;
  prevGrow: number;
  /** Flashing out; removed when the flash ends. */
  dying: boolean;
  hero: boolean;
}

export interface StubOptions {
  seed?: number;
  /** Foes kept alive. */
  target?: number;
  /** Fraction of foes that die each second (pool churn). */
  churn?: number;
  /** Hero loop radius; 0 keeps the hero still at the origin. */
  heroLoop?: number;
}

const CELL = 2;
const SPAWN_R = 14;
const MAX_R = 26;

export class StubSwarm {
  readonly world: World<StubFoe>;
  readonly hero: StubFoe;
  target: number;
  private readonly churn: number;
  private readonly heroLoop: number;
  private readonly cells = new Map<number, StubFoe[]>();
  private readonly weights: [number, number][];

  constructor(opts: StubOptions = {}) {
    this.world = new World<StubFoe>(opts.seed ?? 7);
    this.target = opts.target ?? 200;
    this.churn = opts.churn ?? 0.04;
    this.heroLoop = opts.heroLoop ?? 6;
    this.weights = FOE_KINDS.map((k, i) => [i, k.weight]);
    this.hero = this.world.spawn({ x: this.heroLoop, z: 0, radius: 0.5, kind: -1, spin: 0, prevSpin: 0, flash: 0, grow: 1, prevGrow: 1, dying: false, hero: true });
  }

  /** Living foes (excludes the hero). */
  get foeCount(): number {
    return this.world.entities.length - 1;
  }

  step(input: InputFrame = emptyInput()): void {
    this.world.step(input, () => this.update());
  }

  private spawnFoe(): void {
    const w = this.world;
    const kind = w.rng.weighted(this.weights);
    const a = w.rng.range(0, Math.PI * 2);
    const r = SPAWN_R + w.rng.range(0, 4);
    w.spawn({
      x: this.hero.x + Math.cos(a) * r,
      z: this.hero.z + Math.sin(a) * r,
      radius: FOE_KINDS[kind]!.radius,
      kind,
      spin: w.rng.range(0, Math.PI * 2),
      prevSpin: 0,
      flash: 0,
      grow: 0,
      prevGrow: 0,
      dying: false,
      hero: false,
    });
  }

  private update(): void {
    const w = this.world;
    const h = this.hero;
    const dt = w.dt(h);
    // Scripted hero loop: a slow figure-eight so the camera and grid move.
    const t = w.tick * dt;
    if (this.heroLoop > 0) {
      h.x = Math.cos(t * 0.35) * this.heroLoop;
      h.z = Math.sin(t * 0.7) * this.heroLoop * 0.6;
      h.facing = Math.atan2(-Math.sin(t * 0.35), Math.cos(t * 0.7) * 1.2);
    }

    // Top up toward the target, a few per tick so a big target fills over about a second.
    for (let n = 0; n < 8 && this.foeCount < this.target; n++) this.spawnFoe();

    // Coarse spatial hash for separation.
    this.cells.clear();
    for (const f of w.entities) {
      if (f.hero) continue;
      const k = this.key(f.x, f.z);
      const c = this.cells.get(k);
      if (c) c.push(f);
      else this.cells.set(k, [f]);
    }

    for (const f of w.entities) {
      if (f.hero) continue;
      const def = FOE_KINDS[f.kind]!;
      const fdt = w.dt(f);
      f.prevSpin = f.spin;
      f.prevGrow = f.grow;
      f.grow = Math.min(1, f.grow + fdt * 3);
      f.spin += def.spin * fdt;
      f.flash = Math.max(0, f.flash - fdt);
      if (f.dying && f.flash === 0) {
        f.dead = true;
        continue;
      }
      let dx = h.x - f.x;
      let dz = h.z - f.z;
      const d = Math.sqrt(dx * dx + dz * dz) || 1;
      // Ranged foes hold at a distance.
      const sp = def.role === 'ranged' && d < 7 ? -def.speed * 0.4 : def.speed;
      dx /= d;
      dz /= d;
      f.x += dx * sp * fdt;
      f.z += dz * sp * fdt;
      f.facing = Math.atan2(dx, dz);
      const c = this.cells.get(this.key(f.x, f.z));
      if (c && c.length > 1) {
        for (let i = 0; i < Math.min(6, c.length); i++) {
          const o = c[i]!;
          if (o === f) continue;
          const ox = f.x - o.x;
          const oz = f.z - o.z;
          const od = Math.sqrt(ox * ox + oz * oz);
          const min = (f.radius + o.radius) * 0.9;
          if (od < min && od > 1e-4) {
            f.x += (ox / od) * (min - od) * 0.3;
            f.z += (oz / od) * (min - od) * 0.3;
          }
        }
      }
      // Keep foes off the hero so the ring stays readable.
      if (d < 0.9 + f.radius) {
        f.x -= dx * 0.05;
        f.z -= dz * 0.05;
      }
      // Recycle stragglers; churn a few with a flash so pool slots get reused.
      if (d > MAX_R) f.dead = true;
      else if (!f.dying && w.rng.chance(this.churn * fdt)) {
        f.dying = true;
        f.flash = 0.12;
      }
    }
  }

  private key(x: number, z: number): number {
    return (Math.floor(x / CELL) + 4096) * 8192 + (Math.floor(z / CELL) + 4096);
  }

  hash(): string {
    return this.world.hash((hh) => {
      for (const f of this.world.entities) hh.add(f.kind).add(f.spin).add(f.flash).add(f.grow);
    });
  }
}
