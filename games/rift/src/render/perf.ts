/**
 * Frame-rate and frame-cost meter. `fps` is from real frame intervals; `cpuMs` times our own frame work
 * (sim steps + instance upload + render submission), which is what we control on a slow phone.
 */
export interface PerfSample {
  fps: number;
  /** Mean CPU ms per frame over the window. */
  cpuMs: number;
  /** 95th-percentile CPU ms per frame. */
  cpuP95: number;
  /** Share of frame intervals longer than 20 ms (below 50 fps). */
  slowFrames: number;
  frames: number;
}

export class PerfMeter {
  private readonly intervals: number[] = [];
  private readonly costs: number[] = [];
  private last = -1;

  constructor(private readonly window = 180) {}

  /** Call once per rendered frame with the rAF timestamp and the measured work time. */
  frame(now: number, cpuMs: number): void {
    if (this.last >= 0) this.push(this.intervals, now - this.last);
    this.last = now;
    this.push(this.costs, cpuMs);
  }

  reset(): void {
    this.intervals.length = 0;
    this.costs.length = 0;
    this.last = -1;
  }

  private push(arr: number[], v: number): void {
    arr.push(v);
    if (arr.length > this.window) arr.shift();
  }

  sample(): PerfSample {
    const n = this.intervals.length;
    const mean = n ? this.intervals.reduce((a, b) => a + b, 0) / n : 0;
    const sorted = [...this.costs].sort((a, b) => a - b);
    const cpu = sorted.length ? sorted.reduce((a, b) => a + b, 0) / sorted.length : 0;
    return {
      fps: mean > 0 ? 1000 / mean : 0,
      cpuMs: cpu,
      cpuP95: sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))]! : 0,
      slowFrames: n ? this.intervals.filter((i) => i > 20).length / n : 0,
      frames: n,
    };
  }
}
