/**
 * Prototype B — NEON RIFT
 * Art: synthwave void — glowing grid, bloom, wireframe geometric swarms, a neon blade-runner hero.
 * Combat: one-thumb horde survival. Weapons fire on their own; you steer, collect XP and draft builds.
 * Swings still cut enemy shots. One RIFT button (time-slow overdrive) charged by kills.
 * Loop: 10-minute run, level-up drafts (6 weapons, 8 passives, 6 evolutions), elites with chests,
 * swarm events, bosses at 5:00 and 10:00.
 */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { createStage, runLoop, TEST, clamp, damp, rand, pick, shuffle, type Game } from '../shared/engine';
import { Input } from '../shared/input';
import { Synth, SFX } from '../shared/audio';
import { Particles, FloatText, Shake } from '../shared/fx';
import { banner, flash, screen, el, reducedMotion } from '../shared/ui';
import { UPGRADES, FOES, TIMELINE, RUN_SECONDS, MAX_LVL, SLOTS, type Upg, type FoeDef } from './data';

const stage = createStage({ fov: 50, clear: 0x05010f, antialias: false });
const { scene, camera, renderer } = stage;
const PHONE = stage.tier === 'phone';
renderer.toneMapping = THREE.NoToneMapping;
scene.fog = new THREE.FogExp2(0x070216, 0.028);
const CAP = PHONE ? 170 : stage.tier === 'tablet' ? 240 : 320;

// bloom at reduced resolution on phones
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 1.05, 0.55, 0.12);
composer.addPass(bloom);
composer.addPass(new OutputPass());
const bloomScale = PHONE ? 0.5 : 0.75;

const input = new Input(
  [{ id: 'rift', label: 'Rift', glyph: '⟁', size: 88, at: [22, 26], keys: [' ', 'j', 'k', 'e'], pad: [0, 2, 7], color: '#ff4fe0' }],
  { fullStick: true },
);
const synth = new Synth();
const fx = new Particles(scene, PHONE ? 500 : 900);
const floats = new FloatText(stage.ui, camera);
const shake = new Shake();

// ---------------------------------------------------------------- world: grid floor
const U = { uTime: { value: 0 }, uHero: { value: new THREE.Vector2() }, uRift: { value: 0 }, uPulse: { value: 0 } };
const gridMat = new THREE.ShaderMaterial({
  uniforms: U,
  vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: `
    uniform float uTime; uniform vec2 uHero; uniform float uRift; uniform float uPulse; varying vec3 vW;
    float line(float v, float w){ float f = abs(fract(v - 0.5) - 0.5) / fwidth(v); return 1.0 - min(f / w, 1.0); }
    void main(){
      vec2 p = vW.xz;
      float g1 = max(line(p.x / 2.0, 1.0), line(p.y / 2.0, 1.0));
      float g2 = max(line(p.x / 10.0, 1.6), line(p.y / 10.0, 1.6));
      float d = length(p - uHero);
      float ring = smoothstep(0.5, 0.0, abs(d - mod(uTime * 9.0, 40.0))) * 0.18;
      float pulse = smoothstep(1.2, 0.0, abs(d - uPulse)) * step(0.01, uPulse);
      vec3 base = mix(vec3(0.02, 0.0, 0.06), vec3(0.05, 0.0, 0.08), smoothstep(30.0, 0.0, d));
      vec3 c1 = mix(vec3(0.75, 0.1, 0.9), vec3(0.1, 0.9, 1.0), 0.5 + 0.5 * sin(p.x * 0.03 + uTime * 0.3));
      vec3 col = base + c1 * g1 * 0.16 + c1 * g2 * 0.45 + vec3(1.0, 0.3, 0.9) * ring * g1 + vec3(0.25, 0.7, 0.8) * pulse * 0.5;
      col = mix(col, col.bgr * 1.3, uRift);
      float fade = smoothstep(46.0, 10.0, d);
      gl_FragColor = vec4(col * fade, 1.0);
    }`,
});
const floor = new THREE.Mesh(new THREE.PlaneGeometry(140, 140), gridMat);
floor.rotation.x = -Math.PI / 2;
scene.add(floor);
// distant floating wireframe monoliths
const monoMat = new THREE.MeshBasicMaterial({ color: 0x8a2bff, wireframe: true, transparent: true, opacity: 0.55 });
const monoliths: THREE.Mesh[] = [];
for (let i = 0; i < 18; i++) {
  const m = new THREE.Mesh(i % 2 ? new THREE.OctahedronGeometry(rand(1.5, 3)) : new THREE.ConeGeometry(rand(1.5, 2.5), rand(4, 7), 4), monoMat);
  const a = rand(0, Math.PI * 2);
  m.userData.off = new THREE.Vector3(Math.cos(a) * rand(22, 34), rand(-1, 4), Math.sin(a) * rand(22, 34));
  m.userData.spin = rand(-0.4, 0.4);
  scene.add(m);
  monoliths.push(m);
}
scene.add(new THREE.HemisphereLight(0xa070ff, 0x200040, 1.2));
const heroLight = new THREE.PointLight(0x5ff3ff, 18, 10, 1.6);
scene.add(heroLight);

// ---------------------------------------------------------------- hero model (procedural neon)
const hero = { x: 0, z: 0, vx: 0, vz: 0, face: 0, hp: 100, maxHp: 100, inv: 0, rift: 0, riftT: 0, lvl: 1, xp: 0, kills: 0, dead: false };
const heroG = new THREE.Group();
scene.add(heroG);
const dark = new THREE.MeshStandardMaterial({ color: 0x14101f, roughness: 0.4, metalness: 0.6 });
const neonC = new THREE.MeshBasicMaterial({ color: 0x5ff3ff });
const neonM = new THREE.MeshBasicMaterial({ color: 0xff4fe0 });
{
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.34, 0.55, 4, 10), dark);
  body.position.y = 0.85;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.27, 14, 10), dark);
  head.position.y = 1.5;
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.07, 0.12), neonC);
  visor.position.set(0, 1.52, 0.2);
  const belt = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.035, 6, 24), neonM);
  belt.rotation.x = Math.PI / 2;
  belt.position.y = 0.72;
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.03, 6, 20), neonC);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 1.25;
  const capeGeo = new THREE.PlaneGeometry(0.62, 0.95, 1, 4);
  const cape = new THREE.Mesh(capeGeo, new THREE.MeshBasicMaterial({ color: 0x3a0a4a, side: THREE.DoubleSide }));
  cape.position.set(0, 0.85, -0.3);
  cape.name = 'cape';
  const capeEdge = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.03, 0.03), neonM);
  capeEdge.position.set(0, 0.38, -0.32);
  const blade = new THREE.Group();
  blade.name = 'blade';
  const bl = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.3, 0.02), neonC);
  bl.position.y = 0.75;
  const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.25, 6), neonM);
  blade.add(bl, hilt);
  blade.position.set(-0.42, 0.95, 0.1);
  blade.rotation.set(0.9, 0, 0.3);
  const legs = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.16, 0.5, 8), dark);
  legs.position.y = 0.28;
  const boots = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.03, 6, 16), neonC);
  boots.rotation.x = Math.PI / 2;
  boots.position.y = 0.06;
  heroG.add(body, head, visor, belt, collar, cape, capeEdge, blade, legs, boots);
}
const heroBlade = heroG.getObjectByName('blade') as THREE.Object3D;
const heroRing = new THREE.Mesh(new THREE.RingGeometry(0.7, 0.8, 40), new THREE.MeshBasicMaterial({ color: 0x5ff3ff, transparent: true, opacity: 0.5, side: THREE.DoubleSide }));
heroRing.rotation.x = -Math.PI / 2;
scene.add(heroRing);
const magnetRing = new THREE.Mesh(new THREE.RingGeometry(0.97, 1, 64), new THREE.MeshBasicMaterial({ color: 0x9d7bff, transparent: true, opacity: 0.12, side: THREE.DoubleSide }));
magnetRing.rotation.x = -Math.PI / 2;
scene.add(magnetRing);

// ---------------------------------------------------------------- foes (instanced per type)
interface Foe {
  def: FoeDef; x: number; z: number; vx: number; vz: number; hp: number; maxHp: number; slot: number; flash: number;
  spin: number; shootT: number; orbitHit: number; scale: number; elite: boolean; pull: number; burn: number; alive: boolean;
}
const GEOS: Record<FoeDef['geo'], THREE.BufferGeometry> = {
  box: new THREE.BoxGeometry(0.7, 0.7, 0.7),
  tetra: new THREE.TetrahedronGeometry(0.55),
  octa: new THREE.OctahedronGeometry(0.85),
  dodeca: new THREE.DodecahedronGeometry(0.6),
  icosa: new THREE.IcosahedronGeometry(0.55),
  torus: new THREE.TorusKnotGeometry(0.7, 0.22, 48, 6),
};
interface Pool { core: THREE.InstancedMesh; wire: THREE.InstancedMesh; list: Foe[] }
const pools = new Map<string, Pool>();
for (const d of Object.values(FOES)) {
  const cap = d.id === 'elite' ? 8 : CAP;
  const core = new THREE.InstancedMesh(GEOS[d.geo], new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6, metalness: 0.2, emissive: 0x000000 }), cap);
  const wire = new THREE.InstancedMesh(GEOS[d.geo], new THREE.MeshBasicMaterial({ color: 0xffffff, wireframe: true }), cap);
  core.count = wire.count = 0;
  core.frustumCulled = wire.frustumCulled = false;
  core.setColorAt(0, new THREE.Color());
  wire.setColorAt(0, new THREE.Color());
  scene.add(core, wire);
  pools.set(d.id, { core, wire, list: [] });
}
let foes: Foe[] = [];

