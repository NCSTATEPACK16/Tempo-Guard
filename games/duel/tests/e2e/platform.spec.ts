import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => window.__duel?.ready() === true);
});

test('keyboard maps to semantic actions and move', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'keyboard check runs on desktop');
  await page.keyboard.down('KeyJ');
  await page.waitForFunction(() => window.__duel?.lastInput().held.strike === true);
  await page.keyboard.up('KeyJ');
  await page.keyboard.down('KeyD');
  await page.waitForFunction(() => (window.__duel?.lastInput().moveX ?? 0) > 0.9);
  await page.keyboard.up('KeyD');
  expect(await page.evaluate(() => window.__duel?.touchVisible())).toBe(false);
});

test('audio unlocks on the first gesture', async ({ page }) => {
  expect(await page.evaluate(() => window.__duel?.audioState())).toBe('locked');
  await page.mouse.click(400, 200);
  await page.waitForFunction(() => window.__duel?.audioState() === 'running');
});

test('the PWA manifest and service worker are served', async ({ page, request }) => {
  const manifest = await request.get('/manifest.webmanifest');
  expect(manifest.ok()).toBe(true);
  expect((await manifest.json()).name).toBe('Clockwork Duel');
  expect((await request.get('/sw.js')).ok()).toBe(true);
  await expect(page.locator('link[rel="manifest"]')).toHaveCount(1);
});
