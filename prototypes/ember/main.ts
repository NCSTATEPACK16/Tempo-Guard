/**
 * Prototype C — EMBER SHRINE
 * Art: painterly dusk ruins floating above a sunset sea of cloud; warm brazier light, ember motes,
 *      swaying grass, rim-lit characters (posterized standard shading, no outlines).
 * Combat: Hades-like action brawler — 3 weapon aspects (blade / spear / gauntlets), each with a
 *      combo attack, a special, a dash-strike; dash with i-frames; a Cast that lodges an Ember Seed.
 *      Telegraphed enemy attacks (ground decals), poise, hit-stop, burn/shield/stun status.
 * Loop: room-by-room. Each door shows its reward (spirit boon, heart, coins, hammer). Three spirits
 *      (Fox fire · Crane wind · Tortoise stone) with slot boons and duo boons, a shrine market,
 *      a mini-boss in room 4, the two-phase Ashen Warden in room 8, then endless Heat.
 */
import * as THREE from 'three';
import { createStage, runLoop, TEST, clamp, damp, angleLerp, rand, pick, shuffle, type Game } from '../shared/engine';
import { Input } from '../shared/input';
import { Synth, SFX } from '../shared/audio';
import { Particles, Trail, FloatText, Shake, loadGLB } from '../shared/fx';
import { bakeRig, rot, type BakedRig } from '../shared/rig';
import { banner, flash, screen, el, reducedMotion } from '../shared/ui';
import { RW, RD, painterly, buildBase, buildRoom, sky, grassUniforms, type Room } from './env';
import { ASPECTS, BOONS, SPIRITS, RARITY, FOES, encounter, type Aspect, type Boon, type FoeDef, type Spirit } from './data';
import heroUrl from '../assets/ember_hero.glb?url';
import shadeUrl from '../assets/ember_shade.glb?url';
import propsUrl from '../assets/ember_props.glb?url';

const stage = createStage({ fov: 38, clear: 0x2a1830 });
const { scene, camera, renderer } = stage;
const PHONE = stage.tier === 'phone';
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
scene.fog = new THREE.Fog(0xa86a7a, 30, 80);

const input = new Input([
  { id: 'attack', label: 'Attack', glyph: '⚔', size: 90, at: [18, 26], keys: ['j', 'z'], pad: [2, 7], color: '#ffb06a' },
  { id: 'special', label: 'Special', glyph: '✦', size: 70, at: [124, 16], keys: ['k', 'x'], pad: [3, 6], color: '#ffd86a' },
  { id: 'dash', label: 'Dash', glyph: '➶', size: 66, at: [30, 134], keys: [' ', 'shift', 'l'], pad: [0, 5], color: '#9be8ff' },
  { id: 'cast', label: 'Cast', glyph: '✹', size: 56, at: [128, 112], keys: ['e', 'c', 'q'], pad: [1, 4], color: '#ff7a3a' },
]);
const synth = new Synth();
const fx = new Particles(scene, PHONE ? 420 : 800);
const motes = new Particles(scene, PHONE ? 120 : 220);
const trail = new Trail(scene, 0xffc080, 14, 0.15);
const floats = new FloatText(stage.ui, camera);
const shake = new Shake();
const tmpV = new THREE.Vector3();
const tmpV2 = new THREE.Vector3();

// ---------------------------------------------------------------- lights: low sun + cool sky fill
const sun = new THREE.DirectionalLight(0xffc28a, 2.2);
sun.position.set(-9, 14, -7);
sun.castShadow = true;
sun.shadow.mapSize.set(PHONE ? 1024 : 2048, PHONE ? 1024 : 2048);
sun.shadow.camera.left = sun.shadow.camera.bottom = -13;
sun.shadow.camera.right = sun.shadow.camera.top = 13;
sun.shadow.bias = -0.0005;
scene.add(sun, sun.target);
scene.add(new THREE.HemisphereLight(0x8a9cff, 0x4a2a2a, 1.0));
const backRim = new THREE.DirectionalLight(0xff6a8a, 1.1);
backRim.position.set(8, 6, -10);
scene.add(backRim);
sky(scene);

// ---------------------------------------------------------------- materials
const glowMat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
const heroMat = painterly(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 }), 0xffb070, 0.6);
const propMat = painterly(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading: true }), 0xff9a60, 0.35);
const additive = (color: number, opacity = 1): THREE.MeshBasicMaterial =>
  new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
const MAT = {
  teleBase: new THREE.MeshBasicMaterial({ color: 0xff3a2a, transparent: true, opacity: 0.22, depthWrite: false }),
  teleFill: new THREE.MeshBasicMaterial({ color: 0xff5a2a, transparent: true, opacity: 0.42, depthWrite: false }),
  wave: additive(0xff9a3a, 0.9),
  seed: additive(0xffb040),
  bolt: additive(0x7fe0ff),
  fire: additive(0xff5a20),
  zone: additive(0xff6a20, 0.35),
  shield: additive(0xa8e07a, 0.25),
  orb: additive(0xffe0a0),
  spear: new THREE.MeshStandardMaterial({ color: 0xd8d0c0, metalness: 0.6, roughness: 0.3, emissive: 0x3a2a10 }),
};
const GEO = {
  disc: new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2),
  ring: new THREE.RingGeometry(0.93, 1, 48).rotateX(-Math.PI / 2),
  plane: new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0, -0.5),
  ball: new THREE.SphereGeometry(1, 12, 8),
  wave: new THREE.RingGeometry(0.7, 1.15, 20, 1, Math.PI * 0.18, Math.PI * 0.64).rotateX(-Math.PI / 2).rotateY(Math.PI / 2),
  spear: new THREE.CylinderGeometry(0.05, 0.05, 1.9, 6).rotateX(Math.PI / 2),
  spearHead: new THREE.ConeGeometry(0.14, 0.4, 4).rotateX(Math.PI / 2).translate(0, 0, 1.1),
};

// ---------------------------------------------------------------- HUD
const hud = el('div', 'px-hud');
hud.innerHTML = `
  <div style="width:min(34vw,300px);display:flex;flex-direction:column;gap:5px">
    <div class="px-bar" style="height:15px;--c:linear-gradient(90deg,#b3262d,#ff7a5b)"><i data-hp></i><i data-sh style="--c:rgba(168,224,122,.85)"></i></div>
    <div style="display:flex;gap:10px;font-size:13px;align-items:center"><span data-hptx></span><span data-seeds style="color:#ffb040"></span><span data-revive></span></div>
    <div data-boons style="display:flex;gap:4px;flex-wrap:wrap;font-size:17px"></div>
  </div>
  <div style="text-align:center;flex:1">
    <div data-room style="font-size:19px;letter-spacing:.06em"></div>
    <div data-boss style="display:none;margin:4px auto 0;width:min(44vw,420px)">
      <div style="font-size:13px" data-bossname></div>
      <div class="px-bar" style="height:12px;--c:linear-gradient(90deg,#7a1414,#ff6a3d)"><i data-bosshp></i></div>
    </div>
  </div>
  <div style="display:flex;gap:10px;align-items:center"><span data-coins style="font-size:18px;color:#ffd86a">◈ 0</span><button class="px-pause" data-pause>II</button></div>`;
document.body.appendChild(hud);
const q = <T extends HTMLElement>(s: string): T => hud.querySelector(s) as T;
const hudHp = q('[data-hp]');
const hudSh = q('[data-sh]');
const hudHpTx = q('[data-hptx]');
const hudSeeds = q('[data-seeds]');
const hudRevive = q('[data-revive]');
const hudBoons = q('[data-boons]');
const hudRoom = q('[data-room]');
const hudCoins = q('[data-coins]');
const hudBoss = q('[data-boss]');
const hudBossHp = q('[data-bosshp]');
const hudBossName = q('[data-bossname]');
q('[data-pause]').addEventListener('click', () => pause());
hud.style.display = 'none';
const vignette = el('div', 'px-vignette');
vignette.style.background = 'radial-gradient(ellipse at 50% 50%, transparent 55%, rgba(30, 8, 20, 0.55))';
document.body.appendChild(vignette);
const fade = el('div', 'px-flash');
Object.assign(fade.style, { background: '#120814', opacity: '0', transition: 'opacity 0.28s', zIndex: '11' });
document.body.appendChild(fade);
const kbHelp = el('div', 'px-help px-kb', 'Move WASD · J Attack · K Special · Space Dash · E Cast · P pause');
Object.assign(kbHelp.style, { position: 'fixed', bottom: '10px', left: '50%', transform: 'translateX(-50%)', zIndex: '7' });
document.body.appendChild(kbHelp);
addEventListener('keydown', (e) => {
  if (e.key === 'p' || e.key === 'Escape') pause();
});

// ---------------------------------------------------------------- state
type Mode = 'title' | 'play' | 'menu' | 'over';
let mode: Mode = 'title';
let time = 0;
let freeze = 0;
let heroSrc!: THREE.Object3D;
let shadeSrc!: THREE.Object3D;
let propsSrc!: THREE.Object3D;
let heroRig!: BakedRig;
let room: Room | null = null;
let roomNo = 0;
let roomKind: 'fight' | 'market' | 'boss' | 'mini' = 'fight';
let waves: string[][] = [];
let waveIdx = 0;
let waveDelay = 0;
let cleared = false;
let coins = 0;
let aspect: Aspect = ASPECTS[0] as Aspect;
let rewardOrb: { x: number; z: number; kind: string; mesh: THREE.Mesh; t: number } | null = null;
let doorRewards: string[] = [];
let thisReward = 'fox';
let transitioning = false;
const stats = { kills: 0, rooms: 0, dmg: 0 };

interface Owned { id: string; r: number }
const boons = new Map<string, Owned>(); // slot -> boon (attack/special/dash/cast); passives keyed by id
const hammers = new Set<string>();
const bo = (id: string): number => {
  for (const b of boons.values()) if (b.id === id) return RARITY[b.r]?.mul ?? 1;
  return 0;
};
const has = (id: string): boolean => bo(id) > 0;
const hasSpirit = (s: Spirit): boolean => [...boons.values()].some((b) => BOONS.find((x) => x.id === b.id)?.spirit === s);

interface Hero {
  x: number; z: number; vx: number; vz: number; face: number;
  hp: number; maxHp: number; shield: number; revive: number;
  state: 'free' | 'atk' | 'spec' | 'dash' | 'cast' | 'hurt' | 'dead' | 'leap';
  t: number; combo: number; buffered: boolean; hitDone: boolean; dstrike: boolean;
  dashCharges: number; dashT: number; sinceDash: number; iframes: number; invuln: number;
  specCd: number; seeds: number; seedT: number; spearOut: boolean;
  walk: number; leapFrom: [number, number]; leapTo: [number, number]; dashHit: Set<Foe>;
}
const hero: Hero = {
  x: 0, z: 0, vx: 0, vz: 0, face: Math.PI, hp: 100, maxHp: 100, shield: 0, revive: 1, state: 'free', t: 0, combo: 0,
  buffered: false, hitDone: false, dstrike: false, dashCharges: 1, dashT: 0, sinceDash: 9, iframes: 0, invuln: 0,
  specCd: 0, seeds: 1, seedT: 0, spearOut: false, walk: 0, leapFrom: [0, 0], leapTo: [0, 0], dashHit: new Set(),
};

interface Foe {
  def: FoeDef; rig: BakedRig; mat: THREE.MeshStandardMaterial;
  x: number; z: number; vx: number; vz: number; face: number;
  hp: number; maxHp: number; shield: number; shieldMesh: THREE.Mesh | null;
  state: 'spawn' | 'move' | 'wind' | 'act' | 'recover' | 'stun' | 'dead';
  t: number; cd: number; atk: string; burn: number; burnT: number; burnTick: number;
  flash: number; tele: Tele[]; aim: number; ax: number; az: number; hit: boolean; strafe: number; phase: number; summonT: number;
  token: boolean;
}
const foes: Foe[] = [];
let boss: Foe | null = null;

interface Tele { kind: 'circle' | 'sector' | 'line'; x: number; z: number; r: number; ang: number; half: number; w: number; base: THREE.Mesh; fill: THREE.Mesh; geo?: THREE.BufferGeometry }
interface Proj {
  kind: 'wave' | 'spear' | 'seed' | 'bolt' | 'fire';
  x: number; z: number; y: number; vx: number; vz: number; t: number; life: number; dmg: number; r: number;
  mesh: THREE.Object3D; hit: Set<Foe>; foe: boolean; back?: boolean; target?: Foe | null; lodged?: number; tx?: number; tz?: number; sx?: number; sz?: number;
}
const projs: Proj[] = [];
interface Zone { x: number; z: number; r: number; t: number; dps: number; mesh: THREE.Mesh; tick: number }
const zones: Zone[] = [];