// boss (composite)
interface Boss { g: THREE.Group; x: number; z: number; hp: number; maxHp: number; t: number; pat: number; patT: number; name: string; final: boolean; vx: number; vz: number; flash: number }
let boss: Boss | null = null;

// projectiles (enemy orbs) — instanced
const orbMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.22, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffe23f }), 400);
orbMesh.count = 0;
orbMesh.frustumCulled = false;
scene.add(orbMesh);
interface Orb { x: number; z: number; vx: number; vz: number; life: number; dmg: number }
let orbs: Orb[] = [];

// xp gems — instanced
const gemMesh = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.16), new THREE.MeshBasicMaterial({ color: 0xffffff }), 700);
gemMesh.count = 0;
gemMesh.frustumCulled = false;
gemMesh.setColorAt(0, new THREE.Color());
scene.add(gemMesh);
interface Gem { x: number; z: number; v: number; pulled: boolean; chest?: boolean; heal?: boolean }
let gems: Gem[] = [];
const chestMesh = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.5, 0.5), new THREE.MeshBasicMaterial({ color: 0xffd84a }));
const chestWire = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.7, 0.7), new THREE.MeshBasicMaterial({ color: 0xffffff, wireframe: true }));
chestMesh.add(chestWire);

// ---------------------------------------------------------------- weapon visuals
const additive = (color: number, opacity = 1): THREE.MeshBasicMaterial =>
  new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
interface Fx { o: THREE.Object3D; t: number; max: number; kind: string; mat: THREE.MeshBasicMaterial | THREE.LineBasicMaterial; s0: number; s1: number }
const fxs: Fx[] = [];
function spawnFx(o: THREE.Object3D, mat: Fx['mat'], max: number, kind: string, s0 = 1, s1 = 1): void {
  scene.add(o);
  fxs.push({ o, t: 0, max, kind, mat, s0, s1 });
}
const arcGeo = new THREE.RingGeometry(0.55, 1, 28, 1, -1.3, 2.6);
arcGeo.rotateX(-Math.PI / 2);
const fullArcGeo = new THREE.RingGeometry(0.7, 1, 48, 1);
fullArcGeo.rotateX(-Math.PI / 2);
const novaGeo = new THREE.RingGeometry(0.88, 1, 56);
novaGeo.rotateX(-Math.PI / 2);
const beamGeo = new THREE.BoxGeometry(1, 0.15, 1);
beamGeo.translate(0, 0, 0.5);
const shardGeo = new THREE.ConeGeometry(0.16, 0.7, 4);
shardGeo.rotateX(Math.PI / 2);
const mineGeo = new THREE.OctahedronGeometry(0.22);
const shardMat = new THREE.MeshBasicMaterial({ color: 0xff5fd2 });
const shards: THREE.Mesh[] = [];
for (let i = 0; i < 8; i++) {
  const m = new THREE.Mesh(shardGeo, shardMat);
  m.visible = false;
  scene.add(m);
  shards.push(m);
}
interface Mine { m: THREE.Mesh; x: number; z: number; life: number; arm: number; grav: number }
let mines: Mine[] = [];
const mineMat = new THREE.MeshBasicMaterial({ color: 0xff8a3d });
interface Zone { x: number; z: number; r: number; t: number; dmg: number; m: THREE.Mesh }
let zones: Zone[] = [];

// ---------------------------------------------------------------- build state
const weapons = new Map<string, { lvl: number; cd: number }>();
const passives = new Map<string, number>();
const evolved = new Set<string>();
const pl = (id: string): number => passives.get(id) ?? 0;
const stat = {
  get dmg(): number { return 1 + 0.12 * pl('might'); },
  get cd(): number { return (1 - 0.08 * pl('haste')) * (hero.riftT > 0 ? 0.45 : 1); },
  get area(): number { return 1 + 0.12 * pl('reach'); },
  get speed(): number { return 6 * (1 + 0.08 * pl('velocity')) * (hero.riftT > 0 ? 1.25 : 1); },
  get magnet(): number { return 2.2 * (1 + 0.35 * pl('magnet')); },
  get crit(): number { return 0.05 + 0.06 * pl('luck'); },
};
let time = 0;
let mode: 'title' | 'play' | 'pick' | 'over' = 'title';
let spawnAcc = 0;
let nextElite = 60;
let nextSwarm = 120;
let bossesDone = 0;
let rerolls = 2;
let pendingLevels = 0;
let pulseR = 0;
const best = (): number => Number(localStorage.getItem('tg-proto-rift-best') ?? 0);

// ---------------------------------------------------------------- spatial hash
const CELL = 2.5;
const grid = new Map<number, Foe[]>();
const key = (ix: number, iz: number): number => ((ix + 1000) * 4099) ^ (iz + 1000);
function rebuildGrid(): void {
  grid.clear();
  for (const f of foes) {
    const k = key(Math.floor(f.x / CELL), Math.floor(f.z / CELL));
    const c = grid.get(k);
    if (c) c.push(f);
    else grid.set(k, [f]);
  }
}
function query(x: number, z: number, r: number, out: Foe[] = []): Foe[] {
  out.length = 0;
  const x0 = Math.floor((x - r) / CELL);
  const x1 = Math.floor((x + r) / CELL);
  const z0 = Math.floor((z - r) / CELL);
  const z1 = Math.floor((z + r) / CELL);
  for (let i = x0; i <= x1; i++)
    for (let j = z0; j <= z1; j++) {
      const c = grid.get(key(i, j));
      if (!c) continue;
      for (const f of c) if (f.alive && (f.x - x) ** 2 + (f.z - z) ** 2 <= (r + f.def.radius * f.scale) ** 2) out.push(f);
    }
  return out;
}
const qbuf: Foe[] = [];

// ---------------------------------------------------------------- spawning
function hpScale(): number {
  return Math.pow(1 + time / 110, 1.3);
}
function spawnFoe(id: string, x?: number, z?: number, elite = false): void {
  const def = FOES[id] as FoeDef;
  const pool = pools.get(id) as Pool;
  const cap = pool.core.instanceMatrix.count;
  if (pool.list.length >= cap || foes.length >= Math.min(CAP, 45 + time * 0.6)) return;
  if (x === undefined || z === undefined) {
    const a = rand(0, Math.PI * 2);
    const r = rand(17, 21);
    x = hero.x + Math.cos(a) * r;
    z = hero.z + Math.sin(a) * r * 0.8;
  }
  const hp = def.hp * hpScale() * (elite ? 1 : 1);
  const f: Foe = {
    def, x, z, vx: 0, vz: 0, hp, maxHp: hp, slot: pool.list.length, flash: 0, spin: rand(0, 6), shootT: rand(1, 3),
    orbitHit: 0, scale: elite ? 1.4 : rand(0.92, 1.08), elite, pull: 0, burn: 0, alive: true,
  };
  pool.list.push(f);
  foes.push(f);
}

function spawnTick(dt: number): void {
  let seg = TIMELINE[0] as (typeof TIMELINE)[number];
  for (const s of TIMELINE) if (time >= s.t) seg = s;
  const bossUp = boss !== null;
  spawnAcc += dt * seg.rate * (bossUp ? 0.35 : 1) * (PHONE ? 0.85 : 1);
  const entries = Object.entries(seg.mix);
  const total = entries.reduce((a, [, w]) => a + w, 0);
  while (spawnAcc >= 1) {
    spawnAcc -= 1;
    let r = Math.random() * total;
    for (const [id, w] of entries) {
      r -= w;
      if (r <= 0) {
        spawnFoe(id);
        break;
      }
    }
  }
  if (time >= nextElite && !bossUp) {
    nextElite += 60;
    spawnFoe('elite', undefined, undefined, true);
    banner('ELITE', 'drops a chest', '#ffd84a');
    synth.play(SFX.warn());
  }
  if (time >= nextSwarm) {
    nextSwarm += 150;
    const n = PHONE ? 26 : 40;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      spawnFoe('dart', hero.x + Math.cos(a) * 15, hero.z + Math.sin(a) * 12);
    }
    banner('SWARM', 'break the ring', '#3ff6ff');
    synth.play(SFX.warn());
  }
  const bt = [300, 600][bossesDone];
  if (bt !== undefined && time >= bt && !boss) spawnBoss(bossesDone === 1);
}

