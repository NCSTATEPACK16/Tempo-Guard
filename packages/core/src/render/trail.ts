import * as THREE from 'three';

/** A fading ribbon between two moving points (sword base and tip). One draw. */
export class Trail {
  readonly mesh: THREE.Mesh;
  private readonly pts: { a: THREE.Vector3; b: THREE.Vector3; t: number }[] = [];
  private readonly geo = new THREE.BufferGeometry();
  private readonly pos: Float32Array;
  private readonly col: Float32Array;
  private readonly color: THREE.Color;

  constructor(
    parent: THREE.Object3D,
    color: number,
    private readonly segs = 14,
    private readonly life = 0.16,
  ) {
    this.pos = new Float32Array(segs * 2 * 3);
    this.col = new Float32Array(segs * 2 * 3);
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute('color', new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage));
    const idx: number[] = [];
    for (let i = 0; i < segs - 1; i++) {
      const a = i * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    this.geo.setIndex(idx);
    this.color = new THREE.Color(color);
    this.mesh = new THREE.Mesh(
      this.geo,
      new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 9;
    this.mesh.visible = false;
    parent.add(this.mesh);
  }

  push(base: THREE.Vector3, tip: THREE.Vector3): void {
    this.pts.unshift({ a: base.clone(), b: tip.clone(), t: this.life });
    if (this.pts.length > this.segs) this.pts.pop();
  }

  setColor(c: number): void {
    this.color.set(c);
  }

  get points(): number {
    return this.pts.length;
  }

  update(dt: number): void {
    for (const p of this.pts) p.t -= dt;
    while (this.pts.length && (this.pts[this.pts.length - 1] as { t: number }).t <= 0) this.pts.pop();
    const n = this.pts.length;
    for (let i = 0; i < this.segs; i++) {
      const p = this.pts[Math.min(i, n - 1)];
      const k = p && i < n ? Math.max(0, p.t / this.life) * (1 - i / this.segs) : 0;
      const a = p?.a;
      const b = p?.b ?? a;
      this.pos.set([a?.x ?? 0, a?.y ?? 0, a?.z ?? 0, b?.x ?? 0, b?.y ?? 0, b?.z ?? 0], i * 6);
      const c = this.color;
      this.col.set([c.r * k * 0.2, c.g * k * 0.2, c.b * k * 0.2, c.r * k, c.g * k, c.b * k], i * 6);
    }
    (this.geo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (this.geo.attributes.color as THREE.BufferAttribute).needsUpdate = true;
    this.mesh.visible = n > 1;
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.geo.dispose();
    (this.mesh.material as THREE.Material).dispose();
  }
}
