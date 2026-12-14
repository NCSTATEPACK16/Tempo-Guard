import type { FixedLoop } from '../sim/loop';

/**
 * Drive a FixedLoop from requestAnimationFrame. `render(alpha, frameDelta)` runs every frame.
 * The clock restarts when the tab becomes visible, so a hidden tab does not dump a long delta.
 * Returns a stop function.
 */
export function runRafLoop(loop: FixedLoop, render: (alpha: number, frameDelta: number) => void): () => void {
  let last = performance.now();
  let handle = 0;
  const onVis = (): void => {
    if (!document.hidden) last = performance.now();
  };
  document.addEventListener('visibilitychange', onVis);
  const frame = (now: number): void => {
    const delta = Math.max(0, (now - last) / 1000);
    last = now;
    const { alpha } = loop.advance(delta);
    render(alpha, delta);
    handle = requestAnimationFrame(frame);
  };
  handle = requestAnimationFrame(frame);
  return () => {
    cancelAnimationFrame(handle);
    document.removeEventListener('visibilitychange', onVis);
  };
}