// ---------------------------------------------------------------- boss
function spawnBoss(final: boolean): void {
  const g = new THREE.Group();
  const c1 = final ? 0xff4fe0 : 0x5ff3ff;
  const c2 = final ? 0xffe45f : 0xff4fe0;
  const a = new THREE.Mesh(new THREE.IcosahedronGeometry(2.2, 1), new THREE.MeshBasicMaterial({ color: c1, wireframe: true }));
  const b = new THREE.Mesh(new THREE.OctahedronGeometry(1.4), new THREE.MeshStandardMaterial({ color: 0x110818, emissive: c2, emissiveIntensity: 0.6 }));
  const ring = new THREE.Mesh(new THREE.TorusGeometry(3.0, 0.08, 6, 64), new THREE.MeshBasicMaterial({ color: c2 }));
  ring.rotation.x = Math.PI / 2;
  const ring2 = ring.clone();
  ring2.rotation.set(0.6, 0, 0.3);
  a.name = 'a';
  b.name = 'b';
  ring.name = 'r1';
  ring2.name = 'r2';
  g.add(a, b, ring, ring2);
  g.position.y = 2.2;
  scene.add(g);
  const hp = (final ? 5200 : 2200) * (1 + time / 900);
  const ang = rand(0, Math.PI * 2);
  boss = { g, x: hero.x + Math.cos(ang) * 14, z: hero.z + Math.sin(ang) * 14, hp, maxHp: hp, t: 0, pat: 0, patT: 2, name: final ? 'RIFT CORE' : 'PRISM WARDEN', final, vx: 0, vz: 0, flash: 0 };
  banner(boss.name, final ? 'Final boss' : 'Boss', final ? '#ff4fe0' : '#5ff3ff');
  synth.play(SFX.warn());
  synth.music(BOSS_MUSIC, 140);
}

function bossTick(dt: number): void {
  if (!boss) return;
  const b = boss;
  const edt = dt * (hero.riftT > 0 ? 0.4 : 1);
  b.t += edt;
  b.flash = Math.max(0, b.flash - dt);
  const dx = hero.x - b.x;
  const dz = hero.z - b.z;
  const d = Math.hypot(dx, dz) || 1;
  b.patT -= edt;
  if (b.pat === 0) {
    b.vx = damp(b.vx, (dx / d) * 2.2, 2, edt);
    b.vz = damp(b.vz, (dz / d) * 2.2, 2, edt);
    if (b.patT <= 0) {
      b.pat = 1 + Math.floor(Math.random() * 3);
      b.patT = b.pat === 2 ? 1.0 : 2.4;
      if (b.pat === 2) {
        floats.spawn('CHARGING', new THREE.Vector3(b.x, 5, b.z), 'bad', 0.9);
        synth.play(SFX.warn());
      }
    }
  } else if (b.pat === 1) {
    // spiral bullet rings
    b.vx = damp(b.vx, 0, 3, edt);
    b.vz = damp(b.vz, 0, 3, edt);
    if (Math.floor(b.t * 6) !== Math.floor((b.t - edt) * 6)) {
      const n = b.final ? 14 : 10;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + b.t * 0.9;
        orbs.push({ x: b.x, z: b.z, vx: Math.cos(a) * 5, vz: Math.sin(a) * 5, life: 6, dmg: 10 });
      }
    }
    if (b.patT <= 0) {
      b.pat = 0;
      b.patT = rand(1.5, 2.5);
    }
  } else if (b.pat === 2) {
    // telegraphed charge
    if (b.patT > 0) {
      b.vx = damp(b.vx, 0, 6, edt);
      b.vz = damp(b.vz, 0, 6, edt);
      b.g.position.y = 2.2 + Math.sin(b.t * 40) * 0.1;
    } else {
      b.vx = (dx / d) * 22;
      b.vz = (dz / d) * 22;
      b.pat = 4;
      b.patT = 0.55;
      synth.play(SFX.dash());
    }
  } else if (b.pat === 3) {
    // summon a ring of drones
    for (let i = 0; i < (PHONE ? 10 : 16); i++) {
      const a = (i / 16) * Math.PI * 2;
      spawnFoe(b.final ? 'dart' : 'drone', b.x + Math.cos(a) * 3, b.z + Math.sin(a) * 3);
    }
    b.pat = 0;
    b.patT = 2.5;
  } else if (b.pat === 4) {
    if (b.patT <= 0) {
      b.pat = 0;
      b.patT = rand(1.4, 2.4);
    }
  }
  b.x += b.vx * edt;
  b.z += b.vz * edt;
  if (d < 2.6) hurtHero(b.final ? 22 : 16, b.x, b.z);
  b.g.position.set(b.x, b.g.position.y, b.z);
  (b.g.getObjectByName('a') as THREE.Object3D).rotation.set(b.t * 0.6, b.t * 0.9, 0);
  (b.g.getObjectByName('b') as THREE.Object3D).rotation.set(0, -b.t * 1.5, b.t * 0.4);
  (b.g.getObjectByName('r1') as THREE.Object3D).rotation.z = b.t;
  (b.g.getObjectByName('r2') as THREE.Object3D).rotation.y = b.t * 1.3;
  b.g.scale.setScalar(1 + (b.flash > 0 ? 0.06 : 0));
}

function damageBoss(n: number): void {
  if (!boss) return;
  boss.hp -= n;
  boss.flash = 0.06;
  if (boss.hp <= 0) {
    const b = boss;
    fx.burst({ at: { x: b.x, y: 2, z: b.z }, n: 160, color: b.final ? 0xff4fe0 : 0x5ff3ff, speed: 16, up: 4, life: 1.4, size: 0.3, grav: 3 });
    flash('#ffffff', 0.7, 600);
    shake.add(1.2);
    synth.play(SFX.boom());
    scene.remove(b.g);
    boss = null;
    bossesDone++;
    for (let i = 0; i < 40; i++) gems.push({ x: b.x + rand(-3, 3), z: b.z + rand(-3, 3), v: 8, pulled: false });
    gems.push({ x: b.x, z: b.z, v: 0, pulled: false, chest: true });
    synth.music(MUSIC, 124);
    if (b.final) setTimeout(() => endRun(true), 1800);
    else banner('WARDEN SHATTERED', 'collect the chest', '#5ff3ff');
  }
}

// ---------------------------------------------------------------- damage
function hitFoe(f: Foe, base: number, kb = 0, fromX = hero.x, fromZ = hero.z, forceCrit = false): void {
  if (!f.alive) return;
  const crit = forceCrit || Math.random() < stat.crit;
  const n = base * stat.dmg * (crit ? 2 : 1);
  f.hp -= n;
  f.flash = 0.08;
  if (kb) {
    const d = Math.hypot(f.x - fromX, f.z - fromZ) || 1;
    const m = f.def.id === 'brute' || f.elite ? 0.3 : 1;
    f.vx += ((f.x - fromX) / d) * kb * m;
    f.vz += ((f.z - fromZ) / d) * kb * m;
  }
  if (crit && n >= 18) floats.spawn(String(Math.round(n)), new THREE.Vector3(f.x, 1.6, f.z), 'crit small', 0.5);
  if (f.hp <= 0) killFoe(f);
}

function killFoe(f: Foe): void {
  f.alive = false;
  hero.kills++;
  if (hero.riftT <= 0) hero.rift = Math.min(100, hero.rift + 0.75 * (1 + 0.25 * pl('overclock')) * (f.elite ? 20 : 1));
  if (gems.length < 650) gems.push({ x: f.x, z: f.z, v: f.def.xp * (1 + time / 400), pulled: false });
  else {
    const g = gems[Math.floor(Math.random() * gems.length)] as Gem;
    g.v += f.def.xp;
  }
  if (f.elite) gems.push({ x: f.x + 0.5, z: f.z, v: 0, pulled: false, chest: true });
  if (f.elite || Math.random() < 0.012) gems.push({ x: f.x - 0.4, z: f.z, v: 0, pulled: false, heal: true });
  const col = f.elite ? 0xffd84a : f.def.color;
  fx.burst({ at: { x: f.x, y: 0.6, z: f.z }, n: f.elite ? 60 : PHONE ? 5 : 8, color: col, speed: 5, up: 2, life: 0.45, size: 0.14, grav: 4 });
  if (f.def.splits) for (let i = 0; i < 3; i++) spawnFoe('drone', f.x + rand(-0.6, 0.6), f.z + rand(-0.6, 0.6));
  if (Math.random() < 0.35) synth.play({ wave: 'square', freq: rand(600, 900), to: 120, dur: 0.06, vol: 0.03 });
}

