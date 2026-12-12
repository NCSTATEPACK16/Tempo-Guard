import './style.css';
import { runRafLoop } from './engine/fixedLoop';
import { ChiptuneAudio } from './audio/chiptune';
import { Game } from './game';
import { TUNING } from './sim/tuning';
import type { EnemyKind } from './sim/entities';
import { InputManager } from './input/manager';
import { GameRenderer } from './render/renderer';
import { createSaveStore } from './save/idb';
import { Hud } from './ui/hud';
import { setupUpdateToast } from './ui/updateToast';

const canvas = document.getElementById('game') as HTMLCanvasElement;
const uiRoot = document.getElementById('ui') as HTMLElement;
const params = new URLSearchParams(location.search);
const seed = params.has('seed') ? Number(params.get('seed')) >>> 0 : undefined;

const store = createSaveStore();
const save = await store.load().catch((err: unknown) => {
  console.warn('save load failed; starting fresh', err);
  return null;
});
const input = new InputManager(canvas, uiRoot);
const view = new GameRenderer(canvas);
const hud = new Hud(uiRoot);
const audio = typeof AudioContext !== 'undefined' ? new ChiptuneAudio() : undefined;
const game = new Game(input, view, hud, uiRoot, seed, save ?? undefined, store, audio);

window.addEventListener('resize', () => view.resize());
game.boot({ skipToPlay: params.has('play'), skipTutorial: params.has('notut') });
runRafLoop(game.loop, (alpha, delta) => game.render(alpha, delta));

// Test/debug hook used by Playwright. Read-mostly; `debug` mutators exist only for e2e setup.
(window as unknown as { __tg: unknown }).__tg = {
  hero: () => ({ x: game.activeWorld.hero.x, z: game.activeWorld.hero.z, halfHearts: game.activeWorld.hero.halfHearts }),
  tick: () => game.activeWorld.tick,
  drawCalls: () => view.drawCalls,
  memory: () => view.memory,
  audioState: () => audio?.ctx?.state ?? 'none',
  contextLost: () => view.contextLost,
  enemies: () => game.run.world.enemies.map((e) => ({ kind: e.kind, x: e.x, z: e.z })),
  slow: () => game.run.world.slowTicks,
  state: () => game.state,
  tutorialStep: () => game.tutorial?.step ?? null,
  run: () => game.run.snapshot(),
  save: () => JSON.parse(JSON.stringify(game.save)),
  debug: {
    killHero: () => {
      game.run.world.hero.halfHearts = 0;
    },
    step: (n: number) => game.debugStep(n),
    setGems: (n: number) => {
      game.run.world.runGems = n;
    },
    spawn: (kind: EnemyKind, x: number, z: number) => void game.run.world.spawnEnemy(kind, x, z),
    unlockEndless: () => {
      game.save.progress.endlessUnlocked = true;
      game.showTitle();
    },
    restart: () => game.startRun(game.run.mode),
    clearStage: () => {
      game.run.world.hero.halfHearts = game.run.world.hero.halfHearts > 0 ? TUNING.hero.halfHearts : 0;
      for (const e of game.run.world.enemies) game.run.world.damageEnemy(e, 9999, 0, 0);
    },
  },
};

if (import.meta.env.PROD) setupUpdateToast(() => !game.inRun);