// ---------------------------------------------------------------- aspects
interface Swing { dur: number; hit: number; r: number; arc: number; dmg: number; lunge: number; heavy?: boolean }
const SWINGS: Record<Aspect['id'], Swing[]> = {
  sword: [
    { dur: 0.3, hit: 0.08, r: 2.4, arc: 115, dmg: 15, lunge: 4 },
    { dur: 0.3, hit: 0.08, r: 2.4, arc: 115, dmg: 15, lunge: 4 },
    { dur: 0.46, hit: 0.15, r: 2.7, arc: 150, dmg: 28, lunge: 6, heavy: true },
  ],
  spear: [
    { dur: 0.28, hit: 0.09, r: 3.5, arc: 34, dmg: 13, lunge: 3 },
    { dur: 0.28, hit: 0.09, r: 3.5, arc: 34, dmg: 13, lunge: 3 },
    { dur: 0.55, hit: 0.2, r: 2.9, arc: 360, dmg: 24, lunge: 0, heavy: true },
  ],
  fists: [
    { dur: 0.16, hit: 0.05, r: 1.8, arc: 90, dmg: 7, lunge: 3 },
    { dur: 0.16, hit: 0.05, r: 1.8, arc: 90, dmg: 7, lunge: 3 },
    { dur: 0.16, hit: 0.05, r: 1.8, arc: 90, dmg: 7, lunge: 3 },
    { dur: 0.16, hit: 0.05, r: 1.8, arc: 90, dmg: 8, lunge: 3 },
    { dur: 0.36, hit: 0.12, r: 2.1, arc: 120, dmg: 18, lunge: 5, heavy: true },
  ],
};
const HAMMERS: { id: string; name: string; icon: string; text: string; only?: Aspect['id'] }[] = [
  { id: 'keen', name: 'Keen Edge', icon: '🔪', text: 'Attack +25% damage.' },
  { id: 'reach', name: 'Long Reach', icon: '📏', text: 'Attack and special range +25%.' },
  { id: 'swift', name: 'Swift Hands', icon: '💨', text: 'Attack 18% faster.' },
  { id: 'power', name: 'Empowered Special', icon: '✦', text: 'Special +50% damage.' },
  { id: 'seedbag', name: 'Seed Pouch', icon: '✹', text: '+1 Ember Seed; seeds recharge 30% faster.' },
  { id: 'tri', name: 'Triple Wave', icon: '🔥', text: 'Blade special fires three flame waves.', only: 'sword' },
  { id: 'recoil', name: 'Thunder Recall', icon: '🔱', text: 'Thrown spear explodes where it lands and when it returns.', only: 'spear' },
  { id: 'magma', name: 'Magma Fists', icon: '🌋', text: 'Leaping Slam leaves burning ground; flurry finisher sends a shockwave.', only: 'fists' },
];

// ---------------------------------------------------------------- setup helpers
function makeHeroRig(): BakedRig {
  const r = bakeRig(heroSrc, 'ember-hero', { body: heroMat, glow: glowMat, tint: { M_Cloak: 0x2a6a8a, M_Leather: 0x8a5a3a } });
  for (const n of ['ArmR', 'ArmL', 'Torso']) (r.j[n] as THREE.Object3D).rotation.order = 'YXZ';
  scene.add(r.root);
  return r;
}

function showAspect(): void {
  const j = heroRig.j;
  (j.W_Sword as THREE.Object3D).visible = aspect.id === 'sword';
  (j.W_Spear as THREE.Object3D).visible = aspect.id === 'spear' && !hero.spearOut;
  (j.W_GauntletL as THREE.Object3D).visible = aspect.id === 'fists';
  (j.W_GauntletR as THREE.Object3D).visible = aspect.id === 'fists';
  trail.setColor(aspect.id === 'spear' ? 0x9be8ff : aspect.id === 'fists' ? 0xb8ff8a : 0xffc080);
}

const maxSeeds = (): number => 1 + (has('tort_cast') ? 1 : 0) + (hammers.has('seedbag') ? 1 : 0);
const maxDash = (): number => 1 + (has('crane_dash') ? 1 : 0);
function recalcMaxHp(): void {
  const before = hero.maxHp;
  hero.maxHp = 100 + Math.round(20 * bo('tort_passive')) + extraHp;
  hero.hp = Math.min(hero.maxHp, hero.hp + Math.max(0, hero.maxHp - before));
}
let extraHp = 0;

function resetHero(): void {
  Object.assign(hero, {
    x: 0, z: RD - 1.6, vx: 0, vz: 0, face: Math.PI, hp: 100, maxHp: 100, shield: 0, revive: 1, state: 'free', t: 0, combo: 0,
    buffered: false, hitDone: false, dstrike: false, dashCharges: 1, dashT: 0, sinceDash: 9, iframes: 0, invuln: 0,
    specCd: 0, seeds: 1, seedT: 0, spearOut: false, walk: 0,
  });
  hero.dashHit = new Set();
  showAspect();
}

// ---------------------------------------------------------------- telegraphs
function tele(kind: Tele['kind'], x: number, z: number, r: number, ang = 0, half = Math.PI, w = 1): Tele {
  let geo: THREE.BufferGeometry | undefined;
  let gBase: THREE.BufferGeometry = GEO.disc;
  if (kind === 'sector') {
    geo = new THREE.CircleGeometry(1, 24, -half, half * 2).rotateX(-Math.PI / 2).rotateY(Math.PI / 2);
    gBase = geo;
  } else if (kind === 'line') gBase = GEO.plane;
  const base = new THREE.Mesh(gBase, MAT.teleBase);
  const fill = new THREE.Mesh(gBase, MAT.teleFill);
  for (const m of [base, fill]) {
    m.position.set(x, 0.04, z);
    m.rotation.y = ang;
    m.renderOrder = 2;
    scene.add(m);
  }
  fill.position.y = 0.05;
  if (kind === 'line') {
    base.scale.set(w, 1, r);
    fill.scale.set(w, 1, 0.01);
  } else {
    base.scale.setScalar(r);
    fill.scale.setScalar(0.01);
  }
  return { kind, x, z, r, ang, half, w, base, fill, geo };
}
function teleProgress(t: Tele, k: number): void {
  if (t.kind === 'line') t.fill.scale.set(t.w, 1, Math.max(0.01, t.r * k));
  else t.fill.scale.setScalar(Math.max(0.01, t.r * k));
}
function teleClear(t: Tele): void {
  scene.remove(t.base, t.fill);
  t.geo?.dispose();
}
function inTele(t: Tele, px: number, pz: number, pad = 0.35): boolean {
  const dx = px - t.x;
  const dz = pz - t.z;
  if (t.kind === 'circle') return Math.hypot(dx, dz) <= t.r + pad;
  if (t.kind === 'sector') {
    const d = Math.hypot(dx, dz);
    if (d > t.r + pad) return false;
    if (d < 0.6) return true;
    let a = Math.atan2(dx, dz) - t.ang;
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return Math.abs(a) <= t.half + 0.1;
  }
  // line along ang from origin, length r, width w (three.js rotation.y: local -z → world)
  const fx = -Math.sin(t.ang);
  const fz = -Math.cos(t.ang);
  const along = dx * fx + dz * fz;
  const across = Math.abs(dx * fz - dz * fx);
  return along >= -0.4 && along <= t.r + pad && across <= t.w / 2 + pad;
}

// ---------------------------------------------------------------- foes
function spawnFoe(kind: string, x?: number, z?: number): Foe {
  const def = FOES[kind] as FoeDef;
  const mat = painterly(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, emissive: 0x000000 }), 0x9a7aff, 0.7);
  const rig = bakeRig(shadeSrc, `shade-${kind}`, { body: mat, glow: glowMat, tint: def.tint });
  for (const n of ['ArmR', 'ArmL', 'Torso']) (rig.j[n] as THREE.Object3D).rotation.order = 'YXZ';
  rig.root.scale.setScalar(def.scale);
  if (def.float) {
    (rig.j.LegL as THREE.Object3D).visible = false;
    (rig.j.LegR as THREE.Object3D).visible = false;
  }
  scene.add(rig.root);
  let px = x ?? 0;
  let pz = z ?? 0;
  if (x === undefined || z === undefined) {
    for (let k = 0; k < 20; k++) {
      px = rand(-RW + 1.8, RW - 1.8);
      pz = rand(-RD + 1.8, RD - 1.8);
      if (Math.hypot(px - hero.x, pz - hero.z) > 4.5 && !blocked(px, pz, 1)) break;
    }
  }
  const heat = Math.max(0, roomNo - 8);
  const hpMul = 1 + roomNo * 0.07 + heat * 0.16;
  const hp = Math.round(def.hp * hpMul);
  const f: Foe = {
    def, rig, mat, x: px, z: pz, vx: 0, vz: 0, face: Math.atan2(hero.x - px, hero.z - pz), hp, maxHp: hp, shield: 0, shieldMesh: null,
    state: 'spawn', t: def.ai === 'boss' ? 1.6 : 0.8, cd: rand(0.6, 1.6), atk: '', burn: 0, burnT: 0, burnTick: 0, flash: 0, tele: [],
    aim: 0, ax: 0, az: 0, hit: false, strafe: Math.random() < 0.5 ? 1 : -1, phase: 1, summonT: 8, token: false,
  };
  foes.push(f);
  fx.burst({ at: { x: px, y: 0.2, z: pz }, n: 18, color: 0x8a5aff, speed: 3, up: 3, life: 0.7, size: 0.16, grav: -2 });
  if (def.ai === 'boss' || kind === 'miniboss') {
    boss = f;
    hudBoss.style.display = '';
    hudBossName.textContent = def.name;
  }
  return f;
}

function removeFoe(f: Foe): void {
  for (const t of f.tele) teleClear(t);
  f.tele.length = 0;
  scene.remove(f.rig.root);
  f.mat.dispose();
  if (f.shieldMesh) f.rig.root.remove(f.shieldMesh);
  const i = foes.indexOf(f);
  if (i >= 0) foes.splice(i, 1);
  if (boss === f) {
    boss = null;
    hudBoss.style.display = 'none';
  }
}

function blocked(x: number, z: number, r: number): boolean {
  if (!room) return false;
  for (const c of room.colliders) if (Math.hypot(x - c.x, z - c.z) < c.r + r) return true;
  return false;
}
function collide(o: { x: number; z: number }, r: number): void {
  o.x = clamp(o.x, -RW + r, RW - r);
  o.z = clamp(o.z, -RD + r, RD - r);
  if (!room) return;
  for (const c of room.colliders) {
    const dx = o.x - c.x;
    const dz = o.z - c.z;
    const d = Math.hypot(dx, dz);
    const m = c.r + r;
    if (d < m && d > 0.0001) {
      o.x = c.x + (dx / d) * m;
      o.z = c.z + (dz / d) * m;
    }
  }
}

const tokensMax = (): number => 2 + Math.floor(roomNo / 4);
const tokensUsed = (): number => foes.filter((f) => f.token).length;

// ---------------------------------------------------------------- damage
function hitStop(s: number): void {
  if (!reducedMotion) freeze = Math.max(freeze, s);
}

function damageFoe(f: Foe, dmg: number, o: { kb?: number; fromX?: number; fromZ?: number; burn?: number; stun?: number; heavy?: boolean; src?: string } = {}): void {
  if (f.state === 'dead' || f.state === 'spawn') return;
  let d = dmg;
  if (f.burnT > 0 && has('fox_passive')) d *= 1 + 0.15 * bo('fox_passive');
  d = Math.round(d);
  if (f.shield > 0) {
    const a = Math.min(f.shield, d);
    f.shield -= a;
    d -= a;
    if (f.shield <= 0 && f.shieldMesh) {
      f.rig.root.remove(f.shieldMesh);
      f.shieldMesh = null;
      fx.burst({ at: { x: f.x, y: 1, z: f.z }, n: 14, color: 0xa8e07a, speed: 5, life: 0.4, size: 0.12 });
    }
  }
  f.hp -= d;
  stats.dmg += d;
  f.flash = 0.12;
  const crit = d >= 25;
  floats.spawn(String(d), tmpV.set(f.x, 1.6 * f.def.scale + 0.4, f.z), crit ? 'crit' : 'small');
  fx.burst({ at: { x: f.x, y: 0.9 * f.def.scale, z: f.z }, n: o.heavy ? 14 : 7, color: o.burn ? 0xff7a2a : 0xffe0b0, speed: 5, life: 0.35, size: 0.1 });
  if (o.burn) {
    f.burn = Math.max(f.burn, o.burn);
    f.burnT = 3;
  }
  const fx0 = o.fromX ?? hero.x;
  const fz0 = o.fromZ ?? hero.z;
  const dx = f.x - fx0;
  const dz = f.z - fz0;
  const dl = Math.hypot(dx, dz) || 1;
  const heavyFoe = f.def.ai === 'brute' || f.def.ai === 'boss';
  const kb = (o.kb ?? 0) * (heavyFoe ? 0.25 : 1);
  if (kb > 0) {
    f.vx += (dx / dl) * kb;
    f.vz += (dz / dl) * kb;
    if (has('duo_firestorm') && f.burnT > 0 && kb > 2) {
      for (const g of foes) if (g !== f && Math.hypot(g.x - f.x, g.z - f.z) < 2.2) damageFoe(g, 20, { fromX: f.x, fromZ: f.z, burn: 4 });
      fx.burst({ at: { x: f.x, y: 0.6, z: f.z }, n: 20, color: 0xff7a2a, speed: 6, life: 0.5, size: 0.16 });
    }
  }
  if (o.stun && f.def.ai !== 'boss') {
    interrupt(f);
    f.state = 'stun';
    f.t = o.stun;
  } else if (!heavyFoe && (f.state === 'move' || f.state === 'wind' || f.state === 'recover') && f.def.ai !== 'bomber') {
    // light foes flinch; their wind-up is cancelled
    interrupt(f);
    f.state = 'stun';
    f.t = o.heavy ? 0.45 : 0.22;
  }
  synth.play(o.heavy ? SFX.heavy() : SFX.hit(1 + Math.random() * 0.2));
  if (f.hp <= 0) killFoe(f);
}

