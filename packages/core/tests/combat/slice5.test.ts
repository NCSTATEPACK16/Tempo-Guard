import { describe, expect, it } from 'vitest';
import { Combat } from '../../src/sim/combat/combat';
import type { FoeAttackDef } from '../../src/sim/combat/types';
import { duel, hold, idle, JAB, press, run, SWEEP } from './helpers';

const BOLT: FoeAttackDef = { id: 'volley', windup: 0.5, active: 0.05, recover: 0.9, range: 14, arc: 1, dmg: 9, posture: 22, shots: 1, spread: 0, projectileSpeed: 12 };
const FAN: FoeAttackDef = { ...BOLT, id: 'spread', shots: 3, spread: 0.6 };
const LINE: FoeAttackDef = { ...JAB, id: 'thrust', telegraph: 'line', width: 0.8, range: 3 };

/** Hero at origin; a gunner 6 units away on +z facing the hero. */
function range(seed = 1) {
  const c = new Combat({ seed });
  c.hero.x = 0;
  c.hero.z = 0;
  c.hero.facing = 0;
  const gun = c.spawnFoe({ x: 0, z: 6, facing: Math.PI, hp: 40, maxPosture: 60, radius: 0.5, type: 'gunner' });
  return { c, gun };
}

describe('telegraphs', () => {
  it('a winding-up foe exposes a telegraph whose fill tracks windup progress', () => {
    const { c, foe } = duel();
    expect(c.telegraphs()).toEqual([]);
    c.startFoeAttack(foe, JAB);
    run(c, 1);
    const t0 = c.telegraphs()[0]!;
    expect(t0.shape).toBe('sector');
    expect(t0.foe).toBe(foe.id);
    expect(t0.progress).toBeGreaterThan(0);
    expect(t0.progress).toBeLessThan(0.2);
    run(c, 20);
    const t1 = c.telegraphs()[0]!;
    expect(t1.progress).toBeGreaterThan(t0.progress);
    expect(t1.progress).toBeLessThanOrEqual(1);
    expect(t1.range).toBeCloseTo(JAB.range);
  });

  it('shape follows the attack: circle for all-round, line when asked, red flag for unblockable', () => {
    const a = duel();
    a.c.startFoeAttack(a.foe, SWEEP);
    expect(a.c.telegraphs()[0]).toMatchObject({ shape: 'circle', unblockable: true });
    const b = duel();
    b.c.startFoeAttack(b.foe, LINE);
    expect(b.c.telegraphs()[0]).toMatchObject({ shape: 'line', width: 0.8, unblockable: false });
  });

  it('the telegraph disappears once the attack goes active', () => {
    const { c, foe } = duel();
    c.startFoeAttack(foe, JAB);
    run(c, 40);
    expect(c.telegraphs()).toEqual([]);
  });
});

describe('attack-token cap', () => {
  it('only N foes may wind up or swing at once; a freed token lets the next one go', () => {
    const c = new Combat({ seed: 3, tuning: { ai: { attackTokens: 2 } } });
    c.hero.x = c.hero.z = 0;
    const foes = [0, 1, 2, 3].map((i) => c.spawnFoe({ x: Math.cos(i) * 8, z: Math.sin(i) * 8, hp: 50, maxPosture: 50, radius: 0.5 }));
    const started = foes.map((f) => c.tryFoeAttack(f, JAB));
    expect(started).toEqual([true, true, false, false]);
    expect(c.tokensInUse()).toBe(2);
    run(c, 70); // first two finish windup + active + recover
    expect(c.tokensInUse()).toBe(0);
    expect(c.tryFoeAttack(foes[2]!, JAB)).toBe(true);
  });

  it('a chained follow-up keeps its token instead of asking for a new one', () => {
    const c = new Combat({ seed: 3, tuning: { ai: { attackTokens: 1 } }, attacks: { a: { ...JAB, id: 'a', next: 'b' }, b: { ...JAB, id: 'b' } } });
    const f1 = c.spawnFoe({ x: 9, z: 0, hp: 50, maxPosture: 50, radius: 0.5 });
    const f2 = c.spawnFoe({ x: -9, z: 0, hp: 50, maxPosture: 50, radius: 0.5 });
    expect(c.tryFoeAttack(f1, { ...JAB, id: 'a', next: 'b' })).toBe(true);
    run(c, 70);
    expect(f1.attack?.id).toBe('b');
    expect(c.tryFoeAttack(f2, JAB)).toBe(false);
  });

  it('a Break or stun releases the token', () => {
    const c = new Combat({ seed: 3, tuning: { ai: { attackTokens: 1 } } });
    const f1 = c.spawnFoe({ x: 9, z: 0, hp: 50, maxPosture: 50, radius: 0.5 });
    const f2 = c.spawnFoe({ x: -9, z: 0, hp: 50, maxPosture: 50, radius: 0.5 });
    c.tryFoeAttack(f1, JAB);
    c.addPosture(f1, 999);
    expect(c.tryFoeAttack(f2, JAB)).toBe(true);
  });
});

