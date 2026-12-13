import { describe, expect, it } from 'vitest';
import { FIXED_DT, TICK_HZ } from '../src/sim/index';
import { CORE_VERSION } from '../src/index';

describe('core scaffold', () => {
  it('fixes the sim step at 1/60 s', () => {
    expect(FIXED_DT).toBe(1 / 60);
    expect(TICK_HZ * FIXED_DT).toBeCloseTo(1, 12);
  });
  it('exposes a version', () => {
    expect(CORE_VERSION).toMatch(/^\d+\.\d+\.\d+$/);
  });
});
