import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// ------------------------------------------------------------------ particles
interface P {
  x: number; y: number; z: number;
  vx: number; vy: number; vz: number;
  life: number; max: number; size: number; grav: number; drag: number;
  r: number; g: number; b: number; spin: number;
}

export class Particles {
  readonly mesh: THREE.InstancedMesh;
  private readonly ps: P[] = [];
  private readonly m = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly e = new THREE.Euler();
  private readonly s = new THREE.Vector3();
  private readonly p = new THREE.Vector3();
  private readonly c = new THREE.Color();

  constructor(scene: THREE.Scene, readonly cap = 600, geo: THREE.BufferGeometry = new THREE.OctahedronGeometry(0.5, 0), additive = true) {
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
    scene.add(this.mesh);
  }

  burst(o: {
    at: THREE.Vector3 | { x: number; y: number; z: number };
    n: number; color: number | THREE.Color; speed?: number; up?: number; life?: number;
    size?: number; grav?: number; drag?: number; spread?: number; dir?: THREE.Vector3; jitter?: number;
  }): void {
    const col = o.color instanceof THREE.Color ? o.color : this.c.set(o.color);
    for (let i = 0; i < o.n && this.ps.length < this.cap; i++) {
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
        x: o.at.x + (Math.random() - 0.5) * j, y: o.at.y + (Math.random() - 0.5) * j, z: o.at.z + (Math.random() - 0.5) * j,
        vx, vy, vz, life, max: life, size: (o.size ?? 0.15) * (0.6 + Math.random() * 0.8),
        grav: o.grav ?? 9, drag: o.drag ?? 2, r: col.r * lum, g: col.g * lum, b: col.b * lum, spin: Math.random() * 6,
      });
    }
  }

  update(dt: number): void {
    let n = 0;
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
  }
}

// ------------------------------------------------------------------ sword trail ribbon
export class Trail {
  readonly mesh: THREE.Mesh;
  private readonly pts: { a: THREE.Vector3; b: THREE.Vector3; t: number }[] = [];
  private readonly geo = new THREE.BufferGeometry();
  private readonly pos: Float32Array;
  private readonly col: Float32Array;
  private readonly color: THREE.Color;

  constructor(scene: THREE.Scene, color: number, private readonly segs = 14, private readonly life = 0.16) {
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
    scene.add(this.mesh);
  }

  push(base: THREE.Vector3, tip: THREE.Vector3): void {
    this.pts.unshift({ a: base.clone(), b: tip.clone(), t: this.life });
    if (this.pts.length > this.segs) this.pts.pop();
  }

  setColor(c: number): void {
    this.color.set(c);
  }

  update(dt: number): void {
    for (const p of this.pts) p.t -= dt;
    while (this.pts.length && (this.pts[this.pts.length - 1] as { t: number }).t <= 0) this.pts.pop();
    const n = this.pts.length;
    for (let i = 0; i < this.segs; i++) {
      const p = this.pts[Math.min(i, n - 1)];
      const k = p && i < n ? Math.max(0, p.t / this.life) * (1 - i / this.segs) : 0;
      const a = p?.a ?? new THREE.Vector3();
      const b = p?.b ?? a;
      this.pos.set([a.x, a.y, a.z, b.x, b.y, b.z], i * 6);
      this.col.set([this.color.r * k * 0.2, this.color.g * k * 0.2, this.color.b * k * 0.2, this.color.r * k, this.color.g * k, this.color.b * k], i * 6);
    }
    (this.geo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (this.geo.attributes.color as THREE.BufferAttribute).needsUpdate = true;
    this.mesh.visible = n > 1;
  }
}

// ------------------------------------------------------------------ floating text
export class FloatText {
  private readonly items: { el: HTMLDivElement; p: THREE.Vector3; t: number; max: number; vy: number }[] = [];
  private readonly v = new THREE.Vector3();
  constructor(private readonly ui: HTMLElement, private readonly camera: THREE.Camera) {}

