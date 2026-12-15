import { describe, expect, it } from 'vitest';
import { WaveDirector, waveScaling, type DirectorConfig } from '../src/sim/waves';

const CFG: DirectorConfig = {
  roster: [
    { kind: 'grunt', cost: 1, minWave: 1 },
    { kind: 'knight', cost: 3, minWave: 2 },
    { kind: 'archer', cost: 2, minWave: 3 },
  ],
  budget: (w) => 3 + 2 * w,
  eliteChance: (w) => (w >= 3 ? 0.3 : 0),
  affixes: ['armored', 'hasted'],
  bossEvery: 4,
  bosses: ['warden', 'twins'],
  swarm: { every: 3, kind: 'grunt', count: 6 },
  liveCap: (w) => 2 + Math.floor(w / 2),
  spawnGapSec: 0.5,
  campaignLength: 12,
};

describe('WaveDirector plans', () => {
  it('is deterministic per (seed, wave) and differs across seeds', () => {
    const a = new WaveDirector(CFG, 7);
    const b = new WaveDirector(CFG, 7);
    const c = new WaveDirector(CFG, 8);
    expect(a.plan(2)).toEqual(b.plan(2));
    expect(JSON.stringify([1, 2, 3].map((w) => a.plan(w)))).not.toEqual(JSON.stringify([1, 2, 3].map((w) => c.plan(w))));
  });

  it('spends the wave budget only on unlocked kinds', () => {
    const d = new WaveDirector(CFG, 1);
    const p1 = d.plan(1);
    expect(p1.spawns.every((s) => s.kind === 'grunt')).toBe(true);
    expect(p1.spawns.length).toBe(5);
    const p2 = d.plan(2);
    const cost = p2.spawns.reduce((a, s) => a + (s.kind === 'knight' ? 3 : 1), 0);
    expect(cost).toBeLessThanOrEqual(7);
    expect(cost).toBeGreaterThanOrEqual(6);
  });

  it('puts a boss on every Nth wave, rotating through the boss list', () => {
    const d = new WaveDirector(CFG, 1);
    expect(d.plan(4).boss).toBe('warden');
    expect(d.plan(8).boss).toBe('twins');
    expect(d.plan(12).boss).toBe('warden');
    expect(d.plan(5).boss).toBeUndefined();
  });

  it('adds swarm events and elites with affixes from their waves on', () => {
    const d = new WaveDirector(CFG, 3);
    expect(d.plan(3).swarm).toBe(true);
    expect(d.plan(3).spawns.filter((s) => s.swarm).length).toBe(6);
    expect(d.plan(1).spawns.some((s) => s.elite)).toBe(false);
    const elites = [5, 6, 7, 9, 10, 11].flatMap((w) => d.plan(w).spawns.filter((s) => s.elite));
    expect(elites.length).toBeGreaterThan(0);
    for (const e of elites) expect(CFG.affixes).toContain(e.affix);
  });
});

describe('WaveDirector runtime', () => {
  it('releases spawns no faster than the gap and never above the live cap', () => {
    const d = new WaveDirector(CFG, 1);
    d.start(2);
    const total = d.current!.spawns.length;
    let live = 0;
    let released = 0;
    let maxLive = 0;
    for (let i = 0; i < 60 * 30; i++) {
      const out = d.tick(1 / 60, live);
      released += out.length;
      live += out.length;
      expect(out.length).toBeLessThanOrEqual(1);
      maxLive = Math.max(maxLive, live);
      if (i % 90 === 0 && live > 0) live--; // a foe dies now and then
    }
    expect(released).toBe(total);
    expect(maxLive).toBeLessThanOrEqual(CFG.liveCap(2));
  });

  it('is cleared only when everything has spawned and no foe is left', () => {
    const d = new WaveDirector(CFG, 1);
    d.start(1);
    expect(d.cleared(0)).toBe(false);
    let live = 0;
    for (let i = 0; i < 60 * 20; i++) {
      live += d.tick(1 / 60, live).length;
      if (i % 60 === 59 && live > 1) live--; // kill foes over time, but keep one alive
    }
    expect(d.remaining).toBe(0);
    expect(live).toBeGreaterThan(0);
    expect(d.cleared(live)).toBe(false);
    expect(d.cleared(0)).toBe(true);
  });

  it('a boss wave spawns the boss first', () => {
    const d = new WaveDirector(CFG, 1);
    d.start(4);
    let first: string | undefined;
    for (let i = 0; i < 120 && !first; i++) first = d.tick(1 / 60, 0)[0]?.kind;
    expect(first).toBe('warden');
  });
});

describe('waveScaling', () => {
  it('grows linearly in the campaign and super-linearly in endless', () => {
    const s = (w: number) => waveScaling(w, 12);
    expect(s(1)).toEqual({ hp: 1, dmg: 1, speed: 1 });
    expect(s(12).hp).toBeGreaterThan(s(6).hp);
    const d1 = s(13).hp - s(12).hp;
    const d2 = s(30).hp - s(29).hp;
    expect(d2).toBeGreaterThan(d1 * 1.5);
    expect(s(100).speed).toBeLessThanOrEqual(1.5);
  });
});
