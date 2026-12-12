import { emptyInputFrame, type InputFrame } from '../sim/input';
import { KeyboardMouse } from './keyboard';
import type { InputSource } from './types';

/** Merges all devices into one InputFrame per sim tick. */
export class InputManager implements InputSource {
  private readonly kb: KeyboardMouse;
  lastDevice: 'keyboard' | 'touch' | 'gamepad' = 'keyboard';

  constructor(canvas: HTMLElement) {
    this.kb = new KeyboardMouse(window, canvas);
  }

  poll(): InputFrame {
    const f = emptyInputFrame();
    this.kb.contribute(f);
    const len = Math.hypot(f.moveX, f.moveY);
    if (len > 1) {
      f.moveX /= len;
      f.moveY /= len;
    }
    return f;
  }

  dispose(): void {
    this.kb.dispose();
  }
}
