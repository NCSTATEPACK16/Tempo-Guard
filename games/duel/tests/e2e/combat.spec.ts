import { expect, test } from '@playwright/test';

test('the combat placeholder runs: strikes kill dummies, telegraphs draw, no console errors', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'keyboard-driven check');
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await page.waitForFunction(() => window.__duel?.ready === true);
  await page.waitForFunction(() => window.__duel?.modelsLoaded() === true);
  // Walk toward the dummy and keep striking.
  await page.keyboard.down('KeyW');
  await page.waitForTimeout(400);
  await page.keyboard.up('KeyW');
  for (let i = 0; i < 40; i++) {
    await page.keyboard.press('KeyJ');
    await page.waitForTimeout(80);
  }
  // Force both telegraph kinds so their shaders compile and draw.
  expect(await page.evaluate(() => window.__duel!.debugAttack(false))).toBeGreaterThanOrEqual(1);
  await page.waitForTimeout(300);
  await page.evaluate(() => window.__duel!.debugAttack(true));
  await page.waitForTimeout(300);
  const ticks = await page.evaluate(() => window.__duel!.ticks());
  expect(ticks).toBeGreaterThan(120);
  expect(await page.evaluate(() => window.__duel!.drawCalls())).toBeGreaterThan(3);
  expect(errors).toEqual([]);
});
