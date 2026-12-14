import { expect, test } from '@playwright/test';
import { trackErrors } from './helpers';

test('boots the attract view with a WebGL canvas and no errors', async ({ page }) => {
  const errors = trackErrors(page);
  await page.goto('/?test');
  await expect(page.locator('canvas')).toBeVisible();
  await page.waitForFunction(() => window.__rift?.ready === true);
  await page.waitForFunction(() => (window.__rift?.ticks() ?? 0) > 30);
  await expect(page.getByRole('heading', { name: 'Neon Rift' })).toBeVisible();
  expect(await page.evaluate(() => window.__rift!.view)).toBe('attract');
  expect(errors).toEqual([]);
});

test('dev views stay hidden without ?dev in production builds', async ({ page }) => {
  await page.goto('/?view=swarm&test');
  await page.waitForFunction(() => window.__rift?.ready === true);
  expect(await page.evaluate(() => window.__rift!.view)).toBe('attract');
});