function interrupt(f: Foe): void {
  for (const t of f.tele) teleClear(t);
  f.tele.length = 0;
  f.token = false;
}

function killFoe(f: Foe): void {
  f.state = 'dead';
  interrupt(f);
  stats.kills++;
  const gain = f.def.gems + (roomNo > 8 ? 1 : 0);
  coins += gain;
  floats.spawn(`+${gain}◈`, tmpV.set(f.x, 1.2, f.z), 'small', 0.7);
  fx.burst({ at: { x: f.x, y: 0.8, z: f.z }, n: f.def.ai === 'boss' ? 90 : 30, color: 0x8a5aff, speed: 6, up: 4, life: 0.9, size: 0.18, grav: -1 });
  fx.burst({ at: { x: f.x, y: 0.8, z: f.z }, n: 16, color: 0xff9a3a, speed: 4, up: 5, life: 1.1, size: 0.12, grav: -2 });
  synth.play(SFX.coin(1 + Math.random() * 0.3));
  shake.add(f.def.ai === 'boss' ? 1 : 0.15);
  if (f.def.ai === 'boss' || f.def.kind === 'miniboss') {
    hitStop(0.25);
    flash('#ffd8a0', 0.6, 400);
    for (const g of [...foes]) if (g !== f) killFoe(g);
  }
  removeFoe(f);
}

function hurtHero(dmg: number, fromX: number, fromZ: number): void {
  if (hero.state === 'dead' || hero.iframes > 0 || hero.invuln > 0) return;
  if (has('crane_passive') && Math.random() < 0.08 * bo('crane_passive')) {
    floats.spawn('DODGE', tmpV.set(hero.x, 2, hero.z), 'heal');
    hero.invuln = 0.3;
    return;
  }
  let d = dmg * (1 + Math.max(0, roomNo - 8) * 0.06);
  if (has('tort_passive')) d *= 1 - 0.08 * bo('tort_passive');
  d = Math.round(d);
  if (hero.shield > 0) {
    const a = Math.min(hero.shield, d);
    hero.shield -= a;
    d -= a;
    if (hero.shield <= 0 && has('duo_magma')) {
      for (const f of [...foes]) if (Math.hypot(f.x - hero.x, f.z - hero.z) < 3) damageFoe(f, 30, { burn: 5, kb: 6 });
      fx.burst({ at: { x: hero.x, y: 0.5, z: hero.z }, n: 40, color: 0xff6a20, speed: 7, life: 0.6, size: 0.2 });
    }
  }
  if (d <= 0) {
    synth.play(SFX.block());
    hero.invuln = 0.4;
    return;
  }
  hero.hp -= d;
  floats.spawn(`-${d}`, tmpV.set(hero.x, 2, hero.z), 'bad');
  hero.invuln = 0.9;
  const dx = hero.x - fromX;
  const dz = hero.z - fromZ;
  const l = Math.hypot(dx, dz) || 1;
  hero.vx = (dx / l) * 7;
  hero.vz = (dz / l) * 7;
  if (hero.state !== 'leap') {
    hero.state = 'hurt';
    hero.t = 0;
  }
  synth.play(SFX.hurt());
  shake.add(0.45);
  hitStop(0.06);
  flash('#ff3a2a', 0.25, 220);
  if (hero.hp <= 0) {
    if (hero.revive > 0) {
      hero.revive--;
      hero.hp = Math.round(hero.maxHp * 0.5);
      hero.invuln = 2;
      banner('EMBER REBORN', 'the shrine refuses your death — once', '#ffb040');
      for (const f of [...foes]) if (Math.hypot(f.x - hero.x, f.z - hero.z) < 4) damageFoe(f, 20, { kb: 9 });
      fx.burst({ at: { x: hero.x, y: 0.8, z: hero.z }, n: 60, color: 0xffb040, speed: 8, up: 4, life: 1, size: 0.2 });
      synth.play(SFX.level());
      return;
    }
    hero.hp = 0;
    hero.state = 'dead';
    hero.t = 0;
    setTimeout(gameOver, 1400);
  }
}

// ---------------------------------------------------------------- hero actions
function nearestFoe(x: number, z: number, maxD: number, dirX?: number, dirZ?: number): Foe | null {
  let best: Foe | null = null;
  let bs = Infinity;
  for (const f of foes) {
    if (f.state === 'dead' || f.state === 'spawn') continue;
    const dx = f.x - x;
    const dz = f.z - z;
    const d = Math.hypot(dx, dz);
    if (d > maxD) continue;
    let s = d;
    if (dirX !== undefined && dirZ !== undefined && (dirX || dirZ)) {
      const dot = (dx * dirX + dz * dirZ) / (d || 1);
      if (dot < 0.2) continue;
      s = d * (1.6 - dot);
    }
    if (s < bs) {
      bs = s;
      best = f;
    }
  }
  return best;
}

/** Face the move stick, else the nearest foe (touch-friendly auto aim). */
function aim(range: number): void {
  const mx = input.moveX;
  const mz = input.moveY;
  const moving = Math.hypot(mx, mz) > 0.3;
  const t = moving ? nearestFoe(hero.x, hero.z, range, mx, mz) : nearestFoe(hero.x, hero.z, range);
  if (t) hero.face = Math.atan2(t.x - hero.x, t.z - hero.z);
  else if (moving) hero.face = Math.atan2(mx, mz);
}

const atkSpeed = (): number => (hammers.has('swift') ? 1.18 : 1);
const reachMul = (): number => (hammers.has('reach') ? 1.25 : 1);
function atkMul(): number {
  return (1 + 0.3 * bo('fox_attack') + 0.2 * bo('crane_attack') + 0.2 * bo('tort_attack')) * (hammers.has('keen') ? 1.25 : 1);
}
function specMul(): number {
  return (1 + 0.5 * bo('fox_special') + 0.4 * bo('crane_special') + 0.35 * bo('tort_special')) * (hammers.has('power') ? 1.5 : 1);
}

function startAttack(combo: number): void {
  const sw = SWINGS[aspect.id];
  hero.combo = combo % sw.length;
  hero.state = 'atk';
  hero.t = 0;
  hero.hitDone = false;
  hero.buffered = false;
  hero.dstrike = hero.sinceDash < 0.2;
  aim(5);
  synth.play(SFX.swing(aspect.id === 'fists' ? 1.4 : aspect.id === 'spear' ? 0.8 : 1));
}

function resolveSwing(): void {
  const sw = SWINGS[aspect.id][hero.combo] as Swing;
  const ds = hero.dstrike;
  const r = (sw.r + (ds ? 0.6 : 0)) * reachMul();
  const arc = ((ds ? Math.max(sw.arc, 120) : sw.arc) * Math.PI) / 180 / 2;
  const fxv = Math.sin(hero.face);
  const fzv = Math.cos(hero.face);
  let hits = 0;
  for (const f of [...foes]) {
    const dx = f.x - hero.x;
    const dz = f.z - hero.z;
    const d = Math.hypot(dx, dz) - f.def.radius * 0.6;
    if (d > r) continue;
    const dot = (dx * fxv + dz * fzv) / (Math.hypot(dx, dz) || 1);
    if (arc < Math.PI && Math.acos(clamp(dot, -1, 1)) > arc + 0.15) continue;
    hits++;
    const dmg = sw.dmg * atkMul() * (ds ? 1.6 : 1);
    damageFoe(f, dmg, {
      kb: (sw.heavy ? 6 : 2.5) + (has('crane_attack') ? 3 * bo('crane_attack') : 0),
      burn: has('fox_attack') ? 3 + 2 * bo('fox_attack') : 0,
      heavy: sw.heavy || ds,
    });
    if (has('tort_attack')) hero.shield = Math.min(30, hero.shield + 1 * Math.ceil(bo('tort_attack')));
  }
  // attacks cut enemy bolts
  for (const p of projs) {
    if (!p.foe) continue;
    const dx = p.x - hero.x;
    const dz = p.z - hero.z;
    if (Math.hypot(dx, dz) < r && (arc >= Math.PI || (dx * fxv + dz * fzv) / (Math.hypot(dx, dz) || 1) > Math.cos(arc + 0.2))) {
      p.life = 0;
      fx.burst({ at: { x: p.x, y: 1, z: p.z }, n: 8, color: 0xffffff, speed: 4, life: 0.25, size: 0.08 });
    }
  }
  if (aspect.id === 'fists' && sw.heavy && hammers.has('magma')) {
    for (const f of [...foes]) if (Math.hypot(f.x - hero.x, f.z - hero.z) < 3.2) damageFoe(f, 10 * atkMul(), { burn: 4, kb: 3 });
    ring(hero.x, hero.z, 3.2, 0xff6a20);
  }
  if (hits) {
    hitStop(sw.heavy || ds ? 0.08 : 0.04);
    shake.add(sw.heavy ? 0.3 : 0.1);
  }
  if (sw.heavy && aspect.id === 'spear') ring(hero.x, hero.z, r, 0x9be8ff);
}

function startSpecial(): void {
  if (hero.specCd > 0) return;
  if (aspect.id === 'spear' && hero.spearOut) {
    const sp = projs.find((p) => p.kind === 'spear');
    if (sp) {
      sp.back = true;
      sp.hit.clear();
    }
    return;
  }
  aim(9);
  hero.state = aspect.id === 'fists' ? 'leap' : 'spec';
  hero.t = 0;
  hero.hitDone = false;
  if (aspect.id === 'fists') {
    const t = nearestFoe(hero.x, hero.z, 6);
    const tx = t ? t.x - Math.sin(hero.face) * 0.6 : hero.x + Math.sin(hero.face) * 3.5;
    const tz = t ? t.z - Math.cos(hero.face) * 0.6 : hero.z + Math.cos(hero.face) * 3.5;
    hero.leapFrom = [hero.x, hero.z];
    hero.leapTo = [clamp(tx, -RW + 0.6, RW - 0.6), clamp(tz, -RD + 0.6, RD - 0.6)];
    hero.specCd = 1.3;
    synth.play(SFX.dash());
  }
}

function fireSpecial(): void {
  const fxv = Math.sin(hero.face);
  const fzv = Math.cos(hero.face);
  if (aspect.id === 'sword') {
    const angs = hammers.has('tri') ? [-0.32, 0, 0.32] : [0];
    for (const a of angs) {
      const m = new THREE.Mesh(GEO.wave, MAT.wave);
      m.scale.setScalar(1.4 * reachMul());
      const ang = hero.face + a;
      projs.push({ kind: 'wave', x: hero.x + Math.sin(ang) * 0.8, z: hero.z + Math.cos(ang) * 0.8, y: 0.8, vx: Math.sin(ang) * 15, vz: Math.cos(ang) * 15, t: 0, life: 0.6 * reachMul(), dmg: 22 * specMul(), r: 1.2 * reachMul(), mesh: m, hit: new Set(), foe: false });
      scene.add(m);
    }
    hero.specCd = 0.9;
    synth.play(SFX.heavy());
  } else if (aspect.id === 'spear') {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(GEO.spear, MAT.spear), new THREE.Mesh(GEO.spearHead, MAT.spear));
    scene.add(g);
    projs.push({ kind: 'spear', x: hero.x + fxv * 0.6, z: hero.z + fzv * 0.6, y: 1, vx: fxv * 18, vz: fzv * 18, t: 0, life: 99, dmg: 20 * specMul(), r: 0.9, mesh: g, hit: new Set(), foe: false, back: false, sx: hero.x, sz: hero.z });
    hero.spearOut = true;
    showAspect();
    synth.play(SFX.swing(0.6));
  }
}

function slam(): void {
  const r = 2.7 * reachMul();
  for (const f of [...foes]) {
    if (Math.hypot(f.x - hero.x, f.z - hero.z) - f.def.radius * 0.5 < r) {
      damageFoe(f, 30 * specMul(), { kb: 7 + 3 * bo('crane_special'), burn: has('fox_special') ? 5 : 0, stun: has('tort_special') ? 0.8 : 0, heavy: true });
    }
  }
  if (hammers.has('magma')) addZone(hero.x, hero.z, 2.4, 3, 10);
  ring(hero.x, hero.z, r, 0xb8ff8a);
  fx.burst({ at: { x: hero.x, y: 0.2, z: hero.z }, n: 40, color: 0xc8b090, speed: 7, up: 3, life: 0.6, size: 0.16, grav: 8 });
  shake.add(0.6);
  hitStop(0.08);
  synth.play(SFX.boom());
}

function castSeed(): void {
  if (hero.seeds <= 0) {
    synth.play(SFX.deny());
    return;
  }
  hero.seeds--;
  aim(9);
  const t = nearestFoe(hero.x, hero.z, 9);
  const tx = t ? t.x : hero.x + Math.sin(hero.face) * 5;
  const tz = t ? t.z : hero.z + Math.cos(hero.face) * 5;
  const m = new THREE.Mesh(GEO.ball, MAT.seed);
  m.scale.setScalar(0.22);
  scene.add(m);
  projs.push({ kind: 'seed', x: hero.x, z: hero.z, y: 1.2, vx: 0, vz: 0, t: 0, life: 99, dmg: 40, r: 2.4, mesh: m, hit: new Set(), foe: false, target: t, lodged: -1, tx, tz, sx: hero.x, sz: hero.z });
  hero.state = 'cast';
  hero.t = 0;
  synth.play(SFX.swing(1.6));
}

