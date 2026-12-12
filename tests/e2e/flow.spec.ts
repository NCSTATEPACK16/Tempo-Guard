import { expect, test } from '@playwright/test';
import { tg } from './helpers';

test('title → start → game over → retry', async ({ page }) => {
  const errors: Error[] = [];
  page.on('pageerror', (e) => errors.push(e));
  await page.goto('/?seed=3&notut');
  await expect(page.locator('[data-screen="title"]')).toBeVisible();
  await page.getByRole('button', { name: 'Start' }).click();
  await expect.poll(() => tg(page, (h) => h.state())).toBe('playing');
  await expect(page.getByTestId('stage')).toContainText('Stage 1');
  await tg(page, (h) => h.debug.killHero());
  await expect(page.locator('[data-screen="gameOver"]')).toBeVisible();
  await page.getByRole('button', { name: 'Retry' }).click();
  await expect.poll(() => tg(page, (h) => h.state())).toBe('playing');
  expect(await tg(page, (h) => h.run().heroHalfHearts)).toBe(12);
  expect(errors).toEqual([]);
});

test('clearing every wave reaches the end of the quest', async ({ page }) => {
  await page.goto('/?seed=3&play');
  await expect
    .poll(
      async () => {
        const s = await tg(page, (h) => h.state());
        if (s === 'stageClear') await page.getByRole('button', { name: 'Continue' }).click();
        else
          await tg(page, (h) => {
            h.debug.clearStage();
            h.debug.step(120);
          });
        return s;
      },
      { timeout: 25_000, intervals: [250] },
    )
    .toBe('win');
  await expect(page.locator('[data-screen="win"]')).toBeVisible();
});
