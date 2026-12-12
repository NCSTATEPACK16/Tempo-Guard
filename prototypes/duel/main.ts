/**
 * Prototype A — CLOCKWORK DUEL
 * Art: toon-shaded brass & parchment, ink outlines, a giant clock-face arena at dusk.
 * Combat: posture duelling (Sekiro-style deflects, spam penalty, BREAK → DEATHBLOW),
 * tap/hold on one button (light combo / heavy thrust), dash-cancel, Tempo slow.
 * Loop: Endless waves with elites, a two-phase boss every 5th wave and a
 * Brotato-style workshop (4 offers, lock, escalating reroll, levels) after each wave.
 */
import * as THREE from 'three';
import { createStage, runLoop, TEST, clamp, damp, angleLerp, rand, pick, shuffle, type Game } from '../shared/engine';
import { Input } from '../shared/input';
import { Synth, SFX } from '../shared/audio';
import { Particles, Trail, FloatText, Shake, loadGLB, toonRamp } from '../shared/fx';
import { bakeRig, rot, outlineMaterial, type BakedRig } from '../shared/rig';
import { banner, flash, screen, el, reducedMotion } from '../shared/ui';
import { buildArena, ARENA_R, cog } from './arena';
import { ATTACKS, ENEMIES, UPGRADES, RARITY_COST, RARITY_NAMES, type AttackDef, type EnemyDef, type UpgradeDef } from './data';
import heroUrl from '../assets/duel_hero.glb?url';
import botUrl from '../assets/duel_automaton.glb?url';

const stage = createStage({ fov: 40, clear: 0x2a1638 });
const { scene, camera, renderer } = stage;
const PHONE = stage.tier === 'phone';
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
scene.fog = new THREE.Fog(0x8a4a52, 28, 70);

const input = new Input([
  { id: 'attack', label: 'Strike', glyph: '⚔', size: 92, at: [18, 26], keys: ['j', 'z'], pad: [2, 7], color: '#ffb347' },
  { id: 'guard', label: 'Guard', glyph: '⛨', size: 78, at: [128, 12], keys: ['k', 'x'], pad: [1, 6, 5], color: '#7fd3ff' },
  { id: 'dash', label: 'Dash', glyph: '➶', size: 66, at: [34, 138], keys: [' ', 'shift', 'l'], pad: [0], color: '#b8ff8a' },
  { id: 'tempo', label: 'Tempo', glyph: '⧗', size: 56, at: [136, 116], keys: ['e', 'c'], pad: [3, 4], color: '#ffd84a' },
]);
const synth = new Synth();
const ramp = toonRamp([70, 150, 230, 255]);
const fx = new Particles(scene, PHONE ? 380 : 700);
const shards = new Particles(scene, 200, new THREE.TetrahedronGeometry(0.5), false);
const trail = new Trail(scene, 0xffe2a0, 16, 0.14);
const floats = new FloatText(stage.ui, camera);
const shake = new Shake();

// lights: warm key, purple fill
const key = new THREE.DirectionalLight(0xffe0b0, 1.9);
key.position.set(-8, 16, 6);
key.castShadow = true;
key.shadow.mapSize.set(PHONE ? 1024 : 2048, PHONE ? 1024 : 2048);
key.shadow.camera.left = key.shadow.camera.bottom = -14;
key.shadow.camera.right = key.shadow.camera.top = 14;
key.shadow.bias = -0.0006;
scene.add(key, key.target);
scene.add(new THREE.HemisphereLight(0xffd8a8, 0x4a2448, 0.9));
const rimLight = new THREE.DirectionalLight(0xff7a9a, 1.3);
rimLight.position.set(6, 5, -10);
scene.add(rimLight);
const arena = buildArena(scene, PHONE);

// ---------------------------------------------------------------- materials
const outline = outlineMaterial(0x1b0d08, 0.03);
const glowMat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
const heroMat = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: ramp });

// ---------------------------------------------------------------- types
type HeroState = 'free' | 'swing' | 'charge' | 'thrust' | 'dash' | 'hurt' | 'broken' | 'execute' | 'dead';
interface Hero {
  x: number; z: number; vx: number; vz: number; face: number;
  hp: number; maxHp: number; posture: number; maxPosture: number;
  state: HeroState; t: number; combo: number; buffered: boolean; hitSet: Set<Enemy>;
  parryT: number; spam: number; sinceGuard: number; guarding: boolean;
  dashCd: number; iframes: number; invuln: number; dashBuf: number;
  tempo: number; tempoT: number; charge: number;
  tempered: number; riposte: number; critNext: boolean; afterimageCd: number;
  execTarget: Enemy | null; walk: number; familiarT: number;
}
type EState = 'spawn' | 'approach' | 'windup' | 'active' | 'recover' | 'guard' | 'stun' | 'broken' | 'dead';
interface Enemy {
  def: EnemyDef; rig: BakedRig; mats: THREE.MeshToonMaterial; x: number; z: number; vx: number; vz: number; face: number;
  hp: number; maxHp: number; posture: number; maxPosture: number; state: EState; t: number; atk: AttackDef | null;
  cd: number; hitDone: boolean; lastHit: number; elite: boolean; pips: number; phase: number; walk: number;
  bar: HTMLDivElement; flashT: number; strafe: number; poise: number; poiseT: number; dmgMult: number; aura: THREE.Mesh | null; summonT: number;
}
interface Bolt { m: THREE.Mesh; x: number; z: number; vx: number; vz: number; mine: boolean; dmg: number; posture: number; life: number; src: Enemy | null }
interface Cog { m: THREE.Mesh; x: number; z: number; vy: number; y: number; v: number; t: number }

// ---------------------------------------------------------------- state
let heroSrc: THREE.Object3D;
let botSrc: THREE.Object3D;
let heroRig: BakedRig;
const hero: Hero = {} as Hero;
let enemies: Enemy[] = [];
let bolts: Bolt[] = [];
let cogsOnFloor: Cog[] = [];
let mode: 'title' | 'play' | 'shop' | 'dead' = 'title';
let wave = 0;
let toSpawn: { def: EnemyDef; elite: boolean }[] = [];
let spawnT = 0;
let cogs = 0;
let hitstop = 0;
let slowT = 0;
let slowScale = 1;
let time = 0;
let waveClearT = -1;
let stats = { deflects: 0, deathblows: 0, kills: 0 };
const ups = new Map<string, number>();
let locked: string[] = [];
let camZoom = 0;
let hand = { active: false, a: 0, speed: 0, warn: 0, hit: false };
const lv = (id: string): number => ups.get(id) ?? 0;
const best = (): number => Number(localStorage.getItem('tg-proto-duel-best') ?? 0);

const handBolt = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), new THREE.MeshBasicMaterial({ color: 0x7cf7ff, toneMapped: false }));
const myBoltMat = new THREE.MeshBasicMaterial({ color: 0xffe066, toneMapped: false });
const cogGeo = cog(0.22, 8, 0.08, 0.3);
const cogMat = new THREE.MeshToonMaterial({ color: 0xffc14a, gradientMap: ramp, emissive: 0x5a3000 });
const auraGeo = new THREE.RingGeometry(0.7, 1.0, 32);
const markerGeo = new THREE.OctahedronGeometry(0.28, 0);
const brokenMarker = new THREE.Mesh(markerGeo, new THREE.MeshBasicMaterial({ color: 0xff3a3a, toneMapped: false }));
scene.add(brokenMarker);
brokenMarker.visible = false;
const handWarn = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0xff2a2a, transparent: true, opacity: 0.0, depthWrite: false }));
handWarn.rotation.x = -Math.PI / 2;
handWarn.position.y = 0.09;
scene.add(handWarn);

// ---------------------------------------------------------------- HUD
const hud = el('div', 'px-hud');
hud.innerHTML = `
  <div style="width:min(34vw,300px);display:flex;flex-direction:column;gap:5px">
    <div class="px-bar" style="height:14px;--c:linear-gradient(90deg,#c1272d,#ff6b5b)"><i data-hp></i></div>
    <div class="px-bar" style="height:9px;background:rgba(0,0,0,.5)"><i data-post style="--c:#ffd84a;transform-origin:center"></i></div>
    <div style="display:flex;gap:10px;font-size:13px;align-items:center"><span data-hptx></span><span data-buffs style="opacity:.9"></span></div>
  </div>
  <div style="text-align:center;flex:1">
    <div data-wave style="font-size:20px;letter-spacing:.06em"></div>
    <div data-boss style="display:none;margin:4px auto 0;width:min(44vw,420px)">
      <div style="font-size:13px" data-bossname></div>
      <div class="px-bar" style="height:12px;--c:linear-gradient(90deg,#8a1c1c,#ff5a3d)"><i data-bosshp></i></div>
      <div class="px-bar" style="height:7px;margin-top:3px"><i data-bosspost style="--c:#ffd84a;transform-origin:center"></i></div>
      <div data-pips style="font-size:14px;color:#ff5a3d;margin-top:2px"></div>
    </div>
  </div>
  <div style="display:flex;gap:10px;align-items:center"><span data-cogs style="font-size:18px">⚙ 0</span><button class="px-pause" data-pause>II</button></div>`;
document.body.appendChild(hud);
const q = <T extends HTMLElement>(s: string): T => hud.querySelector(s) as T;
const hudHp = q('[data-hp]');
const hudPost = q('[data-post]');
const hudHpTx = q('[data-hptx]');
const hudBuffs = q('[data-buffs]');
const hudWave = q('[data-wave]');
const hudCogs = q('[data-cogs]');
const hudBoss = q('[data-boss]');
const hudBossHp = q('[data-bosshp]');
const hudBossPost = q('[data-bosspost]');
const hudPips = q('[data-pips]');
const hudBossName = q('[data-bossname]');
q('[data-pause]').addEventListener('click', () => pause());
hud.style.display = 'none';
const vignette = el('div', 'px-vignette');
document.body.appendChild(vignette);
const kbHelp = el('div', 'px-help px-kb', 'Move WASD · J Strike (hold = Thrust) · K Guard (tap = Deflect) · Space Dash · E Tempo · P pause');
Object.assign(kbHelp.style, { position: 'fixed', bottom: '10px', left: '50%', transform: 'translateX(-50%)', zIndex: '7' });
document.body.appendChild(kbHelp);
addEventListener('keydown', (e) => {
  if (e.key === 'p' || e.key === 'Escape') pause();
});

// ---------------------------------------------------------------- setup
function makeHeroRig(): BakedRig {
  const r = bakeRig(heroSrc, 'hero', { body: heroMat, glow: glowMat, outline });
  for (const n of ['ArmR', 'ArmL', 'Torso']) (r.j[n] as THREE.Object3D).rotation.order = 'YXZ';
  scene.add(r.root);
  return r;
}