function seedBurst(p: Proj): void {
  const mul = (1 + 0.4 * bo('fox_cast') + 0.2 * bo('crane_cast') + 0.25 * bo('tort_cast'));
  const r = p.r + (has('crane_cast') ? 0.6 : 0);
  for (const f of [...foes]) {
    if (Math.hypot(f.x - p.x, f.z - p.z) - f.def.radius * 0.5 < r) {
      damageFoe(f, p.dmg * mul, { kb: 5, fromX: p.x, fromZ: p.z, burn: has('fox_cast') ? 6 : 0, stun: has('tort_cast') ? 1 : 0, heavy: true });
    }
  }
  ring(p.x, p.z, r, 0xffb040);
  fx.burst({ at: { x: p.x, y: 0.6, z: p.z }, n: 50, color: 0xff8a2a, speed: 7, up: 4, life: 0.7, size: 0.2, grav: 2 });
  shake.add(0.4);
  synth.play(SFX.boom());
}

function addZone(x: number, z: number, r: number, t: number, dps: number): void {
  const m = new THREE.Mesh(GEO.disc, MAT.zone);
  m.position.set(x, 0.05, z);
  m.scale.setScalar(r);
  scene.add(m);
  zones.push({ x, z, r, t, dps, mesh: m, tick: 0 });
}

const rings: { m: THREE.Mesh; t: number; r: number; mat: THREE.MeshBasicMaterial }[] = [];
function ring(x: number, z: number, r: number, color: number): void {
  const mat = additive(color, 0.9);
  const m = new THREE.Mesh(GEO.ring, mat);
  m.position.set(x, 0.08, z);
  m.scale.setScalar(r * 0.3);
  scene.add(m);
  rings.push({ m, t: 0, r, mat });
}

// ---------------------------------------------------------------- hero tick
function heroTick(dt: number): void {
  const h = hero;
  h.t += dt;
  h.sinceDash += dt;
  h.iframes = Math.max(0, h.iframes - dt);
  h.invuln = Math.max(0, h.invuln - dt);
  h.specCd = Math.max(0, h.specCd - dt);
  if (h.dashCharges < maxDash()) {
    h.dashT += dt;
    if (h.dashT >= 0.55) {
      h.dashT = 0;
      h.dashCharges++;
    }
  }
  if (h.seeds < maxSeeds() && !projs.some((p) => p.kind === 'seed' && p.lodged === -1)) {
    h.seedT += dt * (hammers.has('seedbag') ? 1.3 : 1);
    if (h.seedT >= 3.2) {
      h.seedT = 0;
      h.seeds++;
    }
  }
  if (h.state === 'dead') {
    h.vx = damp(h.vx, 0, 6, dt);
    h.vz = damp(h.vz, 0, 6, dt);
    return;
  }
  const mx = input.moveX;
  const mz = input.moveY;
  const mlen = Math.min(1, Math.hypot(mx, mz));
  const speed = 6.2 * (1 + 0.12 * bo('crane_passive'));

  // dash interrupts anything but leap
  if (input.pressed('dash') && h.dashCharges > 0 && h.state !== 'leap' && h.state !== 'dash') {
    h.dashCharges--;
    h.dashT = 0;
    h.state = 'dash';
    h.t = 0;
    h.iframes = 0.24;
    h.dashHit.clear();
    const dir = mlen > 0.2 ? Math.atan2(mx, mz) : h.face;
    h.face = dir;
    h.vx = Math.sin(dir) * 19;
    h.vz = Math.cos(dir) * 19;
    if (has('tort_dash')) h.shield = Math.min(30, h.shield + Math.round(5 * bo('tort_dash')));
    synth.play(SFX.dash());
    fx.burst({ at: { x: h.x, y: 0.3, z: h.z }, n: 10, color: 0x9be8ff, speed: 2, life: 0.35, size: 0.12 });
  }

  switch (h.state) {
    case 'free':
    case 'hurt': {
      if (h.state === 'hurt' && h.t > 0.25) h.state = 'free';
      if (h.state === 'free') {
        h.vx = damp(h.vx, mx * speed * (mlen > 0 ? 1 : 0), 18, dt);
        h.vz = damp(h.vz, mz * speed * (mlen > 0 ? 1 : 0), 18, dt);
        if (mlen > 0.15) h.face = angleLerp(h.face, Math.atan2(mx, mz), 1 - Math.exp(-16 * dt));
        if (input.pressed('attack')) startAttack(0);
        else if (input.pressed('special')) startSpecial();
        else if (input.pressed('cast')) castSeed();
      } else {
        h.vx = damp(h.vx, 0, 8, dt);
        h.vz = damp(h.vz, 0, 8, dt);
      }
      break;
    }
    case 'atk': {
      const sw = SWINGS[aspect.id][h.combo] as Swing;
      const dur = sw.dur / atkSpeed();
      const lunge = h.t < sw.hit / atkSpeed() ? sw.lunge * (h.dstrike ? 2 : 1) : 0;
      h.vx = damp(h.vx, Math.sin(h.face) * lunge, 20, dt);
      h.vz = damp(h.vz, Math.cos(h.face) * lunge, 20, dt);
      if (!h.hitDone && h.t >= sw.hit / atkSpeed()) {
        h.hitDone = true;
        resolveSwing();
      }
      if (input.pressed('attack')) h.buffered = true;
      if (input.pressed('special') && h.hitDone) {
        startSpecial();
        break;
      }
      if (h.t >= dur * 0.7 && h.buffered && h.combo < SWINGS[aspect.id].length - 1) startAttack(h.combo + 1);
      else if (h.t >= dur) {
        h.state = 'free';
        if (h.buffered) startAttack(h.combo + 1 >= SWINGS[aspect.id].length ? 0 : h.combo + 1);
      }
      break;
    }
    case 'spec':
      h.vx = damp(h.vx, 0, 20, dt);
      h.vz = damp(h.vz, 0, 20, dt);
      if (!h.hitDone && h.t >= 0.12) {
        h.hitDone = true;
        fireSpecial();
      }
      if (h.t >= 0.32) h.state = 'free';
      break;
    case 'leap': {
      const k = clamp(h.t / 0.45, 0, 1);
      h.x = h.leapFrom[0] + (h.leapTo[0] - h.leapFrom[0]) * k;
      h.z = h.leapFrom[1] + (h.leapTo[1] - h.leapFrom[1]) * k;
      h.vx = h.vz = 0;
      h.iframes = Math.max(h.iframes, 0.05);
      if (!h.hitDone && k >= 1) {
        h.hitDone = true;
        slam();
      }
      if (h.t >= 0.62) h.state = 'free';
      break;
    }
    case 'cast':
      h.vx = damp(h.vx, 0, 20, dt);
      h.vz = damp(h.vz, 0, 20, dt);
      if (h.t >= 0.2) h.state = 'free';
      break;
    case 'dash': {
      if (has('fox_dash') && Math.floor(h.t / 0.04) !== Math.floor((h.t - dt) / 0.04)) addZone(h.x, h.z, 0.8, 1.8, 8 * bo('fox_dash'));
      for (const f of foes) {
        if (h.dashHit.has(f) || f.state === 'spawn') continue;
        if (Math.hypot(f.x - h.x, f.z - h.z) < f.def.radius + 0.5) {
          h.dashHit.add(f);
          if (has('duo_stonewind')) {
            damageFoe(f, h.shield + 12, { kb: 4 });
            h.shield = Math.min(30, h.shield + 3);
          } else if (has('crane_dash')) damageFoe(f, 10 * bo('crane_dash'), { kb: 4 });
        }
      }
      if (h.t >= 0.17) {
        h.state = 'free';
        h.sinceDash = 0;
        h.vx *= 0.3;
        h.vz *= 0.3;
      }
      if (input.pressed('attack')) {
        h.state = 'free';
        h.sinceDash = 0;
        startAttack(0);
      }
      break;
    }
  }
  if (h.state !== 'leap') {
    h.x += h.vx * dt;
    h.z += h.vz * dt;
  }
  collide(h, 0.45);
  if (Math.hypot(h.vx, h.vz) > 0.5) h.walk += dt * Math.hypot(h.vx, h.vz) * 0.9;
}

// ---------------------------------------------------------------- foe tick
function foeTick(f: Foe, dt: number): void {
  f.t -= dt;
  f.cd -= dt;
  f.flash = Math.max(0, f.flash - dt);
  const dx = hero.x - f.x;
  const dz = hero.z - f.z;
  const d = Math.hypot(dx, dz) || 0.001;
  const toHero = Math.atan2(dx, dz);
  const def = f.def;
  const ai = def.ai;
  const mini = def.kind === 'miniboss';
  // burn
  if (f.burnT > 0) {
    f.burnT -= dt;
    f.burnTick -= dt;
    if (f.burnTick <= 0) {
      f.burnTick = 0.5;
      const bd = Math.round(f.burn * 0.5 * (1 + 0.5 * bo('fox_passive')));
      f.hp -= bd;
      stats.dmg += bd;
      floats.spawn(String(bd), tmpV.set(f.x, 1.4 * def.scale, f.z), 'small', 0.5);
      if (f.hp <= 0) {
        killFoe(f);
        return;
      }
    }
    if (Math.random() < 0.4) fx.burst({ at: { x: f.x, y: 0.9 * def.scale, z: f.z }, n: 1, color: 0xff6a20, speed: 1, up: 2, life: 0.5, size: 0.1, grav: -3 });
  }
  let want = 0;
  let wx = 0;
  let wz = 0;
  const sp = def.speed * (boss === f && f.phase === 2 ? 1.25 : 1);
  switch (f.state) {
    case 'spawn':
      if (f.t <= 0) f.state = 'move';
      break;
    case 'stun':
      if (f.t <= 0) f.state = 'move';
      break;
    case 'move': {
      f.face = angleLerp(f.face, toHero, 1 - Math.exp(-8 * dt));
      const canAtk = f.cd <= 0 && (tokensUsed() < tokensMax() || ai === 'boss' || mini) && hero.state !== 'dead';
      if (ai === 'melee') {
        want = d > 1.4 ? 1 : 0;
        wx = dx / d;
        wz = dz / d;
        if (canAtk && d < 2.1) windUp(f, 'claw');
      } else if (ai === 'archer') {
        if (d < 5) {
          want = 1;
          wx = -dx / d;
          wz = -dz / d;
        } else if (d > 8.5) {
          want = 1;
          wx = dx / d;
          wz = dz / d;
        } else {
          want = 0.6;
          wx = (dz / d) * f.strafe;
          wz = (-dx / d) * f.strafe;
          if (Math.random() < 0.005) f.strafe *= -1;
        }
        if (canAtk && d < 11) windUp(f, 'bolt');
      } else if (ai === 'brute') {
        want = d > 2 ? 1 : 0;
        wx = dx / d;
        wz = dz / d;
        if (canAtk) {
          if (mini && d > 4.5 && Math.random() < 0.5) windUp(f, 'charge');
          else if (d < (mini ? 3.4 : 2.7)) windUp(f, 'slam');
        }
      } else if (ai === 'bomber') {
        want = 1;
        wx = dx / d;
        wz = dz / d;
        if (d < 1.6) windUp(f, 'fuse');
      } else if (ai === 'shaman') {
        if (d < 6) {
          want = 1;
          wx = -dx / d;
          wz = -dz / d;
        } else {
          want = 0.4;
          wx = (dz / d) * f.strafe;
          wz = (-dx / d) * f.strafe;
        }
        if (f.cd <= 0) {
          const ally = foes.find((g) => g !== f && g.shield <= 0 && g.state !== 'spawn' && g.def.ai !== 'shaman');
          if (ally) {
            f.ax = foes.indexOf(ally);
            windUp(f, 'ward');
          } else f.cd = 1;
        }
      } else if (ai === 'boss') {
        want = d > 3 ? 1 : 0.3;
        wx = dx / d;
        wz = dz / d;
        if (f.phase === 1 && f.hp < f.maxHp * 0.5) {
          f.phase = 2;
          f.state = 'stun';
          f.t = 1.2;
          banner('THE WARDEN BURNS', 'phase two', '#ff6a3d');
          flash('#ff6a3d', 0.4, 500);
          synth.play(SFX.break());
          for (const t of f.tele) teleClear(t);
          f.tele.length = 0;
          break;
        }
        f.summonT -= dt;
        if (f.phase === 2 && f.summonT <= 0 && foes.length < 5) {
          f.summonT = 11;
          spawnFoe('shade');
          spawnFoe(pick(['bomber', 'archer']));
        }
        if (f.cd <= 0) {
          const opts = d < 4 ? ['claw', 'claw', 'slam', 'volley'] : ['slam', 'volley', 'volley'];
          if (f.phase === 2) opts.push('rain', 'rain');
          windUp(f, pick(opts));
        }
      }
      break;
    }
    case 'wind': {
      const k = 1 - Math.max(0, f.t) / f.aim;
      for (const t of f.tele) teleProgress(t, k);
      if (f.atk === 'fuse') {
        f.flash = Math.floor(f.t * 12) % 2 ? 0.05 : 0;
        // the fuse disc follows the imp only until it locks
        const t0 = f.tele[0];
        if (t0 && f.t > 0.25) {
          t0.x = f.x;
          t0.z = f.z;
          t0.base.position.set(f.x, 0.04, f.z);
          t0.fill.position.set(f.x, 0.05, f.z);
        }
      }
      if (f.atk === 'bolt' || f.atk === 'charge') {
        // aim tracks the hero for the first half, then locks (fair dodge window)
        if (k < 0.55) {
          f.face = toHero;
          const t0 = f.tele[0];
          if (t0) {
            t0.ang = toHero + Math.PI;
            t0.base.rotation.y = t0.ang;
            t0.fill.rotation.y = t0.ang;
          }
        }
      } else if (f.atk !== 'rain' && f.atk !== 'slam') f.face = angleLerp(f.face, toHero, 1 - Math.exp(-3 * dt));
      if (f.t <= 0) act(f);
      break;
    }
    case 'act': {
      if (f.atk === 'charge') {
        want = 0;
        f.vx = Math.sin(f.face) * 15;
        f.vz = Math.cos(f.face) * 15;
        if (!f.hit && d < def.radius + 0.6) {
          f.hit = true;
          hurtHero(18, f.x, f.z);
        }
        if (Math.abs(f.x) > RW - 1.6 || Math.abs(f.z) > RD - 1.6) f.t = Math.min(f.t, 0);
      }
      if (f.atk === 'claw' && ai === 'melee') {
        f.vx = Math.sin(f.face) * 6;
        f.vz = Math.cos(f.face) * 6;
      }
      if (f.t <= 0) {
        f.state = 'recover';
        f.t = ai === 'boss' ? (f.phase === 2 ? 0.45 : 0.7) : ai === 'brute' ? 0.9 : 0.55;
        f.token = false;
        f.vx *= 0.2;
        f.vz *= 0.2;
      }
      break;
    }
    case 'recover':
      if (f.t <= 0) f.state = 'move';
      break;
    case 'dead':
      return;
  }
  // locomotion + separation
  if (f.state === 'move') {
    f.vx = damp(f.vx, wx * sp * want, 6, dt);
    f.vz = damp(f.vz, wz * sp * want, 6, dt);
  } else if (f.state !== 'act') {
    f.vx = damp(f.vx, 0, 7, dt);
    f.vz = damp(f.vz, 0, 7, dt);
  }
  for (const g of foes) {
    if (g === f) continue;
    const sx = f.x - g.x;
    const sz = f.z - g.z;
    const sd = Math.hypot(sx, sz);
    const m = f.def.radius + g.def.radius;
    if (sd < m && sd > 0.001) {
      f.x += (sx / sd) * (m - sd) * 0.5;
      f.z += (sz / sd) * (m - sd) * 0.5;
    }
  }
  f.x += f.vx * dt;
  f.z += f.vz * dt;
  collide(f, def.radius * 0.8);
}

