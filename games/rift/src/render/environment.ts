/**
 * The synthwave void: an endless grid floor, a horizon sun with a glow band, and distant wireframe monoliths.
 *
 * Sector changes cross-fade uniforms on the existing materials, so a transition allocates no GPU resources
 * and has nothing to leak. `dispose()` frees everything this module created.
 */
import * as THREE from 'three';
import { SECTORS, blendLook, type RGB, type SectorLook } from '../data/sectors';
import type { RenderTier } from '../data/tiers';

const FLOOR_SIZE = 160;
const FLOOR_SEGS = 64;

const floorVert = /* glsl */ `
uniform vec2 uHero;
uniform float uCollapse;
varying vec3 vW;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  // Gold Collapse: the floor falls away beyond the arena, as if the grid were being eaten.
  float d = length(w.xz - uHero);
  w.y -= uCollapse * smoothstep(17.0, 48.0, d) * 9.0;
  vW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

const floorFrag = /* glsl */ `
uniform float uTime;
uniform vec2 uHero;
uniform vec2 uDrift;
uniform vec3 uLineA;
uniform vec3 uLineB;
uniform vec3 uFloor;
uniform vec3 uSky;
uniform float uStatic;
uniform float uCollapse;
uniform float uPulse;
uniform float uPulseR;
uniform float uWipeR;
uniform vec3 uWipeCol;
uniform float uOverdrive;
uniform float uMotion;
varying vec3 vW;

float hash1(float n) { return fract(sin(n) * 43758.5453); }
float gridLine(float v, float w) {
  float f = abs(fract(v - 0.5) - 0.5) / max(fwidth(v), 1e-4);
  return 1.0 - min(f / w, 1.0);
}

