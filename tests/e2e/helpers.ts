import type { Page } from '@playwright/test';

export interface TgHook {
  hero(): { x: number; z: number; halfHearts: number };
  enemies(): { kind: string; x: number; z: number }[];
  slow(): number;
  state(): string;
  tutorialStep(): string | null;
  run(): { stage: number; runGems: number; heroHalfHearts: number };
  debug: { killHero(): void; clearStage(): void; step(n: number): void };
  tick(): number;
  drawCalls(): number;
}

export function tg<T>(page: Page, fn: (h: TgHook) => T): Promise<T> {
  return page.evaluate(`(${fn.toString()})(window.__tg)`) as Promise<T>;
}

export async function waitForBoot(page: Page): Promise<void> {
  await page.waitForFunction(() => {
    const h = (window as unknown as { __tg?: { tick(): number } }).__tg;
    return !!h && h.tick() > 5;
  });
}