function windUp(f: Foe, atk: string): void {
  f.state = 'wind';
  f.atk = atk;
  f.hit = false;
  if (f.def.ai !== 'boss' && f.def.kind !== 'miniboss' && f.def.ai !== 'shaman') f.token = true;
  const fast = f.phase === 2 ? 0.8 : 1;
  const fx0 = f.x + Math.sin(f.face) * 1.1 * f.def.scale;
  const fz0 = f.z + Math.cos(f.face) * 1.1 * f.def.scale;
  const toHero = Math.atan2(hero.x - f.x, hero.z - f.z);
  switch (atk) {
    case 'claw':
      if (f.def.ai === 'boss') {
        f.aim = 0.75 * fast;
        f.tele.push(tele('sector', f.x, f.z, 4, toHero, (75 * Math.PI) / 180));
        f.face = toHero;
      } else {
        f.aim = 0.55;
        f.tele.push(tele('circle', fx0, fz0, 1.25));
      }
      break;
    case 'bolt':
      f.aim = 0.8;
      f.tele.push(tele('line', f.x, f.z, 12, toHero + Math.PI, 0, 0.5));
      break;
    case 'slam': {
      const big = f.def.ai === 'boss';
      f.aim = big ? 1.0 * fast : f.def.kind === 'miniboss' ? 0.85 : 0.95;
      const r = big ? 3 : f.def.kind === 'miniboss' ? 3 : 2.2;
      const sx = big ? hero.x : fx0;
      const sz = big ? hero.z : fz0;
      f.ax = sx;
      f.az = sz;
      f.tele.push(tele('circle', sx, sz, r));
      break;
    }
    case 'charge':
      f.aim = 0.8;
      f.face = toHero;
      f.tele.push(tele('line', f.x, f.z, 11, toHero + Math.PI, 0, 2));
      break;
    case 'fuse':
      f.aim = 0.75;
      f.tele.push(tele('circle', f.x, f.z, 2.1));
      synth.play(SFX.warn());
      break;
    case 'ward':
      f.aim = 0.7;
      break;
    case 'volley':
      f.aim = 0.7 * fast;
      f.face = toHero;
      for (const a of [-0.5, -0.25, 0, 0.25, 0.5]) f.tele.push(tele('line', f.x, f.z, 9, toHero + a + Math.PI, 0, 0.35));
      break;
    case 'rain':
      f.aim = 1.1;
      for (let i = 0; i < 6; i++) {
        const rx = clamp(hero.x + rand(-4, 4), -RW + 1, RW - 1);
        const rz = clamp(hero.z + rand(-3, 3), -RD + 1, RD - 1);
        f.tele.push(tele('circle', i === 0 ? hero.x : rx, i === 0 ? hero.z : rz, 1.3));
      }
      break;
  }
  f.t = f.aim;
}

function act(f: Foe): void {
  f.state = 'act';
  f.t = 0.18;
  const ai = f.def.ai;
  const heat = 1 + Math.max(0, roomNo - 8) * 0.04;
  const dmgOf = (base: number): number => base * heat;
  switch (f.atk) {
    case 'claw': {
      const t = f.tele[0];
      if (t && inTele(t, hero.x, hero.z)) hurtHero(dmgOf(ai === 'boss' ? 20 : 10), f.x, f.z);
      synth.play(SFX.swing(0.7));
      break;
    }
    case 'bolt': {
      const m = new THREE.Mesh(GEO.ball, MAT.bolt);
      m.scale.set(0.16, 0.16, 0.5);
      scene.add(m);
      projs.push({ kind: 'bolt', x: f.x, z: f.z, y: 1.1, vx: Math.sin(f.face) * 11, vz: Math.cos(f.face) * 11, t: 0, life: 1.6, dmg: dmgOf(9), r: 0.45, mesh: m, hit: new Set(), foe: true });
      synth.play(SFX.swing(1.8));
      break;
    }
    case 'slam': {
      const t = f.tele[0];
      if (t && inTele(t, hero.x, hero.z, 0.2)) hurtHero(dmgOf(ai === 'boss' ? 24 : f.def.kind === 'miniboss' ? 20 : 15), t.x, t.z);
      if (t) {
        ring(t.x, t.z, t.r, 0xff8a3a);
        fx.burst({ at: { x: t.x, y: 0.2, z: t.z }, n: 26, color: 0xc8a080, speed: 6, up: 3, life: 0.5, size: 0.16, grav: 8 });
      }
      shake.add(0.35);
      synth.play(SFX.boom());
      f.t = 0.12;
      break;
    }
    case 'charge':
      f.t = 0.55;
      synth.play(SFX.dash());
      break;
    case 'fuse': {
      const t = f.tele[0];
      if (t && inTele(t, hero.x, hero.z, 0.1)) hurtHero(dmgOf(14), f.x, f.z);
      for (const g of [...foes]) if (g !== f && Math.hypot(g.x - f.x, g.z - f.z) < 2.1) damageFoe(g, 25, { kb: 6, fromX: f.x, fromZ: f.z });
      ring(f.x, f.z, 2.1, 0xffe14a);
      fx.burst({ at: { x: f.x, y: 0.5, z: f.z }, n: 40, color: 0xffb02a, speed: 7, up: 3, life: 0.5, size: 0.18 });
      synth.play(SFX.boom());
      shake.add(0.3);
      interrupt(f);
      f.hp = 0;
      killFoe(f);
      return;
    }
    case 'ward': {
      const ally = foes[f.ax];
      if (ally && ally.state !== 'dead') {
        ally.shield = 25 + roomNo * 2;
        if (!ally.shieldMesh) {
          ally.shieldMesh = new THREE.Mesh(GEO.ball, MAT.shield);
          ally.shieldMesh.position.y = 0.9;
          ally.shieldMesh.scale.setScalar(1.1);
          ally.rig.root.add(ally.shieldMesh);
        }
        fx.burst({ at: { x: ally.x, y: 1, z: ally.z }, n: 16, color: 0xa8e07a, speed: 3, life: 0.5, size: 0.12 });
      }
      f.cd = 5;
      break;
    }
    case 'volley':
      for (const a of [-0.5, -0.25, 0, 0.25, 0.5]) {
        const m = new THREE.Mesh(GEO.ball, MAT.fire);
        m.scale.setScalar(0.35);
        scene.add(m);
        const ang = f.face + a;
        projs.push({ kind: 'fire', x: f.x, z: f.z, y: 1.4, vx: Math.sin(ang) * 9, vz: Math.cos(ang) * 9, t: 0, life: 1.4, dmg: dmgOf(12), r: 0.55, mesh: m, hit: new Set(), foe: true });
      }
      synth.play(SFX.heavy());
      break;
    case 'rain':
      for (const t of f.tele) {
        if (inTele(t, hero.x, hero.z, 0.1)) hurtHero(dmgOf(14), t.x, t.z);
        ring(t.x, t.z, t.r, 0xff5a20);
        fx.burst({ at: { x: t.x, y: 0.3, z: t.z }, n: 14, color: 0xff6a20, speed: 4, up: 4, life: 0.5, size: 0.16 });
      }
      synth.play(SFX.boom());
      shake.add(0.3);
      break;
  }
  for (const t of f.tele) teleClear(t);
  f.tele.length = 0;
  f.cd = ai === 'boss' ? (f.phase === 2 ? 0.7 : 1.1) : ai === 'archer' ? rand(2.2, 3) : ai === 'shaman' ? 5 : rand(1.2, 1.8);
}

// ---------------------------------------------------------------- projectiles & zones
function projTick(dt: number): void {
  for (let i = projs.length - 1; i >= 0; i--) {
    const p = projs[i] as Proj;
    p.t += dt;
    if (p.kind === 'seed') {
      if ((p.lodged ?? -1) < 0) {
        const k = clamp(p.t / 0.35, 0, 1);
        if (p.target && p.target.state !== 'dead') {
          p.tx = p.target.x;
          p.tz = p.target.z;
        }
        p.x = (p.sx ?? 0) + ((p.tx ?? 0) - (p.sx ?? 0)) * k;
        p.z = (p.sz ?? 0) + ((p.tz ?? 0) - (p.sz ?? 0)) * k;
        p.y = 1.2 + Math.sin(k * Math.PI) * 1.6 - k * 0.6;
        if (k >= 1) p.lodged = 0;
      } else {
        p.lodged = (p.lodged ?? 0) + dt;
        if (p.target && p.target.state !== 'dead' && foes.includes(p.target)) {
          p.x = p.target.x;
          p.z = p.target.z;
          p.y = 1.2 * p.target.def.scale;
        } else p.y = 0.3;
        if (has('crane_cast')) {
          for (const f of foes) {
            const dx = p.x - f.x;
            const dz = p.z - f.z;
            const d = Math.hypot(dx, dz);
            if (d < 4.5 && d > 0.6 && f.def.ai !== 'boss') {
              f.x += (dx / d) * 3 * dt;
              f.z += (dz / d) * 3 * dt;
            }
          }
        }
        const pulse = 0.22 + Math.sin(p.lodged * 30) * 0.06 + p.lodged * 0.1;
        p.mesh.scale.setScalar(pulse);
        if (p.lodged >= 1.0) {
          seedBurst(p);
          p.life = 0;
        }
      }
    } else if (p.kind === 'spear') {
      if (!p.back) {
        const out = Math.hypot(p.x - (p.sx ?? 0), p.z - (p.sz ?? 0));
        if (out > 9 * reachMul() || Math.abs(p.x) > RW - 0.3 || Math.abs(p.z) > RD - 0.3) {
          p.vx = p.vz = 0;
          if (p.lodged === undefined) {
            p.lodged = 0;
            if (hammers.has('recoil')) {
              for (const f of [...foes]) if (Math.hypot(f.x - p.x, f.z - p.z) < 2.2) damageFoe(f, 14 * specMul(), { fromX: p.x, fromZ: p.z, kb: 4, heavy: true });
              ring(p.x, p.z, 2.2, 0x9be8ff);
            }
          }
        }
      } else {
        const dx = hero.x - p.x;
        const dz = hero.z - p.z;
        const d = Math.hypot(dx, dz);
        p.vx = (dx / (d || 1)) * 22;
        p.vz = (dz / (d || 1)) * 22;
        if (d < 0.8) {
          if (hammers.has('recoil')) {
            for (const f of [...foes]) if (Math.hypot(f.x - p.x, f.z - p.z) < 2.2) damageFoe(f, 14 * specMul(), { fromX: p.x, fromZ: p.z, kb: 4, heavy: true });
            ring(p.x, p.z, 2.2, 0x9be8ff);
          }
          p.life = 0;
          hero.spearOut = false;
          showAspect();
          synth.play(SFX.block());
        }
      }
      // auto-recall after a while
      if (!p.back && p.t > 2.2) {
        p.back = true;
        p.hit.clear();
      }
      p.mesh.rotation.y = Math.atan2(p.vx || Math.sin(hero.face), p.vz || Math.cos(hero.face)) + (p.back ? Math.PI : 0);
    }
    if (p.kind !== 'seed') {
      p.x += p.vx * dt;
      p.z += p.vz * dt;
    }
    if (p.kind === 'wave' || p.kind === 'spear') {
      for (const f of [...foes]) {
        if (p.hit.has(f) || f.state === 'spawn') continue;
        if (Math.hypot(f.x - p.x, f.z - p.z) < p.r + f.def.radius * 0.6) {
          p.hit.add(f);
          damageFoe(f, p.dmg, { kb: 3 + 3 * bo('crane_special'), fromX: p.x - p.vx, fromZ: p.z - p.vz, burn: has('fox_special') ? 5 : 0, stun: has('tort_special') ? 0.8 : 0, heavy: true });
        }
      }
      if (p.kind === 'wave') {
        p.mesh.rotation.y = Math.atan2(p.vx, p.vz) - Math.PI / 2;
        const k = p.t / p.life;
        (p.mesh as THREE.Mesh).scale.setScalar((1.4 + k * 0.8) * reachMul());
        if (Math.random() < 0.7) fx.burst({ at: { x: p.x, y: 0.6, z: p.z }, n: 1, color: 0xff7a2a, speed: 1, up: 2, life: 0.4, size: 0.14, grav: -3 });
      }
    }
    if (p.foe) {
      if (hero.state !== 'dead' && Math.hypot(hero.x - p.x, hero.z - p.z) < p.r + 0.35) {
        if (hero.iframes <= 0 && hero.invuln <= 0) {
          hurtHero(p.dmg, p.x - p.vx, p.z - p.vz);
          p.life = 0;
        }
      }
      if (Math.abs(p.x) > RW + 1 || Math.abs(p.z) > RD + 1) p.life = 0;
      if (p.kind === 'fire' && Math.random() < 0.5) fx.burst({ at: { x: p.x, y: p.y, z: p.z }, n: 1, color: 0xff5a20, speed: 0.5, life: 0.3, size: 0.18, grav: -2 });
    }
    if (p.kind !== 'seed' && p.kind !== 'spear' && p.t >= p.life) p.life = 0;
    if (p.life <= 0 || (p.kind !== 'spear' && p.kind !== 'seed' && p.t >= p.life)) {
      scene.remove(p.mesh);
      projs.splice(i, 1);
      continue;
    }
    p.mesh.position.set(p.x, p.y, p.z);
  }
  for (let i = zones.length - 1; i >= 0; i--) {
    const z = zones[i] as Zone;
    z.t -= dt;
    z.tick -= dt;
    if (z.tick <= 0) {
      z.tick = 0.25;
      for (const f of [...foes]) if (Math.hypot(f.x - z.x, f.z - z.z) < z.r + f.def.radius * 0.5) damageFoe(f, z.dps * 0.25 + 0.5, { burn: 3 });
    }
    if (z.t <= 0) {
      scene.remove(z.mesh);
      zones.splice(i, 1);
    }
  }
  for (let i = rings.length - 1; i >= 0; i--) {
    const r = rings[i] as (typeof rings)[number];
    r.t += dt;
    const k = r.t / 0.35;
    r.m.scale.setScalar(r.r * (0.3 + 0.7 * Math.min(1, k * 1.6)));
    r.mat.opacity = Math.max(0, 1 - k);
    if (k >= 1) {
      scene.remove(r.m);
      r.mat.dispose();
      rings.splice(i, 1);
    }
  }
}

