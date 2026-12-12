import { expect, test } from '@playwright/test';
import { tg } from './helpers';

test('Gem Shrine: buy a card, continue, and the card survives a reload (AC-CONTINUE-1)', async ({ page }) => {
  const errors: Error[] = [];
  page.on('pageerror', (e) => errors.push(e));
  await page.goto('/?seed=11&notut&play');
  await expect
    .poll(
      async () => {
        const s = await tg(page, (h) => h.state());
        if (s === 'playing')
          await tg(page, (h) => {
            h.debug.setGems(60);
            h.debug.clearStage();
            h.debug.step(240);
          });
        return s;
      },
      { timeout: 50_000, intervals: [200] },
    )
    .toBe('shrine');
  const shrine = page.locator('[data-screen="shrine"]');
  await expect(shrine.locator('[data-card]')).toHaveCount(3);
  const card = shrine.locator('[data-card]:not([disabled])').first();
  const id = await card.getAttribute('data-card');
  await card.click();
  await expect(page.getByTestId('shrine-gems')).not.toHaveText('60');
  await expect(page.locator(`[data-card="${id}"]`)).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Continue' })).toBeInViewport();
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect.poll(() => tg(page, (h) => h.state())).toBe('playing');
  const checkpoint = await tg(page, (h) => h.run());
  expect(checkpoint.stage).toBe(2);
  expect(checkpoint.draftedCards).toEqual([id]);

  await page.goto('/?seed=11&notut');
  await page.getByRole('button', { name: /Continue · Stage 2/ }).click();
  await expect.poll(() => tg(page, (h) => h.state())).toBe('playing');
  expect(await tg(page, (h) => h.run())).toEqual(checkpoint);
  expect(errors).toEqual([]);
});
