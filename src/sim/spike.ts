import { ARENA_HALF_SIZE } from './arena';
import { TUNING } from './tuning';
import type { World } from './world';

/**
 * M1 feel-spike director: keeps two Imps (plus a Slime) in the arena so parry timing can be
 * practiced. Replaced by stage/wave logic in M2.
 */
export class SpikeDirector {
  private cooldown = 60;

  step(w: World): void {
    if (w.freezeTicks > 0) return;
    if (w.hero.halfHearts <= 0) w.hero.halfHearts = TUNING.hero.halfHearts;
    if (this.cooldown > 0) {
      this.cooldown--;
      return;
    }
    const imps = w.enemies.filter((e) => e.kind === 'imp').length;
    const slimes = w.enemies.filter((e) => e.kind === 'slime').length;
    if (imps < 2) this.spawnAtEdge(w, 'imp');
    else if (slimes < 1) this.spawnAtEdge(w, 'slime');
    this.cooldown = 90;
  }

  private spawnAtEdge(w: World, kind: 'imp' | 'slime'): void {
    const edge = ARENA_HALF_SIZE - 1.5;
    const side = w.rng.int(0, 3);
    const t = w.rng.range(-edge, edge);
    const [x, z] = side === 0 ? [t, -edge] : side === 1 ? [edge, t] : side === 2 ? [t, edge] : [-edge, t];
    w.spawnEnemy(kind, x, z);
  }
}
