import { expect, test } from '@playwright/test';

test('boots a WebGL canvas with no console errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(e.message));

  await page.goto('/');
  await expect(page.locator('canvas')).toBeVisible();
  await page.waitForFunction(() => window.__duel?.ready() === true);
  await page.waitForFunction(() => (window.__duel?.ticks() ?? 0) > 30);
  expect(errors).toEqual([]);
});
