/**
 * Semantic actions the sim reads each tick. The sim never sees raw devices;
 * `@arena/core/platform` maps touch, keyboard and gamepad onto these.
 * `move` is the analog vector (moveX, moveZ); the rest are buttons.
 */
export const ACTIONS = ['strike', 'guard', 'dash', 'time', 'pause'] as const;
export type ActionName = (typeof ACTIONS)[number];

export interface InputFrame {
  /** Move vector on the ground plane, each axis in [-1, 1], magnitude <= 1. +x right, +z toward the camera. */
  moveX: number;
  moveZ: number;
  /** Buttons currently down. */
  held: Record<ActionName, boolean>;
  /** Buttons that went down since the previous tick (edge). */
  pressed: Record<ActionName, boolean>;
  /** Buttons that went up since the previous tick (edge). */
  released: Record<ActionName, boolean>;
}

export function emptyActions(): Record<ActionName, boolean> {
  return { strike: false, guard: false, dash: false, time: false, pause: false };
}

export function emptyInput(): InputFrame {
  return { moveX: 0, moveZ: 0, held: emptyActions(), pressed: emptyActions(), released: emptyActions() };
}

/** A deterministic input source: a pure function of the sim tick (bots, replays, tests). */
export type InputScript = (tick: number) => InputFrame;
