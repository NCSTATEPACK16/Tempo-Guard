import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { decodeSave, encodeSave } from '../../src/save/codec';
import { crc32 } from '../../src/save/crc32';
import { migrate, SaveError } from '../../src/save/migrate';
import { defaultSave, SAVE_VERSION } from '../../src/save/schema';

const FIXTURES = join(__dirname, '../fixtures/saves');

describe('crc32', () => {
  it('matches the IEEE check value', () => {
    expect(crc32('123456789')).toBe(0xcbf43926);
  });
});

describe('AC-SAVE-3 migrate', () => {
  for (const file of readdirSync(FIXTURES).filter((f) => f.endsWith('.json'))) {
    it(`upgrades fixture ${file} to the current version`, () => {
      const raw = JSON.parse(readFileSync(join(FIXTURES, file), 'utf8'));
      const s = migrate(raw);
      expect(s.saveVersion).toBe(SAVE_VERSION);
      expect(s.settings.touchOverride).toBe('auto');
      expect(Array.isArray(s.progress.unlockedSkins)).toBe(true);
      if (raw.progress?.lifetimeGems !== undefined) expect(s.progress.lifetimeGems).toBe(raw.progress.lifetimeGems);
    });
  }
  it('rejects unknown future versions', () => {
    expect(() => migrate({ ...defaultSave(), saveVersion: 99 })).toThrow(SaveError);
  });
  it('rejects a corrupt currentRun', () => {
    expect(() => migrate({ ...defaultSave(), currentRun: { mode: 'quest' } })).toThrow(SaveError);
  });
});

describe('export / import codes (AC-SAVE-4)', () => {
  const save = migrate(JSON.parse(readFileSync(join(FIXTURES, 'v1.json'), 'utf8')));

  it('round-trips', () => {
    expect(decodeSave(encodeSave(save))).toEqual(save);
  });

  it('rejects a tampered payload', () => {
    const code = encodeSave(save);
    const [p, b64, crc] = code.split('.') as [string, string, string];
    const json = atob(b64).replace('"lifetimeGems":17', '"lifetimeGems":99999');
    expect(() => decodeSave(`${p}.${btoa(json)}.${crc}`)).toThrow(SaveError);
  });

  it('rejects a truncated code', () => {
    const code = encodeSave(save);
    expect(() => decodeSave(code.slice(0, code.length - 20))).toThrow(SaveError);
    expect(() => decodeSave(code.slice(0, 30))).toThrow(SaveError);
  });

  it('rejects garbage', () => {
    for (const bad of ['', 'hello', 'TG1..', 'TG1.!!!.00000000', 'TG2.abc.00000000']) expect(() => decodeSave(bad)).toThrow(SaveError);
  });
});

import { bankedGems } from '../../src/sim/economy';
describe('AC-GEM-1 banking', () => {
  it('banks floor(25%) of runGems', () => {
    expect(bankedGems(0)).toBe(0);
    expect(bankedGems(3)).toBe(0);
    expect(bankedGems(4)).toBe(1);
    expect(bankedGems(43)).toBe(10);
  });
});
