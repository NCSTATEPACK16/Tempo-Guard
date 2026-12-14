/**
 * R4 acceptance: the hero on the core verbs, in a horde.
 * Strike cuts shots and hits elites hard; guard/deflect reflects orbs and a perfect deflect sends a
 * shockwave; dash passes through swarms on i-frames; Overdrive is a slow-down charged by kills.
 * Posture and Break apply to elites only.
 */
import { describe, expect, it } from 'vitest';
import { RiftRun } from '../../src/sim/run';
import { RIFT, RIFT_TUNING_COMBAT } from '../../src/sim/tuning';
import { idle, move, press, run, until } from './helpers';

/** A quiet run: no director, hero at the origin facing +z. */
function arena(seed = 1): RiftRun {
  const r = new RiftRun({ seed, director: false });
  r.combat.hero.x = 0;
  r.combat.hero.z = 0;
  r.combat.hero.facing = 0;
  return r;
}

/** A foe orb fired at the hero from `dist` along +z. */
function orbAt(r: RiftRun, dist: number) {
  const speed = RIFT_TUNING_COMBAT.projectile.speed;
  return r.combat.spawnProjectile({ faction: 'foe', x: 0, z: dist, vx: 0, vz: -speed, dmg: 7, posture: 0, source: 0 });
}

describe('R4 hero verbs', () => {
  it('uses Rift tuning on the core kernel (120 HP, 0.9 s of i-frames after a hit)', () => {
    const r = arena();
    expect(r.combat.hero.maxHp).toBe(120);
    expect(r.combat.tuning.hurt.invulnTicks).toBe(54);
  });

  describe('Strike', () => {
    it('cuts an enemy shot inside its arc', () => {
      const r = arena();
      const orb = orbAt(r, 2.2);
      r.step(press('strike'));
      const cut = until(r, () => orb.dead, idle, 30);
      expect(cut).toBeLessThan(30);
      expect(r.combat.hero.hp).toBe(120);
    });

    it('kills fodder in its arc and soft-locks onto the nearest one', () => {
      const r = arena();
      r.combat.hero.facing = Math.PI; // facing away
      const f = r.swarm.spawn('drone', 1.6, 0);
      r.step(press('strike'));
      run(r, 12);
      expect(f.dead).toBe(true);
      expect(r.kills).toBe(1);
    });

    it('deals heavy damage to elites: more than the core strike damage', () => {
      const r = arena();
      const e = r.spawnElite(0, 1.8);
      const before = e.hp;
      r.step(press('strike'));
      run(r, 12);
      const dealt = before - e.hp;
      expect(dealt).toBeGreaterThanOrEqual(r.combat.combo.hits[0]!.dmg * RIFT.strike.eliteMult - 0.001);
    });

    it('breaks a shielder shield, which other damage barely scratches', () => {
      const r = arena();
      const s = r.swarm.spawn('shielder', 0, 1.6);
      r.damageFodder(s, 20, 'weapon');
      expect(s.hp).toBeGreaterThan(s.maxHp - 5);
      r.step(press('strike'));
      run(r, 12);
      expect(s.shielded).toBe(false);
    });
  });

  describe('Guard and deflect', () => {
    it('a perfect deflect reflects an orb back as a hero shot', () => {
      const r = arena();
      const orb = orbAt(r, 1.4);
      r.step(press('guard'));
      until(r, () => orb.faction === 'hero' || orb.dead, idle, 40);
      expect(orb.faction).toBe('hero');
      expect(orb.reflected).toBe(true);
      expect(r.combat.hero.hp).toBe(120);
    });

    it('a perfect deflect sends out a neon shockwave that clears nearby fodder', () => {
      const r = arena();
      const near = [r.swarm.spawn('drone', 2, 1), r.swarm.spawn('dart', -2, -1), r.swarm.spawn('drone', 0, -3)];
      const far = r.swarm.spawn('drone', 12, 0);
      const orb = orbAt(r, 1.4);
      r.step(press('guard'));
      until(r, () => orb.faction === 'hero', idle, 40);
      run(r, 2);
      expect(r.drainEvents().some((e) => e.type === 'shockwave')).toBe(true);
      for (const f of near) expect(f.dead).toBe(true);
      expect(far.dead).toBe(false);
    });

    it('a reflected orb destroys fodder it flies into', () => {
      const r = arena();
      const target = r.swarm.spawn('brute', 0, 7);
      const orb = orbAt(r, 1.4);
      r.step(press('guard'));
      until(r, () => orb.faction === 'hero', idle, 40);
      const hpBefore = target.hp;
      until(r, () => orb.dead, idle, 120);
      expect(target.hp).toBeLessThan(hpBefore);
    });
  });

  describe('Dash', () => {
    it('passes through a packed swarm on i-frames without damage', () => {
      const r = arena();
      for (let i = 0; i < 4; i++) r.swarm.spawn('drone', -0.4 + (i % 2) * 0.8, 1.2 + Math.floor(i / 2) * 0.7);
      r.step(press('dash'));
      // Hold forward through the cluster for the dash's full duration.
      run(r, 12, () => move(0, 1));
      expect(r.combat.hero.z).toBeGreaterThan(3);
      expect(r.combat.hero.hp).toBe(120);
    });

    it('walking into the same swarm without dashing hurts', () => {
      const r = arena();
      for (let i = 0; i < 4; i++) r.swarm.spawn('drone', -0.4 + (i % 2) * 0.8, 1.2 + Math.floor(i / 2) * 0.7);
      run(r, 30, () => move(0, 1));
      expect(r.combat.hero.hp).toBeLessThan(120);
    });
  });

  describe('Overdrive', () => {
    it('charges from kills and not before', () => {
      const r = arena();
      expect(r.combat.hero.time.meter).toBe(0);
      for (let i = 0; i < 10; i++) r.damageFodder(r.swarm.spawn('drone', 10 + i, 10), 999, 'weapon');
      r.step(idle());
      expect(r.combat.hero.time.meter).toBeCloseTo(10 * RIFT.overdrive.killGain, 5);
    });

    it('slows the swarm to 0.35 speed and fires a burst when triggered', () => {
      // Two identical runs; probes far out so they reach full speed before we measure.
      const make = () => {
        const r = arena();
        const near = r.swarm.spawn('drone', 3, 3);
        const probe = r.swarm.spawn('drone', 28, 0);
        r.combat.hero.time.meter = 0;
        run(r, 60);
        return { r, near, probe };
      };
      const a = make();
      const b = make();
      a.r.combat.addTimeMeter(100);
      const nearHp = a.near.dead ? 0 : a.near.hp;
      a.r.step(press('time'));
      expect(a.r.combat.timeActive).toBe(true);
      expect(a.r.events.some((e) => e.type === 'overdriveBurst')).toBe(true);
      expect(a.near.dead || a.near.hp < nearHp).toBe(true);
      b.r.step(idle());
      const ax = a.probe.x;
      const bx = b.probe.x;
      run(a.r, 30);
      run(b.r, 30);
      const ratio = (ax - a.probe.x) / (bx - b.probe.x);
      expect(ratio).toBeGreaterThan(0.25);
      expect(ratio).toBeLessThan(0.45);
    });
  });

  describe('Posture and Break', () => {
    it('elites have posture and can be Broken; fodder has none', () => {
      const r = arena();
      const e = r.spawnElite(0, 1.8);
      expect(e.maxPosture).toBeGreaterThan(0);
      r.combat.addPosture(e, e.maxPosture);
      expect(e.state).toBe('broken');
      const f = r.swarm.spawn('drone', 0, 3);
      expect('posture' in f).toBe(false);
    });
  });
});
