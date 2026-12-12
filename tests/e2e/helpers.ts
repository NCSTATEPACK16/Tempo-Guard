import type { Page } from '@playwright/test';

export interface TgHook {
  hero(): { x: number; z: number; halfHearts: number };
  enemies(): { kind: string; x: number; z: number }[];
  slow(): number;
  state(): string;
  tutorialStep(): string | null;
  run(): { stage: number; runGems: number; heroHalfHearts: number; draftedCards: string[] };
  save(): { currentRun: { mode: string; stage: number; heroHalfHearts: number; runGems: number; chronoGauge: number } | null; progress: { lifetimeGems: number; bestEndlessWave: number; homeScreenTipDismissed: boolean } };
  debug: { killHero(): void; clearStage(): void; step(n: number): void; spawn(kind: string, x: number, z: number): void; unlockEndless(): void; restart(): void; setGems(n: number): void };
  tick(): number;
  drawCalls(): number;
  memory(): { geometries: number; textures: number; calls: number; objects: number };
  audioState(): string;
  contextLost(): boolean;
}

export async function tg<T>(page: Page, fn: (h: TgHook) => T): Promise<T> {
  // main.ts attaches the hook after the async save load.
  await page.waitForFunction(() => !!(window as unknown as { __tg?: unknown }).__tg);
  return page.evaluate(`(${fn.toString()})(window.__tg)`) as Promise<T>;
}

export async function waitForBoot(page: Page): Promise<void> {
  await page.waitForFunction(() => {
    const h = (window as unknown as { __tg?: { tick(): number } }).__tg;
    return !!h && h.tick() > 5;
  });
}
