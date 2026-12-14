import { describe, expect, it } from 'vitest';
import { PerfMeter } from '../../src/render/perf';

describe('perf meter', () => {
  it('reports fps from frame intervals and CPU cost percentiles', () => {
    const m = new PerfMeter(100);
    for (let i = 0; i <= 100; i++) m.frame(i * (1000 / 60), i === 50 ? 10 : 2);
    const s = m.sample();
    expect(s.fps).toBeCloseTo(60, 3);
    expect(s.cpuMs).toBeGreaterThan(2);
    expect(s.cpuP95).toBe(2);
    expect(s.slowFrames).toBe(0);
  });

  it('counts frames slower than 50 fps', () => {
    const m = new PerfMeter();
    let t = 0;
    for (let i = 0; i < 10; i++) m.frame((t += i % 2 ? 16 : 33), 1);
    expect(m.sample().slowFrames).toBeCloseTo(4 / 9, 5);
  });
});
