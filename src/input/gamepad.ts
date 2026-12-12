import { ACTIONS, emptyActions, type ActionName, type InputFrame } from '../sim/input';

/** Standard Mapping (PRD §0): A slash · B dash · X bolt · Y chrono · LB parry · Start pause. */
const BUTTON_ACTIONS: Record<number, ActionName> = { 0: 'attack', 1: 'dash', 2: 'bolt', 3: 'chrono', 4: 'parry', 9: 'pause' };
const DEADZONE = 0.2;

export class GamepadSource {
  private prev = emptyActions();
  lastUsed = 0;

  contribute(frame: InputFrame): void {
    const pads = typeof navigator.getGamepads === 'function' ? navigator.getGamepads() : [];
    const now = emptyActions();
    let mx = 0;
    let my = 0;
    for (const pad of pads) {
      if (!pad || !pad.connected) continue;
      for (const [idx, a] of Object.entries(BUTTON_ACTIONS)) {
        if (pad.buttons[Number(idx)]?.pressed) now[a] = true;
      }
      const ax = pad.axes[0] ?? 0;
      const ay = pad.axes[1] ?? 0;
      if (Math.hypot(ax, ay) > DEADZONE) {
        mx += ax;
        my += ay;
      }
      if (pad.buttons[12]?.pressed) my -= 1;
      if (pad.buttons[13]?.pressed) my += 1;
      if (pad.buttons[14]?.pressed) mx -= 1;
      if (pad.buttons[15]?.pressed) mx += 1;
    }
    let any = mx !== 0 || my !== 0;
    for (const a of ACTIONS) {
      if (now[a]) {
        frame.held[a] = true;
        any = true;
        if (!this.prev[a]) frame.pressed[a] = true;
      }
    }
    frame.moveX += mx;
    frame.moveY += my;
    this.prev = now;
    if (any) this.lastUsed = performance.now();
  }
}
