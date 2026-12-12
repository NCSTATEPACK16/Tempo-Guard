import './style.css';
import { runRafLoop } from './engine/fixedLoop';
import { Game } from './game';
import { InputManager } from './input/manager';
import { GameRenderer } from './render/renderer';
import { Hud } from './ui/hud';
import { setupUpdateToast } from './ui/updateToast';

const canvas = document.getElementById('game') as HTMLCanvasElement;
const uiRoot = document.getElementById('ui') as HTMLElement;
const params = new URLSearchParams(location.search);
const seed = params.has('seed') ? Number(params.get('seed')) >>> 0 : undefined;

const input = new InputManager(canvas, uiRoot);
const view = new GameRenderer(canvas);
const hud = new Hud(uiRoot);
const game = new Game(input, view, hud, uiRoot, seed);

window.addEventListener('resize', () => view.resize());
game.boot({ skipToPlay: params.has('play'), skipTutorial: params.has('notut') });
runRafLoop(game.loop, (alpha, delta) => game.render(alpha, delta));

// Test/debug hook used by Playwright. Read-mostly; `debug` mutators exist only for e2e setup.
(window as unknown as { __tg: unknown }).__tg = {
  hero: () => ({ x: game.activeWorld.hero.x, z: game.activeWorld.hero.z, halfHearts: game.activeWorld.hero.halfHearts }),
  tick: () => game.activeWorld.tick,
  drawCalls: () => view.drawCalls,
  enemies: () => game.run.world.enemies.map((e) => ({ kind: e.kind, x: e.x, z: e.z })),
  slow: () => game.run.world.slowTicks,
  state: () => game.state,
  tutorialStep: () => game.tutorial?.step ?? null,
  run: () => game.run.snapshot(),
  debug: {
    killHero: () => {
      game.run.world.hero.halfHearts = 0;
    },
    step: (n: number) => game.debugStep(n),
    clearStage: () => {
      for (const e of game.run.world.enemies) game.run.world.damageEnemy(e, 9999, 0, 0);
    },
  },
};

if (import.meta.env.PROD) setupUpdateToast(() => !game.inRun);
