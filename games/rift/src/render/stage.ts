/** Renderer, scene, camera and resize handling for Neon Rift. */
import * as THREE from 'three';
import { pickTier, type RenderTier } from '../data/tiers';

export interface Stage {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  tier: RenderTier;
  /** Current canvas size in CSS pixels. */
  size: { w: number; h: number };
  onResize(fn: (w: number, h: number) => void): void;
  dispose(): void;
}

export function detectTier(search: string): RenderTier {
  const coarse = matchMedia('(pointer: coarse)').matches;
  const shortSide = Math.min(screen.width, screen.height);
  return pickTier({ coarse, shortSide, override: new URLSearchParams(search).get('tier') });
}

export function createStage(tier: RenderTier): Stage {
  const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, tier.maxPixelRatio));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.setClearColor(0x05010f);
  document.body.appendChild(renderer.domElement);
  document.body.dataset.tier = tier.id;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 400);
  const listeners: ((w: number, h: number) => void)[] = [];
  const size = { w: 1, h: 1 };

  const resize = (): void => {
    size.w = window.innerWidth;
    size.h = window.innerHeight;
    renderer.setSize(size.w, size.h, false);
    camera.aspect = size.w / size.h;
    camera.updateProjectionMatrix();
    for (const l of listeners) l(size.w, size.h);
  };
  window.addEventListener('resize', resize);
  resize();

  return {
    renderer,
    scene,
    camera,
    tier,
    size,
    onResize(fn) {
      listeners.push(fn);
      fn(size.w, size.h);
    },
    dispose() {
      window.removeEventListener('resize', resize);
      renderer.setAnimationLoop(null);
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}

/** Gameplay camera: a steep chase view. Vista: low and wide, showing the horizon sun (title, intro, sector gates). */
export type CameraMode = 'play' | 'vista';

export function placeCamera(camera: THREE.PerspectiveCamera, mode: CameraMode, x: number, z: number, aspect: number, phone: boolean): void {
  if (mode === 'vista') {
    camera.position.set(x, 3.2, z + 13);
    camera.lookAt(x, 2.4, z - 20);
    return;
  }
  const dist = aspect < 1.3 ? 20 : phone ? 15.5 : 17;
  camera.position.set(x, dist * 0.92, z + dist * 0.55);
  camera.lookAt(x, 0, z - 0.5);
}
