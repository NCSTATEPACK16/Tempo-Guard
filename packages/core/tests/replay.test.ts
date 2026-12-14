import { describe, expect, it } from 'vitest';
import { World, type Entity } from '../src/sim/world';
import { emptyInput, type InputFrame } from '../src/sim/input';
import { runReplay } from '../src/sim/replay';

interface Mob extends Entity {
  hp: number;
}
type Ev = { type: 'hit' };

/** Scripted input as a pure function of the sim tick. */
function script(tick: number): InputFrame {
  const f = emptyInput();
  const phase = Math.floor(tick / 40) % 4;
  f.moveX = [1, 0, -1, 0][phase]!;
  f.moveZ = [0, 1, 0, -1][phase]!;
  if (tick % 23 === 0) f.pressed.strike = f.held.strike = true;
  if (tick % 97 === 0) f.pressed.dash = f.held.dash = true;
  if (tick % 131 === 0) f.pressed.time = f.held.time = true;
  return f;
}

/** A toy game exercising rng, timeScale, hit-stop, countdowns, spawns and deaths. */
function makeGame() {
  const w = new World<Mob, Ev>(42);
  const hero = w.spawn({ x: 0, z: 0, radius: 0.5, hp: 10 });
  let slowId = -1;
  const update = (ww: World<Mob, Ev>, input: InputFrame) => {
    hero.x += input.moveX * ww.dt(hero) * 5;
    hero.z += input.moveZ * ww.dt(hero) * 5;
    if (ww.consume('time')) slowId = ww.startCountdown(90);
    const slowed = slowId >= 0 && ww.countdown(slowId) > 0;
    for (const m of ww.entities) {
      if (m === hero) continue;
      m.timeScale = slowed ? 0.25 : 1;
      m.x += (hero.x - m.x) * ww.dt(m);
      m.z += (hero.z - m.z) * ww.dt(m);
    }
    if (ww.consume('strike')) {
      const target = ww.entities.find((m) => m !== hero && !m.dead);
      if (target && --target.hp <= 0) target.dead = true;
      ww.emit({ type: 'hit' });
      ww.hitStop(ww.rng.int(2, 6));
    }
    if (ww.tick % 50 === 0) ww.spawn({ x: ww.rng.range(-8, 8), z: ww.rng.range(-8, 8), radius: 0.5, hp: ww.rng.int(1, 3) });
  };
  return { world: w, step: (input: InputFrame) => w.step(input, update) };
}

describe('deterministic replay', () => {
  it('600 ticks hash identically at 60 Hz, 120 Hz and 144 Hz render rates', () => {
    const run = (renderHz: number) => runReplay({ make: makeGame, script, ticks: 600, renderHz });
    const a = run(60);
    expect(a.ticks).toBe(600);
    expect(run(120).hash).toBe(a.hash);
    expect(run(144).hash).toBe(a.hash);
    expect(run(30).hash).toBe(a.hash);
  });

  it('a different seed gives a different hash', () => {
    const other = () => {
      const g = makeGame();
      g.world.rng.next();
      return g;
    };
    expect(runReplay({ make: other, script, ticks: 600, renderHz: 60 }).hash).not.toBe(
      runReplay({ make: makeGame, script, ticks: 600, renderHz: 60 }).hash,
    );
  });
});