// ---------------------------------------------------------------- rooms
const REWARD_ICON: Record<string, string> = { fox: '🦊', crane: '🕊️', tortoise: '🐢', heart: '❤️', coin: '◈', hammer: '🔨', market: '⛩️', boss: '💀', mini: '👹' };
function rewardFor(next: number): string[] {
  if (next === 4) return ['mini'];
  if (next === 8) return ['boss'];
  if (isMarket(next)) return ['market'];
  if (next > 8 && next % 6 === 2) return ['boss'];
  const pool = ['fox', 'crane', 'tortoise', 'fox', 'crane', 'tortoise', 'heart', 'coin', 'hammer'];
  const a = pick(pool);
  let b = pick(pool);
  for (let k = 0; k < 6 && b === a; k++) b = pick(pool);
  return [a, b];
}
const isMarket = (n: number): boolean => n === 3 || n === 7 || (n > 8 && n % 6 === 5);

function enterRoom(reward: string): void {
  roomNo++;
  stats.rooms = roomNo - 1;
  thisReward = reward;
  room?.dispose();
  for (const f of [...foes]) removeFoe(f);
  for (const p of projs) scene.remove(p.mesh);
  projs.length = 0;
  for (const z of zones) scene.remove(z.mesh);
  zones.length = 0;
  if (rewardOrb) scene.remove(rewardOrb.mesh);
  rewardOrb = null;
  roomKind = reward === 'boss' ? 'boss' : reward === 'mini' ? 'mini' : reward === 'market' ? 'market' : 'fight';
  doorRewards = rewardFor(roomNo + 1);
  room = buildRoom(scene, propsSrc, { body: propMat, glow: glowMat }, PHONE, roomNo * 7919 + 13, doorRewards.length);
  for (const [i, d] of room.doors.entries()) {
    const lab = el('div', 'px-float', `${REWARD_ICON[doorRewards[i] as string] ?? '?'}`);
    lab.style.fontSize = '30px';
    lab.style.opacity = '0';
    stage.ui.appendChild(lab);
    d.label = lab;
  }
  hero.x = 0;
  hero.z = RD - 1.4;
  hero.vx = hero.vz = 0;
  hero.face = Math.PI;
  hero.state = 'free';
  hero.spearOut = false;
  hero.seeds = maxSeeds();
  showAspect();
  cleared = false;
  waveIdx = 0;
  waveDelay = 1.0;
  if (roomKind === 'market') {
    waves = [];
    hudRoom.textContent = `Room ${roomNo} · Shrine Market`;
    setTimeout(() => mode === 'play' && market(), 700);
  } else {
    waves = encounter(roomNo === 4 || roomKind === 'mini' ? 4 : roomKind === 'boss' ? 8 : roomNo);
    hudRoom.textContent = roomNo > 8 ? `Endless · Room ${roomNo} · Heat ${roomNo - 8}` : `Room ${roomNo}${roomKind === 'boss' ? ' · Ashen Warden' : roomKind === 'mini' ? ' · Mini-boss' : ''}`;
    if (roomKind === 'boss') banner('ASHEN WARDEN', 'keeper of the shrine', '#ff6a3d');
    else if (roomKind === 'mini') banner('THE ASHEN BRUTE', 'mini-boss', '#ffb040');
  }
  fade.style.opacity = '0';
  transitioning = false;
}

function roomTick(dt: number): void {
  if (!room) return;
  if (!cleared && roomKind !== 'market') {
    const alive = foes.length;
    if (alive === 0) {
      if (waveIdx < waves.length) {
        waveDelay -= dt;
        if (waveDelay <= 0) {
          for (const k of waves[waveIdx] as string[]) spawnFoe(k);
          waveIdx++;
          waveDelay = 0.6;
        }
      } else {
        cleared = true;
        roomClear();
      }
    } else if (waveIdx < waves.length && alive <= 1 && roomKind === 'fight') {
      waveDelay -= dt;
      if (waveDelay <= -1.5) {
        for (const k of waves[waveIdx] as string[]) spawnFoe(k);
        waveIdx++;
        waveDelay = 0.6;
      }
    }
  }
  // reward orb
  if (rewardOrb) {
    rewardOrb.t += dt;
    rewardOrb.mesh.position.set(rewardOrb.x, 1 + Math.sin(rewardOrb.t * 3) * 0.15, rewardOrb.z);
    rewardOrb.mesh.rotation.y += dt * 2;
    if (Math.random() < 0.5) fx.burst({ at: { x: rewardOrb.x, y: 1, z: rewardOrb.z }, n: 1, color: 0xffd08a, speed: 1.5, up: 1, life: 0.6, size: 0.1, grav: -1 });
    if (Math.hypot(hero.x - rewardOrb.x, hero.z - rewardOrb.z) < 1.1) {
      const kind = rewardOrb.kind;
      scene.remove(rewardOrb.mesh);
      rewardOrb = null;
      claimReward(kind);
    }
  }
  // doors
  const open = cleared && !rewardOrb && mode === 'play';
  for (const [i, d] of room.doors.entries()) {
    const mat = d.glow.material as THREE.MeshBasicMaterial;
    mat.opacity = damp(mat.opacity, open ? 0.55 + Math.sin(time * 4) * 0.1 : 0, 4, dt);
    if (open && !transitioning && Math.abs(hero.x - d.x) < 1.1 && hero.z < -RD + 1.0) {
      transitioning = true;
      const r = doorRewards[i] as string;
      fade.style.opacity = '1';
      synth.play(SFX.level());
      setTimeout(() => enterRoom(r), 320);
    }
  }
}

function roomClear(): void {
  const r = thisReward;
  if (roomKind === 'boss' && roomNo === 8) {
    victory();
    return;
  }
  banner('CHAMBER CLEARED', '', '#ffd08a');
  synth.play(SFX.level());
  hero.hp = Math.min(hero.maxHp, hero.hp + 6);
  if (r === 'market') return;
  const kind = r === 'mini' || r === 'boss' ? 'hammer' : r;
  const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.45), additive(kind in SPIRITS ? SPIRITS[kind as Spirit].hex : kind === 'heart' ? 0xff4a5a : kind === 'coin' ? 0xffd86a : 0xd0d0ff));
  scene.add(m);
  rewardOrb = { x: clamp(hero.x * 0.3, -3, 3), z: clamp(hero.z * 0.3, -2, 2), kind, mesh: m, t: 0 };
}

function claimReward(kind: string): void {
  synth.play(SFX.buy());
  if (kind in SPIRITS) boonScreen(kind as Spirit);
  else if (kind === 'heart') {
    extraHp += 15;
    recalcMaxHp();
    hero.hp = Math.min(hero.maxHp, hero.hp + 35);
    banner('EMBER HEART', '+15 max HP · heal 35', '#ff6a7a');
  } else if (kind === 'coin') {
    const c = 40 + roomNo * 4;
    coins += c;
    banner(`+${c} ◈`, 'shrine coins', '#ffd86a');
  } else if (kind === 'hammer') hammerScreen();
}

// ---------------------------------------------------------------- menus
function boonCard(b: Boon, r: number, upgrade: boolean): string {
  const sp = b.spirit === 'duo' ? { icon: '✨', color: '#ffd86a' } : SPIRITS[b.spirit];
  const rar = (RARITY[r] ?? RARITY[0]) as (typeof RARITY)[number];
  const slot = b.slot === 'passive' ? 'Passive' : b.slot[0]?.toUpperCase() + b.slot.slice(1);
  const cur = boons.get(b.slot === 'passive' ? b.id : b.slot);
  const replace = cur && cur.id !== b.id ? ` · replaces ${BOONS.find((x) => x.id === cur.id)?.name}` : '';
  return `<div class="px-card r${r}" data-act="take" data-id="${b.id}" data-r="${r}" style="border-color:${b.spirit === 'duo' ? '#ffd86a' : rar.color}">
    <div class="ic">${sp.icon}</div><div class="nm" style="color:${sp.color}">${b.name}</div>
    <div class="tg">${slot} · <span style="color:${rar.color}">${rar.name}</span>${upgrade ? ' · UPGRADE' : ''}${replace}</div>
    <div class="tx">${b.text(rar.mul)}</div></div>`;
}

function rollRarity(): number {
  const x = Math.random();
  const bonus = Math.min(0.2, roomNo * 0.015);
  return x < 0.08 + bonus * 0.5 ? 2 : x < 0.3 + bonus ? 1 : 0;
}

function boonScreen(s: Spirit): void {
  mode = 'menu';
  game.paused = true;
  const pool = BOONS.filter((b) => b.spirit === s);
  const offers: { b: Boon; r: number; up: boolean }[] = shuffle([...pool]).slice(0, 3).map((b) => {
    const cur = boons.get(b.slot === 'passive' ? b.id : b.slot);
    const up = cur?.id === b.id;
    return { b, r: up ? Math.min(2, (cur?.r ?? 0) + 1) : rollRarity(), up };
  });
  const duos = BOONS.filter((b) => b.spirit === 'duo' && b.needs?.includes(s) && !has(b.id) && hasSpirit((b.needs as [Spirit, Spirit])[0]) && hasSpirit((b.needs as [Spirit, Spirit])[1]));
  if (duos.length && Math.random() < 0.6) offers[2] = { b: pick(duos), r: 2, up: false };
  const sp = SPIRITS[s];
  const sc = screen(
    `<div style="font-size:42px">${sp.icon}</div><h2 style="color:${sp.color}">${sp.name}</h2><p class="px-help">${sp.blurb}</p>
     <div class="px-row">${offers.map((o) => boonCard(o.b, o.r, o.up)).join('')}</div>`,
    'radial-gradient(ellipse at 50% 45%, rgba(60, 30, 40, 0.55), rgba(16, 6, 18, 0.9))',
    {
      take: (t) => {
        const b = BOONS.find((x) => x.id === t.dataset.id) as Boon;
        boons.set(b.slot === 'passive' ? b.id : b.slot, { id: b.id, r: Number(t.dataset.r) });
        recalcMaxHp();
        hero.seeds = Math.min(maxSeeds(), hero.seeds + 1);
        synth.play(SFX.level());
        sc.remove();
        resume();
      },
    },
  );
}