describe('auto-aim (soft lock)', () => {
  it('with a full-circle assist cone, a strike turns to face a foe behind the hero', () => {
    const { c, foe } = duel();
    c.hero.facing = Math.PI; // facing away
    c.assist.aimCone = -1;
    c.step(press('strike'));
    expect(Math.abs(Math.sin(c.hero.facing))).toBeLessThan(0.01);
    expect(Math.cos(c.hero.facing)).toBeGreaterThan(0.99);
    expect(c.aimTarget()?.id).toBe(foe.id);
  });

  it('with the narrow keyboard cone, a foe behind is ignored', () => {
    const { c } = duel();
    c.hero.facing = Math.PI;
    c.step(press('strike'));
    expect(Math.cos(c.hero.facing)).toBeLessThan(-0.99);
  });
});

describe('projectiles', () => {
  it('a shot attack fires projectiles that hurt an unguarded hero', () => {
    const { c, gun } = range();
    c.startFoeAttack(gun, BOLT);
    run(c, 31);
    expect(c.projectiles().length).toBe(1);
    run(c, 40);
    expect(c.world.drainEvents().some((e) => e.type === 'heroHurt')).toBe(true);
    expect(c.projectiles().length).toBe(0);
  });

  it('spread shots fan out', () => {
    const { c, gun } = range();
    c.startFoeAttack(gun, FAN);
    run(c, 31);
    const ps = c.projectiles();
    expect(ps.length).toBe(3);
    const xs = ps.map((p) => p.vx).sort((a, b) => a - b);
    expect(xs[0]!).toBeLessThan(0);
    expect(xs[2]!).toBeGreaterThan(0);
  });

  it('a perfect deflect reflects the bolt back at its shooter, which takes posture damage', () => {
    const { c, gun } = range();
    c.startFoeAttack(gun, BOLT);
    run(c, 31);
    // Flight time ≈ (6 - radii) / 12 s ≈ 25 ticks; open the window just before contact.
    let reflected = false;
    for (let i = 0; i < 80 && !reflected; i++) {
      const p = c.projectiles()[0];
      const near = p && Math.hypot(p.x - c.hero.x, p.z - c.hero.z) < 1.6;
      c.step(near ? press('guard') : idle());
      reflected = c.world.stepEvents.some((e) => e.type === 'reflect');
    }
    expect(reflected).toBe(true);
    const p = c.projectiles()[0]!;
    expect(p.faction).toBe('hero');
    expect(p.vz).toBeGreaterThan(0); // flying back toward the gunner
    run(c, 60);
    expect(gun.posture).toBeGreaterThan(0);
    expect(gun.hp).toBeLessThan(40);
    expect(c.hero.hp).toBe(c.hero.maxHp);
  });

  it('a block stops the bolt with chip damage; it does not reflect', () => {
    const { c, gun } = range();
    c.step(press('guard'));
    run(c, 20, () => hold('guard'));
    c.startFoeAttack(gun, BOLT);
    run(c, 80, () => hold('guard'));
    const ev = c.world.drainEvents();
    expect(ev.some((e) => e.type === 'block')).toBe(true);
    expect(ev.some((e) => e.type === 'reflect')).toBe(false);
    expect(c.projectiles().length).toBe(0);
  });

  it('blockReflects makes a plain block reflect too (Mirror Buckler)', () => {
    const { c, gun } = range();
    c.flags.blockReflects = true;
    c.step(press('guard'));
    run(c, 20, () => hold('guard'));
    c.startFoeAttack(gun, BOLT);
    run(c, 60, () => hold('guard'));
    expect(c.world.drainEvents().some((e) => e.type === 'reflect')).toBe(true);
  });

  it('a strike cuts incoming bolts in its arc', () => {
    const { c, gun } = range();
    c.startFoeAttack(gun, BOLT);
    run(c, 31);
    let cut = false;
    for (let i = 0; i < 60 && !cut; i++) {
      const p = c.projectiles()[0];
      const near = p && Math.hypot(p.x - c.hero.x, p.z - c.hero.z) < 2.2;
      c.step(near ? press('strike') : idle());
      cut = c.world.drainEvents().some((e) => e.type === 'projectileCut');
    }
    expect(cut).toBe(true);
    expect(c.hero.hp).toBe(c.hero.maxHp);
  });

  it('dash i-frames let a bolt pass through', () => {
    const { c, gun } = range();
    c.startFoeAttack(gun, BOLT);
    run(c, 31);
    let dodged = false;
    for (let i = 0; i < 60 && !dodged; i++) {
      const p = c.projectiles()[0];
      const near = p && Math.hypot(p.x - c.hero.x, p.z - c.hero.z) < 1.8;
      c.step(near ? press('dash') : idle());
      dodged = c.world.stepEvents.some((e) => e.type === 'dodge');
    }
    expect(dodged).toBe(true);
    expect(c.hero.hp).toBe(c.hero.maxHp);
  });

  it('time power slows foe projectiles', () => {
    const plain = range();
    const slow = range();
    slow.c.hero.time.meter = slow.c.tuning.time.meterMax;
    slow.c.step(press('time'));
    plain.c.step(idle());
    plain.c.startFoeAttack(plain.gun, BOLT);
    slow.c.startFoeAttack(slow.gun, { ...BOLT, windup: 0.15 });
    run(plain.c, 31);
    run(slow.c, 31);
    const before = slow.c.projectiles()[0]!.z;
    run(slow.c, 10);
    const slowTravel = before - slow.c.projectiles()[0]!.z;
    const b2 = plain.c.projectiles()[0]!.z;
    run(plain.c, 10);
    const plainTravel = b2 - plain.c.projectiles()[0]!.z;
    expect(slowTravel).toBeCloseTo(plainTravel * slow.c.tuning.time.foeTimeScale, 3);
  });

  it('projectiles expire after their lifetime', () => {
    const c = new Combat({ seed: 1 });
    c.spawnProjectile({ faction: 'foe', x: 0, z: -11, vx: 0, vz: -0.1, dmg: 5, posture: 5, life: 0.5, source: 0 });
    run(c, 40);
    expect(c.projectiles()).toEqual([]);
  });

  it('a duel with bolts replays identically at 60 Hz and 120 Hz', async () => {
    const { runReplay } = await import('../../src/sim/replay');
    const script = (t: number) => {
      const f = idle();
      f.moveX = Math.sin(t / 25);
      if (t % 19 === 0) f.pressed.guard = f.held.guard = true;
      if (t % 33 === 0) f.pressed.strike = f.held.strike = true;
      return f;
    };
    const make = () => {
      const { c, gun } = range(9);
      return {
        world: { hash: () => c.hash() },
        step: (f: ReturnType<typeof idle>) => {
          if (gun.state === 'idle') c.tryFoeAttack(gun, c.world.tick % 2 ? BOLT : FAN);
          c.step(f);
        },
      };
    };
    expect(runReplay({ make, script, ticks: 600, renderHz: 120 }).hash).toBe(runReplay({ make, script, ticks: 600, renderHz: 60 }).hash);
  });
});
