import type { InputFrame } from '../sim/input';

export type { ActionName, InputFrame } from '../sim/input';

/** A device or combination of devices that yields one InputFrame per sim tick. */
export interface InputSource {
  /** Called once per sim tick; returns the frame and clears pressed-edges. */
  poll(): InputFrame;
  /** True when a touch device is the most recent source (drives touch HUD visibility). */
  readonly lastDevice: 'keyboard' | 'touch' | 'gamepad';
  dispose(): void;
}
