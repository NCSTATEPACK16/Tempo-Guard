/**
 * Input helpers mirroring @arena/core's combat test helpers (packages/core/tests/combat/helpers.ts),
 * which aren't exported from the package.
 */
import { emptyInput, type ActionName, type InputFrame } from '@arena/core/sim';
import type { RiftRun } from '../../src/sim/run';

export function press(...actions: ActionName[]): InputFrame {
  const f = emptyInput();
  for (const a of actions) f.pressed[a] = f.held[a] = true;
  return f;
}
export function hold(...actions: ActionName[]): InputFrame {
  const f = emptyInput();
  for (const a of actions) f.held[a] = true;
  return f;
}
export function move(x: number, z: number, ...held: ActionName[]): InputFrame {
  const f = hold(...held);
  f.moveX = x;
  f.moveZ = z;
  return f;
}
export const idle = (): InputFrame => emptyInput();

/** Step until n unfrozen ticks pass (hit-stop ticks don't count). */
export function run(r: RiftRun, n: number, input: () => InputFrame = idle): void {
  const w = r.combat.world;
  const target = w.tick + n;
  let guard = 0;
  while (w.tick < target && guard++ < 20_000) r.step(input());
}

/** Step until `done` returns true or `max` steps pass; returns the steps taken. */
export function until(r: RiftRun, done: () => boolean, input: () => InputFrame = idle, max = 2000): number {
  let n = 0;
  while (!done() && n < max) {
    r.step(input());
    n++;
  }
  return n;
}
