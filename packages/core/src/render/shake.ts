import * as THREE from 'three';

/** Trauma-style camera shake. Apply after positioning the camera each frame. */
export class Shake {
  private amp = 0;
  private readonly off = new THREE.Vector3();
  /** Scales shake (reduced motion sets a small value). */
  intensity = 1;

  add(a: number): void {
    this.amp = Math.min(1.2, this.amp + a);
  }

  get amount(): number {
    return this.amp;
  }

  /** Offsets the camera; call after the camera has been placed for this frame. */
  apply(camera: THREE.Camera, dt: number): void {
    this.amp *= Math.exp(-9 * dt);
    const a = this.amp * this.intensity;
    this.off.set((Math.random() - 0.5) * a, (Math.random() - 0.5) * a * 0.6, (Math.random() - 0.5) * a);
    camera.position.add(this.off);
  }
}
