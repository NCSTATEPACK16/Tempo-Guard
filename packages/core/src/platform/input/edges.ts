import { ACTIONS, emptyActions, emptyInput, type ActionName, type InputFrame } from '../../sim/input';

/**
 * Turns device down/up events into per-tick held/pressed/released edges. DOM-free.
 * Presses and releases queue between polls, so a tap shorter than one tick still
 * shows as pressed (and released) on the next frame. Each device passes its own
 * `source` key so two devices holding one action release only when both let go.
 */
export class ActionEdges {
  private readonly holders: Record<ActionName, Set<string>> = {
    strike: new Set(),
    guard: new Set(),
    dash: new Set(),
    time: new Set(),
    pause: new Set(),
  };
  private pressedQ = emptyActions();
  private releasedQ = emptyActions();
  private readonly holds: Record<ActionName, number> = { strike: 0, guard: 0, dash: 0, time: 0, pause: 0 };

  down(a: ActionName, source = 'default'): void {
    const set = this.holders[a];
    if (set.size === 0) this.pressedQ[a] = true;
    set.add(source);
  }

  up(a: ActionName, source = 'default'): void {
    const set = this.holders[a];
    if (!set.delete(source)) return;
    if (set.size === 0) this.releasedQ[a] = true;
  }

  /** Release everything held by `source`, or by every source when omitted. */
  clear(source?: string): void {
    for (const a of ACTIONS) {
      const set = this.holders[a];
      if (source === undefined) {
        if (set.size > 0) this.releasedQ[a] = true;
        set.clear();
      } else this.up(a, source);
    }
  }

  /** Ticks the action has been held, counted per `frame()` call. */
  holdTicks(a: ActionName): number {
    return this.holds[a];
  }

  /** One tick's buttons (move stays 0; the manager fills it). Clears the edge queues. */
  frame(): InputFrame {
    const f = emptyInput();
    for (const a of ACTIONS) {
      f.held[a] = this.holders[a].size > 0;
      f.pressed[a] = this.pressedQ[a];
      f.released[a] = this.releasedQ[a];
      this.holds[a] = f.held[a] ? this.holds[a] + 1 : 0;
    }
    this.pressedQ = emptyActions();
    this.releasedQ = emptyActions();
    return f;
  }
}
