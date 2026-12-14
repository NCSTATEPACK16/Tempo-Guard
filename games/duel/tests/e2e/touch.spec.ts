import { expect, test } from '@playwright/test';

test.describe('touch controls (phone)', () => {
  test.beforeEach(async ({ page }, info) => {
    test.skip(info.project.name !== 'phone', 'touch layout runs on the phone project');
    await page.goto('/');
    await page.waitForFunction(() => window.__duel?.ready() === true);
    await page.touchscreen.tap(200, 200);
    await page.waitForFunction(() => window.__duel?.touchVisible() === true);
  });

  test('four action buttons and pause sit inside the viewport and are at least 44 px', async ({ page }) => {
    const vp = page.viewportSize()!;
    for (const a of ['strike', 'guard', 'dash', 'time', 'pause']) {
      const box = await page.locator(`.ac-touch [data-action="${a}"]`).boundingBox();
      expect(box, a).not.toBeNull();
      expect(box!.width, a).toBeGreaterThanOrEqual(44);
      expect(box!.height, a).toBeGreaterThanOrEqual(44);
      expect(box!.x, a).toBeGreaterThanOrEqual(0);
      expect(box!.y, a).toBeGreaterThanOrEqual(0);
      expect(box!.x + box!.width, a).toBeLessThanOrEqual(vp.width);
      expect(box!.y + box!.height, a).toBeLessThanOrEqual(vp.height);
    }
  });

  test('action buttons do not overlap each other', async ({ page }) => {
    const boxes = [];
    for (const a of ['strike', 'guard', 'dash', 'time']) boxes.push((await page.locator(`.ac-touch [data-action="${a}"]`).boundingBox())!);
    for (let i = 0; i < boxes.length; i++)
      for (let j = i + 1; j < boxes.length; j++) {
        const a = boxes[i]!;
        const b = boxes[j]!;
        const overlap = a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
        // Circles inside square boxes: allow box corners to touch, but not centres within one radius.
        const d = Math.hypot(a.x + a.width / 2 - b.x - b.width / 2, a.y + a.height / 2 - b.y - b.height / 2);
        expect(!overlap || d >= (a.width + b.width) / 2 - 4, `${i} vs ${j}`).toBe(true);
      }
  });

  test('pressing Strike reaches the sim as a strike', async ({ page }) => {
    const box = (await page.locator('.ac-touch [data-action="strike"]').boundingBox())!;
    const cdp = await page.context().newCDPSession(page);
    const pt = { x: box.x + box.width / 2, y: box.y + box.height / 2, id: 1 };
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [pt] });
    await page.waitForFunction(() => window.__duel?.lastInput().held.strike === true);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await page.waitForFunction(() => window.__duel?.lastInput().held.strike === false);
  });

  test('dragging on the left half moves the stick', async ({ page }) => {
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 150, y: 250, id: 2 }] });
    for (let x = 160; x <= 240; x += 20) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: 250, id: 2 }] });
    await page.waitForFunction(() => (window.__duel?.lastInput().moveX ?? 0) > 0.8);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await page.waitForFunction(() => window.__duel?.lastInput().moveX === 0);
  });
});
