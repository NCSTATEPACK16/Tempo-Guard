import type { EnemyKind } from './entities';
import { ENEMIES } from './content/enemies';
import type { Rng } from './rng';
import { TUNING } from './tuning';

/** Enemy types in the order Endless introduces them (one more every `newTypeEvery` waves). */
export const ENDLESS_TYPES: readonly EnemyKind[] = ['slime', 'imp', 'mage', 'beetle'];

export interface EndlessSpawn {
  kind: EnemyKind;
  hp: number;
}

/** Types available on wave `n` (1-based): two to start, one more every 5 waves. */
export function endlessTypes(n: number): EnemyKind[] {
  const count = Math.min(ENDLESS_TYPES.length, 2 + Math.floor(n / TUNING.endless.newTypeEvery));
  return ENDLESS_TYPES.slice(0, count);
}

export function endlessHpMult(n: number): number {
  return 1 + TUNING.endless.hpPerWave * n;
}

/** AC-ENDLESS-1: wave `n` spawns `4 + n` enemies with HP × (1 + 0.08n). */
export function endlessWave(n: number, rng: Rng): EndlessSpawn[] {
  const types = endlessTypes(n);
  const mult = endlessHpMult(n);
  const out: EndlessSpawn[] = [];
  for (let i = 0; i < TUNING.endless.baseCount + n; i++) {
    // The newest type appears at least once on the wave it unlocks.
    const kind = i === 0 ? (types.at(-1) as EnemyKind) : rng.pick(types);
    out.push({ kind, hp: ENEMIES[kind].hp * mult });
  }
  return out;
}
