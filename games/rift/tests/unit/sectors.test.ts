import { describe, expect, it } from 'vitest';
import { SECTORS, blendLook, sectorAt } from '../../src/data/sectors';

const [a, b, c] = SECTORS.map((s) => s.look);

describe('sector looks', () => {
  it('has the three campaign sectors in order', () => {
    expect(SECTORS.map((s) => s.id)).toEqual(['cyan-drift', 'magenta-static', 'gold-collapse']);
  });

  it('gives each sector its own grid behaviour', () => {
    expect(a!.driftZ).toBeGreaterThan(0);
    expect(b!.staticAmt).toBeGreaterThan(0.5);
    expect(c!.collapse).toBe(1);
  });

  it('keeps the ambient pulse dim', () => {
    for (const s of SECTORS) expect(s.look.pulse).toBeLessThanOrEqual(0.2);
  });

  it('blends between looks and clamps t', () => {
    expect(blendLook(a!, b!, 0)).toEqual(a);
    expect(blendLook(a!, b!, 1)).toEqual(b);
    expect(blendLook(a!, b!, -3)).toEqual(a);
    expect(blendLook(a!, b!, 9)).toEqual(b);
    const mid = blendLook(a!, c!, 0.5);
    expect(mid.collapse).toBeCloseTo(0.5);
    expect(mid.lineA[0]).toBeCloseTo((a!.lineA[0] + c!.lineA[0]) / 2);
  });

  it('maps campaign time to sectors of 5 minutes, holding the last for Overload', () => {
    expect(sectorAt(0)).toBe(0);
    expect(sectorAt(299.9)).toBe(0);
    expect(sectorAt(300)).toBe(1);
    expect(sectorAt(600)).toBe(2);
    expect(sectorAt(5000)).toBe(2);
    expect(sectorAt(-5)).toBe(0);
  });
});