const dmgLog: string[] = [];
function hurtHero(n: number, fromX: number, fromZ: number): void {
  if (hero.inv > 0 || hero.dead) return;
  const dmg = Math.round(n * (1 + time / 600));
  hero.hp -= dmg;
  if (TEST) dmgLog.push(`${time.toFixed(1)}:${dmg}@${Math.round(fromX - hero.x)},${Math.round(fromZ - hero.z)}`);
  hero.inv = 0.9;
  floats.spawn(`-${dmg}`, new THREE.Vector3(hero.x, 2, hero.z), 'bad');
  synth.play(SFX.hurt());
  shake.add(0.35);
  flash('#ff2060', 0.2, 200);
  const d = Math.hypot(hero.x - fromX, hero.z - fromZ) || 1;
  hero.vx += ((hero.x - fromX) / d) * 6;
  hero.vz += ((hero.z - fromZ) / d) * 6;
  if (hero.hp <= 0) {
    hero.dead = true;
    endRun(false);
  }
}

// ---------------------------------------------------------------- weapons
function nearestFoe(r: number, x = hero.x, z = hero.z): Foe | null {
  let best: Foe | null = null;
  let bd = r * r;
  for (const f of query(x, z, r, qbuf)) {
    const d = (f.x - x) ** 2 + (f.z - z) ** 2;
    if (d < bd) {
      bd = d;
      best = f;
    }
  }
  return best;
}
const wl = (id: string): number => weapons.get(id)?.lvl ?? 0;

function cutOrbs(x: number, z: number, r: number, arcDir?: number, arcCos = -1): void {
  for (const o of orbs) {
    const dx = o.x - x;
    const dz = o.z - z;
    const d = Math.hypot(dx, dz);
    if (d > r || o.life <= 0) continue;
    if (arcDir !== undefined && d > 0.01 && (dx * Math.sin(arcDir) + dz * Math.cos(arcDir)) / d < arcCos) continue;
    o.life = 0;
    fx.burst({ at: { x: o.x, y: 0.8, z: o.z }, n: 4, color: 0xffe23f, speed: 3, life: 0.25, size: 0.1, grav: 0 });
  }
}

function fireArc(): void {
  const lvl = wl('arc');
  const evo = evolved.has('evo_arc');
  const r = (evo ? 3.8 : 3.0 + 0.1 * lvl) * stat.area;
  const dmg = (evo ? 32 : 14 * (1 + 0.25 * (lvl - 1)));
  const t = nearestFoe(7);
  const dir = t ? Math.atan2(t.x - hero.x, t.z - hero.z) : hero.face;
  hero.face = dir;
  swing = 1;
  const dirs = evo ? [dir] : lvl >= 3 ? [dir, dir + Math.PI] : [dir];
  for (const a of dirs) {
    const g = new THREE.Group();
    const mat = additive(evo ? 0x9dfbff : 0x5ff3ff, 0.95);
    const m = new THREE.Mesh(evo ? fullArcGeo : arcGeo, mat);
    m.rotation.y = -Math.PI / 2;
    g.add(m);
    g.position.set(hero.x, 0.7, hero.z);
    g.rotation.y = a;
    g.scale.setScalar(r);
    spawnFx(g, mat, 0.2, 'arc', r * 0.75, r);
    for (const f of query(hero.x, hero.z, r, qbuf).slice()) {
      const dx = f.x - hero.x;
      const dz = f.z - hero.z;
      const d = Math.hypot(dx, dz) || 1;
      if (!evo && (dx * Math.sin(a) + dz * Math.cos(a)) / d < -0.27) continue;
      hitFoe(f, dmg, evo ? -4 : 4);
    }
    if (boss && Math.hypot(boss.x - hero.x, boss.z - hero.z) < r + 2) damageBoss(dmg * stat.dmg);
    cutOrbs(hero.x, hero.z, r, evo ? undefined : a, -0.27);
  }
  synth.play(SFX.swing(1.3));
}

function fireNova(): void {
  const lvl = wl('nova');
  const evo = evolved.has('evo_nova');
  const r = (evo ? 6 : 3 * (1 + 0.3 * (lvl - 1))) * stat.area;
  const dmg = evo ? 34 : 10 * (1 + 0.3 * (lvl - 1));
  const mat = additive(0xffe45f, 0.9);
  const m = new THREE.Mesh(novaGeo, mat);
  m.position.set(hero.x, 0.25, hero.z);
  spawnFx(m, mat, 0.35, 'nova', 0.3, r);
  for (const f of query(hero.x, hero.z, r, qbuf).slice()) hitFoe(f, dmg, 6);
  if (boss && Math.hypot(boss.x - hero.x, boss.z - hero.z) < r + 2) damageBoss(dmg * stat.dmg);
  cutOrbs(hero.x, hero.z, r);
  pulseR = 0.01;
  if (evo) {
    const zm = additive(0xff8a3d, 0.35);
    const z = new THREE.Mesh(novaGeo, zm);
    z.position.set(hero.x, 0.08, hero.z);
    z.scale.setScalar(r * 0.7);
    scene.add(z);
    zones.push({ x: hero.x, z: hero.z, r: r * 0.7, t: 1.6, dmg: 12, m: z });
  }
  synth.play({ wave: 'sine', freq: 220, to: 60, dur: 0.25, vol: 0.18 });
}

function fireChain(): void {
  const lvl = wl('chain');
  const evo = evolved.has('evo_chain');
  let jumps = evo ? 10 : 3 + (lvl - 1);
  const dmg = 10 * (1 + 0.2 * (lvl - 1)) * (evo ? 1.6 : 1);
  let cur: { x: number; z: number } = hero;
  const hit = new Set<Foe>();
  const pts: number[] = [hero.x, 1, hero.z];
  while (jumps-- > 0) {
    let best: Foe | null = null;
    let bd = 25;
    for (const f of query(cur.x, cur.z, 5, qbuf)) {
      if (hit.has(f)) continue;
      const d = (f.x - cur.x) ** 2 + (f.z - cur.z) ** 2;
      if (d < bd) {
        bd = d;
        best = f;
      }
    }
    if (!best) break;
    hit.add(best);
    // jagged segment
    const sx = cur.x;
    const sz = cur.z;
    for (let k = 1; k <= 3; k++) pts.push(sx + (best.x - sx) * (k / 4) + rand(-0.3, 0.3), 1 + rand(-0.3, 0.3), sz + (best.z - sz) * (k / 4) + rand(-0.3, 0.3));
    pts.push(best.x, 1, best.z);
    hitFoe(best, dmg);
    cur = { x: best.x, z: best.z };
  }
  if (hit.size) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    const mat = new THREE.LineBasicMaterial({ color: 0xc8b4ff, transparent: true, blending: THREE.AdditiveBlending });
    spawnFx(new THREE.Line(geo, mat), mat, 0.18, 'line');
    synth.play({ wave: 'sawtooth', freq: 1800, to: 400, dur: 0.1, vol: 0.05, filter: 4000 });
  }
  if (boss && Math.hypot(boss.x - hero.x, boss.z - hero.z) < 7) damageBoss(dmg * stat.dmg * 0.7);
}

function fireLance(): void {
  const lvl = wl('lance');
  const evo = evolved.has('evo_lance');
  const n = evo ? 6 : lvl;
  const dmg = 22 * (1 + 0.25 * (lvl - 1));
  // aim at the toughest foe in range
  let tgt: { x: number; z: number } | null = boss && Math.hypot(boss.x - hero.x, boss.z - hero.z) < 12 ? boss : null;
  if (!tgt) {
    let hp = 0;
    for (const f of query(hero.x, hero.z, 10, qbuf))
      if (f.hp > hp) {
        hp = f.hp;
        tgt = f;
      }
  }
  if (!tgt) return;
  const base = Math.atan2(tgt.x - hero.x, tgt.z - hero.z);
  const len = 11 * stat.area;
  for (let i = 0; i < n; i++) {
    const a = base + (n > 1 ? (i / (n - 1) - 0.5) * (evo ? 1.2 : 0.5) : 0);
    const mat = additive(0x7dff8a, 1);
    const m = new THREE.Mesh(beamGeo, mat);
    m.position.set(hero.x, 0.9, hero.z);
    m.rotation.y = a;
    m.scale.set(0.5, 1, len);
    spawnFx(m, mat, 0.22, 'beam');
    const sx = Math.sin(a);
    const sz = Math.cos(a);
    for (const f of query(hero.x + sx * len * 0.5, hero.z + sz * len * 0.5, len * 0.5 + 1, qbuf).slice()) {
      const px = f.x - hero.x;
      const pz = f.z - hero.z;
      const along = px * sx + pz * sz;
      const perp = Math.abs(px * sz - pz * sx);
      if (along > 0 && along < len && perp < 0.5 + f.def.radius * f.scale) hitFoe(f, dmg, 1, hero.x, hero.z, evo);
    }
    if (boss) {
      const px = boss.x - hero.x;
      const pz = boss.z - hero.z;
      const along = px * sx + pz * sz;
      if (along > 0 && along < len && Math.abs(px * sz - pz * sx) < 2.4) damageBoss(dmg * stat.dmg * (evo ? 2 : 1));
    }
  }
  synth.play({ wave: 'square', freq: 1400, to: 2400, dur: 0.12, vol: 0.05 });
}

