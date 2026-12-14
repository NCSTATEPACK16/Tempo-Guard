import * as THREE from 'three';

interface P {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  max: number;
  size: number;
  grav: number;
  drag: number;
  r: number;
  g: number;
  b: number;
  spin: number;
}

export interface BurstOpts {
  at: { x: number; y: number; z: number };
  n: number;
  color: number | THREE.Color;
  speed?: number;
  /** Extra upward speed. */
  up?: number;
  life?: number;
  size?: number;
  grav?: number;
  drag?: number;
  /** Elevation spread. */
  spread?: number;
  /** Bias toward a direction. */
  dir?: { x: number; y: number; z: number };
  jitter?: number;
}

/** One instanced draw for up to `cap` sparks/shards. Visual only: uses Math.random freely. */
export class Particles {
  readonly mesh: THREE.InstancedMesh;
  private readonly ps: P[] = [];
  private readonly m = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly e = new THREE.Euler();
  private readonly s = new THREE.Vector3();
  private readonly p = new THREE.Vector3();
  private readonly c = new THREE.Color();
  /** Multiplies burst counts (reduced motion or the phone tier set this below 1). */
  density = 1;

  constructor(
    parent: THREE.Object3D,
    readonly cap = 600,
    geo: THREE.BufferGeometry = new THREE.OctahedronGeometry(0.5, 0),
    additive = true,
  ) {
    const mat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      toneMapped: false,
    });
    this.mesh = new THREE.InstancedMesh(geo, mat, cap);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.setColorAt(0, new THREE.Color());
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 10;
    parent.add(this.mesh);
  }

  get alive(): number {
    return this.ps.length;
  }

  burst(o: BurstOpts): void {
    const col = o.color instanceof THREE.Color ? o.color : this.c.set(o.color);
    const n = Math.round(o.n * this.density);
    for (let i = 0; i < n && this.ps.length < this.cap; i++) {
      const a = Math.random() * Math.PI * 2;
      const el = (Math.random() - 0.3) * (o.spread ?? 1.2);
      const sp = (o.speed ?? 4) * (0.4 + Math.random() * 0.8);
      let vx = Math.cos(a) * Math.cos(el) * sp;
      let vz = Math.sin(a) * Math.cos(el) * sp;
      let vy = Math.sin(el) * sp + (o.up ?? 2);
      if (o.dir) {
        vx = vx * 0.35 + o.dir.x * sp;
        vy = vy * 0.35 + o.dir.y * sp;
        vz = vz * 0.35 + o.dir.z * sp;
      }
      const j = o.jitter ?? 0;
      const life = (o.life ?? 0.5) * (0.6 + Math.random() * 0.8);
      const lum = 0.8 + Math.random() * 0.4;
      this.ps.push({
        x: o.at.x + (Math.random() - 0.5) * j,
        y: o.at.y + (Math.random() - 0.5) * j,
        z: o.at.z + (Math.random() - 0.5) * j,
        vx,
        vy,
        vz,
        life,
        max: life,
        size: (o.size ?? 0.15) * (0.6 + Math.random() * 0.8),
        grav: o.grav ?? 9,
        drag: o.drag ?? 2,
        r: col.r * lum,
        g: col.g * lum,
        b: col.b * lum,
        spin: Math.random() * 6,
      });
    }
  }

  update(dt: number): void {
    for (let i = this.ps.length - 1; i >= 0; i--) {
      const p = this.ps[i] as P;
      p.life -= dt;
      if (p.life <= 0) {
        this.ps[i] = this.ps[this.ps.length - 1] as P;
        this.ps.pop();
        continue;
      }
      const k = Math.exp(-p.drag * dt);
      p.vx *= k;
      p.vz *= k;
      p.vy = p.vy * k - p.grav * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      if (p.y < 0.03 && p.grav > 0) {
        p.y = 0.03;
        p.vy *= -0.3;
      }
    }
    let n = 0;
    for (const p of this.ps) {
      const t = p.life / p.max;
      const sz = p.size * Math.min(1, t * 2.5);
      this.e.set(p.spin * t, p.spin * 1.3 * t, 0);
      this.q.setFromEuler(this.e);
      this.m.compose(this.p.set(p.x, p.y, p.z), this.q, this.s.set(sz, sz, sz));
      this.mesh.setMatrixAt(n, this.m);
      this.mesh.setColorAt(n, this.c.setRGB(p.r * t + 0.05, p.g * t + 0.02, p.b * t + 0.02));
      n++;
    }
    this.mesh.count = n;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  clear(): void {
    this.ps.length = 0;
    this.mesh.count = 0;
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
    this.mesh.dispose();
  }
}
