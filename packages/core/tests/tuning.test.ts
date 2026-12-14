import { describe, expect, it } from 'vitest';
import { CORE_TUNING, mergeTuning } from '../src/sim/tuning';

describe('mergeTuning', () => {
  it('deep-merges objects, replaces arrays and primitives, and leaves base untouched', () => {
    const base = { a: { b: 1, c: 2 }, list: [1, 2], n: 3 };
    const out = mergeTuning(base, { a: { c: 9 }, list: [7] });
    expect(out).toEqual({ a: { b: 1, c: 9 }, list: [7], n: 3 });
    expect(base).toEqual({ a: { b: 1, c: 2 }, list: [1, 2], n: 3 });
  });
  it('works on CORE_TUNING', () => {
    expect(mergeTuning(CORE_TUNING, { input: { bufferTicks: 6 } }).input.bufferTicks).toBe(6);
  });
});
