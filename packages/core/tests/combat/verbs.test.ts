import { describe, expect, it } from 'vitest';
import { duel, hold, idle, JAB, JAB_WINDUP_TICKS, press, run } from './helpers';
import { Combat } from '../../src/sim/combat/combat';

describe('strike', () => {
  it('tapping strike three times runs the 3-hit combo and damages a foe in front', () => {
    const { c, foe } = duel();
    const swings: number[] = [];
    for (let i = 0; i < 90; i++) {
      c.step(i % 12 === 0 ? press('strike') : idle());
      for (const e of c.world.stepEvents) if (e.type === 'swing') swings.push(e.combo);
    }
    expect(swings.slice(0, 3)).toEqual([0, 1, 2]);
    expect(foe.hp).toBeLessThan(100);
  });

  it('every hit freezes the world briefly (hit-stop)', () => {
    const { c } = duel();
    let frozeAt = -1;
    for (let i = 0; i < 30 && frozeAt < 0; i++) {
      c.step(i === 0 ? press('strike') : idle());
      if (c.world.stepEvents.some((e) => e.type === 'hit')) frozeAt = i;
    }
    expect(frozeAt).toBeGreaterThanOrEqual(0);
    expect(c.world.freezeTicks).toBeGreaterThan(0);
  });

  it('holding strike charges a heavy attack that deals more posture', () => {
    const light = duel();
    light.c.step(press('strike'));
    run(light.c, 40);
    const heavy = duel();
    heavy.c.step(press('strike'));
    run(heavy.c, 60, () => hold('strike'));
    run(heavy.c, 40);
    const heavyEv = heavy.c.world.drainEvents();
    expect(heavyEv.some((e) => e.type === 'hit' && e.heavy)).toBe(true);
    expect(heavy.foe.posture).toBeGreaterThan(light.foe.posture);
  });
});

describe('posture break and deathblow', () => {
  it('a foe at full posture is Broken, and a strike near it is a Deathblow that kills it', () => {
    const { c, foe } = duel();
    c.addPosture(foe, foe.maxPosture);
    expect(foe.state).toBe('broken');
    expect(c.world.drainEvents().some((e) => e.type === 'break')).toBe(true);
    c.step(press('strike'));
    run(c, 40);
    const ev = c.world.drainEvents();
    expect(ev.some((e) => e.type === 'deathblow' && e.foe === foe.id)).toBe(true);
    expect(ev.some((e) => e.type === 'kill' && e.foe === foe.id && e.deathblow)).toBe(true);
    expect(c.foes()).not.toContain(foe);
  });

  it('without a Break, a strike is a normal hit and the foe survives', () => {
    const { c, foe } = duel();
    c.step(press('strike'));
    run(c, 40);
    expect(c.world.drainEvents().some((e) => e.type === 'deathblow')).toBe(false);
    expect(foe.hp).toBeGreaterThan(0);
    expect(c.foes()).toContain(foe);
  });

  it('a multi-phase foe spends a phase on a lethal deathblow instead of dying', () => {
    const { c, foe } = duel();
    foe.phases = 2;
    c.addPosture(foe, foe.maxPosture);
    c.step(press('strike'));
    run(c, 40);
    const ev = c.world.drainEvents();
    expect(ev.some((e) => e.type === 'phase')).toBe(true);
    expect(foe.phases).toBe(1);
    expect(foe.hp).toBe(foe.maxHp);
    expect(c.foes()).toContain(foe);
  });

  it('foe posture recovers after a quiet spell', () => {
    const { c, foe } = duel();
    c.addPosture(foe, 50);
    run(c, 60 * 3);
    expect(foe.posture).toBeLessThan(50);
  });
});

describe('dash', () => {
  it('gives i-frames: an attack landing mid-dash is dodged', () => {
    const { c, foe } = duel();
    c.startFoeAttack(foe, JAB);
    run(c, JAB_WINDUP_TICKS - 2);
    const f = press('dash');
    f.moveX = 1;
    c.step(f);
    run(c, 6);
    const ev = c.world.drainEvents();
    expect(ev.some((e) => e.type === 'dodge')).toBe(true);
    expect(c.hero.hp).toBe(c.hero.maxHp);
  });

  it('cancels swing recovery and then goes on cooldown', () => {
    const { c } = duel();
    c.step(press('strike'));
    run(c, 10);
    expect(c.hero.state).toBe('swing');
    c.step(press('dash'));
    expect(c.hero.state).toBe('dash');
    run(c, c.tuning.dash.durationTicks + 1);
    c.step(press('dash'));
    expect(c.hero.state).not.toBe('dash');
  });
});