function resetHero(): void {
  Object.assign(hero, {
    x: 0, z: 4, vx: 0, vz: 0, face: Math.PI, hp: 100, maxHp: 100, posture: 0, maxPosture: 100,
    state: 'free', t: 0, combo: 0, buffered: false, hitSet: new Set(), parryT: 0, spam: 0, sinceGuard: 99, guarding: false,
    dashCd: 0, iframes: 0, invuln: 0, dashBuf: 0, tempo: 0, tempoT: 0, charge: 0, tempered: 0, riposte: 0,
    critNext: false, afterimageCd: 0, execTarget: null, walk: 0, familiarT: 1,
  } satisfies Hero);
  applyStats();
  hero.hp = hero.maxHp;
}

function applyStats(): void {
  const frac = hero.maxHp ? hero.hp / hero.maxHp : 1;
  hero.maxHp = Math.round((100 + 20 * lv('plating')) * (lv('glass') ? 0.7 : 1));
  hero.hp = Math.min(hero.maxHp, Math.max(1, Math.round(frac * hero.maxHp)));
}

function spawnEnemy(def: EnemyDef, elite: boolean): void {
  const mats = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: ramp, emissive: 0x000000 });
  const rig = bakeRig(botSrc, def.kind, { body: mats, glow: glowMat, outline, tint: def.tint });
  for (const n of ['ArmR', 'ArmL', 'Torso']) (rig.j[n] as THREE.Object3D).rotation.order = 'YXZ';
  rig.root.scale.setScalar(def.scale * (elite ? 1.12 : 1));
  if (def.kind === 'halberd') {
    // halberd: lengthen the sabre into a pole arm
    const s = rig.j.Sword as THREE.Object3D;
    s.scale.set(1.3, 2.1, 1.3);
  }
  scene.add(rig.root);
  const a = rand(0, Math.PI * 2);
  const r = ARENA_R - 1.2;
  const hpMul = (1 + 0.12 * (wave - 1) + (wave > 12 ? 0.015 * (wave - 12) ** 2 : 0)) * (elite ? 1.6 : 1);
  const bar = el('div', '', `<div class="px-bar" style="width:64px;height:6px;--c:#ff5b4a"><i></i></div><div class="px-bar" style="width:64px;height:5px;margin-top:2px"><i style="--c:#ffd84a;transform-origin:center"></i></div>`);
  Object.assign(bar.style, { position: 'absolute', left: '0', top: '0', pointerEvents: 'none', opacity: '0' });
  stage.ui.appendChild(bar);
  let aura: THREE.Mesh | null = null;
  if (elite) {
    aura = new THREE.Mesh(auraGeo, new THREE.MeshBasicMaterial({ color: 0xffd84a, transparent: true, opacity: 0.7, toneMapped: false, depthWrite: false, side: THREE.DoubleSide }));
    aura.rotation.x = -Math.PI / 2;
    aura.scale.setScalar(def.radius * 2.2);
    scene.add(aura);
  }
  const e: Enemy = {
    def, rig, mats, x: Math.cos(a) * r, z: Math.sin(a) * r, vx: 0, vz: 0, face: 0,
    hp: def.hp * hpMul, maxHp: def.hp * hpMul, posture: 0, maxPosture: def.posture * (elite ? 1.5 : 1) * (1 + 0.04 * (wave - 1)),
    state: 'spawn', t: 0.8, atk: null, cd: rand(0.6, 1.4), hitDone: false, lastHit: 99, elite, pips: def.kind === 'boss' ? 2 : 1, phase: 1,
    walk: 0, bar, flashT: 0, poise: 0, poiseT: 0, strafe: Math.random() < 0.5 ? -1 : 1, dmgMult: (1 + 0.06 * (wave - 1)) * (elite ? 1.25 : 1), aura, summonT: 10,
  };
  e.face = Math.atan2(hero.x - e.x, hero.z - e.z);
  enemies.push(e);
  fx.burst({ at: { x: e.x, y: 0.4, z: e.z }, n: 26, color: elite ? 0xffd84a : 0xffa040, speed: 5, up: 4, life: 0.7, size: 0.18 });
  shards.burst({ at: { x: e.x, y: 0.3, z: e.z }, n: 8, color: 0xb07a3a, speed: 4, up: 5, life: 0.9, size: 0.2, grav: 14 });
}

function removeEnemy(e: Enemy): void {
  scene.remove(e.rig.root);
  e.mats.dispose();
  e.bar.remove();
  if (e.aura) {
    scene.remove(e.aura);
    (e.aura.material as THREE.Material).dispose();
  }
}

function startWave(): void {
  wave++;
  toSpawn = [];
  const boss = wave % 5 === 0;
  if (boss) {
    toSpawn.push({ def: ENEMIES.boss as EnemyDef, elite: false });
    for (let i = 0; i < Math.floor(wave / 5) - 1; i++) toSpawn.push({ def: ENEMIES.cogling as EnemyDef, elite: false });
    banner('THE CLOCKMAKER', `Wave ${wave} · Boss`, '#ffcf6a');
    synth.play(SFX.warn());
  } else {
    let budget = 3 + Math.floor(wave * 1.6);
    const pool = Object.values(ENEMIES).filter((d) => d.minWave <= wave);
    while (budget > 0) {
      const opts = pool.filter((d) => d.cost <= budget);
      if (!opts.length) break;
      const d = pick(opts);
      toSpawn.push({ def: d, elite: false });
      budget -= d.cost;
    }
    const elites = wave % 3 === 0 ? (wave >= 10 ? 2 : 1) : 0;
    const strong = shuffle(toSpawn.filter((s) => s.def.kind !== 'cogling'));
    for (let i = 0; i < elites && i < strong.length; i++) (strong[i] as { elite: boolean }).elite = true;
    banner(`WAVE ${wave}`, elites ? `${elites} elite${elites > 1 ? 's' : ''}` : '', elites ? '#ffd84a' : '#fff3d6');
  }
  shuffle(toSpawn);
  spawnT = 0.6;
  waveClearT = -1;
  mode = 'play';
  hud.style.display = '';
}

// ---------------------------------------------------------------- combat helpers
const faceVec = (a: number): [number, number] => [Math.sin(a), Math.cos(a)];
function inArc(ax: number, az: number, face: number, bx: number, bz: number, range: number, arc: number): boolean {
  const dx = bx - ax;
  const dz = bz - az;
  const d = Math.hypot(dx, dz);
  if (d > range) return false;
  if (arc <= -1 || d < 0.01) return true;
  const [fx_, fz_] = faceVec(face);
  return (dx * fx_ + dz * fz_) / d >= arc;
}

function nearestEnemy(range: number, filter?: (e: Enemy) => boolean): Enemy | null {
  let bestE: Enemy | null = null;
  let bd = range;
  for (const e of enemies) {
    if (e.state === 'dead' || e.state === 'spawn' || (filter && !filter(e))) continue;
    const d = Math.hypot(e.x - hero.x, e.z - hero.z);
    if (d < bd) {
      bd = d;
      bestE = e;
    }
  }
  return bestE;
}

function parryWindow(): number {
  const base = (input.touchMode ? 12 : 10) + 2 * lv('escapement');
  return Math.max(3, base - hero.spam * 4);
}

function addTempo(v: number): void {
  if (hero.tempoT > 0) return;
  hero.tempo = Math.min(100, hero.tempo + v * (1 + 0.35 * lv('overwind')));
}

function hitStop(ticks: number): void {
  hitstop = Math.max(hitstop, ticks);
}

function slowmo(scale: number, secs: number): void {
  slowScale = scale;
  slowT = secs;
}

function spark(x: number, y: number, z: number, color: number, n = 18, speed = 7): void {
  fx.burst({ at: { x, y, z }, n, color, speed, up: 1.5, life: 0.35, size: 0.12, grav: 6, drag: 4 });
}

function heroDamage(amount: number, fromX: number, fromZ: number): void {
  if (hero.invuln > 0 || hero.state === 'dead') return;
  const dmg = Math.round(amount);
  hero.hp -= dmg;
  hero.invuln = 0.55;
  const d = Math.hypot(hero.x - fromX, hero.z - fromZ) || 1;
  hero.vx = ((hero.x - fromX) / d) * 9;
  hero.vz = ((hero.z - fromZ) / d) * 9;
  hero.state = 'hurt';
  hero.t = 0.32;
  floats.spawn(`-${dmg}`, new THREE.Vector3(hero.x, 2.2, hero.z), 'bad');
  synth.play(SFX.hurt());
  shake.add(0.5);
  flash('#ff2020', 0.25, 220);
  hitStop(5);
  fx.burst({ at: { x: hero.x, y: 1.1, z: hero.z }, n: 14, color: 0xff4a3a, speed: 5, life: 0.4 });
  if (hero.hp <= 0) die();
}

function deflect(src: Enemy | null, atkPosture: number, x: number, z: number): void {
  stats.deflects++;
  const sx = (hero.x + x) / 2;
  const sz = (hero.z + z) / 2;
  spark(sx, 1.25, sz, 0xfff2a0, 30, 9);
  spark(sx, 1.25, sz, 0x7fd3ff, 12, 5);
  synth.play(SFX.parry());
  hitStop(7);
  shake.add(0.25);
  flash('#fff6d0', 0.18, 120);
  floats.spawn('DEFLECT', new THREE.Vector3(sx, 2.6, sz), 'crit', 0.7);
  input.flash('guard');
  hero.posture = Math.max(0, hero.posture - 12);
  hero.spam = 0;
  hero.parryT = 0;
  hero.tempered = lv('tempered') ? 3 : 0;
  hero.riposte = lv('riposte') ? 0.6 : 0;
  addTempo(24);
  if (lv('chime')) heal(2 * lv('chime'));
  if (lv('recoil')) {
    for (const e of enemies) if (e.state !== 'dead' && Math.hypot(e.x - hero.x, e.z - hero.z) < 3.2) damageEnemy(e, 8 * lv('recoil'), 8, false, true);
    fx.burst({ at: { x: hero.x, y: 0.5, z: hero.z }, n: 30, color: 0x7fd3ff, speed: 10, up: 0.5, life: 0.3, size: 0.1, grav: 0 });
  }
  if (src && src.state !== 'dead') {
    addPosture(src, atkPosture * 1.4);
    src.vx += Math.sin(hero.face) * 4;
    src.vz += Math.cos(hero.face) * 4;
  }
}

function heal(n: number): void {
  const h = Math.min(n, hero.maxHp - hero.hp);
  if (h <= 0) return;
  hero.hp += h;
  floats.spawn(`+${Math.round(h)}`, new THREE.Vector3(hero.x, 2.4, hero.z), 'heal');
}

