import { describe, expect, it } from 'vitest';
import { TIERS, pickTier } from '../../src/data/tiers';

describe('render tiers', () => {
  it('detects phone, tablet and desktop', () => {
    expect(pickTier({ coarse: true, shortSide: 390 }).id).toBe('phone');
    expect(pickTier({ coarse: true, shortSide: 820 }).id).toBe('tablet');
    expect(pickTier({ coarse: false, shortSide: 390 }).id).toBe('desktop');
  });

  it('honours a valid ?tier override and ignores junk', () => {
    expect(pickTier({ coarse: false, shortSide: 1000, override: 'phone' }).id).toBe('phone');
    expect(pickTier({ coarse: false, shortSide: 1000, override: 'potato' }).id).toBe('desktop');
  });

  it('gives phones half-resolution bloom and one mesh per foe type', () => {
    expect(TIERS.phone.bloomScale).toBe(0.5);
    expect(TIERS.phone.wireOverlay).toBe(false);
    expect(TIERS.phone.particles).toBeLessThan(TIERS.desktop.particles);
  });

  it('reserves room for 400 foes of a type on every tier', () => {
    for (const t of Object.values(TIERS)) expect(t.foePoolSize).toBeGreaterThanOrEqual(400);
  });
});