function dropMines(): void {
  const lvl = wl('mines');
  const evo = evolved.has('evo_mines');
  for (let i = 0; i < (evo ? 2 : lvl); i++) {
    const m = new THREE.Mesh(mineGeo, mineMat);
    const x = hero.x + rand(-0.8, 0.8);
    const z = hero.z + rand(-0.8, 0.8);
    m.position.set(x, 0.3, z);
    scene.add(m);
    mines.push({ m, x, z, life: 7, arm: 0.4, grav: evo ? 0 : -1 });
  }
}

function mineTick(dt: number): void {
  const lvl = wl('mines');
  const evo = evolved.has('evo_mines');
  for (const mi of mines) {
    mi.life -= dt;
    mi.arm -= dt;
    mi.m.rotation.y += dt * 4;
    mi.m.scale.setScalar(1 + Math.sin(time * 10) * 0.15);
    if (mi.grav > 0) {
      mi.grav -= dt;
      for (const f of query(mi.x, mi.z, 4.5, qbuf)) {
        f.x += (mi.x - f.x) * dt * 3;
        f.z += (mi.z - f.z) * dt * 3;
      }
      if (Math.random() < 0.5) fx.burst({ at: { x: mi.x + rand(-3, 3), y: 0.4, z: mi.z + rand(-3, 3) }, n: 1, color: 0xff8a3d, speed: 0.2, life: 0.3, size: 0.15, grav: 0 });
      if (mi.grav <= 0) mi.life = -1;
      continue;
    }
    const trig = mi.arm <= 0 && (query(mi.x, mi.z, 0.8, qbuf).length > 0 || (boss && Math.hypot(boss.x - mi.x, boss.z - mi.z) < 2.6));
    if (trig && evo && mi.grav < 0) {
      mi.grav = 0.7;
      continue;
    }
    if (trig || mi.life <= 0) {
      if (trig) {
        const r = (evo ? 3.8 : 2.2 * (1 + 0.2 * (lvl - 1))) * stat.area;
        for (const f of query(mi.x, mi.z, r, qbuf).slice()) hitFoe(f, evo ? 40 : 18 * (1 + 0.2 * (lvl - 1)), 5, mi.x, mi.z);
        if (boss && Math.hypot(boss.x - mi.x, boss.z - mi.z) < r + 2) damageBoss(18 * stat.dmg);
        const mat = additive(0xff8a3d, 0.9);
        const ring = new THREE.Mesh(novaGeo, mat);
        ring.position.set(mi.x, 0.3, mi.z);
        spawnFx(ring, mat, 0.3, 'nova', 0.2, r);
        fx.burst({ at: { x: mi.x, y: 0.5, z: mi.z }, n: 16, color: 0xff8a3d, speed: 7, life: 0.4, size: 0.15 });
        synth.play({ wave: 'sine', freq: 160, to: 50, dur: 0.2, vol: 0.12 });
      }
      mi.life = -1;
    }
  }
  if (evo) for (const mi of mines) if (mi.life < 0 && mi.grav !== -1 && mi.grav <= 0 && mi.m.parent) {
    // gravity well detonation
    const r = 3.8 * stat.area;
    for (const f of query(mi.x, mi.z, r, qbuf).slice()) hitFoe(f, 40, 6, mi.x, mi.z);
    const mat = additive(0xff8a3d, 0.9);
    const ring = new THREE.Mesh(novaGeo, mat);
    ring.position.set(mi.x, 0.3, mi.z);
    spawnFx(ring, mat, 0.35, 'nova', 0.2, r);
  }
  mines = mines.filter((mi) => {
    if (mi.life > 0 || mi.grav > 0) return true;
    scene.remove(mi.m);
    return false;
  });
}

let swing = 0;
function weaponsTick(dt: number): void {
  for (const [id, w] of weapons) {
    if (id === 'orbit') continue;
    w.cd -= dt;
    if (w.cd > 0) continue;
    const base = { arc: 0.85, nova: evolved.has('evo_nova') ? 1.4 : 2.4, chain: 1.4, lance: 1.8, mines: 1.0 }[id] ?? 1;
    if (id === 'arc') {
      if (!nearestFoe(7) && !boss) {
        w.cd = 0.1;
        continue;
      }
      fireArc();
    } else if (id === 'nova') fireNova();
    else if (id === 'chain') fireChain();
    else if (id === 'lance') fireLance();
    else if (id === 'mines') {
      if (Math.hypot(hero.vx, hero.vz) < 1) {
        w.cd = 0.2;
        continue;
      }
      dropMines();
    }
    w.cd = base * stat.cd * (id === 'arc' && evolved.has('evo_arc') ? 0.8 : 1);
  }
  mineTick(dt);
  // orbit shards
  const ol = wl('orbit');
  const evo = evolved.has('evo_orbit');
  const n = ol ? (evo ? 8 : 1 + ol) : 0;
  const r = (evo ? 2.6 + Math.sin(time * 1.5) * 0.8 : 2.0) * stat.area;
  const dmg = 8 * (1 + 0.15 * (ol - 1)) * (evo ? 1.5 : 1);
  for (let i = 0; i < shards.length; i++) {
    const m = shards[i] as THREE.Mesh;
    m.visible = i < n;
    if (!m.visible) continue;
    const a = time * (evo ? 4.4 : 3.2) + (i / n) * Math.PI * 2;
    const x = hero.x + Math.cos(a) * r;
    const z = hero.z + Math.sin(a) * r;
    m.position.set(x, 0.8, z);
    m.rotation.y = -a;
    for (const f of query(x, z, 0.55, qbuf)) {
      if (time - f.orbitHit < 0.35) continue;
      f.orbitHit = time;
      hitFoe(f, dmg, 2, hero.x, hero.z);
    }
    cutOrbs(x, z, 0.6);
    if (boss && Math.hypot(boss.x - x, boss.z - z) < 2.4 && Math.floor(time * 4) !== Math.floor((time - dt) * 4)) damageBoss(dmg * stat.dmg);
  }
  // burning zones
  for (const z of zones) {
    z.t -= dt;
    (z.m.material as THREE.MeshBasicMaterial).opacity = Math.max(0, z.t / 1.6) * 0.4;
    if (Math.floor(time * 4) !== Math.floor((time - dt) * 4)) for (const f of query(z.x, z.z, z.r, qbuf).slice()) hitFoe(f, z.dmg);
  }
  zones = zones.filter((z) => {
    if (z.t > 0) return true;
    scene.remove(z.m);
    return false;
  });
}

// ---------------------------------------------------------------- foes update
const m4 = new THREE.Matrix4();
const q4 = new THREE.Quaternion();
const e4 = new THREE.Euler();
const v4 = new THREE.Vector3();
const s4 = new THREE.Vector3();
const c4 = new THREE.Color();
function foesTick(dt: number): void {
  const edt = dt * (hero.riftT > 0 ? 0.35 : 1);
  rebuildGrid();
  for (const f of foes) {
    if (!f.alive) continue;
    const dx = hero.x - f.x;
    const dz = hero.z - f.z;
    const d = Math.hypot(dx, dz) || 1;
    let sp = f.def.speed * (1 + time / 900);
    if (f.def.ranged && d < 7) sp *= -0.4;
    f.vx = damp(f.vx, (dx / d) * sp, 3, edt);
    f.vz = damp(f.vz, (dz / d) * sp, 3, edt);
    // separation (cheap: check own cell only)
    const c = grid.get(key(Math.floor(f.x / CELL), Math.floor(f.z / CELL)));
    if (c && c.length > 1) {
      for (let i = 0; i < Math.min(6, c.length); i++) {
        const o = c[(f.slot + i) % c.length] as Foe;
        if (o === f) continue;
        const ox = f.x - o.x;
        const oz = f.z - o.z;
        const od = Math.hypot(ox, oz);
        const min = (f.def.radius + o.def.radius) * 0.9;
        if (od < min && od > 0.001) {
          f.x += (ox / od) * (min - od) * 0.3;
          f.z += (oz / od) * (min - od) * 0.3;
        }
      }
    }
    f.x += f.vx * edt;
    f.z += f.vz * edt;
    f.spin += edt * (f.def.id === 'dart' ? 6 : 2);
    f.flash = Math.max(0, f.flash - dt);
    if (d < 0.5 + f.def.radius * f.scale) hurtHero(f.def.dmg, f.x, f.z);
    if (f.def.ranged) {
      f.shootT -= edt;
      if (f.shootT <= 0 && d < 11) {
        f.shootT = 3.2;
        orbs.push({ x: f.x, z: f.z, vx: (dx / d) * 4.5, vz: (dz / d) * 4.5, life: 5, dmg: 7 });
      }
    }
    // recycle foes left far behind
    if (d > 32 && !f.elite) {
      const a = Math.atan2(dz, dx) + rand(-0.5, 0.5);
      f.x = hero.x + Math.cos(a) * 18;
      f.z = hero.z + Math.sin(a) * 15;
    }
  }
  // compact dead
  if (foes.some((f) => !f.alive)) {
    foes = foes.filter((f) => f.alive);
    for (const p of pools.values()) {
      p.list = p.list.filter((f) => f.alive);
      p.list.forEach((f, i) => (f.slot = i));
    }
  }
  // orbs
  for (const o of orbs) {
    o.x += o.vx * edt;
    o.z += o.vz * edt;
    o.life -= edt;
    if (Math.hypot(o.x - hero.x, o.z - hero.z) < 0.55 && o.life > 0) {
      hurtHero(o.dmg, o.x, o.z);
      o.life = 0;
    }
  }
  orbs = orbs.filter((o) => o.life > 0);
}

