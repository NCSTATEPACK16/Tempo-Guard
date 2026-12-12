import { expect, test, type Page } from '@playwright/test';
import { tg } from './helpers';

async function idbSave(page: Page): Promise<unknown> {
  return page.evaluate(
    () =>
      new Promise((resolve, reject) => {
        const open = indexedDB.open('tempo-guard', 1);
        open.onsuccess = () => {
          const r = open.result.transaction('saves').objectStore('saves').get('main');
          r.onsuccess = () => resolve(r.result ?? null);
          r.onerror = () => reject(r.error);
        };
        open.onerror = () => reject(open.error);
      }),
  );
}

test('AC-SAVE-1: run checkpoint is written to IndexedDB', async ({ page }) => {
  await page.goto('/?seed=5&notut');
  await page.getByRole('button', { name: 'Start' }).click();
  await expect.poll(async () => ((await idbSave(page)) as { currentRun: { stage: number } | null } | null)?.currentRun?.stage).toBe(1);
});

test('AC-CONTINUE-1: reload and Continue restores the checkpoint exactly', async ({ page }) => {
  await page.goto('/?seed=5&notut');
  await page.getByRole('button', { name: 'Start' }).click();
  await expect.poll(() => tg(page, (h) => h.state())).toBe('playing');
  const checkpoint = await tg(page, (h) => h.save().currentRun);
  expect(checkpoint).not.toBeNull();
  // Play a little (mid-stage state is not saved), then hide the page so the save is flushed.
  await page.keyboard.down('KeyD');
  await page.waitForTimeout(300);
  await page.keyboard.up('KeyD');
  await page.reload();
  const cont = page.getByRole('button', { name: /Continue · Stage 1/ });
  await expect(cont).toBeVisible();
  await cont.click();
  await expect.poll(() => tg(page, (h) => h.state())).toBe('playing');
  const restored = await tg(page, (h) => h.run());
  expect(restored).toEqual(checkpoint);
});

test('AC-SAVE-4: tampered or truncated codes are rejected and the save is untouched', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'one viewport is enough');
  await page.goto('/?seed=5&notut');
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('button', { name: 'Export save' }).click();
  const code = await page.getByTestId('save-code').inputValue();
  expect(code).toMatch(/^TG1\./);
  await page.evaluate(() => new Promise((r) => setTimeout(r, 200)));
  const before = JSON.stringify(await idbSave(page));
  const [p, b64, crc] = code.split('.');
  const tampered = `${p}.${b64!.slice(0, -8)}AAAAAAAA.${crc}`;
  for (const bad of [tampered, code.slice(0, 40), 'not a code']) {
    await page.getByTestId('save-code').fill(bad);
    await page.getByRole('button', { name: 'Apply code' }).click();
    await expect(page.getByTestId('save-msg')).toHaveText('Invalid save code');
  }
  expect(JSON.stringify(await idbSave(page))).toBe(before);
  // A valid code is accepted.
  await page.getByTestId('save-code').fill(code);
  await page.getByRole('button', { name: 'Apply code' }).click();
  await expect(page.getByTestId('save-msg')).toHaveText('Save imported');
});

test('AC-GEM-1: game over banks 25% of run gems and clears the run', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'one viewport is enough');
  await page.goto('/?seed=5&notut&play');
  await expect.poll(() => tg(page, (h) => h.state())).toBe('playing');
  await tg(page, (h) => h.debug.setGems(43));
  await tg(page, (h) => h.debug.killHero());
  await expect(page.locator('[data-screen="gameOver"]')).toBeVisible();
  const s = await tg(page, (h) => h.save());
  expect(s.progress.lifetimeGems).toBe(10);
  expect(s.currentRun).toBeNull();
});
