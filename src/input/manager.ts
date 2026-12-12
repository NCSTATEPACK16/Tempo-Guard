import { emptyInputFrame, type InputFrame } from '../sim/input';
import { GamepadSource } from './gamepad';
import { KeyboardMouse } from './keyboard';
import { TouchControls } from './touch';
import type { InputSource } from './types';

export type TouchOverride = 'auto' | 'on' | 'off';

/** Merges all devices into one InputFrame per sim tick. */
export class InputManager implements InputSource {
  private readonly kb: KeyboardMouse;
  private readonly pad = new GamepadSource();
  readonly touch: TouchControls;
  private touchOverride: TouchOverride = 'auto';
  private touchSeen = false;
  lastDevice: 'keyboard' | 'touch' | 'gamepad' = 'keyboard';

  constructor(canvas: HTMLElement, uiRoot: HTMLElement) {
    this.kb = new KeyboardMouse(window, canvas);
    this.touch = new TouchControls(uiRoot);
    this.touchSeen = window.matchMedia?.('(pointer: coarse)').matches ?? false;
    window.addEventListener('touchstart', this.onTouchSeen, { passive: true, capture: true });
    this.updateTouchVisibility();
  }

  private onTouchSeen = (): void => {
    if (!this.touchSeen) {
      this.touchSeen = true;
      this.updateTouchVisibility();
    }
  };

  setTouchOverride(o: TouchOverride): void {
    this.touchOverride = o;
    this.updateTouchVisibility();
  }

  private updateTouchVisibility(): void {
    const show = this.touchOverride === 'on' || (this.touchOverride === 'auto' && this.touchSeen);
    this.touch.setVisible(show);
  }

  poll(): InputFrame {
    const f = emptyInputFrame();
    this.kb.contribute(f);
    this.touch.contribute(f);
    this.pad.contribute(f);
    const len = Math.hypot(f.moveX, f.moveY);
    if (len > 1) {
      f.moveX /= len;
      f.moveY /= len;
    }
    const latest = Math.max(this.kb.lastUsed, this.touch.lastUsed, this.pad.lastUsed);
    if (latest > 0) {
      this.lastDevice = latest === this.touch.lastUsed ? 'touch' : latest === this.pad.lastUsed ? 'gamepad' : 'keyboard';
    }
    return f;
  }

  dispose(): void {
    this.kb.dispose();
    this.touch.dispose();
    window.removeEventListener('touchstart', this.onTouchSeen, { capture: true });
  }
}