function renderFoes(): void {
  for (const p of pools.values()) {
    let i = 0;
    for (const f of p.list) {
      const s = f.scale * (f.flash > 0 ? 1.18 : 1);
      e4.set(f.spin * 0.7, f.spin, 0);
      q4.setFromEuler(e4);
      m4.compose(v4.set(f.x, 0.7 * f.scale + Math.sin(f.spin * 2) * 0.08, f.z), q4, s4.set(s, s, s));
      p.core.setMatrixAt(i, m4);
      p.wire.setMatrixAt(i, m4);
      const col = f.elite ? 0xffd84a : f.def.color;
      p.core.setColorAt(i, f.flash > 0 ? c4.setRGB(3, 3, 3) : c4.set(col).multiplyScalar(0.22));
      p.wire.setColorAt(i, f.flash > 0 ? c4.setRGB(2, 2, 2) : c4.set(col).multiplyScalar(1.4));
      i++;
    }
    p.core.count = p.wire.count = i;
    p.core.instanceMatrix.needsUpdate = p.wire.instanceMatrix.needsUpdate = true;
    if (p.core.instanceColor) p.core.instanceColor.needsUpdate = true;
    if (p.wire.instanceColor) p.wire.instanceColor.needsUpdate = true;
  }
  let i = 0;
  for (const o of orbs) {
    if (i >= 400) break;
    m4.compose(v4.set(o.x, 0.8, o.z), q4.identity(), s4.set(1, 1, 1));
    orbMesh.setMatrixAt(i++, m4);
  }
  orbMesh.count = i;
  orbMesh.instanceMatrix.needsUpdate = true;
  i = 0;
  for (const g of gems) {
    if (g.chest) continue;
    if (i >= 700) break;
    const s = g.heal ? 2.8 : g.v >= 20 ? 2.2 : g.v >= 5 ? 1.5 : 1;
    e4.set(0, time * 3 + g.x, 0);
    q4.setFromEuler(e4);
    m4.compose(v4.set(g.x, 0.35 + Math.sin(time * 4 + g.z) * 0.08, g.z), q4, s4.set(s, s * 1.4, s));
    gemMesh.setMatrixAt(i, m4);
    gemMesh.setColorAt(i, c4.set(g.heal ? 0xff2850 : g.v >= 20 ? 0xff4fe0 : g.v >= 5 ? 0x7dff8a : 0x5ff3ff));
    i++;
  }
  gemMesh.count = i;
  gemMesh.instanceMatrix.needsUpdate = true;
  if (gemMesh.instanceColor) gemMesh.instanceColor.needsUpdate = true;
  const chest = gems.find((g) => g.chest);
  if (chest) {
    if (!chestMesh.parent) scene.add(chestMesh);
    chestMesh.position.set(chest.x, 0.6 + Math.sin(time * 3) * 0.15, chest.z);
    chestMesh.rotation.y = time * 1.5;
  } else if (chestMesh.parent) scene.remove(chestMesh);
}

// ---------------------------------------------------------------- xp & level up
const xpNeed = (l: number): number => Math.floor(4 + l * 4 + l * l * 0.45);
function gemsTick(dt: number): void {
  const mr = stat.magnet;
  for (const g of gems) {
    const dx = hero.x - g.x;
    const dz = hero.z - g.z;
    const d = Math.hypot(dx, dz);
    if (d < mr || g.pulled) {
      g.pulled = true;
      const sp = Math.max(8, 20 - d);
      g.x += (dx / (d || 1)) * Math.min(d, sp * dt);
      g.z += (dz / (d || 1)) * Math.min(d, sp * dt);
    }
    if (d < 0.5) {
      if (g.chest) {
        g.v = -1;
        openChest();
        continue;
      }
      if (g.heal) {
        const h = Math.min(30, hero.maxHp - hero.hp);
        hero.hp += h;
        if (h > 0) floats.spawn(`+${Math.round(h)}`, new THREE.Vector3(hero.x, 2, hero.z), 'heal');
        synth.play(SFX.buy());
      }
      hero.xp += g.v;
      g.v = -1;
      if (Math.random() < 0.3) synth.play(SFX.coin(1 + Math.min(1, hero.xp / xpNeed(hero.lvl))));
    }
  }
  gems = gems.filter((g) => g.v >= 0);
  while (hero.xp >= xpNeed(hero.lvl)) {
    hero.xp -= xpNeed(hero.lvl);
    hero.lvl++;
    pendingLevels++;
  }
  if (pendingLevels > 0 && mode === 'play') {
    pendingLevels--;
    openPick('LEVEL UP', false);
  }
}

function eligible(): Upg[] {
  const out: Upg[] = [];
  const wCount = weapons.size;
  const pCount = passives.size;
  for (const u of UPGRADES) {
    if (u.kind === 'evo') {
      const [w, p] = u.from as [string, string];
      if (!evolved.has(u.id) && wl(w) >= MAX_LVL && pl(p) >= 1) out.push(u);
    } else if (u.kind === 'weapon') {
      const l = wl(u.id);
      if (evolved.has(`evo_${u.id}`)) continue;
      if ((l > 0 && l < MAX_LVL) || (l === 0 && wCount < SLOTS)) out.push(u);
    } else {
      const l = pl(u.id);
      if ((l > 0 && l < MAX_LVL) || (l === 0 && pCount < SLOTS)) out.push(u);
    }
  }
  return out;
}

function levelOf(u: Upg): number {
  return u.kind === 'weapon' ? wl(u.id) : u.kind === 'passive' ? pl(u.id) : 0;
}

let pickEl: HTMLDivElement | null = null;
function openPick(title: string, chest: boolean): void {
  mode = 'pick';
  const el_ = eligible();
  const evos = el_.filter((u) => u.kind === 'evo');
  const rest = shuffle(el_.filter((u) => u.kind !== 'evo'));
  const n = pl('luck') ? 4 : 3;
  const choices = [...(chest ? evos : evos.slice(0, 1)), ...rest].slice(0, n);
  synth.play(SFX.level());
  flash(chest ? '#ffd84a' : '#5ff3ff', 0.25, 300);
  const cards = choices
    .map((u) => {
      const l = levelOf(u);
      const tag = u.kind === 'evo' ? 'EVOLUTION' : `${u.kind === 'weapon' ? 'Weapon' : 'Passive'} · ${l ? `Lv ${l}→${l + 1}` : 'NEW'}`;
      return `<div class="px-card ${u.kind === 'evo' ? 'r3' : l ? 'r1' : 'r2'}" data-act="pick" data-id="${u.id}" style="border-color:${u.color};box-shadow:0 0 22px ${u.color}55">
        <div class="ic" style="color:${u.color};text-shadow:0 0 12px ${u.color}">${u.icon}</div><div class="nm">${u.name}</div>
        <div class="tg" style="color:${u.color}">${tag}</div><div class="tx">${u.text(l + 1)}</div></div>`;
    })
    .join('');
  pickEl = screen(
    `<h2 style="color:${chest ? '#ffd84a' : '#5ff3ff'};text-shadow:0 0 18px currentColor">${title}</h2>
     <div class="px-row">${cards || '<p>Fully built! Take a heal.</p>'}</div>
     <div class="px-row"><button class="px-b ghost" data-act="reroll" ${rerolls <= 0 || chest ? 'disabled' : ''}>⟳ Reroll (${rerolls})</button>
     <button class="px-b ghost" data-act="skip">Skip · +25 HP</button></div>
     <div style="font-size:22px">${loadout()}</div>`,
    'radial-gradient(ellipse at center, rgba(40, 6, 70, 0.78), rgba(4, 0, 14, 0.92))',
    {
      pick: (t) => {
        apply(t.dataset.id as string);
        closePick();
      },
      reroll: () => {
        if (rerolls <= 0) return;
        rerolls--;
        pickEl?.remove();
        openPick(title, chest);
      },
      skip: () => {
        hero.hp = Math.min(hero.maxHp, hero.hp + 25);
        closePick();
      },
    },
  );
}
function closePick(): void {
  pickEl?.remove();
  pickEl = null;
  mode = 'play';
}
function openChest(): void {
  banner('CHEST', '', '#ffd84a');
  setTimeout(() => {
    if (mode === 'play') openPick('CHEST — choose a gift', true);
    else pendingLevels++;
  }, 250);
}

