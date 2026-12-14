import { expect, test } from '@playwright/test';
import { trackErrors } from './helpers';

// Phone tier, 400 foes. Pool and draw-call budgets are hard checks everywhere.
// Frame rate depends on the GPU: headless CI renders with SwiftShader (software), so the 60 fps
// assertion runs only where a hardware GPU is available (RIFT_PERF_STRICT=1, e.g. a local run).
const STRICT = process.env.RIFT_PERF_STRICT === '1';

test('phone tier holds 400 foes within budget', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'phone-tier budget runs in the phone project');
  const errors = trackErrors(page);
  await page.goto('/?dev&view=swarm&tier=phone&foes=400&test');
  await page.waitForFunction(() => window.__rift?.ready === true);
  // Fill the swarm deterministically, then let a few frames draw it.
  await page.evaluate(() => window.__rift!.step(2));
  await page.waitForFunction(() => window.__rift!.swarm().drawn >= 396, undefined, { timeout: 15_000 });
  await page.evaluate(() => window.__rift!.resetPerf());
  await page.waitForTimeout(4000);

  const { perf, swarm, gpu } = await page.evaluate(() => ({ perf: window.__rift!.perf(), swarm: window.__rift!.swarm(), gpu: window.__rift!.gpu() }));
  info.annotations.push({ type: 'perf', description: JSON.stringify({ perf, swarm, calls: gpu.calls }) });
  console.log('[rift perf]', JSON.stringify({ perf, drawn: swarm.drawn, drawCalls: swarm.drawCalls, calls: gpu.calls }));

  expect(swarm.simFoes).toBeGreaterThanOrEqual(396);
  expect(swarm.drawn).toBe(swarm.simFoes);
  expect(swarm.overflow).toBe(0);
  // One InstancedMesh per foe type on phone: at most 9 swarm draws.
  expect(swarm.drawCalls).toBeLessThanOrEqual(9);
  expect(gpu.calls).toBeLessThanOrEqual(45);
  expect(perf.frames).toBeGreaterThan(10);
  if (STRICT) {
    expect(perf.fps).toBeGreaterThanOrEqual(58);
    expect(perf.slowFrames).toBeLessThan(0.05);
  }
  expect(errors).toEqual([]);
});
