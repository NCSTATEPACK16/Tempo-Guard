import { FIXED_DT, MAX_FRAME_DELTA, MAX_SUBSTEPS } from './tuning';

export interface AdvanceResult {
  /** Fixed sim steps run this frame. */
  steps: number;
  /** Interpolation factor between previous and current sim state: accumulator / FIXED_DT, in [0, 1). */
  alpha: number;
}

const EPS = 1e-9;

/**
 * Fixed-timestep accumulator. Pure: the caller supplies frame deltas, so it runs in tests
 * without requestAnimationFrame. Use `runRafLoop` from `@arena/core/platform` in the browser.
 */
export class FixedLoop {
  private accumulator = 0;

  constructor(private readonly step: () => void) {}

  advance(frameDeltaSeconds: number): AdvanceResult {
    const dt = Number.isFinite(frameDeltaSeconds) ? Math.min(Math.max(frameDeltaSeconds, 0), MAX_FRAME_DELTA) : 0;
    this.accumulator += dt;
    let steps = 0;
    while (this.accumulator >= FIXED_DT - EPS && steps < MAX_SUBSTEPS) {
      this.step();
      this.accumulator -= FIXED_DT;
      steps++;
    }
    // Spiral-of-death guard: drop time we could not simulate this frame.
    if (this.accumulator >= FIXED_DT) this.accumulator %= FIXED_DT;
    if (this.accumulator < 0) this.accumulator = 0;
    return { steps, alpha: this.accumulator / FIXED_DT };
  }

  reset(): void {
    this.accumulator = 0;
  }
}
