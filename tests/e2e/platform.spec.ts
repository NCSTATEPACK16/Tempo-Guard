import { expect, test } from '@playwright/test';
import { tg, waitForBoot } from './helpers';

test('AC-GL-1: WebGL context loss is caught and recovers cleanly', async ({ page }) => {
  const errors: Error[] = [];
  page.on('pageerror', (e) => errors.push(e));
  await page.goto('/?play&seed=2');
  await waitForBoot(page);
  await page.evaluate(() => {
    const gl = (document.getElementById('game') as HTMLCanvasElement).getContext('webgl2');
    const ext = gl?.getExtension('WEBGL_lose_context');
    (window as unknown as { __lose: unknown }).__lose = ext;
    ext?.loseContext();
  });
  await expect.poll(() => tg(page, (h) => h.contextLost())).toBe(true);
  await expect(page.locator('#ui [data-screen="error"]')).toBeVisible();
  await page.evaluate(() => (window as unknown as { __lose: { restoreContext(): void } }).__lose.restoreContext());
  await expect.poll(() => tg(page, (h) => h.contextLost())).toBe(false);
  await expect(page.locator('[data-screen="paused"]')).toBeVisible();
  await page.getByRole('button', { name: 'Resume' }).click();
  await expect.poll(() => tg(page, (h) => h.drawCalls())).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});

test('audio unlocks on the first user gesture', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'one viewport is enough');
  await page.goto('/?notut');
  expect(await tg(page, (h) => h.audioState())).toBe('none');
  await page.getByRole('button', { name: 'Start' }).click();
  await expect.poll(() => tg(page, (h) => h.audioState())).toBe('running');
});
