import { describe, expect, it } from 'vitest';
import { emptyInput, runReplay, type InputFrame } from '@arena/core/sim';
import { DuelSim } from '../../src/sim/duel';
import { DUEL } from '../../src/sim/tuning';

const idle = (): InputFrame => emptyInput();
function run(sim: DuelSim, ticks: number, input: (t: number) => InputFrame = idle): void {
  const end = sim.world.tick + ticks;
  let guard = 0;
  while (sim.world.tick < end && guard++ < 100_000) sim.step(input(sim.world.tick));
}

describe('Duel foes', () => {
  it('spawn at numeral gates, rise, then approach and attack the hero', () => {
    const sim = new DuelSim(1);
    const f = sim.spawn('cogling', { gate: 0 });
    const g = DuelSim.gatePos(0);
    expect(f.x).toBeCloseTo(g.x);
    expect(f.z).toBeCloseTo(g.z);
    expect(g.z).toBeLessThan(0); // XII is the far side
    const start = Math.hypot(f.x - sim.hero.x, f.z - sim.hero.z);
    let windups = 0;
    for (let i = 0; i < 600; i++) {
      sim.step(idle());
      windups += sim.drainEvents().filter((e) => e.type === 'foeWindup' && e.foe === f.id).length;
    }
    expect(Math.hypot(f.x - sim.hero.x, f.z - sim.hero.z)).toBeLessThan(start);
    expect(windups).toBeGreaterThan(0);
  });

  it('an idle hero eventually dies to a pack of coglings', () => {
    const sim = new DuelSim(2);
    for (let i = 0; i < 3; i++) sim.spawn('cogling', { gate: i * 4 });
    run(sim, 60 * 120);
    expect(sim.hero.state).toBe('dead');
  });

  it('gunners keep their distance and fire bolts', () => {
    const sim = new DuelSim(3);
    sim.spawn('gunner', { gate: 6 });
    let fired = 0;
    for (let i = 0; i < 60 * 8; i++) {
      sim.step(idle());
      fired += sim.drainEvents().filter((e) => e.type === 'foeFire').length;
    }
    expect(fired).toBeGreaterThan(0);
  });

  it('elites are tougher and faster to wind up', () => {
    const sim = new DuelSim(4);
    const a = sim.spawn('duelist', { gate: 1 });
    const b = sim.spawn('duelist', { gate: 2, elite: true });
    expect(b.maxHp).toBeGreaterThan(a.maxHp);
    expect(b.windupMult).toBeLessThan(a.windupMult);
  });
});

describe('clock-hand hazard', () => {
  it('a sweep crossing the hero deals an unblockable hit', () => {
    const sim = new DuelSim(5);
    sim.hero.x = 0;
    sim.hero.z = 5;
    sim.hands.angle = 0;
    sim.hands.cue();
    expect(sim.hands.telegraph()?.unblockable).toBe(true);
    run(sim, 60 * 4, () => {
      const f = emptyInput();
      f.pressed.guard = f.held.guard = true; // guarding does not help
      return f;
    });
    expect(sim.hero.hp).toBeLessThan(sim.hero.maxHp);
  });

  it('dashing as the hand reaches the hero avoids it', () => {
    const sim = new DuelSim(5);
    sim.hero.x = 0;
    sim.hero.z = 5;
    sim.hands.angle = 0;
    sim.hands.cue();
    const warn = Math.round(DUEL.hands.warnSec * 60);
    const crossTick = warn + Math.round(((Math.PI / 2) / (Math.PI * 2)) * DUEL.hands.sweepSec * 60) - 2;
    // Hero at angle atan2(0,5)=0 → the hand starts on it; wait a full turn instead and dash before the second pass.
    let t = 0;
    run(sim, warn + 2);
    const hpAfterFirst = sim.hero.hp;
    sim.hero.x = 5;
    sim.hero.z = 0; // angle π/2: the hand gets there a quarter turn into the sweep
    run(sim, 1);
    t = sim.world.tick;
    run(sim, 60 * 3, (tick) => {
      const f = emptyInput();
      if (tick - t === crossTick - warn - 4) f.pressed.dash = f.held.dash = true;
      return f;
    });
    expect(sim.hero.hp).toBe(hpAfterFirst);
  });

  it('sweeps recur on a timer when enabled', () => {
    const sim = new DuelSim(6);
    sim.hands.sweepEvery = 2;
    let strikes = 0;
    for (let i = 0; i < 60 * 12; i++) {
      sim.step(idle());
      strikes += sim.drainEvents().filter((e) => e.type === 'foeStrike' && e.attack === 'hand').length;
    }
    expect(strikes).toBeGreaterThanOrEqual(2);
  });
});

describe('Duel determinism', () => {
  it('a 600-tick fight with AI, bolts and the hand hashes the same at 60 Hz and 120 Hz', () => {
    const script = (t: number) => {
      const f = emptyInput();
      f.moveX = Math.sin(t / 40);
      f.moveZ = Math.cos(t / 55);
      if (t % 21 === 0) f.pressed.strike = f.held.strike = true;
      if (t % 37 === 0) f.pressed.guard = f.held.guard = true;
      if (t % 90 === 0) f.pressed.dash = f.held.dash = true;
      return f;
    };
    const make = () => {
      const sim = new DuelSim(11);
      sim.spawn('cogling');
      sim.spawn('duelist');
      sim.spawn('gunner');
      sim.hands.sweepEvery = 3;
      return { world: { hash: () => sim.hash() }, step: (f: InputFrame) => sim.step(f) };
    };
    const a = runReplay({ make, script, ticks: 600, renderHz: 60 });
    expect(runReplay({ make, script, ticks: 600, renderHz: 120 }).hash).toBe(a.hash);
  });
});