/** Resolve an enemy attack (melee or bolt) landing on the hero. Returns true if it connected or was deflected. */
function resolveIncoming(atk: { dmg: number; posture: number; unblockable?: boolean }, src: Enemy | null, fromX: number, fromZ: number, isBolt = false): 'deflect' | 'block' | 'dodge' | 'hit' {
  if (hero.state === 'dead' || hero.state === 'execute') return 'dodge';
  if (hero.iframes > 0) {
    if (lv('afterimage') && hero.afterimageCd <= 0) {
      hero.afterimageCd = 4;
      hero.critNext = true;
      slowmo(0.3, 0.6);
      floats.spawn('AFTERIMAGE', new THREE.Vector3(hero.x, 2.4, hero.z), 'small');
      fx.burst({ at: { x: hero.x, y: 1, z: hero.z }, n: 20, color: 0xb8ff8a, speed: 3, life: 0.6 });
    }
    return 'dodge';
  }
  if (!atk.unblockable && hero.parryT > 0) {
    hero.face = Math.atan2(fromX - hero.x, fromZ - hero.z);
    deflect(src, atk.posture, fromX, fromZ);
    return 'deflect';
  }
  if (!atk.unblockable && hero.guarding && (hero.state === 'free' || hero.state === 'hurt')) {
    hero.face = Math.atan2(fromX - hero.x, fromZ - hero.z);
    hero.posture += atk.posture * (1 - 0.3 * lv('ratchet'));
    hero.hp -= Math.round(atk.dmg * 0.12);
    spark((hero.x + fromX) / 2, 1.1, (hero.z + fromZ) / 2, 0x7fd3ff, 10, 4);
    synth.play(SFX.block());
    hitStop(3);
    hero.vx -= Math.sin(hero.face) * 4;
    hero.vz -= Math.cos(hero.face) * 4;
    if (hero.posture >= hero.maxPosture) {
      hero.posture = hero.maxPosture * 0.4;
      hero.state = 'broken';
      hero.t = 1.0;
      floats.spawn('GUARD BROKEN', new THREE.Vector3(hero.x, 2.4, hero.z), 'bad');
      synth.play(SFX.break());
      shake.add(0.5);
    }
    if (hero.hp <= 0) die();
    return isBolt && lv('mirror') ? 'deflect' : 'block';
  }
  heroDamage(atk.dmg, fromX, fromZ);
  return 'hit';
}

function addPosture(e: Enemy, p: number): void {
  if (e.state === 'broken' || e.state === 'dead') return;
  e.posture += p;
  e.lastHit = 0;
  if (e.posture >= e.maxPosture) {
    e.posture = e.maxPosture;
    e.state = 'broken';
    e.t = e.def.kind === 'boss' ? 3.0 : 2.4;
    e.atk = null;
    synth.play(SFX.break());
    hitStop(8);
    shake.add(0.4);
    floats.spawn('BREAK!', new THREE.Vector3(e.x, 3 * e.def.scale, e.z), 'big', 0.9);
    spark(e.x, 1.4 * e.def.scale, e.z, 0xff5a3a, 30, 8);
  }
}

function damageEnemy(e: Enemy, dmg: number, posture: number, heavy: boolean, silent = false): void {
  if (e.state === 'dead') return;
  const [fx_, fz_] = faceVec(e.face);
  const fromFront = (hero.x - e.x) * fx_ + (hero.z - e.z) * fz_ > 0;
  const tempoBoost = hero.tempoT > 0 && lv('echo') ? 1.6 : 1;
  if (e.state === 'guard' && fromFront && !heavy && hero.riposte <= 0) {
    addPosture(e, posture * 0.5 * tempoBoost);
    spark(e.x, 1.2 * e.def.scale, e.z, 0x9fd8ff, 10, 4);
    if (!silent) {
      synth.play(SFX.block());
      floats.spawn('GUARD', new THREE.Vector3(e.x, 2.4 * e.def.scale, e.z), 'small', 0.5);
    }
    return;
  }
  e.hp -= dmg;
  e.flashT = 0.12;
  addPosture(e, posture * tempoBoost * (hero.riposte > 0 ? 2 : 1));
  if (!silent) floats.spawn(String(Math.round(dmg)), new THREE.Vector3(e.x, 2.2 * e.def.scale, e.z), dmg >= 25 ? 'crit' : '');
  const kb = heavy ? 7 : 3;
  const d = Math.hypot(e.x - hero.x, e.z - hero.z) || 1;
  const mass = e.def.kind === 'boss' ? 0.2 : e.def.kind === 'halberd' ? 0.5 : 1;
  e.vx += ((e.x - hero.x) / d) * kb * mass;
  e.vz += ((e.z - hero.z) / d) * kb * mass;
  // poise: light hits only flinch after N hits in a row; bosses never flinch from lights.
  // Foes that keep getting hit raise their guard and counter (stops button-mash stunlock).
  if (e.state !== 'broken' && e.hp > 0) {
    e.poise++;
    e.poiseT = 1.3;
    const limit = { cogling: 1, gunner: 1, duelist: 2, halberd: 4, boss: 99 }[e.def.kind] ?? 2;
    const need = limit + (e.elite ? 1 : 0);
    const armoured = e.state === 'windup' || e.state === 'active';
    if (heavy && e.def.kind !== 'boss') {
      e.state = 'stun';
      e.t = 0.5;
      e.atk = null;
      e.poise = 0;
    } else if (!heavy && e.poise >= need && !armoured) {
      e.state = 'stun';
      e.t = 0.22;
      e.atk = null;
      if (e.def.guard > 0) e.poise = need; // next light hit makes them guard
      else e.poise = 0;
    } else if (!heavy && e.def.guard > 0 && e.poise >= Math.min(need + 1, 3) && !armoured) {
      e.state = 'guard';
      e.t = 0.4;
      e.poise = 0;
      e.cd = 0;
      floats.spawn('COUNTER!', new THREE.Vector3(e.x, 2.6 * e.def.scale, e.z), 'bad', 0.6);
    }
  }
  if (e.hp <= 0) killEnemy(e, false);
}

function killEnemy(e: Enemy, deathblow: boolean): void {
  if (e.def.kind === 'boss' && e.pips > 1) {
    e.pips--;
    e.phase = 2;
    e.hp = e.maxHp;
    e.posture = 0;
    e.state = 'recover';
    e.t = 1.2;
    banner('PHASE II', 'The hands of the clock awaken', '#ff8a5a');
    hand = { active: false, a: 0, speed: 0, warn: 0, hit: false };
    e.cd = 2;
    return;
  }
  e.state = 'dead';
  e.t = 0;
  stats.kills++;
  const n = Math.round(e.def.cogs * (e.elite ? 2 : 1) * (1 + 0.15 * lv('magnet')) * (lv('overclock') ? 1.5 : 1));
  dropCogs(e.x, e.z, n);
  shards.burst({ at: { x: e.x, y: 1, z: e.z }, n: e.def.kind === 'boss' ? 40 : 14, color: e.def.tint.M_Brass ?? 0xd89a3a, speed: 6, up: 6, life: 1.4, size: 0.22, grav: 16, drag: 1 });
  fx.burst({ at: { x: e.x, y: 1, z: e.z }, n: 20, color: 0xffb347, speed: 6, life: 0.5 });
  synth.play(deathblow ? SFX.boom() : SFX.heavy());
  if (e.def.kind === 'boss') {
    banner('CLOCKMAKER STOPPED', '', '#ffd84a');
    slowmo(0.25, 1.2);
  }
}

function dropCogs(x: number, z: number, n: number): void {
  const pieces = Math.min(12, Math.ceil(n / 2));
  for (let i = 0; i < pieces; i++) {
    const m = new THREE.Mesh(cogGeo, cogMat);
    scene.add(m);
    const v = Math.floor(n / pieces) + (i < n % pieces ? 1 : 0);
    const c: Cog = { m, x: x + rand(-0.4, 0.4), z: z + rand(-0.4, 0.4), y: 0.8, vy: rand(3, 6), v, t: 0 };
    cogsOnFloor.push(c);
  }
}