function hammerScreen(): void {
  mode = 'menu';
  game.paused = true;
  const pool = shuffle(HAMMERS.filter((h) => !hammers.has(h.id) && (!h.only || h.only === aspect.id))).slice(0, 3);
  if (!pool.length) {
    coins += 60;
    resume();
    return;
  }
  const sc = screen(
    `<div style="font-size:42px">🔨</div><h2 style="color:#d0d0ff">Daedal Anvil</h2><p class="px-help">Reforge your ${aspect.name}. Choose one.</p>
     <div class="px-row">${pool.map((h) => `<div class="px-card r1" data-act="take" data-id="${h.id}"><div class="ic">${h.icon}</div><div class="nm">${h.name}</div><div class="tx">${h.text}</div></div>`).join('')}</div>`,
    'radial-gradient(ellipse at 50% 45%, rgba(40, 40, 70, 0.55), rgba(10, 8, 20, 0.9))',
    {
      take: (t) => {
        hammers.add(t.dataset.id ?? '');
        hero.seeds = maxSeeds();
        synth.play(SFX.level());
        sc.remove();
        resume();
      },
    },
  );
}

function market(): void {
  mode = 'menu';
  game.paused = true;
  const items = [
    { id: 'boon', icon: pick(['🦊', '🕊️', '🐢']), name: 'Spirit Offering', text: 'Receive a boon from a random spirit.', cost: 55 },
    { id: 'heal', icon: '🍵', name: 'Ember Tea', text: 'Restore 45 HP.', cost: 30 },
    { id: 'hammer', icon: '🔨', name: 'Anvil Token', text: 'Reforge your weapon (choose 1 of 3).', cost: 80 },
    { id: 'heart', icon: '❤️', name: 'Ember Heart', text: '+15 max HP.', cost: 45 },
  ];
  const sold = new Set<string>();
  const render = (): string =>
    `<div style="font-size:42px">⛩️</div><h2 style="color:#ffd86a">Shrine Market</h2><p class="px-help">Spend shrine coins ◈ ${coins}. The path onward opens when you leave.</p>
     <div class="px-row">${items
       .map((it) => `<div class="px-card ${sold.has(it.id) ? 'sold' : ''}" data-act="buy" data-id="${it.id}" ${coins < it.cost ? 'disabled' : ''} style="${coins < it.cost ? 'opacity:.5' : ''}"><div class="ic">${it.icon}</div><div class="nm">${it.name}</div><div class="tx">${it.text}</div><div class="pr" style="color:#ffd86a">◈ ${it.cost}</div></div>`)
       .join('')}</div>
     <button class="px-b" data-act="leave">Leave ▶</button>`;
  const sc = screen(render(), 'radial-gradient(ellipse at 50% 45%, rgba(70, 40, 20, 0.55), rgba(16, 8, 8, 0.9))', {
    buy: (t) => {
      const it = items.find((x) => x.id === t.dataset.id);
      if (!it || sold.has(it.id) || coins < it.cost) {
        synth.play(SFX.deny());
        return;
      }
      coins -= it.cost;
      sold.add(it.id);
      synth.play(SFX.buy());
      if (it.id === 'heal') hero.hp = Math.min(hero.maxHp, hero.hp + 45);
      if (it.id === 'heart') {
        extraHp += 15;
        recalcMaxHp();
      }
      if (it.id === 'boon' || it.id === 'hammer') {
        sc.remove();
        cleared = true;
        if (it.id === 'boon') boonScreen(pick(['fox', 'crane', 'tortoise'] as Spirit[]));
        else hammerScreen();
        return;
      }
      sc.innerHTML = render();
    },
    leave: () => {
      sc.remove();
      cleared = true;
      resume();
    },
  });
}

function resume(): void {
  mode = 'play';
  game.paused = false;
  updateHud();
}

let pauseEl: HTMLDivElement | null = null;
function pause(): void {
  if (mode !== 'play' || pauseEl) return;
  game.paused = true;
  const list = [...boons.values()].map((o) => {
    const b = BOONS.find((x) => x.id === o.id) as Boon;
    const sp = b.spirit === 'duo' ? { icon: '✨', color: '#ffd86a' } : SPIRITS[b.spirit];
    return `<div style="text-align:left;font-size:13px"><b style="color:${sp.color}">${sp.icon} ${b.name}</b> <span style="opacity:.7">(${RARITY[o.r]?.name})</span> — ${b.text(RARITY[o.r]?.mul ?? 1)}</div>`;
  });
  const hm = [...hammers].map((id) => HAMMERS.find((h) => h.id === id)?.name).join(', ');
  pauseEl = screen(
    `<h2>Paused</h2>
     <div style="max-width:620px;display:flex;flex-direction:column;gap:4px">${list.join('') || '<p class="px-help">No boons yet — clear chambers and follow the spirit doors.</p>'}${hm ? `<div style="font-size:13px;text-align:left">🔨 ${hm}</div>` : ''}</div>
     <p class="px-help">⚔ Attack (combo) · ✦ Special · ➶ Dash (i-frames; attack right after = Dash-Strike) · ✹ Cast an Ember Seed that bursts.<br/>
     Red ground marks are enemy attacks — dash out. Hits on small foes interrupt their wind-ups.</p>
     <div class="px-row"><button class="px-b" data-act="resume">Resume</button><button class="px-b ghost" data-act="restart">Abandon run</button>
     <a class="px-b ghost" href="../index.html" style="text-decoration:none;display:inline-flex;align-items:center">All prototypes</a></div>`,
    'rgba(16, 6, 14, 0.84)',
    {
      resume: () => {
        pauseEl?.remove();
        pauseEl = null;
        game.paused = false;
      },
      restart: () => {
        pauseEl?.remove();
        pauseEl = null;
        game.paused = false;
        title();
      },
    },
  );
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden && mode === 'play' && !TEST) {
    game.paused = false;
    pause();
  }
});

const best = (): number => Number(localStorage.getItem('proto-ember-best') ?? 0);
function saveBest(): void {
  if (roomNo > best()) localStorage.setItem('proto-ember-best', String(roomNo));
}

function gameOver(): void {
  if (mode !== 'play') return;
  mode = 'over';
  saveBest();
  synth.stopMusic();
  hud.style.display = 'none';
  input.showTouch(false);
  screen(
    `<h1 style="color:#ff8a5a">The Embers Fade</h1>
     <p>Fell in room ${roomNo} with ${aspect.icon} ${aspect.name}. ${stats.kills} shades banished · ${stats.dmg} damage dealt · ${boons.size} boons.</p>
     <div class="px-row"><button class="px-b" data-act="again">Rise again ▶</button><button class="px-b ghost" data-act="title">Change weapon</button></div>
     <p class="px-help">Deepest room: ${best()}</p>`,
    'radial-gradient(ellipse at 50% 50%, rgba(40, 10, 20, 0.5), rgba(12, 4, 10, 0.92))',
    {
      again: (t) => {
        t.closest('.px-screen')?.remove();
        newRun(aspect);
      },
      title: (t) => {
        t.closest('.px-screen')?.remove();
        title();
      },
    },
  );
}

function victory(): void {
  mode = 'menu';
  game.paused = true;
  saveBest();
  synth.play(SFX.level());
  const sc = screen(
    `<h1 style="color:#ffd08a">The Warden Rests</h1>
     <p>The shrine's flame is yours. ${stats.kills} shades banished in ${roomNo} chambers.</p>
     <p class="px-help">Endless Heat: every further chamber is tougher — enemies hit harder and arrive in larger packs, with a market every few rooms.</p>
     <div class="px-row"><button class="px-b" data-act="go">Descend into Endless ▶</button><button class="px-b ghost" data-act="title">End run</button></div>`,
    'radial-gradient(ellipse at 50% 50%, rgba(80, 40, 20, 0.45), rgba(16, 8, 8, 0.9))',
    {
      go: () => {
        sc.remove();
        cleared = true;
        claimReward('hammer');
      },
      title: () => {
        sc.remove();
        game.paused = false;
        title();
      },
    },
  );
}

// music: pentatonic, koto-ish plucks over a drone (D minor pentatonic)
const N = (m: number, w: OscillatorType = 'triangle', d = 1, v = 0.15): [number, OscillatorType, number, number] => [m, w, d, v];
const MUSIC: [number, OscillatorType, number, number][][] = [
  [N(38, 'sawtooth', 8, 0.08), N(74)], [], [N(72, 'triangle', 0.6, 0.1)], [N(69)],
  [N(67, 'triangle', 2)], [], [N(69, 'triangle', 0.6, 0.1)], [],
  [N(36, 'sawtooth', 8, 0.08), N(72)], [], [N(69, 'triangle', 0.6, 0.1)], [N(65)],
  [N(62, 'triangle', 2)], [], [N(65, 'triangle', 0.6, 0.1), N(81, 'sine', 0.4, 0.05)], [],
];

function newRun(a: Aspect): void {
  aspect = a;
  mode = 'play';
  game.paused = false;
  roomNo = 0;
  coins = 0;
  extraHp = 0;
  boons.clear();
  hammers.clear();
  Object.assign(stats, { kills: 0, rooms: 0, dmg: 0 });
  resetHero();
  recalcMaxHp();
  hero.hp = hero.maxHp;
  hud.style.display = '';
  input.showTouch(input.touchMode);
  heroRig.root.visible = true;
  synth.music(MUSIC, 92);
  enterRoom(pick(['fox', 'crane', 'tortoise']));
  // the first chamber always offers a boon so the build starts immediately
  thisReward = pick(['fox', 'crane', 'tortoise']);
}

function title(): void {
  mode = 'title';
  hud.style.display = 'none';
  input.showTouch(false);
  synth.stopMusic();
  for (const f of [...foes]) removeFoe(f);
  for (const p of projs) scene.remove(p.mesh);
  projs.length = 0;
  hero.state = 'free';
  hero.x = 0;
  hero.z = 1;
  hero.face = 0.4;
  screen(
    `<div style="font-size:13px;letter-spacing:.3em;opacity:.8">TEMPO GUARD · DIRECTION C</div>
     <h1 style="color:#ffb06a;text-shadow:0 4px 0 #4a1a2a">EMBER SHRINE</h1>
     <p class="px-blurb">Painted ruins adrift in a sunset sky. A room-by-room action brawler: pick a weapon aspect, follow the spirit doors,
     stack Fox · Crane · Tortoise boons (and their duos), and climb to the Ashen Warden — then on into endless Heat.</p>
     <div class="px-row">${ASPECTS.map((a) => `<div class="px-card" data-act="pick" data-id="${a.id}" style="border-color:${a.color}"><div class="ic">${a.icon}</div><div class="nm" style="color:${a.color}">${a.name}</div><div class="tx">${a.blurb}</div><div class="tg">⚔ ${a.attack}<br/>✦ ${a.special}<br/>➶⚔ ${a.dashStrike}</div></div>`).join('')}</div>
     <p class="px-help">Touch: left thumb moves · ⚔ Attack · ✦ Special · ➶ Dash · ✹ Cast &nbsp;|&nbsp; Keys: WASD · J · K · Space · E &nbsp;|&nbsp; Gamepad supported<br/>
     Deepest room: ${best()} · <a href="../index.html" style="color:inherit">All prototypes</a></p>`,
    'radial-gradient(ellipse at 50% 60%, rgba(60, 25, 40, 0.3), rgba(18, 6, 18, 0.82))',
    {
      pick: (t) => {
        t.closest('.px-screen')?.remove();
        newRun(ASPECTS.find((a) => a.id === t.dataset.id) as Aspect);
      },
    },
  );
}

