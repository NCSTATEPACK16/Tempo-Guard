import type * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const cache = new Map<string, Promise<THREE.Object3D>>();
let loader: GLTFLoader | null = null;

/** Load a GLB once per URL (local files only: games ship models in public/models). */
export function loadGLB(url: string): Promise<THREE.Object3D> {
  let p = cache.get(url);
  if (!p) {
    loader ??= new GLTFLoader();
    p = loader.loadAsync(url).then((g) => g.scene);
    cache.set(url, p);
  }
  return p;
}

/** Forget a cached GLB (call after disposing its baked rigs). */
export function forgetGLB(url: string): void {
  cache.delete(url);
}
