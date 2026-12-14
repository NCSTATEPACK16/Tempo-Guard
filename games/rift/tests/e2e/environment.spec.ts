import { expect, test } from '@playwright/test';
import { trackErrors } from './helpers';

test('sector transitions blend and leak no GPU resources', async ({ page }) => {
  const errors = trackErrors(page);
  // A full swarm puts every foe type on screen first, so lazily uploaded buffers are in the baseline.
  await page.goto('/?dev&view=env&foes=400&test');
  await page.waitForFunction(() => window.__rift?.ready === true);
  await page.evaluate(() => window.__rift!.step(5));
  await page.waitForFunction(() => Object.values(window.__rift!.swarm().counts).every((n) => n > 0));
  await page.waitForTimeout(200);
  const before = await page.evaluate(() => window.__rift!.gpu());

  // A timed transition reaches the target look.
  await page.evaluate(() => window.__rift!.setSector(2, 0.5));
  await page.waitForFunction(() => window.__rift!.env().transition === 1);
  const env = await page.evaluate(() => window.__rift!.env());
  expect(env.sector).toBe(2);
  expect(env.look.collapse).toBe(1);

  // Cycle sectors many times, mid-transition too.
  for (let i = 0; i < 24; i++) {
    await page.evaluate((n) => window.__rift!.setSector(n % 3, 0.15), i);
    await page.waitForTimeout(60);
  }
  await page.waitForTimeout(400);
  const after = await page.evaluate(() => window.__rift!.gpu());
  expect(after.geometries).toBe(before.geometries);
  expect(after.textures).toBe(before.textures);
  expect(after.programs).toBe(before.programs);
  expect(errors).toEqual([]);
});

test('phone tier renders bloom at half resolution', async ({ page }) => {
  await page.goto('/?dev&view=env&tier=phone&test');
  await page.waitForFunction(() => window.__rift?.ready === true);
  const { bloom, w, h, dpr } = await page.evaluate(() => ({
    bloom: window.__rift!.bloomSize(),
    w: innerWidth,
    h: innerHeight,
    dpr: Math.min(devicePixelRatio, 1.5),
  }));
  expect(bloom.w).toBe(Math.round(w * dpr * 0.5));
  expect(bloom.h).toBe(Math.round(h * dpr * 0.5));
});
