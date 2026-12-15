/** XP gems, hearts and elite chests: dropped on kills, pulled in by the magnet, collected on touch. */
import { FIXED_DT } from '@arena/core/sim';
import { RIFT } from './tuning';
import type { RiftRun } from './run';

export type PickupKind = 'xp' | 'heart' | 'chest';

export interface Pickup {
  id: number;
  kind: PickupKind;
  x: number;
  z: number;
  prevX: number;
  prevZ: number;
  /** XP value (xp gems only). */
  v: number;
  pulled: boolean;
  taken: boolean;
}

export class Pickups {
  list: Pickup[] = [];
  private nextId = 1;

  drop(kind: PickupKind, x: number, z: number, v = 0, run?: RiftRun): void {
    if (kind === 'xp' && run && this.list.length >= RIFT.xp.maxGems) {
      // Too many on the floor: fold the value into an existing gem instead.
      const gems = this.list.filter((g) => g.kind === 'xp' && !g.taken);
      if (gems.length) {
        run.rng.pick(gems).v += v;
        return;
      }
    }
    this.list.push({ id: this.nextId++, kind, x, z, prevX: x, prevZ: z, v, pulled: false, taken: false });
  }

  tick(run: RiftRun, magnet: number): void {
    const h = run.hero;
    const X = RIFT.xp;
    const dt = FIXED_DT;
    for (const g of this.list) {
      g.prevX = g.x;
      g.prevZ = g.z;
      const dx = h.x - g.x;
      const dz = h.z - g.z;
      const d = Math.sqrt(dx * dx + dz * dz);
      if (d < magnet || g.pulled) {
        g.pulled = true;
        const sp = Math.max(X.pullMin, X.pullMax - d);
        const step = Math.min(d, sp * dt);
        if (d > 1e-6) {
          g.x += (dx / d) * step;
          g.z += (dz / d) * step;
        }
      }
      if (Math.hypot(h.x - g.x, h.z - g.z) < X.pickup && h.state !== 'dead') {
        g.taken = true;
        run.collect(g);
      }
    }
    if (this.list.some((g) => g.taken)) this.list = this.list.filter((g) => !g.taken);
  }
}
