import { describe, expect, it } from 'vitest';
import { World, type Entity } from '../src/sim/world';
import { emptyInput } from '../src/sim/input';
import { FIXED_DT } from '../src/sim/tuning';

type Ev = { type: 'ping'; n: number };

function mover(w: World<Entity, Ev>): void {
  for (const e of w.entities) e.x += w.dt(e) * 60; // 1 unit per tick at timeScale 1
}

describe('World kernel', () => {
  it('advances tick and snapshots prev positions for interpolation', () => {
    const w = new World<Entity, Ev>(1);
    const e = w.spawn({ x: 0, z: 0, radius: 0.5 });
    w.step(emptyInput(), mover);
    expect(w.tick).toBe(1);
    expect(e.prevX).toBe(0);
    expect(e.x).toBeCloseTo(1);
    w.step(emptyInput(), mover);
    expect(e.prevX).toBeCloseTo(1);
  });

  it('assigns unique ids and removes dead entities after the step', () => {
    const w = new World<Entity, Ev>(1);
    const a = w.spawn({ x: 0, z: 0, radius: 1 });
    const b = w.spawn({ x: 0, z: 0, radius: 1 });
    expect(a.id).not.toBe(b.id);
    w.step(emptyInput(), () => {
      a.dead = true;
    });
    expect(w.entities).toEqual([b]);
    expect(w.byId(a.id)).toBeUndefined();
    expect(w.byId(b.id)).toBe(b);
  });

  it('per-entity dt uses timeScale', () => {
    const w = new World<Entity, Ev>(1);
    const slow = w.spawn({ x: 0, z: 0, radius: 1, timeScale: 0.25 });
    expect(w.dt(slow)).toBeCloseTo(FIXED_DT * 0.25);
    w.step(emptyInput(), mover);
    expect(slow.x).toBeCloseTo(0.25);
  });

  it('hit-stop freezes the update, the tick and entity motion; it does not stack additively', () => {
    const w = new World<Entity, Ev>(1);
    const e = w.spawn({ x: 0, z: 0, radius: 1 });
    w.hitStop(3);
    w.hitStop(2);
    expect(w.freezeTicks).toBe(3);
    let updates = 0;
    for (let i = 0; i < 3; i++)
      w.step(emptyInput(), (ww) => {
        updates++;
        mover(ww);
      });
    expect(updates).toBe(0);
    expect(w.tick).toBe(0);
    expect(e.x).toBe(0);
    expect(e.prevX).toBe(0);
    w.step(emptyInput(), mover);
    expect(w.tick).toBe(1);
    expect(e.x).toBeCloseTo(1);
  });

  it('countdowns count unscaled ticks and pause during hit-stop', () => {
    const w = new World<Entity, Ev>(1);
    const id = w.startCountdown(3);
    w.spawn({ x: 0, z: 0, radius: 1, timeScale: 0.1 });
    w.step(emptyInput(), () => {});
    w.hitStop(5);
    for (let i = 0; i < 5; i++) w.step(emptyInput(), () => {});
    expect(w.countdown(id)).toBe(2);
    w.step(emptyInput(), () => {});
    w.step(emptyInput(), () => {});
    expect(w.countdown(id)).toBe(0);
  });

  it('events: emit, drain, and per-step view', () => {
    const w = new World<Entity, Ev>(1);
    w.step(emptyInput(), (ww) => ww.emit({ type: 'ping', n: 1 }));
    w.step(emptyInput(), (ww) => ww.emit({ type: 'ping', n: 2 }));
    expect(w.stepEvents).toEqual([{ type: 'ping', n: 2 }]);
    expect(w.drainEvents()).toEqual([
      { type: 'ping', n: 1 },
      { type: 'ping', n: 2 },
    ]);
    expect(w.drainEvents()).toEqual([]);
  });

  it('buffers pressed actions for a few ticks and consumes them once', () => {
    const w = new World<Entity, Ev>(1, { inputBufferTicks: 4 });
    const press = emptyInput();
    press.pressed.strike = true;
    w.step(press, () => {});
    expect(w.buffered('strike')).toBe(true);
    for (let i = 0; i < 3; i++) w.step(emptyInput(), () => {});
    expect(w.buffered('strike')).toBe(true);
    w.step(emptyInput(), () => {});
    expect(w.buffered('strike')).toBe(false);
    w.step(press, () => {});
    expect(w.consume('strike')).toBe(true);
    expect(w.consume('strike')).toBe(false);
  });

  it('hash changes when state changes and matches for identical worlds', () => {
    const a = new World<Entity, Ev>(5);
    const b = new World<Entity, Ev>(5);
    a.spawn({ x: 1, z: 2, radius: 1 });
    b.spawn({ x: 1, z: 2, radius: 1 });
    expect(a.hash()).toBe(b.hash());
    b.entities[0]!.x += 1e-9;
    expect(a.hash()).not.toBe(b.hash());
    expect(a.hash((h) => h.add(1))).not.toBe(a.hash((h) => h.add(2)));
  });
});