// ---------------------------------------------------------------- animation
function animateHero(dt: number): void {
  const r = heroRig;
  const h = hero;
  r.root.position.set(h.x, 0, h.z);
  if (h.state === 'leap') {
    const k = clamp(h.t / 0.45, 0, 1);
    r.root.position.y = Math.sin(k * Math.PI) * 2.2;
  }
  r.root.rotation.y = angleLerp(r.root.rotation.y, h.face, 1 - Math.exp(-30 * dt));
  const sp = Math.hypot(h.vx, h.vz);
  const walk = Math.sin(h.walk * 2.2) * Math.min(1, sp / 5);
  const bob = Math.abs(Math.cos(h.walk * 2.2)) * 0.06 * Math.min(1, sp / 5);
  (r.j.Hips as THREE.Object3D).position.y = (r.restPos.Hips as THREE.Vector3).y + bob + Math.sin(time * 2.4) * 0.015;
  rot(r, 'LegL', walk * 0.7, 0, 0);
  rot(r, 'LegR', -walk * 0.7, 0, 0);
  rot(r, 'Head', 0, 0, 0);
  const fists = aspect.id === 'fists';
  const spear = aspect.id === 'spear';
  let armR: [number, number, number] = fists ? [-0.7, 0.2, 0.2] : [-0.35 + walk * 0.2, 0.2, 0.15];
  let armL: [number, number, number] = fists ? [-0.7, -0.2, -0.2] : [-0.25 - walk * 0.25, 0, -0.1];
  let torso: [number, number, number] = [0.05, 0, 0];
  let wpn: [number, number, number] = spear ? [0.6, 0, 0] : [1.2, 0, 0];
  let trailOn = false;
  switch (h.state) {
    case 'atk': {
      const sw = SWINGS[aspect.id][h.combo] as Swing;
      const k = clamp(h.t / ((sw.hit / atkSpeed()) * 1.6), 0, 1);
      const e = 1 - (1 - k) ** 3;
      if (fists) {
        const right = h.combo % 2 === 0;
        if (sw.heavy) {
          armR = [-2.8 + e * 1.4, 0, 0];
          armL = [-2.8 + e * 1.4, 0, 0];
          torso = [-0.1 + e * 0.4, 0, 0];
        } else if (right) {
          armR = [-1.55 * e - 0.3, 0.1, 0];
          torso = [0.15, -0.35 * e, 0];
        } else {
          armL = [-1.55 * e - 0.3, -0.1, 0];
          torso = [0.15, 0.35 * e, 0];
        }
      } else if (spear) {
        if (sw.heavy) {
          armR = [-1.4, 0, 0];
          torso = [0.1, e * Math.PI * 2, 0];
          wpn = [2.9, 0, 0];
        } else {
          armR = [-1.55, 0.05 - (1 - e) * 0.2, 0];
          torso = [0.25 * e, -0.2, 0];
          wpn = [2.95, 0, 0];
          (r.j.ArmR as THREE.Object3D).position.z = (r.restPos.ArmR as THREE.Vector3).z + e * 0.3;
        }
      } else if (h.combo === 0) {
        armR = [-1.35, 1.7 - e * 3.3, 0.2];
        torso = [0.1, 0.6 - e * 1.1, 0];
        wpn = [2.6, 0, 0];
      } else if (h.combo === 1) {
        armR = [-1.3, -1.5 + e * 3.1, -0.2];
        torso = [0.1, -0.5 + e * 1.0, 0];
        wpn = [2.6, 0, 0];
      } else {
        armR = [-2.9 + e * 2.3, 0.1, 0];
        torso = [-0.15 + e * 0.45, 0, 0];
        wpn = [2.9, 0, 0];
      }
      trailOn = k < 1 && !fists;
      break;
    }
    case 'spec':
      if (spear) {
        armR = [-2.6 + clamp(h.t / 0.12, 0, 1) * 1.2, 0, 0];
        wpn = [2.9, 0, 0];
      } else {
        const e = clamp(h.t / 0.14, 0, 1);
        armR = [-2.9 + e * 2.4, 0, 0];
        torso = [-0.2 + e * 0.5, 0, 0];
        wpn = [2.9, 0, 0];
        trailOn = e < 1;
      }
      break;
    case 'leap': {
      const k = clamp(h.t / 0.45, 0, 1);
      armR = k < 1 ? [-2.9, 0, 0.3] : [-1.2, 0, 0.2];
      armL = k < 1 ? [-2.9, 0, -0.3] : [-1.2, 0, -0.2];
      torso = k < 1 ? [-0.25, 0, 0] : [0.6, 0, 0];
      break;
    }
    case 'cast':
      armL = [-2.2, -0.3, 0];
      torso = [0.1, 0.3, 0];
      break;
    case 'dash':
      torso = [0.5, 0, 0];
      armR = [0.5, 0, 0.3];
      armL = [0.5, 0, -0.3];
      break;
    case 'hurt':
      torso = [-0.35, 0, 0.1];
      armR = [0.2, 0, 0.5];
      armL = [0.2, 0, -0.5];
      break;
    case 'dead':
      r.root.rotation.x = damp(r.root.rotation.x, -1.4, 4, dt);
      break;
  }
  if (!(spear && h.state === 'atk')) (r.j.ArmR as THREE.Object3D).position.z = (r.restPos.ArmR as THREE.Vector3).z;
  if (h.state !== 'dead') r.root.rotation.x = 0;
  rot(r, 'ArmR', ...armR);
  rot(r, 'ArmL', ...armL);
  rot(r, 'Torso', ...torso);
  rot(r, 'W_Sword', ...wpn);
  rot(r, 'W_Spear', ...wpn);
  r.root.updateMatrixWorld(true);
  if (trailOn) {
    const s = (spear ? r.j.W_Spear : r.j.W_Sword) as THREE.Object3D;
    trail.push(s.localToWorld(tmpV.set(0, spear ? 1.1 : 0.3, 0)), s.localToWorld(tmpV2.set(0, spear ? 1.7 : 1.2, 0)));
  }
  r.root.visible = !(h.invuln > 0 && h.state !== 'dead' && Math.floor(time * 20) % 2 === 0);
  heroMat.emissive.setHex(h.iframes > 0 && h.state === 'dash' ? 0x1a3a4a : 0x000000);
}

function animateFoe(f: Foe, dt: number): void {
  const r = f.rig;
  const s = f.def.scale;
  const spawnK = f.state === 'spawn' ? Math.max(0, f.t / (f.def.ai === 'boss' ? 1.6 : 0.8)) : 0;
  const hover = f.def.float ? 0.4 + Math.sin(time * 3 + f.x) * 0.12 : 0;
  r.root.position.set(f.x, -1.8 * s * spawnK + hover, f.z);
  r.root.rotation.y = angleLerp(r.root.rotation.y, f.face, 1 - Math.exp(-16 * dt));
  const sp = Math.hypot(f.vx, f.vz);
  const w = Math.sin(time * 9 + f.x) * Math.min(1, sp / 2);
  rot(r, 'LegL', w * 0.6, 0, 0);
  rot(r, 'LegR', -w * 0.6, 0, 0);
  let armR: [number, number, number] = [-0.3 + w * 0.3, 0, 0.2];
  let armL: [number, number, number] = [-0.3 - w * 0.3, 0, -0.2];
  let torso: [number, number, number] = [0.2, 0, 0];
  let head: [number, number, number] = [0, 0, 0];
  if (f.state === 'wind') {
    const k = 1 - Math.max(0, f.t) / f.aim;
    if (f.atk === 'bolt' || f.atk === 'ward') {
      armR = [-1.6, 0.3, 0];
      armL = [-1.6, -0.3, 0];
      torso = [-0.15, 0, 0];
    } else if (f.atk === 'fuse') {
      torso = [0.2 + Math.sin(time * 40) * 0.15, 0, 0];
      armR = [-0.8, 0, 1.2];
      armL = [-0.8, 0, -1.2];
    } else {
      armR = [-2.6 * k, 0.2, 0.3];
      armL = [-2.6 * k, -0.2, -0.3];
      torso = [-0.35 * k, 0, 0];
      head = [-0.3 * k, 0, 0];
    }
  } else if (f.state === 'act') {
    armR = [-1.2, 0, 0.1];
    armL = [-1.2, 0, -0.1];
    torso = [0.6, 0, 0];
  } else if (f.state === 'stun') {
    torso = [-0.4, 0, Math.sin(time * 20) * 0.1];
    head = [-0.4, 0, 0];
  }
  rot(r, 'ArmR', ...armR);
  rot(r, 'ArmL', ...armL);
  rot(r, 'Torso', ...torso);
  rot(r, 'Head', ...head);
  const tel = f.state === 'wind' ? 0.25 + Math.sin(time * 30) * 0.15 : 0;
  f.mat.emissive.setRGB(f.flash > 0 ? 1 : tel, f.flash > 0 ? 0.9 : tel * 0.25, f.flash > 0 ? 0.8 : 0);
  if (f.shieldMesh) f.shieldMesh.scale.setScalar(1.1 + Math.sin(time * 6) * 0.05);
}

// ---------------------------------------------------------------- camera & HUD
const camTarget = new THREE.Vector3(0, 0, 2);
function updateCamera(dt: number): void {
  const tx = clamp(hero.x, -RW + 6.5, RW - 6.5);
  const tz = clamp(hero.z, -RD + 3.2, RD - 2.4);
  camTarget.x = damp(camTarget.x, tx, 5, dt);
  camTarget.z = damp(camTarget.z, tz, 5, dt);
  const portrait = innerHeight > innerWidth;
  const dist = portrait ? 25 : PHONE ? 15.5 : 17;
  camera.position.set(camTarget.x, dist * 0.82, camTarget.z + dist * 0.62);
  camera.lookAt(camTarget.x, 0, camTarget.z - 0.6);
  shake.apply(camera, dt, reducedMotion);
  sun.position.set(camTarget.x - 9, 14, camTarget.z - 7);
  sun.target.position.set(camTarget.x, 0, camTarget.z);
}

function updateHud(): void {
  hudHp.style.transform = `scaleX(${clamp(hero.hp / hero.maxHp, 0, 1)})`;
  hudSh.style.transform = `scaleX(${clamp(hero.shield / hero.maxHp, 0, 1)})`;
  hudHpTx.textContent = `${Math.ceil(hero.hp)}/${hero.maxHp}${hero.shield > 0 ? ` +${Math.round(hero.shield)}🛡` : ''}`;
  hudSeeds.textContent = '✹'.repeat(hero.seeds) + '·'.repeat(Math.max(0, maxSeeds() - hero.seeds));
  hudRevive.textContent = hero.revive > 0 ? '🔥' : '';
  hudCoins.textContent = `◈ ${coins}`;
  hudBoons.innerHTML = [...boons.values()]
    .map((o) => {
      const b = BOONS.find((x) => x.id === o.id) as Boon;
      const icon = b.spirit === 'duo' ? '✨' : SPIRITS[b.spirit].icon;
      return `<span title="${b.name}" style="filter:drop-shadow(0 0 4px ${RARITY[o.r]?.color})">${icon}</span>`;
    })
    .join('') + [...hammers].map(() => '🔨').join('');
  if (boss) hudBossHp.style.transform = `scaleX(${clamp(boss.hp / boss.maxHp, 0, 1)})`;
  input.setMeter('special', aspect.id === 'spear' && hero.spearOut ? 1 : 1 - hero.specCd / (aspect.id === 'fists' ? 1.3 : 0.9), false);
  input.setMeter('dash', hero.dashCharges > 0 ? 1 : hero.dashT / 0.55, false);
  input.setMeter('cast', hero.seeds > 0 ? 1 : hero.seedT / 3.2, hero.seeds > 0);
}

// ---------------------------------------------------------------- loop
let hudT = 0;
const game: Game & { paused: boolean } = {
  paused: false,
  tick(dt: number): void {
    input.poll();
    time += dt;
    if (mode !== 'play') return;
    if (freeze > 0) {
      freeze -= dt;
      return;
    }
    heroTick(dt);
    for (const f of [...foes]) foeTick(f, dt);
    projTick(dt);
    roomTick(dt);
  },
  render(frameDt: number): void {
    const dt = Math.min(frameDt, 0.05);
    const g = grassUniforms();
    if (g) g.uTime.value = time;
    if (heroRig) animateHero(dt);
    for (const f of foes) animateFoe(f, dt);
    // ambient motes rising from braziers and the cliff edge
    if (room) {
      for (const fl of room.flames) {
        if (Math.random() < 0.35) motes.burst({ at: { x: fl.x + rand(-0.15, 0.15), y: fl.y, z: fl.z + rand(-0.15, 0.15) }, n: 1, color: 0xff8a2a, speed: 0.4, up: 1.6, life: 1.4, size: 0.08, grav: -0.6, drag: 0.5 });
      }
      for (const l of room.lights) l.intensity = 12 + Math.sin(time * 13 + l.position.x) * 1.5 + Math.random() * 1.5;
    }
    if (Math.random() < 0.5) motes.burst({ at: { x: rand(-RW, RW), y: 0.1, z: rand(-RD, RD) }, n: 1, color: 0xffb070, speed: 0.3, up: 0.8, life: 3, size: 0.05, grav: -0.15, drag: 0.2 });
    fx.update(dt);
    motes.update(dt);
    trail.update(dt);
    floats.update(dt);
    updateCamera(dt);
    // door labels
    if (room) {
      for (const d of room.doors) {
        if (!d.label) continue;
        tmpV.set(d.x, 3.2, d.z).project(camera);
        d.label.style.transform = `translate(${(tmpV.x * 0.5 + 0.5) * innerWidth}px, ${(-tmpV.y * 0.5 + 0.5) * innerHeight}px) translate(-50%, -50%) scale(${1 + Math.sin(time * 4) * 0.06})`;
        d.label.style.opacity = cleared && !rewardOrb ? '1' : '0.25';
      }
    }
    hudT -= frameDt;
    if (hudT <= 0 && mode === 'play') {
      hudT = 0.08;
      updateHud();
    }
    renderer.render(scene, camera);
  },
};

// debug hook for automated playtests
(window as unknown as { __ember: unknown }).__ember = {
  hero, foes: () => foes, boons, hammers, orb: () => rewardOrb, doors: () => room?.doors.map((d) => d.x) ?? [], cleared: () => cleared, projs: () => projs, room: () => roomNo, mode: () => mode, coins: () => coins,
  give: (id: string, r = 0) => {
    const b = BOONS.find((x) => x.id === id);
    if (b) boons.set(b.slot === 'passive' ? b.id : b.slot, { id, r });
    else hammers.add(id);
    recalcMaxHp();
  },
  goto: (n: number, reward = 'fox') => {
    roomNo = n - 1;
    enterRoom(reward);
  },
  clear: () => {
    for (const f of [...foes]) killFoe(f);
    waveIdx = waves.length;
  },
  step: (sec: number) => {
    for (let i = 0; i < sec * 60; i++) game.tick(1 / 60);
  },
};

// ---------------------------------------------------------------- boot
Promise.all([loadGLB(heroUrl), loadGLB(shadeUrl), loadGLB(propsUrl)]).then(([h, s, p]) => {
  heroSrc = h;
  shadeSrc = s;
  propsSrc = p;
  buildBase(scene, PHONE);
  heroRig = makeHeroRig();
  resetHero();
  hero.z = 1;
  room = buildRoom(scene, propsSrc, { body: propMat, glow: glowMat }, PHONE, 42, 1);
  runLoop(stage, game);
  title();
});
