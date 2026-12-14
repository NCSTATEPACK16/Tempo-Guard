/**
 * Swarm fodder: hundreds of light foes kept outside the combat kernel's entity list so a dense horde
 * stays cheap. Fodder has HP but no posture; it just dies. Elites and bosses are `Combat` foes instead.
 *
 * A uniform spatial hash (rebuilt each tick) serves separation and every hit query.
 */
import type { Rng } from '@arena/core/sim';
import { FOE_KINDS, type FoeKind } from '../data/foes';
import { RIFT } from './tuning';

export interface Fodder {
  id: number;
  kind: number;
  x: number;
  z: number;
  prevX: number;
  prevZ: number;
  vx: number;
  vz: number;
  facing: number;
  prevFacing: number;
  spin: number;
  prevSpin: number;
  grow: number;
  prevGrow: number;
  /** Seconds of hit flash left. */
  flash: number;
  hp: number;
  maxHp: number;
  radius: number;
  /** Seconds until a ranged foe may fire again. */
  shootT: number;
  /** Shielders ignore most damage until a Strike breaks the shield. */
  shielded: boolean;
  dead: boolean;
}

const KEY_OFF = 1 << 15;
const key = (ix: number, iz: number): number => (ix + KEY_OFF) * 65536 + (iz + KEY_OFF);

export class Swarm {
  list: Fodder[] = [];
  private nextId = 1;
  private readonly cells = new Map<number, Fodder[]>();
  private readonly pool: Fodder[][] = [];
  private readonly cell = RIFT.swarm.cell;

  get count(): number {
    return this.list.length;
  }

  spawn(kindId: string | number, x: number, z: number, hpMult = 1, rng?: Rng): Fodder {
    const kind = typeof kindId === 'number' ? kindId : FOE_KINDS.findIndex((k) => k.id === kindId);
    const def = FOE_KINDS[kind];
    if (!def) throw new Error(`unknown foe kind ${String(kindId)}`);
    const hp = Math.round(def.hp * hpMult);
    const f: Fodder = {
      id: this.nextId++,
      kind,
      x,
      z,
      prevX: x,
      prevZ: z,
      vx: 0,
      vz: 0,
      facing: 0,
      prevFacing: 0,
      spin: rng ? rng.range(0, Math.PI * 2) : 0,
      prevSpin: 0,
      grow: 0,
      prevGrow: 0,
      flash: 0,
      hp,
      maxHp: hp,
      radius: def.radius,
      shootT: def.ranged ? (rng ? rng.range(1, def.ranged.every) : def.ranged.every) : 0,
      shielded: !!def.shield,
      dead: false,
    };
    f.prevSpin = f.spin;
    this.list.push(f);
    return f;
  }

  def(f: Fodder): FoeKind {
    return FOE_KINDS[f.kind]!;
  }

  /** Copy current transforms into prev* for render interpolation. Call once per tick, frozen or not. */
  snapshot(): void {
    for (const f of this.list) {
      f.prevX = f.x;
      f.prevZ = f.z;
      f.prevFacing = f.facing;
      f.prevSpin = f.spin;
      f.prevGrow = f.grow;
    }
  }

  rebuild(): void {
    for (const c of this.cells.values()) {
      c.length = 0;
      this.pool.push(c);
    }
    this.cells.clear();
    const s = this.cell;
    for (const f of this.list) {
      if (f.dead) continue;
      const k = key(Math.floor(f.x / s), Math.floor(f.z / s));
      let c = this.cells.get(k);
      if (!c) {
        c = this.pool.pop() ?? [];
        this.cells.set(k, c);
      }
      c.push(f);
    }
  }

  /** Living fodder whose body overlaps the circle (x, z, r). Results go into `out` (cleared first). */
  query(x: number, z: number, r: number, out: Fodder[]): Fodder[] {
    out.length = 0;
    const s = this.cell;
    const reach = r + 1.2; // largest fodder radius
    const x0 = Math.floor((x - reach) / s);
    const x1 = Math.floor((x + reach) / s);
    const z0 = Math.floor((z - reach) / s);
    const z1 = Math.floor((z + reach) / s);
    for (let ix = x0; ix <= x1; ix++) {
      for (let iz = z0; iz <= z1; iz++) {
        const c = this.cells.get(key(ix, iz));
        if (!c) continue;
        for (const f of c) {
          if (f.dead) continue;
          const rr = r + f.radius;
          const dx = f.x - x;
          const dz = f.z - z;
          if (dx * dx + dz * dz <= rr * rr) out.push(f);
        }
      }
    }
    // Hash order depends on cell iteration, which is deterministic, but sort by id so callers never
    // depend on Map internals.
    out.sort((a, b) => a.id - b.id);
    return out;
  }

  /** Nearest living fodder within r of (x, z), or null. */
  nearest(x: number, z: number, r: number, scratch: Fodder[]): Fodder | null {
    let best: Fodder | null = null;
    let bd = Infinity;
    for (const f of this.query(x, z, r, scratch)) {
      const d = (f.x - x) ** 2 + (f.z - z) ** 2;
      if (d < bd) {
        bd = d;
        best = f;
      }
    }
    return best;
  }

  /** Push overlapping neighbours apart (cheap: only the foe's own cell, a few checks each). */
  separate(): void {
    const s = this.cell;
    const n = RIFT.swarm.sepChecks;
    for (const f of this.list) {
      if (f.dead) continue;
      const c = this.cells.get(key(Math.floor(f.x / s), Math.floor(f.z / s)));
      if (!c || c.length < 2) continue;
      const start = f.id % c.length;
      for (let i = 0; i < Math.min(n, c.length); i++) {
        const o = c[(start + i) % c.length]!;
        if (o === f) continue;
        const ox = f.x - o.x;
        const oz = f.z - o.z;
        const od = Math.sqrt(ox * ox + oz * oz);
        const min = (f.radius + o.radius) * 0.9;
        if (od < min && od > 1e-4) {
          const push = (min - od) * 0.3;
          f.x += (ox / od) * push;
          f.z += (oz / od) * push;
        }
      }
    }
  }

  /** Remove dead fodder. Call once at the end of a tick. */
  compact(): void {
    if (this.list.some((f) => f.dead)) this.list = this.list.filter((f) => !f.dead);
  }
}
