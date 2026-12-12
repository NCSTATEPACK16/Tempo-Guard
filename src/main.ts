import './style.css';
import { FixedLoop, runRafLoop } from './engine/fixedLoop';
import { InputManager } from './input/manager';
import { GameRenderer } from './render/renderer';
import { SpikeDirector } from './sim/spike';
import { World } from './sim/world';
import { Hud } from './ui/hud';
import { setupUpdateToast } from './ui/updateToast';

const canvas = document.getElementById('game') as HTMLCanvasElement;
const uiRoot = document.getElementById('ui') as HTMLElement;
const seed = Number(new URLSearchParams(location.search).get('seed')) || Date.now() >>> 0;
const world = new World(seed);
const director = new SpikeDirector();
const input = new InputManager(canvas, uiRoot);
const view = new GameRenderer(canvas);
const hud = new Hud(uiRoot);
const noEnemies = new URLSearchParams(location.search).has('empty');
const loop = new FixedLoop(() => {
  if (!noEnemies) director.step(world);
  world.step(input.poll());
});

window.addEventListener('resize', () => view.resize());
runRafLoop(loop, (alpha, delta) => {
  view.render(world, alpha, delta);
  hud.update(world);
});

// Test/debug hook (read-only snapshot), used by Playwright.
(window as unknown as { __tg: unknown }).__tg = {
  hero: () => ({ x: world.hero.x, z: world.hero.z, halfHearts: world.hero.halfHearts }),
  tick: () => world.tick,
  drawCalls: () => view.drawCalls,
  enemies: () => world.enemies.map((e) => ({ kind: e.kind, x: e.x, z: e.z })),
  slow: () => world.slowTicks,
};

if (import.meta.env.PROD) setupUpdateToast(() => true);
