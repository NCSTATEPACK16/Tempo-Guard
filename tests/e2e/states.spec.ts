import { expect, test } from '@playwright/test';
import { tg, waitForBoot } from './helpers';

test('first run opens the wordless tutorial with a hint, and pause can skip it', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'keyboard flow');
  await page.goto('/?seed=1');
  await expect.poll(() => tg(page, (h) => h.state())).toBe('firstRun');
  await expect(page.getByTestId('tutorial-hint')).toBeVisible();
  await expect(page.getByTestId('tutorial-hint')).toHaveAttribute('data-step', 'move');
  await page.keyboard.down('KeyD');
  await expect.poll(() => tg(page, (h) => h.tutorialStep())).toBe('slash');
  await page.keyboard.up('KeyD');
  await page.keyboard.press('Escape');
  await expect(page.locator('[data-screen="paused"]')).toBeVisible();
  await page.getByRole('button', { name: 'Skip tutorial' }).click();
  await expect.poll(() => tg(page, (h) => h.state())).toBe('playing');
});

test('Escape pauses and resumes; the sim stops while paused', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'keyboard flow');
  await page.goto('/?play');
  await waitForBoot(page);
  await page.keyboard.press('Escape');
  await expect(page.locator('[data-screen="paused"]')).toBeVisible();
  const t0 = await tg(page, (h) => h.tick());
  await page.waitForTimeout(300);
  expect(await tg(page, (h) => h.tick())).toBe(t0);
  await page.getByRole('button', { name: 'Resume' }).click();
  await expect.poll(() => tg(page, (h) => h.tick())).toBeGreaterThan(t0);
});

test('auto-pauses when the page is hidden', async ({ page }) => {
  await page.goto('/?play');
  await waitForBoot(page);
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect.poll(() => tg(page, (h) => h.state())).toBe('paused');
});

test('Settings can turn touch controls on from the title', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'desktop starts with touch hidden');
  await page.goto('/?notut');
  await page.getByRole('button', { name: 'Settings' }).click();
  await expect(page.locator('[data-screen="settings"]')).toBeVisible();
  await page.locator('select[data-set="touchOverride"]').selectOption('on');
  await expect(page.getByTestId('touch-controls')).toBeVisible();
  for (const el of await page.locator('[data-screen="settings"] input, [data-screen="settings"] select, [data-screen="settings"] button').all()) {
    const b = (await el.boundingBox())!;
    expect(b.height).toBeGreaterThanOrEqual(28);
  }
  await page.getByRole('button', { name: 'Back' }).click();
  await expect(page.locator('[data-screen="title"]')).toBeVisible();
});

test('AC-VIEW-2: HUD stays inside the 20px safe inset', async ({ page }) => {
  await page.goto('/?play');
  await waitForBoot(page);
  const vp = page.viewportSize()!;
  for (const sel of ['.hud', '.hud-right']) {
    const b = (await page.locator(sel).boundingBox())!;
    expect(b.x).toBeGreaterThanOrEqual(20);
    expect(b.y).toBeGreaterThanOrEqual(20);
    expect(b.x + b.width).toBeLessThanOrEqual(vp.width - 20);
  }
});