void main() {
  vec2 p = vW.xz + uDrift;
  // Magenta Static: occasional bands of horizontal jitter.
  float band = floor(vW.z * 1.3);
  float tick = floor(uTime * 9.0);
  float glitch = step(0.86, hash1(band * 1.7 + tick * 3.1)) * uStatic * uMotion;
  p.x += (hash1(band + tick) - 0.5) * 0.9 * glitch;

  float g1 = max(gridLine(p.x / 2.0, 1.0), gridLine(p.y / 2.0, 1.0));
  float g2 = max(gridLine(p.x / 10.0, 1.6), gridLine(p.y / 10.0, 1.6));
  float d = length(vW.xz - uHero);

  vec3 base = mix(uFloor * 0.5, uFloor, smoothstep(30.0, 0.0, d));
  vec3 col = base + uLineA * g1 * 0.22 + uLineB * g2 * 0.55;
  col += uLineA * g1 * glitch * 0.6;

  // Dim ambient pulse rings (off under reduced motion), plus an optional gameplay pulse.
  float ring = smoothstep(0.5, 0.0, abs(d - mod(uTime * 8.0, 44.0)));
  col += uLineB * ring * g1 * uPulse * uMotion;
  float gp = smoothstep(1.2, 0.0, abs(d - uPulseR)) * step(0.01, uPulseR);
  col += uLineB * gp * 0.35 * uMotion;

  // Sector transition wipe: a bright front sweeping out from the hero.
  float wipe = smoothstep(1.6, 0.0, abs(d - uWipeR)) * step(0.01, uWipeR);
  col += uWipeCol * wipe * (0.4 + g1);

  // Gold Collapse: embers along the sagging edge.
  col += uLineA * uCollapse * smoothstep(16.0, 22.0, d) * smoothstep(34.0, 22.0, d) * g1 * 0.6;

  // Overdrive inverts the palette.
  col = mix(col, col.bgr * 1.25, uOverdrive);

  float fade = smoothstep(52.0, 12.0, d);
  gl_FragColor = vec4(mix(uSky, col, fade), 1.0);
}`;

const sunVert = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

const sunFrag = /* glsl */ `
uniform vec3 uTop;
uniform vec3 uBottom;
uniform float uTime;
uniform float uMotion;
varying vec2 vUv;
void main() {
  vec2 c = vUv - 0.5;
  float r = length(c);
  if (r > 0.5) discard;
  float y = vUv.y;
  // Classic synthwave cut lines: gaps widen toward the bottom and drift down slowly.
  float lines = 1.0;
  if (y < 0.55) {
    float k = (0.55 - y) / 0.55;
    float f = fract(y * 14.0 + uTime * 0.25 * uMotion);
    lines = step(k * 0.85, f);
  }
  vec3 col = mix(uBottom, uTop, smoothstep(0.0, 1.0, y)) * 0.6;
  float edge = smoothstep(0.5, 0.47, r);
  gl_FragColor = vec4(col * lines, edge * lines);
}`;

const glowFrag = /* glsl */ `
uniform vec3 uColor;
uniform vec3 uSky;
varying vec2 vUv;
void main() {
  float h = 1.0 - abs(vUv.y - 0.35) / 0.65;
  float a = pow(clamp(h, 0.0, 1.0), 6.0) * 0.12;
  gl_FragColor = vec4(mix(uSky, uColor, a), 1.0);
}`;

/** Small seeded rand for stable monolith placement (render-side; the sim uses @arena/core's Rng). */
function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const setC = (c: THREE.Color | THREE.Vector3, rgb: RGB): void => {
  if (c instanceof THREE.Color) c.setRGB(rgb[0], rgb[1], rgb[2]);
  else c.set(rgb[0], rgb[1], rgb[2]);
};

export interface EnvState {
  sector: number;
  /** 0..1 progress of the current transition (1 when settled). */
  transition: number;
  look: SectorLook;
}

export class RiftEnvironment {
  readonly group = new THREE.Group();
  private readonly floor: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private readonly sun: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private readonly glow: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private readonly monoGeos: THREE.BufferGeometry[] = [];
  private readonly monoMat: THREE.MeshBasicMaterial;
  private readonly monoliths: { mesh: THREE.Mesh; ox: number; oy: number; oz: number; spin: number }[] = [];
  private readonly fu: Record<string, THREE.IUniform>;
  private readonly su: Record<string, THREE.IUniform>;
  private readonly gu: Record<string, THREE.IUniform>;

  private from: SectorLook;
  private to: SectorLook;
  private t = 1;
  private dur = 1;
  private sectorIdx = 0;
  private look: SectorLook;
  private time = 0;
  private drift = new THREE.Vector2();
  private overdrive = 0;
  private overdriveTarget = 0;
  private wipe = 0;
  /** Reduced motion: no pulse rings, glitch bands or wipe. */
  reducedMotion = false;

  constructor(
    private readonly scene: THREE.Scene,
    tier: RenderTier,
  ) {
    const first = SECTORS[0]!.look;
    this.from = this.to = this.look = first;

    this.fu = {
      uTime: { value: 0 },
      uHero: { value: new THREE.Vector2() },
      uDrift: { value: new THREE.Vector2() },
      uLineA: { value: new THREE.Vector3() },
      uLineB: { value: new THREE.Vector3() },
      uFloor: { value: new THREE.Vector3() },
      uSky: { value: new THREE.Vector3() },
      uStatic: { value: 0 },
      uCollapse: { value: 0 },
      uPulse: { value: 0 },
      uPulseR: { value: 0 },
      uWipeR: { value: 0 },
      uWipeCol: { value: new THREE.Vector3() },
      uOverdrive: { value: 0 },
      uMotion: { value: 1 },
    };
    const floorGeo = new THREE.PlaneGeometry(FLOOR_SIZE, FLOOR_SIZE, FLOOR_SEGS, FLOOR_SEGS);
    floorGeo.rotateX(-Math.PI / 2);
    this.floor = new THREE.Mesh(floorGeo, new THREE.ShaderMaterial({ uniforms: this.fu, vertexShader: floorVert, fragmentShader: floorFrag }));
    this.floor.frustumCulled = false;
    this.floor.renderOrder = -2;

    this.su = { uTop: { value: new THREE.Vector3() }, uBottom: { value: new THREE.Vector3() }, uTime: this.fu.uTime!, uMotion: this.fu.uMotion! };
    this.sun = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.ShaderMaterial({ uniforms: this.su, vertexShader: sunVert, fragmentShader: sunFrag, transparent: true, depthWrite: false, fog: false }),
    );
    this.sun.scale.setScalar(56);
    this.sun.renderOrder = -3;

    this.gu = { uColor: { value: new THREE.Vector3() }, uSky: this.fu.uSky! };
    this.glow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ uniforms: this.gu, vertexShader: sunVert, fragmentShader: glowFrag, depthWrite: false }));
    this.glow.scale.set(900, 50, 1);
    this.glow.renderOrder = -4;

    this.monoMat = new THREE.MeshBasicMaterial({ color: 0xffffff, wireframe: true, transparent: true, opacity: 0.5 });
    const rnd = seeded(1337);
    for (let i = 0; i < tier.monoliths; i++) {
      const g = i % 2 ? new THREE.OctahedronGeometry(1.5 + rnd() * 1.5) : new THREE.ConeGeometry(1.5 + rnd(), 4 + rnd() * 3, 4);
      this.monoGeos.push(g);
      const mesh = new THREE.Mesh(g, this.monoMat);
      // Unculled so every buffer uploads on the first frame; GPU memory is then flat for the whole run.
      mesh.frustumCulled = false;
      const a = rnd() * Math.PI * 2;
      const r = 24 + rnd() * 12;
      this.monoliths.push({ mesh, ox: Math.cos(a) * r, oy: -1 + rnd() * 5, oz: Math.sin(a) * r, spin: -0.4 + rnd() * 0.8 });
      this.group.add(mesh);
    }

    this.group.add(this.glow, this.sun, this.floor);
    scene.add(this.group);
    this.apply(first);
  }

  get state(): EnvState {
    return { sector: this.sectorIdx, transition: this.t, look: this.look };
  }

  /** Cross-fade to a sector's look over `seconds` (0 snaps). */
  setSector(index: number, seconds = 2.5): void {
    const def = SECTORS[Math.max(0, Math.min(SECTORS.length - 1, index))]!;
    this.sectorIdx = SECTORS.indexOf(def);
    this.from = this.look;
    this.to = def.look;
    this.dur = Math.max(1e-3, seconds);
    this.t = seconds <= 0 ? 1 : 0;
    this.wipe = seconds > 0 && !this.reducedMotion ? 0.01 : 0;
    setC(this.fu.uWipeCol!.value as THREE.Vector3, def.look.lineB);
    if (seconds <= 0) this.apply(def.look);
  }

  setOverdrive(on: boolean): void {
    this.overdriveTarget = on ? 1 : 0;
  }

  /** Gameplay pulse radius (0 = none), e.g. a perfect-deflect shockwave. */
  setPulse(radius: number): void {
    this.fu.uPulseR!.value = radius;
  }

  /** Advance visuals. `camera` is used to park the sun and glow on the horizon in front of it. */
  update(dt: number, heroX: number, heroZ: number, camera: THREE.Camera): void {
    this.time += dt;
    if (this.t < 1) {
      this.t = Math.min(1, this.t + dt / this.dur);
      const e = this.t * this.t * (3 - 2 * this.t);
      this.apply(blendLook(this.from, this.to, e));
    }
    if (this.wipe > 0) {
      this.wipe += dt * 32;
      if (this.wipe > 60) this.wipe = 0;
    }
    this.overdrive += (this.overdriveTarget - this.overdrive) * (1 - Math.exp(-6 * dt));
    this.drift.x += this.look.driftX * dt;
    this.drift.y += this.look.driftZ * dt;
    // Wrap drift on the major-line period so precision never degrades.
    this.drift.x %= 10;
    this.drift.y %= 10;

    const fu = this.fu;
    fu.uTime!.value = this.time;
    (fu.uHero!.value as THREE.Vector2).set(heroX, heroZ);
    (fu.uDrift!.value as THREE.Vector2).copy(this.drift);
    fu.uWipeR!.value = this.wipe;
    fu.uOverdrive!.value = this.overdrive;
    fu.uMotion!.value = this.reducedMotion ? 0 : 1;

    // The floor follows the hero in 10-unit steps so the grid lines never swim.
    this.floor.position.set(Math.round(heroX / 10) * 10, 0, Math.round(heroZ / 10) * 10);

    // Park the sun and its glow far ahead of the camera, on the horizon.
    const cx = camera.position.x;
    const cz = camera.position.z;
    this.sun.position.set(cx, 13, cz - 190);
    this.glow.position.set(cx, 4, cz - 230);

    for (const m of this.monoliths) {
      m.mesh.position.set(heroX * 0.6 + m.ox, m.oy + Math.sin(this.time + m.ox) * 0.5, heroZ * 0.6 + m.oz);
      m.mesh.rotation.y += m.spin * dt;
    }
  }

  private apply(l: SectorLook): void {
    this.look = l;
    const fu = this.fu;
    setC(fu.uLineA!.value as THREE.Vector3, l.lineA);
    setC(fu.uLineB!.value as THREE.Vector3, l.lineB);
    setC(fu.uFloor!.value as THREE.Vector3, l.floor);
    setC(fu.uSky!.value as THREE.Vector3, l.sky);
    fu.uStatic!.value = l.staticAmt;
    fu.uCollapse!.value = l.collapse;
    fu.uPulse!.value = l.pulse;
    setC(this.su.uTop!.value as THREE.Vector3, l.sunTop);
    setC(this.su.uBottom!.value as THREE.Vector3, l.sunBottom);
    setC(this.gu.uColor!.value as THREE.Vector3, l.sunBottom);
    this.monoMat.color.setRGB(l.lineA[0] * 0.8, l.lineA[1] * 0.8, l.lineA[2] * 0.8);
    const bg = this.scene.background;
    if (bg instanceof THREE.Color) setC(bg, l.sky);
    else this.scene.background = new THREE.Color(l.sky[0], l.sky[1], l.sky[2]);
  }

  dispose(): void {
    this.scene.remove(this.group);
    this.floor.geometry.dispose();
    this.floor.material.dispose();
    this.sun.geometry.dispose();
    this.sun.material.dispose();
    this.glow.geometry.dispose();
    this.glow.material.dispose();
    for (const g of this.monoGeos) g.dispose();
    this.monoMat.dispose();
  }
}
