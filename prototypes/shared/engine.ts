import * as THREE from 'three';
import './proto.css';

export const DT = 1 / 60;
/** `?test` disables auto-pause on hidden pages (automation / screenshots). */
export const TEST = new URLSearchParams(location.search).has('test');

export interface Game {
  tick(dt: number): void;
  render(frameDt: number): void;
  resize?(w: number, h: number): void;
  paused?: boolean;
}

export interface Stage {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  ui: HTMLDivElement;
  /** Coarse device tier from screen size: phones get fewer particles / enemies. */
  tier: 'phone' | 'tablet' | 'desktop';
}

export function createStage(opts: { fov?: number; clear?: number; antialias?: boolean; toneMapping?: THREE.ToneMapping } = {}): Stage {
  const renderer = new THREE.WebGLRenderer({ antialias: opts.antialias ?? true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(innerWidth, innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = opts.toneMapping ?? THREE.ACESFilmicToneMapping;
  renderer.setClearColor(opts.clear ?? 0x000000);
  renderer.domElement.className = 'px-canvas';
  document.body.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(opts.fov ?? 45, innerWidth / innerHeight, 0.1, 300);
  const ui = document.createElement('div');
  ui.className = 'px-ui';
  document.body.appendChild(ui);
  const short = Math.min(screen.width, screen.height);
  const coarse = matchMedia('(pointer: coarse)').matches;
  const tier = coarse ? (short < 600 ? 'phone' : 'tablet') : 'desktop';
  document.body.dataset.tier = tier;
  return { renderer, scene, camera, ui, tier };
}

/** Fixed-step loop with spiral-of-death clamp; pauses when the page is hidden. */
export function runLoop(stage: Stage, game: Game): void {
  let acc = 0;
  let last = performance.now();
  const onResize = (): void => {
    stage.renderer.setSize(innerWidth, innerHeight);
    stage.camera.aspect = innerWidth / innerHeight;
    stage.camera.updateProjectionMatrix();
    game.resize?.(innerWidth, innerHeight);
  };
  addEventListener('resize', onResize);
  onResize();
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && !TEST) game.paused = true;
    last = performance.now();
  });
  const frame = (now: number): void => {
    const dt = Math.min(0.25, (now - last) / 1000);
    last = now;
    if (!game.paused) {
      acc += dt;
      let n = 0;
      while (acc >= DT && n < 5) {
        game.tick(DT);
        acc -= DT;
        n++;
      }
      if (n === 5) acc = 0;
    }
    game.render(dt);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

export const rand = (a: number, b: number): number => a + Math.random() * (b - a);
export const randi = (a: number, b: number): number => Math.floor(rand(a, b + 1));
export const pick = <T>(arr: readonly T[]): T => arr[Math.floor(Math.random() * arr.length)] as T;
export const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const damp = (a: number, b: number, k: number, dt: number): number => lerp(a, b, 1 - Math.exp(-k * dt));
export function angleLerp(a: number, b: number, t: number): number {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}
export function shuffle<T>(arr: T[]): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j] as T, arr[i] as T];
  }
  return arr;
}