describe('time power', () => {
  it('needs a full meter, slows foes through timeScale and leaves the hero at full speed', () => {
    const { c, foe } = duel();
    c.step(press('time'));
    expect(c.hero.time.activeTicks).toBe(0);
    c.hero.time.meter = c.tuning.time.meterMax;
    c.step(press('time'));
    expect(c.hero.time.activeTicks).toBeGreaterThan(0);
    run(c, 1);
    expect(foe.timeScale).toBeCloseTo(c.tuning.time.foeTimeScale);
    expect(c.hero.timeScale).toBe(1);

    // The hero covers the same ground per tick with and without time power.
    const plain = new Combat({ seed: 1 });
    const slowed = new Combat({ seed: 1 });
    slowed.hero.time.meter = slowed.tuning.time.meterMax;
    slowed.step(press('time'));
    plain.step(idle());
    const move = () => {
      const f = idle();
      f.moveX = 1;
      return f;
    };
    run(plain, 30, move);
    run(slowed, 30, move);
    expect(slowed.hero.x).toBeCloseTo(plain.hero.x, 6);
  });

  it('lasts a fixed number of unscaled ticks, pauses during hit-stop, then restores foes', () => {
    const { c, foe } = duel();
    c.hero.time.meter = c.tuning.time.meterMax;
    c.step(press('time'));
    const dur = c.hero.time.activeTicks;
    c.world.hitStop(10);
    for (let i = 0; i < 10; i++) c.step(idle());
    expect(c.hero.time.activeTicks).toBe(dur);
    run(c, dur + 1);
    expect(c.hero.time.activeTicks).toBe(0);
    expect(foe.timeScale).toBe(1);
    expect(c.world.drainEvents().some((e) => e.type === 'timeEnd')).toBe(true);
  });

  it('slowed foes wind up attacks proportionally slower', () => {
    const { c, foe } = duel();
    c.hero.time.meter = c.tuning.time.meterMax;
    c.step(press('time'));
    c.startFoeAttack(foe, JAB);
    run(c, JAB_WINDUP_TICKS + 2);
    expect(foe.state).toBe('windup');
  });
});

describe('determinism', () => {
  it('a scripted 600-tick duel hashes the same at 60 Hz and 120 Hz', async () => {
    const { runReplay } = await import('../../src/sim/replay');
    const script = (t: number) => {
      const f = idle();
      f.moveX = Math.sin(t / 30);
      f.moveZ = Math.cos(t / 45);
      if (t % 17 === 0) f.pressed.strike = f.held.strike = true;
      if (t % 41 === 0) f.pressed.guard = f.held.guard = true;
      if (t % 97 === 0) f.pressed.dash = f.held.dash = true;
      if (t % 200 === 0) f.pressed.time = f.held.time = true;
      return f;
    };
    const make = () => {
      const { c, foe } = duel(7);
      c.spawnFoe({ x: 3, z: -2, hp: 60, maxPosture: 60, radius: 0.5 });
      let n = 0;
      return {
        world: { hash: () => c.hash() },
        step: (f: ReturnType<typeof idle>) => {
          if (n++ % 70 === 0 && foe.state === 'idle') c.startFoeAttack(foe, JAB);
          c.step(f);
        },
      };
    };
    const a = runReplay({ make, script, ticks: 600, renderHz: 60 });
    expect(runReplay({ make, script, ticks: 600, renderHz: 120 }).hash).toBe(a.hash);
  });
});

describe('tick hooks (0.1.1)', () => {
  it('beforeTick and afterTick run once per unfrozen tick, not during hit-stop', () => {
    let before = 0;
    let after = 0;
    const c = new Combat({ seed: 1, beforeTick: () => before++, afterTick: () => after++ });
    c.step(idle());
    c.world.hitStop(3);
    for (let i = 0; i < 3; i++) c.step(idle());
    c.step(idle());
    expect(before).toBe(2);
    expect(after).toBe(2);
  });
});
