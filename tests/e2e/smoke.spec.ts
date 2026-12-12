import { expect, test } from '@playwright/test';

test('boots with no page errors and the sim ticks', async ({ page }) => {
  const errors: Error[] = [];
  page.on('pageerror', (e) => errors.push(e));
  await page.goto('/');
  await expect(page.locator('[data-screen="title"]')).toBeVisible();
  await expect(page.getByTestId('tick')).not.toHaveText('tick 0');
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

test('WebGL2 is available headless', async ({ page }) => {
  await page.goto('/');
  const ok = await page.evaluate(() => !!document.createElement('canvas').getContext('webgl2'));
  expect(ok).toBe(true);
});

test('shows the Error UI when the game bundle fails with HTTP 500', async ({ page }) => {
  await page.route('**/assets/*.js', (route) => route.fulfill({ status: 500, body: 'boom' }));
  await page.goto('/');
  await expect(page.locator('#boot-error')).toBeVisible();
});