// ---------------------------------------------------------------- hero update
function heroTick(dt: number): void {
  const h = hero;
  h.invuln = Math.max(0, h.invuln - dt);
  h.iframes = Math.max(0, h.iframes - dt);
  h.dashCd = Math.max(0, h.dashCd - dt);
  h.afterimageCd = Math.max(0, h.afterimageCd - dt);
  h.riposte = Math.max(0, h.riposte - dt);
  if (h.parryT > 0) {
    h.parryT--;
    if (h.parryT === 0) h.spam = Math.min(2, h.spam + 1);
  }
  h.sinceGuard++;
  if (h.sinceGuard > 40) h.spam = 0;
  if (h.tempoT > 0) {
    h.tempoT -= dt;
    if (h.tempoT <= 0) synth.rate = 1;
  }
  // posture recovers faster while not guarding
  h.posture = Math.max(0, h.posture - dt * (h.guarding ? 6 : 22));

  const mx = input.moveX;
  const mz = input.moveY;
  // camera is behind/above looking toward -z: stick up = -z
  const moving = Math.hypot(mx, mz) > 0.1;
  h.guarding = input.down('guard') && h.state !== 'dash';

  if (input.pressed('guard') && (h.state === 'free' || h.state === 'swing' || h.state === 'charge' || h.state === 'hurt')) {
    h.parryT = parryWindow();
    h.sinceGuard = 0;
    if (h.state === 'swing' || h.state === 'charge') h.state = 'free';
    synth.play({ wave: 'triangle', freq: 1200, dur: 0.04, vol: 0.04 });
  }
  if (input.pressed('dash')) h.dashBuf = 8;
  if (h.dashBuf > 0) h.dashBuf--;
  if (input.pressed('tempo') && h.tempo >= 100 && h.tempoT <= 0) {
    h.tempo = 0;
    h.tempoT = 4;
    synth.rate = 0.75;
    synth.play(SFX.slow());
    flash('#ffd84a', 0.25, 400);
    banner('TEMPO', '', '#ffd84a');
  }

  const canDash = h.dashCd <= 0 && (h.state === 'free' || h.state === 'swing' || h.state === 'charge' || h.state === 'hurt');
  if (h.dashBuf > 0 && canDash) {
    h.dashBuf = 0;
    const dir = moving ? Math.atan2(mx, mz) : h.face;
    h.state = 'dash';
    h.t = 0.2;
    h.iframes = 0.15;
    h.dashCd = 0.42 * (1 - 0.25 * lv('heels'));
    h.vx = Math.sin(dir) * 17;
    h.vz = Math.cos(dir) * 17;
    h.face = dir;
    synth.play(SFX.dash());
    fx.burst({ at: { x: h.x, y: 0.2, z: h.z }, n: 10, color: 0xfff0c8, speed: 2, up: 1, life: 0.35, size: 0.2, grav: 0 });
  }

  const speed = 6.4 * (1 + 0.1 * lv('gyro'));
  switch (h.state) {
    case 'free': {
      const sp = h.guarding ? speed * 0.45 : speed;
      h.vx = damp(h.vx, mx * sp, 18, dt);
      h.vz = damp(h.vz, mz * sp, 18, dt);
      if (moving) h.face = angleLerp(h.face, Math.atan2(mx, mz), 1 - Math.exp(-16 * dt));
      if (input.pressed('attack')) startSwing(0);
      break;
    }
    case 'swing': {
      h.t += dt;
      h.vx = damp(h.vx, mx * 1.2, 10, dt);
      h.vz = damp(h.vz, mz * 1.2, 10, dt);
      if (input.pressed('attack')) h.buffered = true;
      const hit = h.combo === 2 ? [0.1, 0.2] : [0.07, 0.15];
      if (h.t >= (hit[0] as number) && h.t <= (hit[1] as number)) swingHits();
      const end = h.combo === 2 ? 0.42 : 0.3;
      if (h.t > 0.18 && h.buffered && h.combo < 2) {
        startSwing(h.combo + 1);
      } else if (h.t >= end) {
        if (input.down('attack') && !h.buffered) {
          h.state = 'charge';
          h.charge = 0;
        } else {
          h.state = 'free';
          h.combo = 0;
        }
      }
      break;
    }
    case 'charge': {
      const need = 0.5 * (1 - 0.3 * lv('counterweight'));
      h.charge += dt / need;
      h.vx = damp(h.vx, mx * 2, 10, dt);
      h.vz = damp(h.vz, mz * 2, 10, dt);
      if (moving) h.face = angleLerp(h.face, Math.atan2(mx, mz), 1 - Math.exp(-10 * dt));
      if (h.charge >= 1 && Math.random() < 0.5) fx.burst({ at: swordTip(), n: 1, color: 0xffd84a, speed: 1, up: 1, life: 0.3, size: 0.12, grav: 0 });
      if (!input.down('attack')) {
        if (h.charge >= 1) {
          h.state = 'thrust';
          h.t = 0;
          h.hitSet.clear();
          softLock(5);
          h.vx = Math.sin(h.face) * 15;
          h.vz = Math.cos(h.face) * 15;
          synth.play(SFX.swing(0.6));
          synth.play(SFX.heavy());
        } else h.state = 'free';
      }
      break;
    }
    case 'thrust': {
      h.t += dt;
      h.vx = damp(h.vx, 0, 6, dt);
      h.vz = damp(h.vz, 0, 6, dt);
      if (h.t < 0.22) thrustHits();
      if (h.t > 0.45) h.state = 'free';
      break;
    }
    case 'dash': {
      h.t -= dt;
      if (h.t < 0.1 && Math.random() < 0.7) fx.burst({ at: { x: h.x, y: 0.9, z: h.z }, n: 1, color: 0xffe9b0, speed: 0.5, up: 0, life: 0.25, size: 0.35, grav: 0 });
      if (h.t <= 0) {
        h.state = 'free';
        h.vx *= 0.3;
        h.vz *= 0.3;
      }
      // dash-strike: attack during the dash becomes a lunge thrust
      if (input.pressed('attack')) {
        h.state = 'thrust';
        h.t = 0.06;
        h.hitSet.clear();
        softLock(5);
        h.vx = Math.sin(h.face) * 13;
        h.vz = Math.cos(h.face) * 13;
        synth.play(SFX.swing(0.8));
      }
      break;
    }
    case 'hurt':
    case 'broken': {
      h.t -= dt;
      h.vx = damp(h.vx, 0, 8, dt);
      h.vz = damp(h.vz, 0, 8, dt);
      if (h.t <= 0) h.state = 'free';
      break;
    }
    case 'execute': {
      h.t += dt;
      h.vx = h.vz = 0;
      const tgt = h.execTarget;
      if (tgt && h.t >= 0.28 && tgt.state === 'broken') {
        // deathblow lands
        stats.deathblows++;
        const crit = tgt.def.kind === 'boss' ? 0 : 9999;
        tgt.hp -= crit;
        tgt.state = 'stun';
        spark(tgt.x, 1.4 * tgt.def.scale, tgt.z, 0xff3a2a, 50, 10);
        fx.burst({ at: { x: tgt.x, y: 1.2, z: tgt.z }, n: 40, color: 0xffd84a, speed: 12, up: 2, life: 0.6, size: 0.15 });
        flash('#ffffff', 0.55, 260);
        shake.add(0.9);
        hitStop(14);
        floats.spawn('DEATHBLOW', new THREE.Vector3(tgt.x, 3.2 * tgt.def.scale, tgt.z), 'big', 1.1);
        if (lv('toll')) heal(6 * lv('toll'));
        h.dashCd = 0;
        if (lv('shrapnel')) {
          for (const o of enemies) if (o !== tgt && o.state !== 'dead' && Math.hypot(o.x - tgt.x, o.z - tgt.z) < 3.5) damageEnemy(o, 30, 20, true, false);
          fx.burst({ at: { x: tgt.x, y: 0.6, z: tgt.z }, n: 40, color: 0xff7a2a, speed: 9, up: 3, life: 0.5, size: 0.2 });
        }
        killEnemy(tgt, true);
        h.execTarget = null;
        addTempo(15);
      }
      if (h.t > 0.6) h.state = 'free';
      break;
    }
    case 'dead':
      h.vx = h.vz = 0;
      break;
  }

  h.x += h.vx * dt;
  h.z += h.vz * dt;
  const d = Math.hypot(h.x, h.z);
  if (d > ARENA_R - 0.4) {
    h.x *= (ARENA_R - 0.4) / d;
    h.z *= (ARENA_R - 0.4) / d;
  }
  h.walk += Math.hypot(h.vx, h.vz) * dt * 1.6;

  // familiar
  if (lv('familiar') && h.state !== 'dead') {
    h.familiarT -= dt;
    if (h.familiarT <= 0) {
      const t = nearestEnemy(6);
      if (t) {
        h.familiarT = 1.6 - 0.4 * (lv('familiar') - 1);
        fireBolt(h.x, h.z, Math.atan2(t.x - h.x, t.z - h.z), true, 9, 10, null);
      } else h.familiarT = 0.3;
    }
  }
}

function softLock(range: number): void {
  // touch assist: swing toward the nearest foe in front-ish arc (always on touch, partial on keyboard)
  const t = nearestEnemy(range, (e) => input.touchMode || inArc(hero.x, hero.z, hero.face, e.x, e.z, range, 0.2));
  if (t) hero.face = Math.atan2(t.x - hero.x, t.z - hero.z);
}

function startSwing(n: number): void {
  // deathblow takes priority when a broken foe is close
  const b = nearestEnemy(2.8, (e) => e.state === 'broken');
  if (b) {
    hero.state = 'execute';
    hero.t = 0;
    hero.execTarget = b;
    hero.face = Math.atan2(b.x - hero.x, b.z - hero.z);
    slowmo(0.35, 0.5);
    camZoom = 1;
    synth.play(SFX.swing(0.5));
    return;
  }
  hero.state = 'swing';
  hero.combo = n;
  hero.t = 0;
  hero.buffered = false;
  hero.hitSet.clear();
  softLock(4);
  hero.vx = Math.sin(hero.face) * (n === 2 ? 7 : 4);
  hero.vz = Math.cos(hero.face) * (n === 2 ? 7 : 4);
  synth.play(SFX.swing(1 + n * 0.12));
}

function swordDamage(base: number): number {
  let d = base * (1 + 0.15 * lv('mainspring')) * (lv('glass') ? 1.45 : 1);
  if (hero.tempered > 0) {
    d *= 1 + 0.5 * lv('tempered');
    hero.tempered = 0;
  }
  if (hero.critNext) {
    d *= 2;
    hero.critNext = false;
  }
  return Math.round(d);
}

function swingHits(): void {
  const n = hero.combo;
  const range = n === 2 ? 2.6 : 2.3;
  const arc = n === 2 && lv('pendulum') ? -1 : n === 2 ? -0.1 : 0.15;
  for (const e of enemies) {
    if (hero.hitSet.has(e) || e.state === 'dead' || e.state === 'spawn') continue;
    if (!inArc(hero.x, hero.z, hero.face, e.x, e.z, range + e.def.radius, arc)) continue;
    hero.hitSet.add(e);
    if (e.state === 'broken') {
      hero.state = 'execute';
      hero.t = 0.2;
      hero.execTarget = e;
      return;
    }
    damageEnemy(e, swordDamage(n === 2 ? 16 : 10), n === 2 ? 16 : 9, false);
    addTempo(4);
    spark(e.x, 1.2 * e.def.scale, e.z, 0xffe7b0, 12, 6);
    synth.play(SFX.hit(1 + n * 0.1));
    hitStop(n === 2 ? 5 : 3);
    shake.add(n === 2 ? 0.2 : 0.08);
  }
  cutBolts(range, arc);
}

function thrustHits(): void {
  for (const e of enemies) {
    if (hero.hitSet.has(e) || e.state === 'dead' || e.state === 'spawn') continue;
    if (!inArc(hero.x, hero.z, hero.face, e.x, e.z, 2.8 + e.def.radius, 0.5)) continue;
    hero.hitSet.add(e);
    if (e.state === 'broken') {
      hero.state = 'execute';
      hero.t = 0.2;
      hero.execTarget = e;
      return;
    }
    damageEnemy(e, swordDamage(24), 34, true);
    addTempo(6);
    spark(e.x, 1.2 * e.def.scale, e.z, 0xffd84a, 22, 9);
    synth.play(SFX.heavy());
    hitStop(7);
    shake.add(0.35);
  }
  cutBolts(2.8, 0.5);
}

function cutBolts(range: number, arc: number): void {
  for (const b of bolts) {
    if (b.mine || b.life <= 0) continue;
    if (inArc(hero.x, hero.z, hero.face, b.x, b.z, range, arc)) {
      b.life = 0;
      spark(b.x, 1.1, b.z, 0x7cf7ff, 10, 5);
      synth.play(SFX.block());
    }
  }
}

