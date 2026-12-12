import { describe, expect, it } from 'vitest';
import { FixedLoop } from '../../src/engine/fixedLoop';
import { FIXED_DT, MAX_SUBSTEPS } from '../../src/sim/tuning';

describe('FixedLoop (AC-LOOP-1/2)', () => {
  it('runs one step per 1/60 s regardless of frame rate', () => {
    let steps = 0;
    const loop = new FixedLoop(() => steps++);
    for (let i = 0; i < 120; i++) loop.advance(1 / 120); // 120 Hz for 1 s
    expect(steps).toBe(60);
    steps = 0;
    const loop2 = new FixedLoop(() => steps++);
    for (let i = 0; i < 30; i++) loop2.advance(1 / 30); // 30 Hz for 1 s
    expect(steps).toBe(60);
  });

  it('clamps frame delta to 0.25 s and caps substeps', () => {
    let steps = 0;
    const loop = new FixedLoop(() => steps++);
    const r = loop.advance(10);
    expect(r.steps).toBe(MAX_SUBSTEPS);
    expect(steps).toBe(MAX_SUBSTEPS);
    expect(r.alpha).toBeGreaterThanOrEqual(0);
    expect(r.alpha).toBeLessThan(1);
  });

  it('ignores negative or NaN deltas', () => {
    let steps = 0;
    const loop = new FixedLoop(() => steps++);
    loop.advance(-1);
    loop.advance(Number.NaN);
    expect(steps).toBe(0);
  });

  it('alpha = accumulator / FIXED_DT', () => {
    const loop = new FixedLoop(() => {});
    const r = loop.advance(FIXED_DT * 1.5);
    expect(r.steps).toBe(1);
    expect(r.alpha).toBeCloseTo(0.5, 5);
  });
});
