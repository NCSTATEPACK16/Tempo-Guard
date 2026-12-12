import { describe, expect, it } from 'vitest';
import { Rng } from '../../src/sim/rng';

describe('Rng', () => {
  it('is deterministic for a seed', () => {
    const a = new Rng(1234);
    const b = new Rng(1234);
    for (let i = 0; i < 100; i++) expect(a.next()).toBe(b.next());
  });
  it('differs across seeds', () => {
    expect(new Rng(1).next()).not.toBe(new Rng(2).next());
  });
  it('stays in [0,1) and int() in range', () => {
    const r = new Rng(99);
    for (let i = 0; i < 1000; i++) {
      const v = r.next();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
      const n = r.int(3, 7);
      expect(n).toBeGreaterThanOrEqual(3);
      expect(n).toBeLessThanOrEqual(7);
    }
  });
  it('can save and restore its state', () => {
    const r = new Rng(7);
    r.next();
    const saved = r.state;
    const x = r.next();
    expect(new Rng(saved, true).next()).toBe(x);
  });
  it('shuffle and sample are seeded', () => {
    const items = [1, 2, 3, 4, 5, 6, 7, 8];
    expect(new Rng(5).sample(items, 3)).toEqual(new Rng(5).sample(items, 3));
    expect(new Set(new Rng(5).sample(items, 3)).size).toBe(3);
  });
  it('derives stable child streams', () => {
    expect(Rng.derive(10, 2).next()).toBe(Rng.derive(10, 2).next());
    expect(Rng.derive(10, 2).next()).not.toBe(Rng.derive(10, 3).next());
  });
});
