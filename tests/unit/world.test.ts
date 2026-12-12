import { describe, expect, it } from 'vitest';
import { emptyInputFrame } from '../../src/sim/input';
import { ARENA_HALF_SIZE, PILLARS } from '../../src/sim/arena';
import { World } from '../../src/sim/world';
import { TUNING } from '../../src/sim/tuning';

describe('World hero movement', () => {
  it('moves at moveSpeed per second and faces the move direction', () => {
    const w = new World();
    const x0 = w.hero.x;
    const input = { ...emptyInputFrame(), moveX: 1 };
    for (let i = 0; i < 60; i++) w.step(input);
    expect(w.hero.x - x0).toBeCloseTo(TUNING.hero.moveSpeed, 3);
    expect(w.hero.facing).toBeCloseTo(Math.PI / 2, 2);
  });

  it('normalizes diagonal input', () => {
    const w = new World();
    const input = { ...emptyInputFrame(), moveX: 1, moveY: 1 };
    const { x, z } = w.hero;
    w.step(input);
    expect(Math.hypot(w.hero.x - x, w.hero.z - z)).toBeCloseTo(TUNING.hero.moveSpeed / 60, 5);
  });

  it('stays inside the arena', () => {
    const w = new World();
    const input = { ...emptyInputFrame(), moveX: -1 };
    for (let i = 0; i < 600; i++) w.step(input);
    expect(w.hero.x).toBeGreaterThanOrEqual(-ARENA_HALF_SIZE);
  });

  it('is pushed out of pillars', () => {
    const w = new World();
    const p = PILLARS[0]!;
    w.hero.x = p.x + 0.1;
    w.hero.z = p.z;
    w.step(emptyInputFrame());
    expect(Math.hypot(w.hero.x - p.x, w.hero.z - p.z)).toBeGreaterThanOrEqual(p.radius + w.hero.radius - 1e-6);
  });

  it('keeps previous transform for interpolation', () => {
    const w = new World();
    w.step({ ...emptyInputFrame(), moveX: 1 });
    expect(w.hero.prevX).not.toBe(w.hero.x);
  });
});
