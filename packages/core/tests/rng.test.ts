import { describe, expect, it } from 'vitest';
import { Rng } from '../src/sim/rng';

describe('Rng', () => {
  it('is deterministic per seed and differs across seeds', () => {
    const a = new Rng(7);
    const b = new Rng(7);
    const c = new Rng(8);
    const sa = Array.from({ length: 20 }, () => a.next());
    expect(sa).toEqual(Array.from({ length: 20 }, () => b.next()));
    expect(sa).not.toEqual(Array.from({ length: 20 }, () => c.next()));
    for (const v of sa) expect(v >= 0 && v < 1).toBe(true);
  });

  it('resumes from a saved state', () => {
    const a = new Rng(99);
    a.next();
    a.next();
    const resumed = Rng.fromState(a.state);
    expect(resumed.next()).toBe(a.next());
  });

  it('int is inclusive and in range', () => {
    const r = new Rng(3);
    const seen = new Set<number>();
    for (let i = 0; i < 500; i++) {
      const v = r.int(2, 5);
      expect(v >= 2 && v <= 5).toBe(true);
      seen.add(v);
    }
    expect([...seen].sort()).toEqual([2, 3, 4, 5]);
  });

  it('shuffle and sample keep items and do not mutate input', () => {
    const r = new Rng(5);
    const items = [1, 2, 3, 4, 5, 6];
    const s = r.shuffle(items);
    expect([...s].sort()).toEqual(items);
    expect(items).toEqual([1, 2, 3, 4, 5, 6]);
    const pick = r.sample(items, 3);
    expect(new Set(pick).size).toBe(3);
    expect(r.sample(items, 99)).toHaveLength(6);
    expect(() => r.pick([])).toThrow();
  });

  it('weighted picks follow weights and never pick zero weight', () => {
    const r = new Rng(11);
    const counts = { a: 0, b: 0, c: 0 };
    for (let i = 0; i < 4000; i++) counts[r.weighted([['a', 1], ['b', 3], ['c', 0]] as const)]++;
    expect(counts.c).toBe(0);
    expect(counts.b / counts.a).toBeGreaterThan(2.4);
    expect(counts.b / counts.a).toBeLessThan(3.6);
  });

  it('derive depends only on (seed, key)', () => {
    expect(Rng.derive(1, 2).next()).toBe(Rng.derive(1, 2).next());
    expect(Rng.derive(1, 2).next()).not.toBe(Rng.derive(1, 3).next());
  });
});