function apply(id: string): void {
  const u = UPGRADES.find((x) => x.id === id) as Upg;
  if (u.kind === 'weapon') {
    const w = weapons.get(id);
    if (w) w.lvl++;
    else weapons.set(id, { lvl: 1, cd: 0.3 });
  } else if (u.kind === 'passive') {
    passives.set(id, pl(id) + 1);
    if (id === 'vitality') {
      hero.maxHp += 20;
      hero.hp += 20;
    }
  } else {
    evolved.add(id);
    banner(u.name, 'EVOLVED', u.color);
    flash(u.color, 0.45, 500);
  }
}

function loadout(): string {
  const w = [...weapons.entries()].map(([id, x]) => {
    const u = UPGRADES.find((y) => y.id === (evolved.has(`evo_${id}`) ? `evo_${id}` : id)) as Upg;
    return `<span style="color:${u.color};text-shadow:0 0 8px ${u.color}">${u.icon}<sup style="font-size:11px">${evolved.has(`evo_${id}`) ? '★' : x.lvl}</sup></span>`;
  });
  const p = [...passives.entries()].map(([id, l]) => {
    const u = UPGRADES.find((y) => y.id === id) as Upg;
    return `<span>${u.icon}<sup style="font-size:11px">${l}</sup></span>`;
  });
  return `${w.join(' ')} &nbsp;·&nbsp; ${p.join(' ')}`;
}

// ---------------------------------------------------------------- hero
function heroTick(dt: number): void {
  hero.inv = Math.max(0, hero.inv - dt);
  hero.hp = Math.min(hero.maxHp, hero.hp + (0.4 + 0.3 * pl('vitality')) * dt);
  const sp = stat.speed;
  hero.vx = damp(hero.vx, input.moveX * sp, 14, dt);
  hero.vz = damp(hero.vz, input.moveY * sp, 14, dt);
  hero.x += hero.vx * dt;
  hero.z += hero.vz * dt;
  if (Math.hypot(input.moveX, input.moveY) > 0.2 && swing <= 0) hero.face = Math.atan2(input.moveX, input.moveY);
  if (input.pressed('rift') && hero.rift >= 100 && hero.riftT <= 0) {
    hero.rift = 0;
    hero.riftT = 5;
    synth.rate = 0.7;
    synth.play(SFX.slow());
    flash('#ff4fe0', 0.45, 500);
    banner('RIFT', 'time bends', '#ff4fe0');
    shake.add(0.6);
    for (const f of query(hero.x, hero.z, 7, qbuf).slice()) hitFoe(f, 30, 9);
    cutOrbs(hero.x, hero.z, 9);
    pulseR = 0.01;
  }
  if (hero.riftT > 0) {
    hero.riftT -= dt;
    if (hero.riftT <= 0) synth.rate = 1;
  }
}

// ---------------------------------------------------------------- loop
const hud = el('div', 'px-hud');
hud.innerHTML = `
  <div style="position:fixed;left:0;right:0;top:0;height:8px;background:rgba(0,0,0,.6)"><i data-xp style="position:absolute;inset:0;transform-origin:left;background:linear-gradient(90deg,#5ff3ff,#ff4fe0);box-shadow:0 0 12px #ff4fe0"></i></div>
  <div style="width:min(30vw,240px);margin-top:6px;display:flex;flex-direction:column;gap:4px">
    <div class="px-bar" style="height:12px;--c:linear-gradient(90deg,#ff2b6b,#ff8ad6)"><i data-hp></i></div>
    <div style="font-size:13px" data-lvl></div><div style="font-size:18px" data-load></div>
  </div>
  <div style="text-align:center;flex:1;margin-top:6px"><div data-time style="font-size:28px;letter-spacing:.08em;text-shadow:0 0 12px #ff4fe0"></div>
    <div data-boss style="display:none;margin:4px auto 0;width:min(46vw,440px)"><div style="font-size:13px;letter-spacing:.2em" data-bossname></div>
    <div class="px-bar" style="height:12px;--c:linear-gradient(90deg,#5ff3ff,#ff4fe0)"><i data-bosshp></i></div></div></div>
  <div style="display:flex;gap:10px;align-items:center;margin-top:6px"><span data-kills style="font-size:16px"></span><button class="px-pause" data-pause>II</button></div>`;
document.body.appendChild(hud);
const h$ = <T extends HTMLElement>(s: string): T => hud.querySelector(s) as T;
const hudXp = h$('[data-xp]');
const hudHp = h$('[data-hp]');
const hudLvl = h$('[data-lvl]');
const hudLoad = h$('[data-load]');
const hudTime = h$('[data-time]');
const hudKills = h$('[data-kills]');
const hudBoss = h$('[data-boss]');
const hudBossHp = h$('[data-bosshp]');
const hudBossName = h$('[data-bossname]');
h$('[data-pause]').addEventListener('click', () => pause());
hud.style.display = 'none';
const vignette = el('div', 'px-vignette');
document.body.appendChild(vignette);
let loadoutKey = '';

function fxTick(dt: number): void {
    for (const f of fxs) {
      f.t += dt;
      const k = f.t / f.max;
      f.mat.opacity = Math.max(0, 1 - k);
      if (f.kind === 'arc') {
        f.o.scale.setScalar(f.s0 + (f.s1 - f.s0) * Math.min(1, k * 2.5));
        f.o.rotation.y += dt * 9;
      } else if (f.kind === 'nova') f.o.scale.setScalar(f.s0 + (f.s1 - f.s0) * Math.min(1, k * 1.6));
      else if (f.kind === 'beam') f.o.scale.x = 0.5 * (1 - k);
    }
    for (let i = fxs.length - 1; i >= 0; i--) {
      const f = fxs[i] as Fx;
      if (f.t >= f.max) {
        scene.remove(f.o);
        f.mat.dispose();
        if (f.kind === 'line') ((f.o as THREE.Line).geometry as THREE.BufferGeometry).dispose();
        fxs.splice(i, 1);
      }
    }
}

const game: Game & { paused: boolean } = {
  paused: false,
  tick(dt: number): void {
    input.poll();
    if (mode !== 'play') return;
    time += dt;
    heroTick(dt);
    spawnTick(dt);
    foesTick(dt);
    bossTick(dt);
    weaponsTick(dt);
    gemsTick(dt);
    fxTick(dt);
    if (pulseR > 0) pulseR += dt * 30;
    if (pulseR > 40) pulseR = 0;
    if (time >= RUN_SECONDS + 60 && !boss && bossesDone >= 2) endRun(true);
  },
  render(dt: number): void {
    const t = performance.now() / 1000;
    // hero visual
    heroG.position.set(hero.x, Math.sin(t * 6) * 0.04, hero.z);
    heroG.rotation.y = damp(heroG.rotation.y, heroG.rotation.y + (((hero.face - heroG.rotation.y + Math.PI * 3) % (Math.PI * 2)) - Math.PI), 18, dt);
    heroG.rotation.z = -hero.vx * 0.02;
    heroG.rotation.x = hero.vz * 0.02;
    swing = Math.max(0, swing - dt * 6);
    heroBlade.rotation.set(0.9 - swing * 1.8, swing * 3.2, 0.3 + swing * 1.2);
    heroG.visible = !(hero.inv > 0 && Math.floor(t * 20) % 2 === 0);
    heroRing.position.set(hero.x, 0.03, hero.z);
    heroRing.rotation.z = t;
    magnetRing.position.set(hero.x, 0.02, hero.z);
    magnetRing.scale.setScalar(stat.magnet);
    heroLight.position.set(hero.x, 2.2, hero.z);
    heroLight.color.setHex(hero.riftT > 0 ? 0xff4fe0 : 0x5ff3ff);
    floor.position.set(Math.round(hero.x / 10) * 10, 0, Math.round(hero.z / 10) * 10);
    U.uTime.value = t;
    U.uHero.value.set(hero.x, hero.z);
    U.uRift.value = damp(U.uRift.value, hero.riftT > 0 ? 1 : 0, 6, dt);
    U.uPulse.value = pulseR;
    for (const m of monoliths) {
      m.position.set(hero.x * 0.6 + (m.userData.off as THREE.Vector3).x, (m.userData.off as THREE.Vector3).y + Math.sin(t + m.id) * 0.5, hero.z * 0.6 + (m.userData.off as THREE.Vector3).z);
      m.rotation.y += (m.userData.spin as number) * dt;
    }
    renderFoes();
    fx.update(dt);
    floats.update(dt);
    // camera
    const wide = innerWidth / innerHeight;
    const dist = wide < 1.3 ? 20 : PHONE ? 15.5 : 17;
    camera.position.set(hero.x, dist * 0.92, hero.z + dist * 0.55);
    camera.lookAt(hero.x, 0, hero.z - 0.5);
    shake.apply(camera, dt, reducedMotion);
    // hud
    if (mode !== 'title') {
      hudXp.style.transform = `scaleX(${hero.xp / xpNeed(hero.lvl)})`;
      hudHp.style.transform = `scaleX(${Math.max(0, hero.hp / hero.maxHp)})`;
      hudLvl.textContent = `LV ${hero.lvl} · HP ${Math.ceil(hero.hp)}/${hero.maxHp}`;
      const mm = Math.floor(time / 60);
      const ss = Math.floor(time % 60);
      hudTime.textContent = `${mm}:${String(ss).padStart(2, '0')}`;
      hudKills.textContent = `☠ ${hero.kills}`;
      const lk = `${[...weapons.values()].map((w) => w.lvl).join()}|${[...passives.values()].join()}|${evolved.size}`;
      if (lk !== loadoutKey) {
        loadoutKey = lk;
        hudLoad.innerHTML = loadout();
      }
      hudBoss.style.display = boss ? '' : 'none';
      if (boss) {
        hudBossName.textContent = boss.name;
        hudBossHp.style.transform = `scaleX(${Math.max(0, boss.hp / boss.maxHp)})`;
      }
      input.setMeter('rift', hero.riftT > 0 ? hero.riftT / 5 : hero.rift / 100, hero.rift >= 100);
      vignette.style.background =
        hero.riftT > 0
          ? 'radial-gradient(ellipse at center, transparent 45%, rgba(255, 40, 200, 0.35))'
          : hero.hp < hero.maxHp * 0.3
            ? `radial-gradient(ellipse at center, transparent 50%, rgba(255, 0, 60, ${0.3 + Math.sin(t * 6) * 0.1}))`
            : 'radial-gradient(ellipse at center, transparent 55%, rgba(0, 0, 0, 0.55))';
    }
    composer.render(dt);
  },
  resize(w: number, h: number): void {
    composer.setSize(w, h);
    bloom.resolution.set(w * bloomScale, h * bloomScale);
  },
};
composer.setPixelRatio(Math.min(devicePixelRatio, PHONE ? 1.5 : 2));