  spawn(text: string, at: THREE.Vector3, cls = '', life = 0.8): void {
    if (this.items.length > 40) {
      const old = this.items.shift();
      old?.el.remove();
    }
    const el = document.createElement('div');
    el.className = `px-float ${cls}`;
    el.textContent = text;
    this.ui.appendChild(el);
    this.items.push({ el, p: at.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.5, 0, 0)), t: life, max: life, vy: 1.6 });
  }

  update(dt: number): void {
    for (let i = this.items.length - 1; i >= 0; i--) {
      const f = this.items[i];
      if (!f) continue;
      f.t -= dt;
      f.p.y += f.vy * dt;
      f.vy *= Math.exp(-3 * dt);
      if (f.t <= 0) {
        f.el.remove();
        this.items.splice(i, 1);
        continue;
      }
      this.v.copy(f.p).project(this.camera);
      const x = (this.v.x * 0.5 + 0.5) * innerWidth;
      const y = (-this.v.y * 0.5 + 0.5) * innerHeight;
      const k = f.t / f.max;
      f.el.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%) scale(${0.8 + (1 - k) * 0.2 + (k > 0.85 ? (k - 0.85) * 3 : 0)})`;
      f.el.style.opacity = String(Math.min(1, k * 2.5));
    }
  }
}

// ------------------------------------------------------------------ camera shake
export class Shake {
  private amp = 0;
  private readonly off = new THREE.Vector3();
  add(a: number): void {
    this.amp = Math.min(1.2, this.amp + a);
  }
  apply(camera: THREE.Camera, dt: number, reduce = false): void {
    camera.position.sub(this.off);
    this.amp *= Math.exp(-9 * dt);
    const a = reduce ? this.amp * 0.3 : this.amp;
    this.off.set((Math.random() - 0.5) * a, (Math.random() - 0.5) * a * 0.6, (Math.random() - 0.5) * a);
    camera.position.add(this.off);
  }
}

// ------------------------------------------------------------------ glTF rigs
export interface Rig {
  root: THREE.Object3D;
  j: Record<string, THREE.Object3D>;
  /** rest rotations so animation is additive to the authored pose */
  rest: Record<string, THREE.Euler>;
  mats: THREE.Material[];
}

const loader = new GLTFLoader();
const cache = new Map<string, Promise<THREE.Object3D>>();

export function loadGLB(url: string): Promise<THREE.Object3D> {
  let p = cache.get(url);
  if (!p) {
    p = loader.loadAsync(url).then((g) => g.scene);
    cache.set(url, p);
  }
  return p;
}

/**
 * Clone a loaded model and swap its M_* materials through `matFor`.
 * Materials are shared across clones (one per role) to keep draw state small.
 */
export function makeRig(src: THREE.Object3D, matFor: (name: string, orig: THREE.MeshStandardMaterial) => THREE.Material): Rig {
  const root = src.clone(true);
  const j: Record<string, THREE.Object3D> = {};
  const rest: Record<string, THREE.Euler> = {};
  const mats = new Set<THREE.Material>();
  root.traverse((o) => {
    if (o.name) {
      j[o.name] = o;
      rest[o.name] = o.rotation.clone();
    }
    const m = o as THREE.Mesh;
    if (m.isMesh) {
      const orig = m.material as THREE.MeshStandardMaterial;
      const nm = matFor(orig.name, orig);
      m.material = nm;
      mats.add(nm);
      m.castShadow = true;
    }
  });
  return { root, j, rest, mats: [...mats] };
}

/** Pose helper: set a joint rotation relative to its rest pose. */
export function pose(r: Rig, name: string, x = 0, y = 0, z = 0): void {
  const o = r.j[name];
  const e = r.rest[name];
  if (!o || !e) return;
  o.rotation.set(e.x + x, e.y + y, e.z + z);
}

/** Toon gradient map (n bands) for MeshToonMaterial. */
export function toonRamp(steps: number[]): THREE.DataTexture {
  const data = new Uint8Array(steps.length * 4);
  steps.forEach((v, i) => data.set([v, v, v, 255], i * 4));
  const t = new THREE.DataTexture(data, steps.length, 1, THREE.RGBAFormat);
  t.minFilter = t.magFilter = THREE.NearestFilter;
  t.needsUpdate = true;
  return t;
}

/** Canvas texture helper. */
export function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, repeat = 1): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d') as CanvasRenderingContext2D);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.anisotropy = 4;
  return t;
}
