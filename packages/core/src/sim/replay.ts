import { FixedLoop } from './loop';
import type { InputFrame, InputScript } from './input';

export interface ReplayGame {
  world: { hash(): string };
  step(input: InputFrame): void;
}

export interface ReplayOptions<G extends ReplayGame> {
  /** Builds a fresh game. Must be deterministic. */
  make: () => G;
  /** Input as a pure function of the tick index. */
  script: InputScript;
  ticks: number;
  /** Simulated render rate; frame deltas are 1/renderHz. */
  renderHz: number;
}

/**
 * Run `ticks` fixed steps through a FixedLoop driven at `renderHz`, feeding `script(i)` on tick i.
 * The determinism check: the returned hash must not depend on `renderHz`.
 */
export function runReplay<G extends ReplayGame>(opts: ReplayOptions<G>): { hash: string; ticks: number; game: G } {
  const game = opts.make();
  let ticks = 0;
  const loop = new FixedLoop(() => {
    game.step(opts.script(ticks));
    ticks++;
  });
  while (ticks < opts.ticks) loop.advance(Math.min(1 / opts.renderHz, (opts.ticks - ticks) / 60));
  return { hash: game.world.hash(), ticks, game };
}
