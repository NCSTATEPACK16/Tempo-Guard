import { describe, expect, it } from 'vitest';
import { FixedLoop } from '../src/sim/loop';
import { FIXED_DT, MAX_SUBSTEPS } from '../src/sim/tuning';

describe('FixedLoop', () => {
  it('runs one step per 1/60 s regardless of frame rate', () => {
    for (const hz of [30, 60, 120, 144]) {
      let steps = 0;
      const loop = new FixedLoop(() => steps++);
      for (let i = 0; i < hz; i++) loop.advance(1 / hz);
      expect(steps, `${hz} Hz`).toBe(60);
    }
  });

  it('clamps the frame delta and caps substeps', () => {
    let steps = 0;
    const loop = new FixedLoop(() => steps++);
    const r = loop.advance(10);
    expect(r.steps).toBe(MAX_SUBSTEPS);
    expect(steps).toBe(MAX_SUBSTEPS);
    expect(r.alpha).toBeGreaterThanOrEqual(0);
    expect(r.alpha).toBeLessThan(1);
  });

  it('ignores negative, NaN and infinite deltas', () => {
    let steps = 0;
    const loop = new FixedLoop(() => steps++);
    loop.advance(-1);
    loop.advance(Number.NaN);
    loop.advance(Number.POSITIVE_INFINITY);
    expect(steps).toBe(0);
  });

  it('reports alpha = accumulator / FIXED_DT', () => {
    const loop = new FixedLoop(() => {});
    const r = loop.advance(FIXED_DT * 1.5);
    expect(r.steps).toBe(1);
    expect(r.alpha).toBeCloseTo(0.5, 5);
  });

  it('reset clears the accumulator', () => {
    const loop = new FixedLoop(() => {});
    loop.advance(FIXED_DT * 0.9);
    loop.reset();
    expect(loop.advance(0).alpha).toBe(0);
  });
});
