import { describe, expect, it } from 'vitest';
import { FixedLoop } from '../../src/engine/fixedLoop';
import { hashWorld } from '../../src/sim/hash';
import { emptyInputFrame, type InputFrame } from '../../src/sim/input';
import { World } from '../../src/sim/world';

/** Scripted input as a pure function of the sim tick. */
function script(tick: number): InputFrame {
  const f = emptyInputFrame();
  const phase = Math.floor(tick / 40) % 4;
  f.moveX = [1, 0, -1, 0][phase]!;
  f.moveY = [0, 1, 0, -1][phase]!;
  if (tick % 23 === 0) {
    f.pressed.attack = f.held.attack = true;
  }
  if (tick % 97 === 0) f.pressed.dash = f.held.dash = true;
  if (tick % 61 < 10) {
    f.held.parry = true;
    f.pressed.parry = tick % 61 === 0;
  }
  if (tick % 150 === 0) f.pressed.bolt = f.held.bolt = true;
  return f;
}

function replay(renderHz: number): string {
  const w = new World(42);
  w.spawnEnemy('imp', -6, -6);
  w.spawnEnemy('imp', 6, -6);
  w.spawnEnemy('slime', 0, -9);
  w.spawnEnemy('dummy', 3, 3);
  let steps = 0;
  const loop = new FixedLoop(() => {
    w.step(script(steps));
    steps++;
  });
  while (steps < 600) loop.advance(Math.min(1 / renderHz, (600 - steps) / 60));
  expect(steps).toBe(600);
  return hashWorld(w);
}

describe('AC-LOOP-3 deterministic replay', () => {
  it('600-tick replay gives the same hash at 60 Hz and 120 Hz render rates', () => {
    const a = replay(60);
    const b = replay(120);
    const c = replay(144);
    expect(a).toBe(b);
    expect(a).toBe(c);
  });
});
