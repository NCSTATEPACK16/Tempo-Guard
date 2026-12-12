import './style.css';
import { FixedLoop, runRafLoop } from './engine/fixedLoop';
import { InputManager } from './input/manager';
import { GameRenderer } from './render/renderer';
import { World } from './sim/world';
import { setupUpdateToast } from './ui/updateToast';

const canvas = document.getElementById('game') as HTMLCanvasElement;
const world = new World(Date.now() >>> 0);
const uiRoot = document.getElementById('ui') as HTMLElement;
const input = new InputManager(canvas, uiRoot);
const view = new GameRenderer(canvas);
const loop = new FixedLoop(() => world.step(input.poll()));

window.addEventListener('resize', () => view.resize());
runRafLoop(loop, (alpha, delta) => view.render(world, alpha, delta));

// Test/debug hook (read-only snapshot), used by Playwright.
(window as unknown as { __tg: unknown }).__tg = {
  hero: () => ({ x: world.hero.x, z: world.hero.z }),
  tick: () => world.tick,
  drawCalls: () => view.drawCalls,
};

if (import.meta.env.PROD) setupUpdateToast(() => true);
