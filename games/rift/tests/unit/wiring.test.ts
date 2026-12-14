import { describe, expect, it } from 'vitest';
import { FIXED_DT } from '@arena/core/sim';

describe('rift workspace wiring', () => {
  it('resolves @arena/core from the workspace', () => {
    expect(FIXED_DT).toBe(1 / 60);
  });
});
