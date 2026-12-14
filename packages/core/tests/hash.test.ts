import { describe, expect, it } from 'vitest';
import { Hasher } from '../src/sim/hash';

describe('Hasher', () => {
  it('is stable for equal input and sensitive to any change', () => {
    const h = (vals: (number | string | boolean)[]) => {
      const x = new Hasher();
      for (const v of vals) x.add(v);
      return x.digest();
    };
    expect(h([1, 'a', true, 0.1 + 0.2])).toBe(h([1, 'a', true, 0.1 + 0.2]));
    expect(h([1, 'a', true, 0.3])).not.toBe(h([1, 'a', true, 0.1 + 0.2]));
    expect(h([1, 2])).not.toBe(h([2, 1]));
    expect(h(['ab', 'c'])).not.toBe(h(['a', 'bc']));
    expect(h([true])).not.toBe(h([1]));
    expect(h([1])).toMatch(/^[0-9a-f]{8}$/);
  });
});
