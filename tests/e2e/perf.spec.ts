import { expect, test } from '@playwright/test';
import { tg } from './helpers';

test('AC-MEM-1: GPU geometries and textures stay flat across 20 level reloads', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'one viewport is enough');
  test.setTimeout(120_000);
  await page.goto('/?seed=8&play');
  const load = async () => {
    await tg(page, (h) => {
      h.debug.spawn('imp', -4, -3);
      h.debug.spawn('beetle', 4, -2);
      h.debug.spawn('mage', 0, -6);
      h.debug.spawn('boss', 3, 4);
    });
    await page.keyboard.press('KeyJ');
    await page.waitForTimeout(250);
    await tg(page, (h) => {
      h.debug.clearStage();
      h.debug.restart();
    });
    await page.waitForTimeout(250);
    return tg(page, (h) => h.memory());
  };
  await load();
  const base = await load();
  for (let i = 0; i < 18; i++) await load();
  const end = await load();
  expect(end.textures).toBe(base.textures);
  expect(end.geometries).toBeLessThanOrEqual(base.geometries);
});

test('a full Endless-size wave stays within 150 draw calls', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'one viewport is enough');
  await page.goto('/?seed=8&play');
  await tg(page, (h) => {
    const kinds = ['slime', 'imp', 'mage', 'beetle'];
    for (let i = 0; i < 14; i++) h.debug.spawn(kinds[i % 4]!, -9 + (i % 7) * 3, i < 7 ? -6 : 6);
  });
  let max = 0;
  for (let i = 0; i < 15; i++) {
    await page.keyboard.press('KeyJ');
    await page.waitForTimeout(80);
    max = Math.max(max, (await tg(page, (h) => h.memory())).calls);
  }
  expect(max).toBeGreaterThan(0);
  expect(max).toBeLessThanOrEqual(150);
});
