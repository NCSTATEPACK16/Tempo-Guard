import { expect, test } from '@playwright/test';
import { tg, waitForBoot } from './helpers';

test('keyboard D moves the hero right', async ({ page }) => {
  await page.goto('/?empty');
  await waitForBoot(page);
  const before = await tg(page, (h) => h.hero());
  await page.keyboard.down('KeyD');
  await page.waitForTimeout(400);
  await page.keyboard.up('KeyD');
  const after = await tg(page, (h) => h.hero());
  expect(after.x).toBeGreaterThan(before.x + 0.5);
});
