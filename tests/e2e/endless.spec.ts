import { expect, test } from '@playwright/test';
import { tg } from './helpers';

test('Endless: unlocked mode runs growing waves, checkpoints between them, records best wave', async ({ page }) => {
  const errors: Error[] = [];
  page.on('pageerror', (e) => errors.push(e));
  await page.goto('/?seed=4&notut');
  await expect(page.getByRole('button', { name: /^Endless/ })).toHaveCount(0);
  await tg(page, (h) => h.debug.unlockEndless());
  await page.getByRole('button', { name: /^Endless/ }).click();
  await expect(page.getByTestId('stage')).toHaveText('Endless · Wave 1');
  await expect
    .poll(
      async () => {
        await tg(page, (h) => {
          h.debug.clearStage();
          h.debug.step(200);
        });
        return (await tg(page, (h) => h.save().currentRun))?.stage ?? 0;
      },
      { timeout: 40_000, intervals: [200] },
    )
    .toBeGreaterThanOrEqual(2);
  const cp = await tg(page, (h) => h.save().currentRun);
  expect(cp?.mode).toBe('endless');
  await tg(page, (h) => h.debug.killHero());
  await expect(page.locator('[data-screen="gameOver"] h2')).toHaveText(/^Wave \d+$/);
  expect((await tg(page, (h) => h.save())).progress.bestEndlessWave).toBeGreaterThanOrEqual(2);
  expect(errors).toEqual([]);
});

test('Home Screen tip appears from the 2nd session and stays dismissed', async ({ page }, info) => {
  test.skip(info.project.name !== 'mobile', 'touch device only');
  await page.goto('/?notut&hstip');
  await expect(page.locator('[data-screen="title"]')).toBeVisible();
  await expect(page.getByTestId('hs-tip')).toHaveCount(0);
  await page.reload();
  await expect(page.getByTestId('hs-tip')).toBeVisible();
  await page.getByRole('button', { name: 'Dismiss tip' }).click();
  await expect(page.getByTestId('hs-tip')).toHaveCount(0);
  await expect.poll(async () => (await tg(page, (h) => h.save())).progress.homeScreenTipDismissed).toBe(true);
  await page.waitForTimeout(300);
  await page.reload();
  await expect(page.locator('[data-screen="title"]')).toBeVisible();
  await expect(page.getByTestId('hs-tip')).toHaveCount(0);
});