// ---------------------------------------------------------------- enemies
let attackTokens = 0;
function enemyTick(e: Enemy, dt: number): void {
  const def = e.def;
  const edt = dt * (hero.tempoT > 0 ? 0.3 : 1) * (lv('overclock') ? 1.2 : 1);
  const dx = hero.x - e.x;
  const dz = hero.z - e.z;
  const dist = Math.hypot(dx, dz) || 0.001;
  const toHero = Math.atan2(dx, dz);
  e.flashT = Math.max(0, e.flashT - dt);
  e.lastHit += edt;
  e.poiseT -= edt;
  if (e.poiseT <= 0) e.poise = 0;
  if (e.state !== 'broken' && e.lastHit > 1.4) e.posture = Math.max(0, e.posture - edt * e.maxPosture * 0.12);
  const speed = def.speed * (e.phase === 2 ? 1.25 : 1);
  let wantVx = 0;
  let wantVz = 0;
  e.t -= edt;
  switch (e.state) {
    case 'spawn':
      if (e.t <= 0) e.state = 'approach';
      break;
    case 'approach': {
      e.face = angleLerp(e.face, toHero, 1 - Math.exp(-6 * edt));
      const keep = def.keep;
      const radial = dist > keep + 0.4 ? 1 : dist < keep - 0.6 ? -0.8 : 0;
      wantVx = (dx / dist) * radial * speed + (-dz / dist) * e.strafe * speed * 0.35;
      wantVz = (dz / dist) * radial * speed + (dx / dist) * e.strafe * speed * 0.35;
      if (Math.random() < edt * 0.4) e.strafe *= -1;
      e.cd -= edt;
      // duelists raise guard when the hero swings at them
      if (def.guard > 0 && hero.state === 'swing' && dist < 3 && Math.random() < def.guard * edt * 6) {
        e.state = 'guard';
        e.t = 0.7;
        break;
      }
      if (def.kind === 'boss' && e.phase === 2) {
        e.summonT -= edt;
        if (e.summonT <= 0 && enemies.length < 6) {
          e.summonT = 12;
          toSpawn.push({ def: ENEMIES.cogling as EnemyDef, elite: false }, { def: ENEMIES.cogling as EnemyDef, elite: false });
          spawnT = 0.2;
        }
        if (!hand.active && e.cd <= 0 && Math.random() < 0.3) {
          hand = { active: true, a: Math.atan2(hero.x, hero.z) + Math.PI * 0.6, speed: 0, warn: 1.2, hit: false };
          synth.play(SFX.warn());
          floats.spawn('THE HAND SWEEPS — DASH IT!', new THREE.Vector3(0, 3, 0), 'bad', 1.4);
          e.cd = 2.5;
          break;
        }
      }
      if (e.cd <= 0 && attackTokens < (wave >= 8 ? 3 : 2)) {
        const opts = def.attacks.map((n) => ATTACKS[n] as AttackDef).filter((a) => dist < a.range + 1.6 || (a.shots ?? 0) > 0);
        if (opts.length) {
          const a = pick(opts);
          beginAttack(e, a);
        }
      }
      break;
    }
    case 'windup': {
      const a = e.atk as AttackDef;
      const total = a.windup * windupMul(e);
      // track the hero for most of the windup, then commit (so dashing past works)
      if (e.t > total * 0.3) e.face = angleLerp(e.face, toHero, 1 - Math.exp(-8 * edt));
      if (e.t <= 0) {
        e.state = 'active';
        e.t = a.active;
        e.hitDone = false;
        if (a.lunge) {
          const [fx_, fz_] = faceVec(e.face);
          const reach = Math.max(0, Math.min(a.lunge, (dist - 1.2) * 4));
          e.vx = fx_ * reach;
          e.vz = fz_ * reach;
        }
        if (a.shots) {
          for (let i = 0; i < a.shots; i++) {
            const off = a.shots > 1 ? (a.spread ?? 0) * (i / (a.shots - 1) - 0.5) * (a.spread === Math.PI * 2 ? 1 - 1 / a.shots : 1) : 0;
            fireBolt(e.x, e.z, e.face + off, false, a.dmg * e.dmgMult, a.posture, e);
          }
          synth.play({ wave: 'square', freq: 520, to: 260, dur: 0.12, vol: 0.08 });
        } else synth.play(SFX.swing(0.7));
      }
      break;
    }
    case 'active': {
      const a = e.atk as AttackDef;
      if (!a.shots && !e.hitDone) {
        if (inArc(e.x, e.z, e.face, hero.x, hero.z, a.range * (def.kind === 'boss' ? 1 : def.scale) + 0.4, a.arc)) {
          e.hitDone = true;
          const r = resolveIncoming({ dmg: a.dmg * e.dmgMult, posture: a.posture, unblockable: a.unblockable }, e, e.x, e.z);
          if (r === 'deflect') {
            // deflected strikes recoil; the chain continues (rhythm duel)
            e.vx *= -0.3;
            e.vz *= -0.3;
          }
        }
      }
      if (e.t <= 0) {
        e.state = 'recover';
        e.t = a.recover;
      }
      break;
    }
    case 'recover': {
      if (e.t <= 0) {
        const nxt = e.atk?.next ? ATTACKS[e.atk.next] : undefined;
        if (nxt && e.hp > 0) beginAttack(e, nxt, true);
        else {
          e.atk = null;
          e.state = 'approach';
          e.cd = rand(0.7, 1.6) * (e.phase === 2 ? 0.6 : 1) * (def.kind === 'gunner' ? 1.4 : 1);
        }
      }
      break;
    }
    case 'guard':
      e.face = angleLerp(e.face, toHero, 1 - Math.exp(-10 * edt));
      if (e.t <= 0) {
        e.state = 'approach';
        // counter-attack after guarding
        e.cd = 0;
      }
      break;
    case 'stun':
      if (e.t <= 0) {
        e.state = 'approach';
        e.cd = Math.max(e.cd, 0.4);
      }
      break;
    case 'broken':
      if (e.t <= 0) {
        e.state = 'approach';
        e.posture = e.maxPosture * 0.5;
      }
      break;
    case 'dead':
      e.t += edt * 2;
      break;
  }
  if (e.state === 'windup' && e.atk) {
    // telegraph glint
    const glow = e.atk.unblockable ? 0xff2a2a : 0xffb347;
    if (Math.random() < 0.6) fx.burst({ at: swordTipOf(e), n: 1, color: glow, speed: 0.6, up: 0.5, life: 0.25, size: 0.22, grav: 0 });
  }
  e.vx = damp(e.vx, wantVx, 6, edt);
  e.vz = damp(e.vz, wantVz, 6, edt);
  if (e.state !== 'dead') {
    e.x += e.vx * edt;
    e.z += e.vz * edt;
    const d = Math.hypot(e.x, e.z);
    if (d > ARENA_R - 0.3) {
      e.x *= (ARENA_R - 0.3) / d;
      e.z *= (ARENA_R - 0.3) / d;
    }
  }
  e.walk += Math.hypot(e.vx, e.vz) * edt * 1.5;
}

function windupMul(e: Enemy): number {
  return (e.elite ? 0.85 : 1) * (e.phase === 2 ? 0.85 : 1) * Math.max(0.75, 1 - 0.012 * (wave - 1));
}

function beginAttack(e: Enemy, a: AttackDef, chained = false): void {
  e.atk = a;
  e.state = 'windup';
  e.t = a.windup * windupMul(e);
  if (a.unblockable) {
    floats.spawn('危', new THREE.Vector3(e.x, 2.9 * e.def.scale, e.z), 'bad', 0.7);
    synth.play(SFX.warn());
  } else if (!chained) synth.play({ wave: 'triangle', freq: 2093, dur: 0.07, vol: 0.05 });
}

function fireBolt(x: number, z: number, ang: number, mine: boolean, dmg: number, posture: number, src: Enemy | null): void {
  const m = handBolt.clone();
  m.material = mine ? myBoltMat : handBolt.material;
  scene.add(m);
  const sp = mine ? 15 : 8.5;
  bolts.push({ m, x: x + Math.sin(ang) * 0.8, z: z + Math.cos(ang) * 0.8, vx: Math.sin(ang) * sp, vz: Math.cos(ang) * sp, mine, dmg, posture, life: 3, src });
}

function boltTick(dt: number): void {
  const edt = dt * (hero.tempoT > 0 ? 0.3 : 1);
  for (const b of bolts) {
    const s = b.mine ? dt : edt;
    b.x += b.vx * s;
    b.z += b.vz * s;
    b.life -= s;
    if (Math.random() < 0.5) fx.burst({ at: { x: b.x, y: 1.1, z: b.z }, n: 1, color: b.mine ? 0xffe066 : 0x7cf7ff, speed: 0.2, up: 0, life: 0.2, size: 0.12, grav: 0 });
    if (b.mine) {
      for (const e of enemies) {
        if (e.state === 'dead' || e.state === 'spawn') continue;
        if (Math.hypot(e.x - b.x, e.z - b.z) < e.def.radius + 0.25) {
          damageEnemy(e, b.dmg, b.posture, false);
          spark(b.x, 1.1, b.z, 0xffe066, 14, 6);
          b.life = 0;
          break;
        }
      }
    } else if (Math.hypot(hero.x - b.x, hero.z - b.z) < 0.7 && b.life > 0) {
      const r = resolveIncoming({ dmg: b.dmg, posture: b.posture }, null, b.x - b.vx * 0.05, b.z - b.vz * 0.05, true);
      if (r === 'deflect') {
        // reflect back at the shooter with interest
        const tgt = b.src && b.src.state !== 'dead' ? b.src : nearestEnemy(30);
        const ang = tgt ? Math.atan2(tgt.x - b.x, tgt.z - b.z) : Math.atan2(-b.vx, -b.vz);
        b.mine = true;
        b.m.material = myBoltMat;
        b.vx = Math.sin(ang) * 16;
        b.vz = Math.cos(ang) * 16;
        b.dmg = 18;
        b.posture = 50;
        b.life = 2;
      } else if (r !== 'dodge') b.life = 0;
    }
    b.m.position.set(b.x, 1.1, b.z);
  }
  bolts = bolts.filter((b) => {
    if (b.life > 0 && Math.hypot(b.x, b.z) < ARENA_R + 2) return true;
    scene.remove(b.m);
    return false;
  });
}

