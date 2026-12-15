/** R5 acceptance: spatial hash, contact damage, the foe cap, the timeline director, XP and hearts. */
import { describe, expect, it } from 'vitest';
import { Rng, runReplay } from '@arena/core/sim';
import { RiftRun } from '../../src/sim/run';
import { Swarm, type Fodder } from '../../src/sim/swarm';
import { Director } from '../../src/sim/director';
import { RIFT, xpNeed } from '../../src/sim/tuning';
import { circleScript } from '../../src/sim/bots';
import { CAMPAIGN } from '../../src/data/timeline';
import { idle, press, run } from './helpers';

/** A hero who can't die, for long director runs. */
function immortal(seed = 3): RiftRun {
  const r = new RiftRun({ seed });
  r.hero.maxHp = r.hero.hp = 1e9;
  return r;
}

describe('R5 swarm sim', () => {
  it('replays 600 ticks identically at 60 and 120 Hz', () => {
    const make = () => {
      const r = new RiftRun({ seed: 42 });
      // Start mid-campaign so the replay covers rings, elites and orbs.
      r.time = 200;
      r.dir.sectorTime = 115;
      return { world: { hash: () => r.hash() }, step: (i: Parameters<RiftRun['step']>[0]) => r.step(i), r };
    };
    const a = runReplay({ make, script: circleScript, ticks: 600, renderHz: 60 });
    const b = runReplay({ make, script: circleScript, ticks: 600, renderHz: 120 });
    expect(a.ticks).toBe(600);
    expect(b.hash).toBe(a.hash);
    expect(a.game.r.swarm.count).toBeGreaterThan(15);
  });

  it('spatial hash queries match brute force', () => {
    const s = new Swarm();
    const rng = new Rng(9);
    for (let i = 0; i < 500; i++) s.spawn(rng.int(0, 7), rng.range(-30, 30), rng.range(-30, 30));
    s.rebuild();
    const out: Fodder[] = [];
    for (let q = 0; q < 50; q++) {
      const x = rng.range(-30, 30);
      const z = rng.range(-30, 30);
      const r = rng.range(0.5, 8);
      const got = s.query(x, z, r, out).map((f) => f.id);
      const want = s.list.filter((f) => Math.hypot(f.x - x, f.z - z) <= r + f.radius).map((f) => f.id);
      expect(got).toEqual(want);
    }
  });

  it('keeps live fodder under min(CAP, 45 + 0.6t)', () => {
    const r = immortal();
    let worst = 0;
    for (let i = 0; i < 60 * 240; i++) {
      r.step(idle());
      worst = Math.max(worst, r.swarm.count - Director.cap(r.time));
    }
    expect(worst).toBeLessThanOrEqual(0);
    expect(Director.cap(10)).toBe(51);
    expect(Director.cap(1e5)).toBe(RIFT.director.cap);
  });

  it('fires set pieces on the beat: an elite at 1:30 and a dart ring at 2:00 in sector 1', () => {
    const r = immortal();
    const beats: string[] = [];
    for (let i = 0; i < 60 * 125; i++) {
      r.step(idle());
      for (const e of r.events) if (e.type === 'beat') beats.push(`${e.beat}@${Math.round(r.dir.sectorTime)}`);
    }
    expect(beats).toEqual(['elite@90', 'ring@120']);
    expect(r.combat.foes().some((f) => f.type === 'elite')).toBe(true);
  });

  it('opens a breather before the boss: the spawn rate drops for the last 30 s', () => {
    const d = new Director();
    d.sectorTime = 260;
    const before = d.rate(false);
    const r = immortal();
    r.dir.sectorTime = 269.99;
    run(r, 2);
    expect(r.dir.inBreather).toBe(true);
    expect(r.dir.rate(false)).toBeLessThan(before * 0.5);
    expect(CAMPAIGN.every((p) => p.beats.some((b) => b.type === 'boss' && b.t === 300))).toBe(true);
  });

  it('touching fodder hurts, then grants 0.9 s of i-frames', () => {
    const r = new RiftRun({ seed: 1, director: false });
    r.swarm.spawn('drone', 0.5, 0);
    r.step(idle());
    const hp = r.hero.hp;
    expect(hp).toBeLessThan(120);
    run(r, 50);
    expect(r.hero.hp).toBeGreaterThanOrEqual(hp);
  });

  it('kills drop XP gems that the magnet pulls in and levels follow xpNeed', () => {
    const r = new RiftRun({ seed: 1, director: false });
    expect(xpNeed(1)).toBe(8);
    const far = r.swarm.spawn('brute', 6, 0);
    r.damageFodder(far, 999, 'weapon');
    expect(r.pickups.list.filter((g) => g.kind === 'xp')).toHaveLength(1);
    run(r, 10);
    expect(r.pickups.list).toHaveLength(1); // outside the magnet: stays put
    r.hero.x = 6 - RIFT.xp.magnet + 0.2;
    run(r, 30);
    expect(r.pickups.list).toHaveLength(0);
    expect(r.xp + (r.level > 1 ? xpNeed(1) : 0)).toBeGreaterThanOrEqual(5);
    for (let i = 0; i < 4; i++) r.damageFodder(r.swarm.spawn('brute', r.hero.x, r.hero.z + 0.2), 999, 'weapon');
    run(r, 20);
    expect(r.level).toBeGreaterThanOrEqual(2);
    expect(r.pendingLevels).toBe(r.level - 1);
  });

  it('elites always drop a heart and a chest; hearts heal 30', () => {
    const r = new RiftRun({ seed: 1, director: false });
    r.hero.facing = 0;
    r.hero.hp = 50;
    const e = r.spawnElite(0, 1.8);
    e.hp = 1;
    r.step(press('strike'));
    run(r, 60);
    expect(e.dead).toBe(true);
    const got = r.drainEvents().filter((ev) => ev.type === 'pickup').map((ev) => (ev.type === 'pickup' ? ev.kind : '')).sort();
    expect(got).toEqual(['chest', 'heart', 'xp']);
    expect(r.hero.hp).toBeGreaterThanOrEqual(80);
    expect(r.pendingChests).toBe(1);
  });

  it('drops hearts from about 1.2% of fodder kills', () => {
    const r = new RiftRun({ seed: 5, director: false });
    for (let i = 0; i < 5000; i++) r.damageFodder(r.swarm.spawn('drone', 50, 50), 999, 'weapon');
    const hearts = r.pickups.list.filter((g) => g.kind === 'heart').length;
    expect(hearts).toBeGreaterThan(30);
    expect(hearts).toBeLessThan(95);
  });
});
