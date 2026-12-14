import { emptyInput, type ActionName, type InputFrame } from '../../src/sim/input';
import { Combat } from '../../src/sim/combat/combat';
import type { FoeAttackDef } from '../../src/sim/combat/types';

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
export const idle = (): InputFrame => emptyInput();

/** Step until the hit-stop clears and n unfrozen ticks pass. */
export function run(c: Combat, n: number, input: () => InputFrame = idle): void {
  const target = c.world.tick + n;
  let guard = 0;
  while (c.world.tick < target && guard++ < 10_000) c.step(input());
}

export const JAB: FoeAttackDef = { id: 'jab', windup: 0.5, active: 0.1, recover: 0.5, range: 2, arc: 0.3, dmg: 10, posture: 20 };
export const SWEEP: FoeAttackDef = { id: 'sweep', windup: 0.5, active: 0.1, recover: 0.5, range: 3, arc: -1, dmg: 18, posture: 0, unblockable: true };

/** A hero at the origin facing a foe 1.5 units away on +z that faces the hero. */
export function duel(seed = 1) {
  const c = new Combat({ seed });
  c.hero.x = 0;
  c.hero.z = 0;
  c.hero.facing = 0;
  const foe = c.spawnFoe({ x: 0, z: 1.5, facing: Math.PI, hp: 100, maxPosture: 100, radius: 0.5 });
  return { c, foe };
}

/** Ticks from now until a JAB started now becomes active (windup at timeScale 1). */
export const JAB_WINDUP_TICKS = Math.round(JAB.windup * 60);
