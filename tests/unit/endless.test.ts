import { describe, expect, it } from 'vitest';
import { ENEMIES } from '../../src/sim/content/enemies';
import { endlessTypes, endlessWave } from '../../src/sim/endless';
import { emptyInputFrame } from '../../src/sim/input';
import { Rng } from '../../src/sim/rng';
import { Run } from '../../src/sim/run';

describe('AC-ENDLESS-1', () => {
  for (const n of [1, 2, 5, 10, 25]) {
    it(`wave ${n} spawns ${4 + n} enemies with HP × ${(1 + 0.08 * n).toFixed(2)}`, () => {
      const wave = endlessWave(n, new Rng(n));
      expect(wave).toHaveLength(4 + n);
      for (const s of wave) expect(s.hp).toBeCloseTo(ENEMIES[s.kind].hp * (1 + 0.08 * n));
    });
  }

  it('adds a new enemy type every 5 waves', () => {
    expect(endlessTypes(1)).toEqual(['slime', 'imp']);
    expect(endlessTypes(4)).toHaveLength(2);
    expect(endlessTypes(5)).toHaveLength(3);
    expect(endlessTypes(10)).toHaveLength(4);
    expect(endlessWave(5, new Rng(1))[0]!.kind).toBe('mage');
  });

  it('is deterministic per seed', () => {
    expect(endlessWave(7, new Rng(42))).toEqual(endlessWave(7, new Rng(42)));
  });
});

describe('Endless run', () => {
  const idle = () => emptyInputFrame();

  function clearWave(r: Run): void {
    for (const e of r.world.enemies) r.world.damageEnemy(e, 9999, 0, 0);
    for (let i = 0; i < 200; i++) {
      r.world.hero.halfHearts = 12;
      r.step(idle());
      if (r.world.hostilesAlive > 0) return;
    }
  }

  it('spawns growing waves in the same arena and never reaches a stage clear', () => {
    const r = new Run(5, 'endless');
    const world = r.world;
    const counts: number[] = [];
    for (let i = 0; i < 200 && r.world.hostilesAlive === 0; i++) r.step(idle());
    for (let wave = 1; wave <= 4; wave++) {
      expect(r.endlessWave).toBe(wave);
      counts.push(r.world.enemies.filter((e) => !ENEMIES[e.kind].prop).length);
      clearWave(r);
    }
    expect(counts).toEqual([5, 6, 7, 8]);
    expect(r.world).toBe(world);
    expect(r.status).toBe('playing');
    expect(r.checkpointSerial).toBe(4);
  });

  it('a snapshot between waves resumes at the next wave', () => {
    const r = new Run(5, 'endless');
    for (let i = 0; i < 200 && r.world.hostilesAlive === 0; i++) r.step(idle());
    clearWave(r);
    // Now between waves 1 and 2 (or wave 2 already spawned); snapshot records waves cleared.
    const snap = r.snapshot();
    expect(snap.mode).toBe('endless');
    expect(snap.stage).toBe(1);
    const back = Run.fromSnapshot(snap);
    for (let i = 0; i < 200 && back.world.hostilesAlive === 0; i++) back.step(idle());
    expect(back.endlessWave).toBe(2);
    expect(back.world.hostilesAlive).toBe(6);
  });
});
