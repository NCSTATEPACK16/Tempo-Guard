import type { ActionName } from '../../sim/input';

/** Device bindings. Games may override any part. */
export interface Bindings {
  /** KeyboardEvent.code → action. */
  keys: Record<string, ActionName>;
  /** KeyboardEvent.code → move direction [x, z] (+z toward the camera). */
  moveKeys: Record<string, [number, number]>;
  /** MouseEvent.button → action. */
  mouse: Record<number, ActionName>;
  /** Standard-mapping gamepad button index → action. */
  pad: Record<number, ActionName>;
}

export const DEFAULT_BINDINGS: Bindings = {
  keys: {
    KeyJ: 'strike', Space: 'strike',
    KeyK: 'guard', KeyF: 'guard',
    KeyL: 'dash', ShiftLeft: 'dash', ShiftRight: 'dash',
    KeyI: 'time', KeyQ: 'time',
    Escape: 'pause', KeyP: 'pause',
  },
  moveKeys: {
    KeyW: [0, -1], ArrowUp: [0, -1],
    KeyS: [0, 1], ArrowDown: [0, 1],
    KeyA: [-1, 0], ArrowLeft: [-1, 0],
    KeyD: [1, 0], ArrowRight: [1, 0],
  },
  mouse: { 0: 'strike', 2: 'guard' },
  // X strike, RB strike, LB guard, B guard, A dash, Y time, Start pause.
  pad: { 2: 'strike', 5: 'strike', 4: 'guard', 1: 'guard', 0: 'dash', 3: 'time', 9: 'pause' },
};