function handTick(dt: number): void {
  const boss = enemies.find((e) => e.def.kind === 'boss' && e.state !== 'dead');
  if (!hand.active || !boss) {
    arena.minuteHand.rotation.y = damp(arena.minuteHand.rotation.y, -time * 0.05, 2, dt);
    handWarn.material.opacity = 0;
    hand.active = hand.active && !!boss;
    return;
  }
  const edt = dt * (hero.tempoT > 0 ? 0.3 : 1);
  if (hand.warn > 0) {
    hand.warn -= edt;
    arena.minuteHand.rotation.y = damp(arena.minuteHand.rotation.y, hand.a, 8, dt);
    handWarn.material.opacity = 0.25 + Math.sin(time * 30) * 0.15;
  } else {
    const prev = hand.a;
    hand.a -= edt * 2.6;
    arena.minuteHand.rotation.y = hand.a;
    handWarn.material.opacity = 0.15;
    // did the hand sweep across the hero this tick? (hand points along +z rotated by a)
    const ha = Math.atan2(hero.x, hero.z);
    const r = Math.hypot(hero.x, hero.z);
    const crossed = (a0: number, a1: number): boolean => {
      const n = (v: number): number => ((v % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
      const d0 = n(ha - a0);
      const d1 = n(ha - a1);
      return d0 < 0.5 && d1 > Math.PI * 2 - 0.5;
    };
    if (r < 9.4 && r > 0.6 && crossed(prev, hand.a)) {
      const res = resolveIncoming({ dmg: 16 * boss.dmgMult, posture: 0, unblockable: true }, null, 0, 0);
      if (res === 'dodge') floats.spawn('DODGED', new THREE.Vector3(hero.x, 2.4, hero.z), 'small');
    }
    if (hand.a < (hand.speed || (hand.speed = prev)) - Math.PI * 2) hand.active = false;
  }
  const a = arena.minuteHand.rotation.y;
  handWarn.position.set(Math.sin(a) * 4.7, 0.09, Math.cos(a) * 4.7);
  handWarn.rotation.z = -a;
  handWarn.scale.set(1.1, 9.4, 1);
}

// ---------------------------------------------------------------- separation & pickups
function separate(): void {
  const all = enemies.filter((e) => e.state !== 'dead');
  for (let i = 0; i < all.length; i++) {
    const a = all[i] as Enemy;
    for (let j = i + 1; j < all.length; j++) {
      const b = all[j] as Enemy;
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const d = Math.hypot(dx, dz);
      const min = a.def.radius + b.def.radius;
      if (d < min && d > 0.001) {
        const push = (min - d) / 2;
        a.x -= (dx / d) * push;
        a.z -= (dz / d) * push;
        b.x += (dx / d) * push;
        b.z += (dz / d) * push;
      }
    }
    const dx = hero.x - a.x;
    const dz = hero.z - a.z;
    const d = Math.hypot(dx, dz);
    const min = a.def.radius + 0.45;
    if (d < min && d > 0.001 && hero.state !== 'dash') {
      hero.x += (dx / d) * (min - d) * 0.6;
      hero.z += (dz / d) * (min - d) * 0.6;
      a.x -= (dx / d) * (min - d) * 0.4;
      a.z -= (dz / d) * (min - d) * 0.4;
    }
  }
}

function cogTick(dt: number): void {
  const clear = waveClearT >= 0;
  for (const c of cogsOnFloor) {
    c.t += dt;
    c.vy -= 18 * dt;
    c.y = Math.max(0.12, c.y + c.vy * dt);
    if (c.y <= 0.12) c.vy = Math.abs(c.vy) * 0.3;
    const dx = hero.x - c.x;
    const dz = hero.z - c.z;
    const d = Math.hypot(dx, dz);
    const pull = clear ? 30 : d < 2.6 ? 12 : 0;
    if (pull && c.t > 0.35) {
      c.x += (dx / d) * Math.min(d, pull * dt);
      c.z += (dz / d) * Math.min(d, pull * dt);
    }
    if (d < 0.6 && c.t > 0.35) {
      cogs += c.v;
      c.v = 0;
      synth.play(SFX.coin(1 + Math.random() * 0.2));
    }
    c.m.position.set(c.x, c.y, c.z);
    c.m.rotation.set(Math.PI / 2, 0, c.t * 6);
  }
  cogsOnFloor = cogsOnFloor.filter((c) => {
    if (c.v > 0) return true;
    scene.remove(c.m);
    return false;
  });
}

// ---------------------------------------------------------------- main tick
const game: Game & { paused: boolean } = {
  paused: false,
  tick(dt: number): void {
    input.poll();
    time += dt;
    if (mode !== 'play') return;
    if (hitstop > 0) {
      hitstop--;
      return;
    }
    let sdt = dt;
    if (slowT > 0) {
      slowT -= dt;
      sdt = dt * slowScale;
    }
    heroTick(sdt);
    attackTokens = enemies.filter((e) => e.state === 'windup' || e.state === 'active').length;
    for (const e of enemies) enemyTick(e, sdt);
    separate();
    boltTick(sdt);
    handTick(sdt);
    cogTick(sdt);
    // spawn queue (cap alive enemies)
    const alive = enemies.filter((e) => e.state !== 'dead').length;
    spawnT -= sdt;
    if (toSpawn.length && spawnT <= 0 && alive < (PHONE ? 5 : 7)) {
      const s = toSpawn.shift();
      if (s) spawnEnemy(s.def, s.elite);
      spawnT = 0.9;
    }
    // cleanup dead
    enemies = enemies.filter((e) => {
      if (e.state === 'dead' && e.t > 1.6) {
        removeEnemy(e);
        return false;
      }
      return true;
    });
    if (!toSpawn.length && !enemies.some((e) => e.state !== 'dead') && waveClearT < 0 && hero.state !== 'dead') {
      waveClearT = 0;
      banner('WAVE CLEAR', `⚙ ${cogs}`, '#ffd84a');
      synth.play(SFX.level());
    }
    if (waveClearT >= 0) {
      waveClearT += dt;
      if (waveClearT > 1.8 && !cogsOnFloor.length) openShop();
    }
  },
  render(frameDt: number): void {
    const rdt = mode === 'play' && hitstop > 0 ? 0 : frameDt;
    animateHero(rdt);
    for (const e of enemies) animateEnemy(e, rdt);
    arena.update(time, frameDt);
    fx.update(rdt * (slowT > 0 ? slowScale : 1));
    shards.update(rdt * (slowT > 0 ? slowScale : 1));
    trail.update(rdt);
    floats.update(frameDt);
    updateCamera(frameDt);
    updateHud();
    renderer.render(scene, camera);
  },
};

// ---------------------------------------------------------------- animation
const tmpV = new THREE.Vector3();
const tmpV2 = new THREE.Vector3();
function swordTip(): THREE.Vector3 {
  const s = heroRig.j.Sword as THREE.Object3D;
  return s.localToWorld(tmpV.set(0, 1.25, 0)).clone();
}
function swordTipOf(e: Enemy): THREE.Vector3 {
  const s = e.rig.j.Sword as THREE.Object3D;
  return s.localToWorld(tmpV.set(0, 0.9, 0)).clone();
}

function animateHero(dt: number): void {
  const r = heroRig;
  const h = hero;
  r.root.position.set(h.x, 0, h.z);
  r.root.rotation.y = angleLerp(r.root.rotation.y, h.face, 1 - Math.exp(-30 * dt));
  const sp = Math.hypot(h.vx, h.vz);
  const walk = Math.sin(h.walk * 2.2) * Math.min(1, sp / 5);
  const bob = Math.abs(Math.cos(h.walk * 2.2)) * 0.06 * Math.min(1, sp / 5);
  (r.j.Hips as THREE.Object3D).position.y = (r.restPos.Hips as THREE.Vector3).y + bob + Math.sin(time * 2.4) * 0.015;
  rot(r, 'LegL', walk * 0.7, 0, 0);
  rot(r, 'LegR', -walk * 0.7, 0, 0);
  rot(r, 'Head', 0, 0, 0);
  rot(r, 'Hips', 0, 0, 0);
  let armR: [number, number, number] = [-0.35 + walk * 0.2, 0.2, 0.15];
  let armL: [number, number, number] = [-0.25 - walk * 0.25, 0, -0.1];
  let torso: [number, number, number] = [0.05, 0, 0];
  let sword: [number, number, number] = [1.2, 0, 0];
  let buck: [number, number, number] = [0, 0, 0];
  let trailOn = false;
  if (h.guarding && (h.state === 'free' || h.state === 'hurt')) {
    armL = [-1.45, -0.55, 0];
    buck = [0, 0.6, 0];
    torso = [0.12, 0.25, 0];
    armR = [-0.6, 0.4, 0.2];
  }
  if (h.parryT > 0) {
    // snap the buckler forward during the deflect window
    armL = [-1.65, -0.8, 0];
    buck = [0, 0.8, 0];
    torso = [0.15, 0.4, 0];
  }
  switch (h.state) {
    case 'swing': {
      const k = clamp(h.t / (h.combo === 2 ? 0.22 : 0.16), 0, 1);
      const e = 1 - (1 - k) ** 3;
      if (h.combo === 0) {
        armR = [-1.35, 1.7 - e * 3.3, 0.2];
        torso = [0.1, 0.6 - e * 1.1, 0];
        sword = [2.6, 0, 0];
      } else if (h.combo === 1) {
        armR = [-1.3, -1.5 + e * 3.1, -0.2];
        torso = [0.1, -0.5 + e * 1.0, 0];
        sword = [2.6, 0, 0];
      } else {
        armR = [-2.9 + e * 2.3, 0.1, 0];
        torso = [-0.15 + e * 0.45, 0, 0];
        sword = [2.9, 0, 0];
      }
      trailOn = k < 1;
      break;
    }
    case 'charge': {
      const c = clamp(h.charge, 0, 1);
      armR = [-0.9, 1.4, 0.4];
      torso = [0.15, 0.6 * c, 0];
      sword = [2.8, 0, 0];
      armL = [-1.2, -0.4, 0];
      break;
    }
    case 'thrust': {
      armR = [-1.55, 0.05, 0];
      torso = [0.3, -0.2, 0];
      sword = [3.0, 0, 0];
      trailOn = h.t < 0.22;
      break;
    }
    case 'dash':
      torso = [0.45, 0, 0];
      armR = [0.4, 0, 0.3];
      armL = [0.4, 0, -0.3];
      break;
    case 'hurt':
    case 'broken':
      torso = [-0.35, 0, 0.1];
      armR = [0.2, 0, 0.5];
      armL = [0.2, 0, -0.5];
      rot(r, 'Head', -0.3, 0, 0);
      break;
    case 'execute': {
      const k = clamp(h.t / 0.28, 0, 1);
      armR = k < 1 ? [-3.0 + k * 0.6, 0, 0] : [-0.7, 0, 0];
      sword = [3.0, 0, 0];
      torso = k < 1 ? [-0.2, 0, 0] : [0.55, 0, 0];
      trailOn = k >= 0.8 && h.t < 0.4;
      break;
    }
    case 'dead':
      r.root.rotation.x = damp(r.root.rotation.x, -1.4, 4, dt);
      break;
  }
  if (h.state !== 'dead') r.root.rotation.x = 0;
  rot(r, 'ArmR', ...armR);
  rot(r, 'ArmL', ...armL);
  rot(r, 'Torso', ...torso);
  rot(r, 'Sword', ...sword);
  rot(r, 'Buckler', ...buck);
  r.root.updateMatrixWorld(true);
  if (trailOn) {
    const s = r.j.Sword as THREE.Object3D;
    trail.push(s.localToWorld(tmpV.set(0, 0.3, 0)), s.localToWorld(tmpV2.set(0, 1.28, 0)));
    trail.setColor(h.state === 'thrust' || h.state === 'execute' ? 0xffd84a : h.riposte > 0 ? 0x7fd3ff : 0xfff0c8);
  }
  // invulnerability blink
  r.root.visible = !(h.invuln > 0 && h.state !== 'dead' && Math.floor(time * 20) % 2 === 0);
  heroMat.emissive.setHex(h.parryT > 0 ? 0x2a3a4a : h.tempoT > 0 ? 0x2a2208 : 0x000000);
}

function animateEnemy(e: Enemy, dt: number): void {
  const r = e.rig;
  r.root.position.set(e.x, e.state === 'spawn' ? -1.6 * Math.max(0, e.t / 0.8) : 0, e.z);
  r.root.rotation.y = angleLerp(r.root.rotation.y, e.face, 1 - Math.exp(-20 * dt));
  const sp = Math.hypot(e.vx, e.vz);
  const walk = Math.sin(e.walk * 2.4) * Math.min(1, sp / 3);
  rot(r, 'LegL', walk * 0.6, 0, 0);
  rot(r, 'LegR', -walk * 0.6, 0, 0);
  const gear = r.j.ChestGear;
  if (gear) gear.rotation.z += dt * (e.state === 'windup' ? 14 : 3);
  let armR: [number, number, number] = [-0.4, 0.1, 0.1];
  let armL: [number, number, number] = [-0.2 - walk * 0.3, 0, -0.1];
  let torso: [number, number, number] = [0.05, 0, 0];
  let sword: [number, number, number] = [1.3, 0, 0];
  r.root.rotation.x = 0;
  r.root.rotation.z = 0;
  const a = e.atk;
  if (e.state === 'windup' && a) {
    const total = a.windup * windupMul(e);
    const k = 1 - clamp(e.t / total, 0, 1);
    const shakeA = k > 0.75 ? Math.sin(time * 60) * 0.05 : 0;
    if (a.shots) {
      armR = [-1.5, 0, 0];
      armL = [-1.5, 0, 0];
      sword = [0, 0, 0];
    } else if (a.unblockable || a.name === 'bsweep' || a.name === 'sweep') {
      armR = [-1.3, 1.9 * k, 0.3];
      torso = [0.1, 1.0 * k + shakeA, 0];
      sword = [2.6, 0, 0];
    } else if (a.name.includes('thrust') || a.name === 'jab') {
      armR = [-0.9 * k, 0.6 * k, 0.5];
      torso = [0, 0.5 * k + shakeA, 0];
      sword = [2.4, 0, 0];
    } else {
      armR = [-0.6 - 2.3 * k, 0.4 * k, 0];
      torso = [-0.2 * k, 0.3 * k + shakeA, 0];
      sword = [1.2 + 1.6 * k, 0, 0];
    }
  } else if ((e.state === 'active' || e.state === 'recover') && a && !a.shots) {
    const k = e.state === 'active' ? 1 - clamp(e.t / a.active, 0, 1) : 1;
    if (a.unblockable || a.name === 'sweep' || a.name === 'bsweep') {
      armR = [-1.3, 1.9 - 3.8 * k, 0.3];
      torso = [0.1, 1.0 - 2.0 * k, 0];
      sword = [2.6, 0, 0];
    } else if (a.name.includes('thrust') || a.name === 'jab') {
      armR = [-1.55, 0, 0];
      torso = [0.25, -0.2, 0];
      sword = [3.0, 0, 0];
    } else {
      armR = [-2.9 + 2.3 * k, 0, 0];
      torso = [0.35 * k, -0.3 * k, 0];
      sword = [2.8, 0, 0];
    }
  } else if (e.state === 'guard') {
    armR = [-1.4, -0.9, 0];
    sword = [1.57, 0, 1.2];
    torso = [0.1, -0.2, 0];
  } else if (e.state === 'stun') {
    torso = [-0.4, 0, 0.15];
    armR = [0.3, 0, 0.5];
    armL = [0.3, 0, -0.5];
  } else if (e.state === 'broken') {
    torso = [0.6, 0, Math.sin(time * 3) * 0.08];
    armR = [0.4, 0, 0.3];
    armL = [0.4, 0, -0.3];
    rot(r, 'Head', 0.5, 0, 0);
  } else if (e.state === 'dead') {
    r.root.rotation.x = Math.min(1.5, e.t * 2.2);
    r.root.position.y = -Math.max(0, e.t - 0.7) * 0.8;
    torso = [0.3, 0, 0];
  } else rot(r, 'Head', 0, 0, 0);
  rot(r, 'ArmR', ...armR);
  rot(r, 'ArmL', ...armL);
  rot(r, 'Torso', ...torso);
  rot(r, 'Sword', ...sword);
  // hit flash / windup tint
  const em = e.flashT > 0 ? 0x664433 : e.state === 'windup' && e.atk?.unblockable ? (Math.floor(time * 16) % 2 ? 0x550000 : 0x220000) : e.state === 'broken' ? 0x331100 : 0x000000;
  e.mats.emissive.setHex(em);
  if (e.aura) {
    e.aura.position.set(e.x, 0.06, e.z);
    e.aura.rotation.z += dt * 2;
    (e.aura.material as THREE.MeshBasicMaterial).opacity = e.state === 'dead' ? 0 : 0.5 + Math.sin(time * 5) * 0.25;
  }
  // overhead bars
  const show = e.state !== 'dead' && e.state !== 'spawn' && e.def.kind !== 'boss' && (e.hp < e.maxHp || e.posture > 1);
  e.bar.style.opacity = show ? '1' : '0';
  if (show) {
    tmpV.set(e.x, 2.35 * e.def.scale + 0.2, e.z).project(camera);
    e.bar.style.transform = `translate(${(tmpV.x * 0.5 + 0.5) * innerWidth - 32}px, ${(-tmpV.y * 0.5 + 0.5) * innerHeight}px)`;
    const [hpI, poI] = e.bar.querySelectorAll('i');
    (hpI as HTMLElement).style.transform = `scaleX(${Math.max(0, e.hp / e.maxHp)})`;
    (poI as HTMLElement).style.transform = `scaleX(${e.posture / e.maxPosture})`;
    (poI as HTMLElement).style.background = e.posture / e.maxPosture > 0.75 ? '#ff4a2a' : '#ffd84a';
  }
}

// ---------------------------------------------------------------- camera / HUD
const camPos = new THREE.Vector3(0, 12, 14);
const camLook = new THREE.Vector3();
function updateCamera(dt: number): void {
  camZoom = Math.max(0, camZoom - dt * 1.4);
  const z = reducedMotion ? 0 : clamp(camZoom, 0, 1);
  const portraitish = innerWidth / innerHeight < 1.4;
  const dist = (portraitish ? 13 : 10.5) - z * 3.5;
  const boss = enemies.find((e) => e.def.kind === 'boss' && e.state !== 'dead');
  let lx = hero.x;
  let lz = hero.z;
  if (boss) {
    lx = hero.x * 0.75 + boss.x * 0.25;
    lz = hero.z * 0.75 + boss.z * 0.25;
  }
  camLook.set(damp(camLook.x, lx, 6, dt), 0.8, damp(camLook.z, lz - 0.5, 6, dt));
  camPos.set(camLook.x, dist * 0.78, camLook.z + dist * 0.82);
  camera.position.copy(camPos);
  camera.lookAt(camLook);
  shake.apply(camera, dt, reducedMotion);
  key.position.set(camLook.x - 8, 16, camLook.z + 6);
  key.target.position.copy(camLook);
  brokenMarker.visible = false;
  const b = enemies.find((e) => e.state === 'broken');
  if (b) {
    brokenMarker.visible = true;
    brokenMarker.position.set(b.x, 3 * b.def.scale + 0.3 + Math.sin(time * 6) * 0.1, b.z);
    brokenMarker.rotation.y += dt * 4;
  }
  vignette.style.background =
    hero.tempoT > 0
      ? 'radial-gradient(ellipse at center, transparent 50%, rgba(255, 200, 60, 0.35))'
      : hero.hp < hero.maxHp * 0.3 && mode === 'play'
        ? `radial-gradient(ellipse at center, transparent 55%, rgba(200, 0, 0, ${0.25 + Math.sin(time * 6) * 0.1}))`
        : 'radial-gradient(ellipse at center, transparent 60%, rgba(30, 8, 20, 0.45))';
}

function updateHud(): void {
  if (mode !== 'play' && mode !== 'shop') return;
  hudHp.style.transform = `scaleX(${Math.max(0, hero.hp / hero.maxHp)})`;
  hudPost.style.transform = `scaleX(${hero.posture / hero.maxPosture})`;
  hudPost.style.background = hero.posture / hero.maxPosture > 0.7 ? '#ff6a3a' : '#ffd84a';
  hudHpTx.textContent = `${Math.max(0, Math.ceil(hero.hp))} / ${hero.maxHp}`;
  hudBuffs.textContent = `${hero.tempered ? '🔥' : ''}${hero.riposte > 0 ? '🗡️' : ''}${hero.critNext ? '👥' : ''}${hero.spam ? ` deflect window −${hero.spam * 4}f` : ''}`;
  const alive = enemies.filter((e) => e.state !== 'dead').length + toSpawn.length;
  hudWave.textContent = `WAVE ${wave} · ${alive} left`;
  hudCogs.textContent = `⚙ ${cogs}`;
  const boss = enemies.find((e) => e.def.kind === 'boss');
  hudBoss.style.display = boss && boss.state !== 'dead' ? '' : 'none';
  if (boss) {
    hudBossName.textContent = `${boss.def.name}${boss.phase === 2 ? ' — Phase II' : ''}`;
    hudBossHp.style.transform = `scaleX(${Math.max(0, boss.hp / boss.maxHp)})`;
    hudBossPost.style.transform = `scaleX(${boss.posture / boss.maxPosture})`;
    hudPips.textContent = '◆'.repeat(boss.pips) + '◇'.repeat(2 - boss.pips);
  }
  input.setMeter('tempo', hero.tempoT > 0 ? hero.tempoT / 4 : hero.tempo / 100, hero.tempo >= 100);
  input.setMeter('dash', 1 - hero.dashCd / 0.42, false);
  input.setMeter('attack', hero.state === 'charge' ? clamp(hero.charge, 0, 1) : 1, hero.state === 'charge' && hero.charge >= 1);
  input.setMeter('guard', hero.parryT > 0 ? 1 : 1 - hero.posture / hero.maxPosture, false);
}

// ---------------------------------------------------------------- shop
let shopEl: HTMLDivElement | null = null;
let offers: string[] = [];
let rerolls = 0;
let healBought = false;
function rollOffers(): void {
  const keep = locked.filter((id) => (lv(id) < (UPGRADES.find((u) => u.id === id)?.max ?? 0)));
  const pool = UPGRADES.filter((u) => lv(u.id) < u.max && !keep.includes(u.id));
  const rareP = Math.min(0.45, 0.12 + 0.03 * wave);
  const epicP = Math.min(0.22, 0.02 + 0.015 * wave);
  const chosen: string[] = [...keep];
  let guard = 0;
  while (chosen.length < 4 && guard++ < 200) {
    const roll = Math.random();
    const want = roll < epicP ? 2 : roll < epicP + rareP ? 1 : 0;
    const opts = pool.filter((u) => u.rarity === want && !chosen.includes(u.id));
    const fallback = pool.filter((u) => !chosen.includes(u.id));
    const u = opts.length ? pick(opts) : fallback.length ? pick(fallback) : null;
    if (!u) break;
    chosen.push(u.id);
  }
  offers = chosen;
}
const price = (u: UpgradeDef): number => Math.round((RARITY_COST[u.rarity] as number) * (1 + 0.08 * (wave - 1)) * (1 + 0.25 * lv(u.id)));
const rerollCost = (): number => 5 + 3 * rerolls;
const healCost = (): number => 8 + 2 * wave;

function openShop(): void {
  mode = 'shop';
  rerolls = 0;
  healBought = false;
  rollOffers();
  renderShop();
}

function renderShop(): void {
  shopEl?.remove();
  const cards = offers
    .map((id) => {
      const u = UPGRADES.find((x) => x.id === id) as UpgradeDef;
      const l = lv(id);
      const p = price(u);
      const isLocked = locked.includes(id);
      return `<div class="px-card r${u.rarity}${isLocked ? ' locked' : ''}" data-act="buy" data-id="${id}">
        <button class="lk" data-act="lock" data-id="${id}" aria-label="Lock">${isLocked ? '🔒' : '🔓'}</button>
        <div class="ic">${u.icon}</div><div class="nm">${u.name}${u.max > 1 ? ` <span style="opacity:.7">${l ? `Lv ${l}→${l + 1}` : `Lv 1/${u.max}`}</span>` : ''}</div>
        <div class="tg" style="color:${['#cfd6e4', '#9cc4ff', '#d6a2ff', '#ffd84a'][u.rarity]}">${RARITY_NAMES[u.rarity]} · ${u.tag}</div>
        <div class="tx">${u.text(l + 1)}</div><div class="pr" style="color:${cogs >= p ? '#ffd84a' : '#ff7a6a'}">⚙ ${p}</div></div>`;
    })
    .join('');
  const owned = [...ups.entries()]
    .map(([id, l]) => {
      const u = UPGRADES.find((x) => x.id === id);
      return u ? `<span title="${u.name}">${u.icon}${u.max > 1 ? `<sup>${l}</sup>` : ''}</span>` : '';
    })
    .join(' ');
  shopEl = screen(
    `<h2 style="color:#ffd84a">⚙ The Workshop <span style="font-size:.6em;opacity:.8">— wave ${wave} cleared</span></h2>
     <p style="font-size:14px">Cogs: <b style="color:#ffd84a">⚙ ${cogs}</b> · HP ${Math.ceil(hero.hp)}/${hero.maxHp} · Lock 🔒 keeps a part for the next visit.</p>
     <div class="px-row">${cards || '<p>All parts installed!</p>'}</div>
     <div class="px-row">
       <button class="px-b ghost" data-act="reroll" ${cogs < rerollCost() ? 'disabled' : ''}>🎲 Reroll ⚙ ${rerollCost()}</button>
       <button class="px-b ghost" data-act="heal" ${cogs < healCost() || healBought || hero.hp >= hero.maxHp ? 'disabled' : ''}>🛢 Oil Can +40% HP ⚙ ${healCost()}</button>
       <button class="px-b" data-act="next">Wave ${wave + 1}${(wave + 1) % 5 === 0 ? ' · BOSS' : (wave + 1) % 3 === 0 ? ' · Elites' : ''} ▶</button>
     </div>
     <div style="font-size:20px;min-height:24px">${owned}</div>`,
    'radial-gradient(ellipse at center, rgba(60,30,20,.86), rgba(15,6,12,.95))',
    {
      buy: (t) => {
        const id = t.dataset.id as string;
        const u = UPGRADES.find((x) => x.id === id) as UpgradeDef;
        const p = price(u);
        if (cogs < p) {
          synth.play(SFX.deny());
          return;
        }
        cogs -= p;
        ups.set(id, lv(id) + 1);
        locked = locked.filter((x) => x !== id);
        offers = offers.filter((x) => x !== id);
        if (id === 'plating' || id === 'glass') {
          const before = hero.maxHp;
          applyStats();
          if (hero.maxHp > before) hero.hp += hero.maxHp - before;
        }
        synth.play(SFX.buy());
        // research: buying everything grants a free reroll
        if (!offers.length) rollOffers();
        renderShop();
      },
      lock: (t) => {
        const id = t.dataset.id as string;
        locked = locked.includes(id) ? locked.filter((x) => x !== id) : [...locked, id];
        renderShop();
      },
      reroll: () => {
        if (cogs < rerollCost()) return;
        cogs -= rerollCost();
        rerolls++;
        rollOffers();
        synth.play(SFX.coin(0.8));
        renderShop();
      },
      heal: () => {
        if (cogs < healCost() || healBought) return;
        cogs -= healCost();
        healBought = true;
        heal(hero.maxHp * 0.4);
        synth.play(SFX.buy());
        renderShop();
      },
      next: () => {
        shopEl?.remove();
        shopEl = null;
        startWave();
      },
    },
  );
}

// ---------------------------------------------------------------- flow
function die(): void {
  hero.state = 'dead';
  hero.hp = 0;
  synth.play(SFX.boom());
  slowmo(0.25, 1.4);
  const b = Math.max(best(), wave);
  localStorage.setItem('tg-proto-duel-best', String(b));
  setTimeout(() => {
    mode = 'dead';
    screen(
      `<h1 style="color:#ff8a5a">Wound Down</h1>
       <p>You reached <b>wave ${wave}</b> · best ${b}</p>
       <p>${stats.deflects} perfect deflects · ${stats.deathblows} deathblows · ${stats.kills} automatons stopped</p>
       <div class="px-row"><button class="px-b" data-act="retry">Rewind ↺</button><a class="px-b ghost" href="../index.html" style="text-decoration:none;display:inline-flex;align-items:center">All prototypes</a></div>`,
      'radial-gradient(ellipse at center, rgba(40,10,10,.8), rgba(5,0,5,.95))',
      { retry: (t) => { t.closest('.px-screen')?.remove(); newRun(); } },
    );
  }, 1300);
}

function newRun(): void {
  for (const e of enemies) removeEnemy(e);
  enemies = [];
  for (const b of bolts) scene.remove(b.m);
  bolts = [];
  for (const c of cogsOnFloor) scene.remove(c.m);
  cogsOnFloor = [];
  ups.clear();
  locked = [];
  wave = 0;
  cogs = 0;
  stats = { deflects: 0, deathblows: 0, kills: 0 };
  hand = { active: false, a: 0, speed: 0, warn: 0, hit: false };
  heroRig.root.rotation.x = 0;
  resetHero();
  synth.music(MUSIC, 104);
  startWave();
}

let pauseEl: HTMLDivElement | null = null;
function pause(): void {
  if (mode !== 'play' || pauseEl) return;
  game.paused = true;
  pauseEl = screen(
    `<h2>Paused</h2>
     <p class="px-help">Tap ⚔ to slash (3-hit combo); hold it after a swing to charge a guard-breaking thrust.<br/>
     Tap ⛨ right before a hit lands to DEFLECT (spamming shrinks the window). Hold ⛨ to block.<br/>
     Red 危 attacks can't be blocked — dash through them. Fill a foe's yellow posture bar to BREAK it, then strike for a DEATHBLOW.<br/>
     ⧗ Tempo slows every foe for 4 s once full.</p>
     <div class="px-row"><button class="px-b" data-act="resume">Resume</button><button class="px-b ghost" data-act="restart">Restart</button>
     <a class="px-b ghost" href="../index.html" style="text-decoration:none;display:inline-flex;align-items:center">All prototypes</a></div>`,
    'rgba(15, 6, 12, 0.82)',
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
        newRun();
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

// music: a ticking waltz in D minor (3/4 feel over 12 steps)
const N = (m: number, w: OscillatorType = 'triangle', d = 1, v = 0.18): [number, OscillatorType, number, number] => [m, w, d, v];
const MUSIC: [number, OscillatorType, number, number][][] = [
  [N(38, 'sawtooth', 3, 0.14), N(74, 'square', 0.3, 0.03)], [N(62)], [N(65), N(86, 'square', 0.2, 0.02)],
  [N(45, 'sawtooth', 3, 0.12)], [N(64)], [N(69), N(86, 'square', 0.2, 0.02)],
  [N(46, 'sawtooth', 3, 0.12)], [N(62)], [N(65), N(84, 'square', 0.2, 0.02)],
  [N(45, 'sawtooth', 3, 0.12)], [N(61)], [N(64), N(81, 'square', 0.2, 0.02)],
];

function title(): void {
  hud.style.display = 'none';
  screen(
    `<div style="font-size:13px;letter-spacing:.3em;opacity:.8">TEMPO GUARD · DIRECTION A</div>
     <h1 style="color:#ffd84a;text-shadow:0 4px 0 #5a2f14">CLOCKWORK DUEL</h1>
     <p class="px-blurb">Toon-inked brass automatons on a giant clock face at dusk. A posture duel: deflect on the beat, break their guard, land the deathblow.
     Endless waves · elite automatons · the two-phase Clockmaker every 5th wave · a workshop with 22 parts after every wave.</p>
     <p class="px-help">Touch: left thumb moves · ⚔ Strike (hold = Thrust) · ⛨ Guard (tap = Deflect) · ➶ Dash · ⧗ Tempo<br/>
     Keys: WASD · J · K · Space · E &nbsp;|&nbsp; Gamepad supported</p>
     <div class="px-row"><button class="px-b" data-act="go" style="font-size:20px;padding:12px 34px">Wind it up ▶</button>
     <a class="px-b ghost" href="../index.html" style="text-decoration:none;display:inline-flex;align-items:center">All prototypes</a></div>
     <p class="px-help">Best wave: ${best()}</p>`,
    'radial-gradient(ellipse at 50% 60%, rgba(60, 25, 30, 0.35), rgba(20, 6, 18, 0.85))',
    { go: (t) => { t.closest('.px-screen')?.remove(); newRun(); } },
  );
}

// ---------------------------------------------------------------- boot
Promise.all([loadGLB(heroUrl), loadGLB(botUrl)]).then(([h, b]) => {
  heroSrc = h;
  botSrc = b;
  heroRig = makeHeroRig();
  resetHero();
  runLoop(stage, game);
  title();
  // idle preview enemies behind the title
  for (let i = 0; i < 3; i++) {
    wave = 1;
    spawnEnemy(ENEMIES[['duelist', 'cogling', 'halberd'][i] as string] as EnemyDef, i === 0);
    const e = enemies[i] as Enemy;
    e.x = -3 + i * 3;
    e.z = -2;
    e.state = 'approach';
    e.t = 0;
  }
  (window as unknown as { __duel: unknown }).__duel = { hero, game, enemies: () => enemies, ups, setCogs: (n: number) => (cogs = n), wave: () => wave, zoom: (z: number) => (camZoom = z), shop: () => openShop(), setWave: (n: number) => (wave = n), step: (sec: number) => { for (let i = 0; i < sec * 60; i++) game.tick(1 / 60); } };
});
