/** Semantic actions the sim reads each tick (PRD §3.1). The sim never sees raw devices. */
export const ACTIONS = ['attack', 'dash', 'parry', 'bolt', 'chrono', 'pause'] as const;
export type ActionName = (typeof ACTIONS)[number];

export interface InputFrame {
  /** Movement vector, each axis in [-1, 1], magnitude <= 1. +x right, +y down-screen (toward camera). */
  moveX: number;
  moveY: number;
  /** Buttons currently down. */
  held: Record<ActionName, boolean>;
  /** Buttons that went down since the previous tick (edge). */
  pressed: Record<ActionName, boolean>;
}

export function emptyActions(): Record<ActionName, boolean> {
  return { attack: false, dash: false, parry: false, bolt: false, chrono: false, pause: false };
}

export function emptyInputFrame(): InputFrame {
  return { moveX: 0, moveY: 0, held: emptyActions(), pressed: emptyActions() };
}
