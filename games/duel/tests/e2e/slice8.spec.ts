import { expect, test } from '@playwright/test';

test.describe('Hours, the Pendulum Warden, win/lose/retry', () => {
  test.beforeEach(({ page }, info) => {
    void page;
    test.skip(info.project.name !== 'desktop', 'flow checks run on desktop');
  });

  test('Hour 4 brings the Pendulum Warden with a boss bar', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });
    await page.goto('/?test&seed=4');
    await page.waitForFunction(() => window.__duel?.ready() === true);
    await page.evaluate(() => window.__duel!.restart(4, 4));
    await page.evaluate(() => window.__duel!.step(2.5));
    await expect(page.locator('[data-testid="boss-bar"]')).toBeVisible();
    await expect(page.locator('[data-testid="boss-bar"]')).toContainText('Pendulum Warden');
    expect(await page.evaluate(() => window.__duel!.foes().some((f) => f.type === 'warden'))).toBe(true);
    expect(errors).toEqual([]);
  });

  test('dying shows the Wound Down card, and Retry starts a new climb at Hour I', async ({ page }) => {
    await page.goto('/?test&seed=4');
    await page.waitForFunction(() => window.__duel?.ready() === true);
    for (let i = 0; i < 30; i++) {
      await page.evaluate(() => window.__duel!.step(10));
      if ((await page.evaluate(() => window.__duel!.stats().mode)) === 'lost') break;
    }
    expect(await page.evaluate(() => window.__duel!.stats().mode)).toBe('lost');
    const card = page.locator('.cd-card');
    await expect(card).toBeVisible({ timeout: 5000 });
    await expect(card).toContainText('WOUND DOWN');
    await card.getByRole('button', { name: 'Retry' }).click();
    await expect(card).toHaveCount(0);
    const s = await page.evaluate(() => window.__duel!.stats());
    expect(s.mode).toBe('fight');
    expect(s.hour).toBe(1);
  });
});
