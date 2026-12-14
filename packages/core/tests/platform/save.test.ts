import { describe, expect, it } from 'vitest';
import { crc32 } from '../../src/platform/save/crc32';
import { createMigrator, SaveError } from '../../src/platform/save/migrate';
import { createCodec } from '../../src/platform/save/codec';
import { MemorySaveStore } from '../../src/platform/save/store';

interface SaveV2 {
  saveVersion: number;
  settings: { volume: number; leftHanded: boolean };
  best: { wave: number };
  run: { seed: number; wave: number } | null;
}

const migrate = createMigrator<SaveV2>({
  version: 2,
  defaults: () => ({ saveVersion: 2, settings: { volume: 0.8, leftHanded: false }, best: { wave: 0 }, run: null }),
  steps: {
    0: (s) => ({ ...s, saveVersion: 1 }),
    1: (s) => ({ ...s, best: { wave: typeof s.bestWave === 'number' ? s.bestWave : 0 }, saveVersion: 2 }),
  },
  validate: (s) => {
    if (s.run !== null && (typeof s.run.seed !== 'number' || typeof s.run.wave !== 'number')) throw new SaveError('bad run');
  },
});

describe('crc32', () => {
  it('matches the IEEE check value', () => {
    expect(crc32('123456789')).toBe(0xcbf43926);
  });
});

describe('createMigrator', () => {
  it('upgrades step by step from an unversioned save and fills defaults', () => {
    const s = migrate({ bestWave: 7, settings: { volume: 0.3 } });
    expect(s).toEqual({ saveVersion: 2, settings: { volume: 0.3, leftHanded: false }, best: { wave: 7 }, run: null });
  });
  it('keeps a current save, drops wrongly typed values to defaults', () => {
    const s = migrate({ saveVersion: 2, settings: { volume: 'loud', leftHanded: true }, best: { wave: 3 }, run: { seed: 1, wave: 2 } });
    expect(s.settings).toEqual({ volume: 0.8, leftHanded: true });
    expect(s.run).toEqual({ seed: 1, wave: 2 });
  });
  it('rejects future versions, non-objects and invalid content', () => {
    expect(() => migrate({ saveVersion: 9 })).toThrow(SaveError);
    expect(() => migrate('nope')).toThrow(SaveError);
    expect(() => migrate({ saveVersion: 2, run: { seed: 'x' } })).toThrow(SaveError);
  });
});

describe('createCodec', () => {
  const codec = createCodec('CD1', migrate);
  const save = migrate({ saveVersion: 2, best: { wave: 5 } });
  it('round-trips', () => {
    expect(codec.decode(codec.encode(save))).toEqual(save);
  });
  it('rejects tampering, truncation, a wrong prefix and garbage', () => {
    const code = codec.encode(save);
    const [p, b64, crc] = code.split('.') as [string, string, string];
    const json = atob(b64).replace('"wave":5', '"wave":99');
    expect(() => codec.decode(`${p}.${btoa(json)}.${crc}`)).toThrow(SaveError);
    expect(() => codec.decode(code.slice(0, -10))).toThrow(SaveError);
    expect(() => codec.decode(code.replace('CD1', 'NR1'))).toThrow(SaveError);
    for (const bad of ['', 'x', 'CD1..', 'CD1.!!!.00000000']) expect(() => codec.decode(bad)).toThrow(SaveError);
  });
});

describe('MemorySaveStore', () => {
  it('stores copies', async () => {
    const st = new MemorySaveStore<SaveV2>();
    expect(await st.load()).toBeNull();
    const s = migrate({});
    await st.save(s);
    s.best.wave = 50;
    expect((await st.load())?.best.wave).toBe(0);
    await st.clear();
    expect(await st.load()).toBeNull();
  });
});
