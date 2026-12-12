import { describe, expect, it } from 'vitest';
import { FIXED_DT, TUNING } from '../../src/sim/tuning';

describe('tuning', () => {
  it('uses a fixed 1/60 s tick', () => {
    expect(FIXED_DT).toBeCloseTo(1 / 60);
  });
  it('dash i-frames sit inside the dash', () => {
    expect(TUNING.dash.iFrameStart).toBeGreaterThanOrEqual(0);
    expect(TUNING.dash.iFrameEnd).toBeLessThan(TUNING.dash.durationTicks);
  });
  it('Chrono Slow lasts 3 s of real time', () => {
    expect(TUNING.chrono.slowDurationTicks * FIXED_DT).toBeCloseTo(3);
  });
});
