import { emptyActions, type ActionName, type InputFrame } from '../../sim/input';
import { DEFAULT_BINDINGS, type Bindings } from './bindings';
import { ActionEdges } from './edges';
import { TouchControls, type TouchOptions } from './touch';

export type Device = 'keyboard' | 'touch' | 'gamepad';
export type TouchMode = 'auto' | 'on' | 'off';

export interface InputManagerOptions extends TouchOptions {
  bindings?: Partial<Bindings>;
  /** Element that receives mouse buttons (usually the canvas). */
  mouseTarget?: HTMLElement;
  /** Parent for the touch overlay. Default document.body. */
  uiRoot?: HTMLElement;
  /** Gamepad stick deadzone. Default 0.2. */
  padDeadzone?: number;
}

/**
 * Merges keyboard + mouse, gamepad (standard mapping) and touch into one InputFrame per tick.
 * Call `poll()` exactly once per fixed sim tick.
 */
export class InputManager {
  readonly touch: TouchControls;
  lastDevice: Device = 'keyboard';
  private readonly edges = new ActionEdges();
  private readonly bindings: Bindings;
  private readonly keysDown = new Set<string>();
  private padPrev = emptyActions();
  private padMoved = false;
  private touchMode: TouchMode = 'auto';
  private touchSeen: boolean;
  private readonly mouseTarget: HTMLElement | undefined;
  private readonly padDeadzone: number;

  constructor(opts: InputManagerOptions = {}) {
    this.bindings = { ...DEFAULT_BINDINGS, ...opts.bindings };
    this.mouseTarget = opts.mouseTarget;
    this.padDeadzone = opts.padDeadzone ?? 0.2;
    this.touch = new TouchControls(this.edges, opts.uiRoot ?? document.body, opts);
    this.touchSeen = window.matchMedia?.('(pointer: coarse)').matches ?? false;
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    document.addEventListener('visibilitychange', this.onVisibility);
    window.addEventListener('touchstart', this.onTouchSeen, { passive: true, capture: true });
    window.addEventListener('mouseup', this.onMouseUp);
    this.mouseTarget?.addEventListener('mousedown', this.onMouseDown);
    this.mouseTarget?.addEventListener('contextmenu', this.onContextMenu);
    this.updateTouchVisibility();
  }

  /** 'auto' shows the touch overlay once a touch is seen or on coarse pointers. */
  setTouchMode(m: TouchMode): void {
    this.touchMode = m;
    this.updateTouchVisibility();
  }

  setLeftHanded(on: boolean): void {
    this.touch.setLeftHanded(on);
  }

  /** Ticks the action has been held (for tap vs hold). */
  holdTicks(a: ActionName): number {
    return this.edges.holdTicks(a);
  }

  private updateTouchVisibility(): void {
    this.touch.setVisible(this.touchMode === 'on' || (this.touchMode === 'auto' && this.touchSeen));
  }

  private onTouchSeen = (): void => {
    this.lastDevice = 'touch';
    if (!this.touchSeen) {
      this.touchSeen = true;
      this.updateTouchVisibility();
    }
  };

  private onKeyDown = (e: KeyboardEvent): void => {
    const a = this.bindings.keys[e.code];
    if (a || this.bindings.moveKeys[e.code]) e.preventDefault();
    if (e.repeat) return;
    this.keysDown.add(e.code);
    if (a) this.edges.down(a, `key:${e.code}`);
    this.lastDevice = 'keyboard';
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keysDown.delete(e.code);
    const a = this.bindings.keys[e.code];
    if (a) this.edges.up(a, `key:${e.code}`);
  };

  private onMouseDown = (e: MouseEvent): void => {
    const a = this.bindings.mouse[e.button];
    if (!a) return;
    this.edges.down(a, `mouse:${e.button}`);
    this.lastDevice = 'keyboard';
  };

  private onMouseUp = (e: MouseEvent): void => {
    const a = this.bindings.mouse[e.button];
    if (a) this.edges.up(a, `mouse:${e.button}`);
  };

  private onContextMenu = (e: Event): void => e.preventDefault();

  private onBlur = (): void => {
    this.keysDown.clear();
    this.edges.clear();
  };

  private onVisibility = (): void => {
    if (document.hidden) this.onBlur();
  };

  private pollPad(f: InputFrame): void {
    const pads = typeof navigator.getGamepads === 'function' ? navigator.getGamepads() : [];
    const now = emptyActions();
    let mx = 0;
    let mz = 0;
    for (const pad of pads) {
      if (!pad?.connected) continue;
      for (const [idx, a] of Object.entries(this.bindings.pad)) if (pad.buttons[Number(idx)]?.pressed) now[a] = true;
      const ax = pad.axes[0] ?? 0;
      const ay = pad.axes[1] ?? 0;
      if (Math.hypot(ax, ay) > this.padDeadzone) {
        mx += ax;
        mz += ay;
      }
      if (pad.buttons[12]?.pressed) mz -= 1;
      if (pad.buttons[13]?.pressed) mz += 1;
      if (pad.buttons[14]?.pressed) mx -= 1;
      if (pad.buttons[15]?.pressed) mx += 1;
    }
    let any = mx !== 0 || mz !== 0;
    for (const a of Object.keys(now) as ActionName[]) {
      if (now[a] && !this.padPrev[a]) this.edges.down(a, 'pad');
      if (!now[a] && this.padPrev[a]) this.edges.up(a, 'pad');
      any ||= now[a];
    }
    this.padPrev = now;
    this.padMoved = any;
    f.moveX += mx;
    f.moveZ += mz;
  }

  poll(): InputFrame {
    const move = { moveX: 0, moveZ: 0 } as InputFrame;
    this.pollPad(move);
    if (this.padMoved) this.lastDevice = 'gamepad';
    const f = this.edges.frame();
    f.moveX = move.moveX + this.touch.moveX;
    f.moveZ = move.moveZ + this.touch.moveZ;
    for (const code of this.keysDown) {
      const m = this.bindings.moveKeys[code];
      if (m) {
        f.moveX += m[0];
        f.moveZ += m[1];
      }
    }
    const len = Math.hypot(f.moveX, f.moveZ);
    if (len > 1) {
      f.moveX /= len;
      f.moveZ /= len;
    }
    return f;
  }

  dispose(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    document.removeEventListener('visibilitychange', this.onVisibility);
    window.removeEventListener('touchstart', this.onTouchSeen, { capture: true });
    window.removeEventListener('mouseup', this.onMouseUp);
    this.mouseTarget?.removeEventListener('mousedown', this.onMouseDown);
    this.mouseTarget?.removeEventListener('contextmenu', this.onContextMenu);
    this.touch.dispose();
  }
}
