import { expect, test } from '@playwright/test';
import { tg, waitForBoot } from './helpers';

test('boots with no page errors and the sim ticks', async ({ page }) => {
  const errors: Error[] = [];
  page.on('pageerror', (e) => errors.push(e));
  await page.goto('/');
  await waitForBoot(page);
  expect(await tg(page, (h) => h.tick())).toBeGreaterThan(5);
  expect(errors).toEqual([]);
});

test('canvas fills the viewport with touch-action none', async ({ page }) => {
  await page.goto('/');
  const box = await page.locator('#game').boundingBox();
  const vp = page.viewportSize();
  expect(box?.width).toBe(vp?.width);
  expect(box?.height).toBe(vp?.height);
  expect(await page.locator('#game').evaluate((el) => getComputedStyle(el).touchAction)).toBe('none');
});

test('renders the arena within the draw-call budget', async ({ page }) => {
  await page.goto('/');
  await waitForBoot(page);
  const calls = await tg(page, (h) => h.drawCalls());
  expect(calls).toBeGreaterThan(0);
  expect(calls).toBeLessThanOrEqual(150);
});

test('shows the Error UI when the game bundle fails with HTTP 500', async ({ page }) => {
  await page.route('**/assets/*.js', (route) => route.fulfill({ status: 500, body: 'boom' }));
  await page.goto('/');
  await expect(page.locator('#boot-error')).toBeVisible();
});

test('feel spike spawns Imps that enter the arena', async ({ page }) => {
  await page.goto('/?seed=7');
  await waitForBoot(page);
  await page.waitForFunction(() => (window as unknown as { __tg: { enemies(): unknown[] } }).__tg.enemies().length >= 2);
  const kinds = await tg(page, (h) => h.enemies().map((e) => e.kind));
  expect(kinds).toContain('imp');
});
