import { expect, test } from '@playwright/test';
import { tg, waitForBoot } from './helpers';

test.describe('touch controls', () => {
  test('are visible on the mobile project, with ≥44px targets inside the viewport', async ({ page }, info) => {
    test.skip(info.project.name !== 'mobile', 'mobile only');
    await page.goto('/?empty');
    await waitForBoot(page);
    const controls = page.getByTestId('touch-controls');
    await expect(controls).toBeVisible();
    const vp = page.viewportSize()!;
    for (const el of await page.locator('.touch-btn, .touch-pause').all()) {
      const b = (await el.boundingBox())!;
      expect(b.width).toBeGreaterThanOrEqual(44);
      expect(b.height).toBeGreaterThanOrEqual(44);
      expect(b.x).toBeGreaterThanOrEqual(0);
      expect(b.y).toBeGreaterThanOrEqual(0);
      expect(b.x + b.width).toBeLessThanOrEqual(vp.width);
      expect(b.y + b.height).toBeLessThanOrEqual(vp.height);
    }
  });

  test('dragging the left stick moves the hero', async ({ page }, info) => {
    test.skip(info.project.name !== 'mobile', 'mobile only');
    await page.goto('/?empty');
    await waitForBoot(page);
    const before = await tg(page, (h) => h.hero());
    const zone = page.locator('.touch-stick-zone');
    await zone.dispatchEvent('pointerdown', { pointerId: 7, clientX: 150, clientY: 250, isPrimary: true });
    await page.evaluate(() =>
      window.dispatchEvent(new PointerEvent('pointermove', { pointerId: 7, clientX: 230, clientY: 250 })),
    );
    await page.waitForTimeout(400);
    await page.evaluate(() => window.dispatchEvent(new PointerEvent('pointerup', { pointerId: 7 })));
    const after = await tg(page, (h) => h.hero());
    expect(after.x).toBeGreaterThan(before.x + 0.5);
  });

  test('are hidden on desktop', async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'desktop only');
    await page.goto('/?empty');
    await waitForBoot(page);
    await expect(page.getByTestId('touch-controls')).toBeHidden();
  });
});
