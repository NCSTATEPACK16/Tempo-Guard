import { expect, test } from '@playwright/test';

test.describe('Duel arena, HUD and bots', () => {
  test('HUD shows HP, posture, time and the Hour; no console errors over a few seconds of play', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto('/');
    await page.waitForFunction(() => window.__duel?.ready() === true);
    await expect(page.locator('.cd-hud .cd-bar.hp')).toBeVisible();
    await expect(page.locator('.cd-hud .cd-bar.posture')).toBeVisible();
    await expect(page.locator('.cd-hud .cd-bar.time')).toBeVisible();
    await expect(page.locator('.cd-hour')).toContainText('HOUR I');
    await page.waitForFunction(() => window.__duel!.foes().length > 0, null, { timeout: 15_000 });
    await page.evaluate(() => window.__duel!.cueHand());
    await page.waitForTimeout(2500);
    expect(await page.evaluate(() => window.__duel!.drawCalls())).toBeGreaterThan(10);
    expect(errors).toEqual([]);
  });

  test('HUD stays clear of the touch buttons and pause on a phone', async ({ page }, info) => {
    test.skip(info.project.name !== 'phone', 'phone layout');
    await page.goto('/');
    await page.waitForFunction(() => window.__duel?.ready() === true);
    await page.touchscreen.tap(300, 200);
    await page.waitForFunction(() => window.__duel!.touchVisible());
    const hud = (await page.locator('.cd-hud').boundingBox())!;
    for (const a of ['strike', 'guard', 'dash', 'time', 'pause']) {
      const b = (await page.locator(`.ac-touch [data-action="${a}"]`).boundingBox())!;
      const overlap = hud.x < b.x + b.width && b.x < hud.x + hud.width && hud.y < b.y + b.height && b.y < hud.y + hud.height;
      expect(overlap, a).toBe(false);
    }
  });

  test('bot: with no input the hero is eventually wound down (deterministic ?test stepping)', async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'bot runs once');
    await page.goto('/?test&seed=3');
    await page.waitForFunction(() => window.__duel?.ready() === true);
    let sec = 0;
    while (sec < 240) {
      await page.evaluate(() => window.__duel!.step(10));
      sec += 10;
      if ((await page.evaluate(() => window.__duel!.hero().state)) === 'dead') break;
    }
    const s = await page.evaluate(() => window.__duel!.stats());
    console.log(`idle bot: died after ${sec}s, waves cleared ${s.cleared}, hits taken ${s.hurt}`);
    expect(await page.evaluate(() => window.__duel!.hero().state)).toBe('dead');
  });

  test('bot: a scripted fighter that strikes and guards kills foes', async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'bot runs once');
    await page.goto('/?test&seed=3');
    await page.waitForFunction(() => window.__duel?.ready() === true);
    await page.evaluate(() => {
      // Expose a tiny scripted fighter: walk to the nearest foe, strike every 12 ticks, tap guard every 30.
      (window as unknown as { botScript: (t: number) => unknown }).botScript = (t: number) => {
        const d = window.__duel!;
        const h = d.hero();
        const foes = d.foes();
        const f = foes.sort((a, b) => Math.hypot(a.x - h.x, a.z - h.z) - Math.hypot(b.x - h.x, b.z - h.z))[0];
        const act = { strike: false, guard: false, dash: false, time: false, pause: false };
        const frame = { moveX: 0, moveZ: 0, held: { ...act }, pressed: { ...act }, released: { ...act } };
        if (f) {
          const dx = f.x - h.x;
          const dz = f.z - h.z;
          const dist = Math.hypot(dx, dz) || 1;
          if (dist > 1.8) {
            frame.moveX = dx / dist;
            frame.moveZ = dz / dist;
          }
          if (dist < 2.6 && t % 12 === 0) frame.pressed.strike = frame.held.strike = true;
          if (t % 30 === 15) frame.pressed.guard = frame.held.guard = true;
        }
        if (h.meter >= 100) frame.pressed.time = frame.held.time = true;
        return frame;
      };
    });
    let sec = 0;
    while (sec < 120) {
      await page.evaluate(() => window.__duel!.step(10, (window as unknown as { botScript: never }).botScript));
      sec += 10;
      if ((await page.evaluate(() => window.__duel!.hero().state)) === 'dead') break;
    }
    const s = await page.evaluate(() => window.__duel!.stats());
    const h = await page.evaluate(() => window.__duel!.hero());
    console.log(`scripted bot: ${sec}s, kills ${s.kills}, deflects ${s.deflects}, deathblows ${s.deathblows}, hp ${h.hp}/${h.maxHp}, state ${h.state}`);
    expect(s.kills).toBeGreaterThan(3);
  });
});
