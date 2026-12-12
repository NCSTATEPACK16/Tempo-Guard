import { ACTIONS, emptyActions, type ActionName, type InputFrame } from '../sim/input';

/** PRD §0 keyboard/mouse bindings. */
const KEY_ACTIONS: Record<string, ActionName> = {
  Space: 'attack', KeyJ: 'attack',
  ShiftLeft: 'dash', ShiftRight: 'dash', KeyK: 'dash',
  KeyC: 'parry', KeyF: 'parry',
  KeyE: 'bolt', KeyL: 'bolt',
  KeyQ: 'chrono', KeyR: 'chrono',
  KeyP: 'pause', Escape: 'pause',
};
const MOVE_KEYS: Record<string, [number, number]> = {
  KeyW: [0, -1], ArrowUp: [0, -1],
  KeyS: [0, 1], ArrowDown: [0, 1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0],
  KeyD: [1, 0], ArrowRight: [1, 0],
};
const MOUSE_ACTIONS: Record<number, ActionName> = { 0: 'attack', 2: 'dash' };

/** Keyboard + mouse source. Tracks held state and down-edges between polls. */
export class KeyboardMouse {
  private readonly down = new Set<string>();
  private readonly mouseHeld = emptyActions();
  private pressed = emptyActions();
  lastUsed = 0;

  constructor(private readonly target: Window = window, private readonly mouseTarget?: HTMLElement) {
    target.addEventListener('keydown', this.onKeyDown);
    target.addEventListener('keyup', this.onKeyUp);
    target.addEventListener('blur', this.onBlur);
    mouseTarget?.addEventListener('mousedown', this.onMouseDown);
    target.addEventListener('mouseup', this.onMouseUp);
    mouseTarget?.addEventListener('contextmenu', this.onContextMenu);
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    if (KEY_ACTIONS[e.code] || MOVE_KEYS[e.code]) e.preventDefault();
    if (e.repeat) return;
    this.down.add(e.code);
    const a = KEY_ACTIONS[e.code];
    if (a) this.pressed[a] = true;
    this.lastUsed = performance.now();
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.down.delete(e.code);
  };

  private onBlur = (): void => {
    this.down.clear();
    for (const a of ACTIONS) this.mouseHeld[a] = false;
  };

  private onMouseDown = (e: MouseEvent): void => {
    const a = MOUSE_ACTIONS[e.button];
    if (!a) return;
    this.mouseHeld[a] = true;
    this.pressed[a] = true;
    this.lastUsed = performance.now();
  };

  private onMouseUp = (e: MouseEvent): void => {
    const a = MOUSE_ACTIONS[e.button];
    if (a) this.mouseHeld[a] = false;
  };

  private onContextMenu = (e: Event): void => e.preventDefault();

  /** Writes this device's state into `frame` (OR-ing buttons, adding movement). */
  contribute(frame: InputFrame): void {
    for (const code of this.down) {
      const m = MOVE_KEYS[code];
      if (m) {
        frame.moveX += m[0];
        frame.moveY += m[1];
      }
      const a = KEY_ACTIONS[code];
      if (a) frame.held[a] = true;
    }
    for (const a of ACTIONS) {
      if (this.mouseHeld[a]) frame.held[a] = true;
      if (this.pressed[a]) frame.pressed[a] = true;
    }
    this.pressed = emptyActions();
  }

  dispose(): void {
    this.target.removeEventListener('keydown', this.onKeyDown);
    this.target.removeEventListener('keyup', this.onKeyUp);
    this.target.removeEventListener('blur', this.onBlur);
    this.mouseTarget?.removeEventListener('mousedown', this.onMouseDown);
    this.target.removeEventListener('mouseup', this.onMouseUp);
    this.mouseTarget?.removeEventListener('contextmenu', this.onContextMenu);
  }
}
