import { describe, expect, it } from 'vitest';
import { angleDelta, approach, clamp, dist2, lerp, lerpAngle, normalize } from '../src/sim/math';

describe('math', () => {
  it('clamp, lerp, approach', () => {
    expect(clamp(5, 0, 3)).toBe(3);
    expect(clamp(-1, 0, 3)).toBe(0);
    expect(lerp(2, 4, 0.5)).toBe(3);
    expect(approach(0, 10, 3)).toBe(3);
    expect(approach(9, 10, 3)).toBe(10);
    expect(approach(0, -10, 3)).toBe(-3);
  });
  it('angles take the short way round', () => {
    expect(angleDelta(0.1, -0.1)).toBeCloseTo(-0.2);
    expect(angleDelta(Math.PI - 0.1, -Math.PI + 0.1)).toBeCloseTo(0.2);
    expect(lerpAngle(Math.PI - 0.1, -Math.PI + 0.1, 0.5)).toBeCloseTo(Math.PI);
  });
  it('normalize and dist2', () => {
    const n = normalize(3, 4);
    expect(n.x).toBeCloseTo(0.6);
    expect(n.z).toBeCloseTo(0.8);
    expect(normalize(0, 0)).toEqual({ x: 0, z: 0, len: 0 });
    expect(dist2(0, 0, 3, 4)).toBe(25);
  });
});
