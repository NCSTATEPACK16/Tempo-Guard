import { describe, expect, it } from 'vitest';
import { ActionEdges } from '../../src/platform/input/edges';

describe('ActionEdges', () => {
  it('reports pressed on the first tick and released when let go', () => {
    const e = new ActionEdges();
    e.down('strike');
    let f = e.frame();
    expect(f.held.strike).toBe(true);
    expect(f.pressed.strike).toBe(true);
    f = e.frame();
    expect(f.pressed.strike).toBe(false);
    expect(f.held.strike).toBe(true);
    e.up('strike');
    f = e.frame();
    expect(f.held.strike).toBe(false);
    expect(f.released.strike).toBe(true);
    expect(e.frame().released.strike).toBe(false);
  });

  it('keeps a tap shorter than a tick: pressed and released in the same frame', () => {
    const e = new ActionEdges();
    e.down('guard');
    e.up('guard');
    const f = e.frame();
    expect(f.pressed.guard).toBe(true);
    expect(f.released.guard).toBe(true);
    expect(f.held.guard).toBe(false);
  });

  it('counts sources so two devices holding one action release only when both let go', () => {
    const e = new ActionEdges();
    e.down('dash', 'kb');
    e.down('dash', 'pad');
    e.frame();
    e.up('dash', 'kb');
    expect(e.frame().held.dash).toBe(true);
    e.up('dash', 'pad');
    expect(e.frame().released.dash).toBe(true);
  });

  it('clear releases everything (blur, hidden tab)', () => {
    const e = new ActionEdges();
    e.down('time');
    e.frame();
    e.clear();
    const f = e.frame();
    expect(f.held.time).toBe(false);
    expect(f.released.time).toBe(true);
  });

  it('tracks hold duration in polled ticks', () => {
    const e = new ActionEdges();
    e.down('strike');
    for (let i = 0; i < 5; i++) e.frame();
    expect(e.holdTicks('strike')).toBe(5);
    e.up('strike');
    e.frame();
    expect(e.holdTicks('strike')).toBe(0);
  });
});