// ---------------------------------------------------------------- flow
const N = (m: number, w: OscillatorType = 'sawtooth', d = 1, v = 0.12): [number, OscillatorType, number, number] => [m, w, d, v];
const MUSIC: [number, OscillatorType, number, number][][] = [];
const bassline = [33, 33, 45, 33, 36, 36, 48, 36, 31, 31, 43, 31, 38, 38, 50, 40];
const arp = [69, 72, 76, 79, 72, 76, 79, 84, 67, 71, 74, 79, 69, 74, 77, 81];
for (let i = 0; i < 32; i++) {
  const step: [number, OscillatorType, number, number][] = [N(bassline[i % 16] as number, 'sawtooth', 1, 0.16)];
  if (i % 2 === 0) step.push(N(arp[(i / 2) % 16 | 0] as number, 'square', 1, 0.035));
  if (i % 4 === 0) step.push(N(28, 'sine', 1, 0.3));
  MUSIC.push(step);
}
const BOSS_MUSIC = MUSIC.map((s, i) => (i % 4 === 2 ? [...s, N(84 + (i % 8), 'square', 0.5, 0.03)] : s));

function newRun(): void {
  for (const f of foes) f.alive = false;
  foes = [];
  for (const p of pools.values()) p.list = [];
  orbs = [];
  gems = [];
  for (const m of mines) scene.remove(m.m);
  mines = [];
  for (const z of zones) scene.remove(z.m);
  zones = [];
  if (boss) scene.remove(boss.g);
  boss = null;
  weapons.clear();
  passives.clear();
  evolved.clear();
  weapons.set('arc', { lvl: 1, cd: 0.5 });
  Object.assign(hero, { x: 0, z: 0, vx: 0, vz: 0, face: 0, hp: 120, maxHp: 120, inv: 0, rift: 0, riftT: 0, lvl: 1, xp: 0, kills: 0, dead: false });
  time = 0;
  spawnAcc = 0;
  nextElite = 60;
  nextSwarm = 120;
  bossesDone = 0;
  rerolls = 2;
  pendingLevels = 0;
  mode = 'play';
  hud.style.display = '';
  synth.rate = 1;
  synth.music(MUSIC, 124);
  banner('SURVIVE 10:00', 'move — your blades swing on their own', '#5ff3ff');
}

function endRun(win: boolean): void {
  if (mode === 'over') return;
  mode = 'over';
  synth.play(win ? SFX.level() : SFX.boom());
  const b = Math.max(best(), Math.floor(time));
  localStorage.setItem('tg-proto-rift-best', String(b));
  setTimeout(() => {
    screen(
      `<h1 style="color:${win ? '#5ff3ff' : '#ff4fe0'};text-shadow:0 0 24px currentColor">${win ? 'RIFT SEALED' : 'SIGNAL LOST'}</h1>
       <p>Survived <b>${Math.floor(time / 60)}:${String(Math.floor(time % 60)).padStart(2, '0')}</b> · level ${hero.lvl} · ${hero.kills} foes · best ${Math.floor(b / 60)}:${String(b % 60).padStart(2, '0')}</p>
       <div style="font-size:24px">${loadout()}</div>
       <div class="px-row"><button class="px-b" data-act="retry" style="background:#ff4fe0">Run again ↺</button>
       <a class="px-b ghost" href="../index.html" style="text-decoration:none;display:inline-flex;align-items:center">All prototypes</a></div>`,
      'radial-gradient(ellipse at center, rgba(40, 6, 70, 0.8), rgba(2, 0, 8, 0.95))',
      { retry: (t) => { t.closest('.px-screen')?.remove(); newRun(); } },
    );
  }, win ? 600 : 1200);
}

let pauseEl: HTMLDivElement | null = null;
function pause(): void {
  if (mode !== 'play' || pauseEl) return;
  mode = 'pick';
  pauseEl = screen(
    `<h2>Paused</h2><p class="px-help">Steer with one thumb anywhere on the screen. Weapons fire automatically; blade arcs and novas also erase enemy shots.<br/>
     Kills charge the ⟁ RIFT button: 5 s of slowed time, faster weapons and a shockwave.<br/>Max out a weapon and own its partner passive to unlock an EVOLUTION.</p>
     <div style="font-size:22px">${loadout()}</div>
     <div class="px-row"><button class="px-b" data-act="resume" style="background:#ff4fe0">Resume</button><button class="px-b ghost" data-act="restart">Restart</button>
     <a class="px-b ghost" href="../index.html" style="text-decoration:none;display:inline-flex;align-items:center">All prototypes</a></div>`,
    'rgba(5, 0, 15, 0.8)',
    {
      resume: () => {
        pauseEl?.remove();
        pauseEl = null;
        mode = 'play';
      },
      restart: () => {
        pauseEl?.remove();
        pauseEl = null;
        newRun();
      },
    },
  );
}
addEventListener('keydown', (e) => {
  if (e.key === 'p' || e.key === 'Escape') pause();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden && !TEST) pause();
});

function title(): void {
  screen(
    `<div style="font-size:13px;letter-spacing:.3em;opacity:.8">TEMPO GUARD · DIRECTION B</div>
     <h1 style="color:#5ff3ff;text-shadow:0 0 18px #5ff3ff, 0 0 40px #ff4fe0">NEON RIFT</h1>
     <p class="px-blurb">A synthwave void full of glowing geometry. One-thumb horde survival: steer, and your blades fight on their own. Draft a build from 6 weapons and 8 passives, evolve them, and outlast two bosses across 10 minutes.</p>
     <p class="px-help">Touch: drag anywhere to move · ⟁ Rift when charged<br/>Keys: WASD · Space = Rift &nbsp;|&nbsp; Gamepad supported</p>
     <div class="px-row"><button class="px-b" data-act="go" style="font-size:20px;padding:12px 34px;background:#ff4fe0">Enter the Rift ▶</button>
     <a class="px-b ghost" href="../index.html" style="text-decoration:none;display:inline-flex;align-items:center">All prototypes</a></div>
     <p class="px-help">Best survival: ${Math.floor(best() / 60)}:${String(best() % 60).padStart(2, '0')}</p>`,
    'radial-gradient(ellipse at 50% 60%, rgba(30, 0, 60, 0.35), rgba(2, 0, 8, 0.85))',
    { go: (t) => { t.closest('.px-screen')?.remove(); newRun(); } },
  );
}

// attract mode behind the title
for (let i = 0; i < 60; i++) spawnFoe(pick(['drone', 'dart', 'splitter', 'spitter']), rand(-14, 14), rand(-10, 8));
runLoop(stage, game);
title();
(window as unknown as { __rift: unknown }).__rift = {
  hero, game, foes: () => foes, setTime: (t: number) => { time = t; nextElite = Math.ceil(t / 60) * 60; nextSwarm = t + 5; },
  dmgLog,
  step: (sec: number) => { for (let i = 0; i < sec * 60; i++) game.tick(1 / 60); },
  give: (id: string) => apply(id), weapons, passives, evolved, boss: () => boss, mode: () => mode,
};
void clamp;
