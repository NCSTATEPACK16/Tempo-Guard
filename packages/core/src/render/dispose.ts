import * as THREE from 'three';

type Disposable = THREE.BufferGeometry | THREE.Material | THREE.Texture | THREE.WebGLRenderTarget;

function disposeMaterial(m: THREE.Material): void {
  for (const v of Object.values(m)) if (v instanceof THREE.Texture) v.dispose();
  m.dispose();
}

/** Dispose every geometry, material and material texture under `root`, and detach it. */
export function disposeObject(root: THREE.Object3D): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) mesh.geometry.dispose();
    const mat = mesh.material as THREE.Material | THREE.Material[] | undefined;
    if (mat) for (const m of Array.isArray(mat) ? mat : [mat]) disposeMaterial(m);
  });
  root.removeFromParent();
}

/**
 * Tracks GPU resources a scene creates so a level teardown frees them all.
 * `track` returns its argument for inline use: `const g = tracker.track(new BoxGeometry())`.
 */
export class DisposeTracker {
  private readonly items = new Set<Disposable>();
  private readonly objects = new Set<THREE.Object3D>();

  track<T extends Disposable>(r: T): T {
    this.items.add(r);
    return r;
  }

  /** Track an object tree; `disposeAll` disposes everything under it and removes it from its parent. */
  trackObject<T extends THREE.Object3D>(o: T): T {
    this.objects.add(o);
    return o;
  }

  /** Dispose one tracked tree now (e.g. a dead foe's view) and stop tracking it. */
  disposeObjectNow(o: THREE.Object3D): void {
    this.objects.delete(o);
    disposeObject(o);
  }

  get size(): number {
    return this.items.size + this.objects.size;
  }

  disposeAll(): void {
    for (const o of this.objects) disposeObject(o);
    for (const r of this.items) {
      if (r instanceof THREE.Material) disposeMaterial(r);
      else r.dispose();
    }
    this.objects.clear();
    this.items.clear();
  }
}
