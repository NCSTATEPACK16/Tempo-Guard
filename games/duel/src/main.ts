// Clockwork Duel entry. Round 1: a placeholder dusk clock face driven by the shared combat kernel
// and render bridge. Slice 7 replaces it with the real arena, hero and HUD.
import * as THREE from 'three';
import { CORE_VERSION, Combat, FixedLoop, emptyInput, type CombatEvent, type Foe, type FoeAttackDef, type InputFrame } from '@arena/core';
import { InputManager, SFX, SynthAudio, runRafLoop, setupUpdateToast } from '@arena/core/platform';
import { DisposeTracker, Particles, Shake, TelegraphView, Trail, addOutlines, outlineMaterial, syncObject, toonMaterial, toonRamp, type BakedRig } from '@arena/core/render';
import { animateFoeRig, animateHeroRig, loadDuelModels, type DuelModelKey, type DuelModels } from './render/models';

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x2a1638);
scene.fog = new THREE.Fog(0x2a1638, 14, 40);
const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 100);

scene.add(new THREE.HemisphereLight(0xffd9a0, 0x3a2050, 1.1));
const key = new THREE.DirectionalLight(0xffc27a, 2.2);
key.position.set(5, 10, 4);
scene.add(key);
const rim = new THREE.DirectionalLight(0xff8cb4, 1.4);
rim.position.set(-6, 4, -8);
scene.add(rim);

const res = new DisposeTracker();
const ramp = res.track(toonRamp([70, 160, 255]));
const ink = res.track(outlineMaterial(0x1a0f08, 0.03));
const faceMat = res.track(toonMaterial({ color: 0xe8d9b0, ramp }));
const brassMat = res.track(toonMaterial({ color: 0xd89a3a, ramp }));
const heroMat = res.track(toonMaterial({ color: 0xb8e0d2, ramp }));
const foeMat = res.track(toonMaterial({ color: 0xc23b2b, ramp }));

const face = res.trackObject(new THREE.Mesh(new THREE.CylinderGeometry(12, 12, 0.4, 72), faceMat));
face.position.y = -0.2;
scene.add(face);
const pivot = res.trackObject(new THREE.Group());
const hand = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.25, 9), brassMat);
hand.position.set(0, 0.15, -4.5);
pivot.add(hand);
scene.add(pivot);

function body(mat: THREE.Material, h: number): THREE.Group {
  const g = new THREE.Group();
  const m = new THREE.Mesh(new THREE.CapsuleGeometry(0.45, h, 4, 12), mat);
  m.position.y = h / 2 + 0.45;
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.5, 8), brassMat);
  nose.rotation.x = Math.PI / 2;
  nose.position.set(0, h / 2 + 0.6, 0.5);
  g.add(m, nose);
  addOutlines(g, ink);
  return g;
}
let heroView: THREE.Object3D = res.trackObject(body(heroMat, 0.8));
let heroRig: BakedRig | null = null;
let duelModels: DuelModels | null = null;
let spawnIndex = 0;
scene.add(heroView);

const fx = new Particles(scene, 400);
const heroTrail = new Trail(scene, 0xfff0c8, 14, 0.16);
const shake = new Shake();
const telegraphs = new TelegraphView(scene);

const JAB: FoeAttackDef = { id: 'jab', windup: 0.7, active: 0.1, recover: 0.6, range: 2, arc: 0.3, dmg: 8, posture: 18, lunge: 3.5 };
const SWEEP: FoeAttackDef = { id: 'sweep', windup: 0.9, active: 0.15, recover: 0.8, range: 2.6, arc: -1, dmg: 14, posture: 0, unblockable: true };
const combat = new Combat({ seed: 1 });
interface FoeVisual {
  root: THREE.Object3D;
  rig: BakedRig | null;
  model: DuelModelKey;
}
const foeViews = new Map<number, FoeVisual>();
function spawnDummy(): Foe {
  const model: DuelModelKey = spawnIndex++ % 2 === 0 ? 'automaton' : 'warden';
  const f = combat.spawnFoe({ type: model, x: 0, z: -3, hp: 60, maxPosture: 60, radius: 0.5, facing: 0 });
  const rig = duelModels ? duelModels.bake(model) : null;
  const root: THREE.Object3D = rig ? rig.root : res.trackObject(body(foeMat, 0.5));
  foeViews.set(f.id, { root, rig, model });
  scene.add(root);
  return f;
}
spawnDummy();

void loadDuelModels(res, ramp).then((models) => {
  duelModels = models;
  // Swap hero placeholder for baked Blender rig.
  const nextHero = models.bake('hero');
  nextHero.root.position.copy(heroView.position);
  nextHero.root.rotation.copy(heroView.rotation);
  res.disposeObjectNow(heroView);
  heroView = nextHero.root;
  heroRig = nextHero;
  scene.add(heroView);
  // Swap any active placeholder foes for baked Blender rigs.
  for (const [id, vis] of foeViews) {
    if (vis.rig) continue;
    const nextRig = models.bake(vis.model);
    nextRig.root.position.copy(vis.root.position);
    nextRig.root.rotation.copy(vis.root.rotation);
    res.disposeObjectNow(vis.root);
    scene.add(nextRig.root);
    foeViews.set(id, { root: nextRig.root, rig: nextRig, model: vis.model });
  }
});

function resize(): void {
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
resize();

const input = new InputManager({ mouseTarget: renderer.domElement });
const audio = new SynthAudio();
audio.unlockOnFirstGesture();

let last: InputFrame = emptyInput();
const events: CombatEvent[] = [];
const loop = new FixedLoop(() => {
  last = input.poll();
  if (input.touch.visible) {
    combat.assist.aimCone = -1;
    combat.assist.deflectWindowBonus = 2;
  }
  for (const f of combat.foes()) {
    const dx = combat.hero.x - f.x;
    const dz = combat.hero.z - f.z;
    const d = Math.hypot(dx, dz) || 1;
    const sp = d > 1.8 ? 2.2 : 0;
    f.wantVx = (dx / d) * sp;
    f.wantVz = (dz / d) * sp;
    if (f.state === 'idle') {
      f.facing = Math.atan2(dx, dz);
      if (d < 2.6 && combat.world.tick % 50 === 0) combat.tryFoeAttack(f, combat.world.tick % 200 === 0 ? SWEEP : JAB);
    }
  }
  combat.step(last);
  events.push(...combat.world.drainEvents());
  if (combat.foes().length === 0) spawnDummy();
  if (combat.hero.state === 'dead') {
    combat.hero.hp = combat.hero.maxHp;
    combat.hero.state = 'free';
  }
});

function onEvent(e: CombatEvent): void {
  switch (e.type) {
    case 'swing':
      audio.play(SFX.swing());
      break;
    case 'hit':
      audio.play(SFX.hit());
      fx.burst({ at: { x: e.x, y: 1, z: e.z }, n: 12, color: 0xffe7b0, speed: 6 });
      shake.add(0.08);
      break;
    case 'deflect':
      audio.play(SFX.deflect());
      fx.burst({ at: { x: e.x, y: 1.2, z: e.z }, n: 30, color: 0xfff2a0, speed: 9 });
      shake.add(0.25);
      break;
    case 'block':
      audio.play(SFX.block());
      break;
    case 'heroHurt':
      audio.play(SFX.hurt());
      shake.add(0.5);
      break;
    case 'break':
      audio.play(SFX.break());
      break;
    case 'kill': {
      audio.play(e.deathblow ? SFX.boom() : SFX.heavy());
      fx.burst({ at: { x: e.x, y: 1, z: e.z }, n: 24, color: 0xd89a3a, speed: 7, up: 5 });
      const v = foeViews.get(e.foe);
      if (v) {
        if (v.rig) scene.remove(v.root);
        else res.disposeObjectNow(v.root);
        foeViews.delete(e.foe);
      }
      break;
    }
    case 'dash':
      audio.play(SFX.dash());
      break;
    case 'timeStart':
      audio.play(SFX.slow());
      audio.setMusicRate(0.75);
      break;
    case 'timeEnd':
      audio.setMusicRate(1);
      break;
  }
}

let animTime = 0;
runRafLoop(loop, (alpha, dt) => {
  animTime += dt;
  for (const e of events) onEvent(e);
  events.length = 0;
  const h = combat.hero;
  syncObject(heroView, h, alpha);
  if (heroRig) animateHeroRig(heroRig, h, animTime, heroTrail);
  heroTrail.update(dt);
  for (const f of combat.foes()) {
    const v = foeViews.get(f.id);
    if (v) {
      syncObject(v.root, f, alpha);
      v.root.scale.setScalar(f.state === 'broken' ? 0.85 : 1);
      if (v.rig) animateFoeRig(v.rig, f, animTime);
    }
  }
  telegraphs.update(combat.telegraphs());
  fx.update(dt);
  pivot.rotation.y -= dt * 0.15;
  camera.position.set(heroView.position.x, 10, heroView.position.z + 10);
  camera.lookAt(heroView.position.x, 0.5, heroView.position.z);
  shake.apply(camera, dt);
  input.touch.setMeter('time', h.time.activeTicks > 0 ? h.time.activeTicks / combat.tuning.time.durationTicks : h.time.meter / combat.tuning.time.meterMax, h.time.meter >= combat.tuning.time.meterMax);
  renderer.render(scene, camera);
});

if (import.meta.env.PROD) {
  void import('virtual:pwa-register').then(({ registerSW }) => setupUpdateToast({ register: registerSW, canShowNow: () => true }));
}

declare global {
  interface Window {
    __duel?: {
      ready: boolean;
      coreVersion: string;
      ticks: () => number;
      lastInput: () => InputFrame;
      audioState: () => string;
      touchVisible: () => boolean;
      hero: () => { x: number; z: number; hp: number; state: string };
      foes: () => number;
      drawCalls: () => number;
      modelsLoaded: () => boolean;
      /** Debug: make the first foe wind up an attack now. */
      debugAttack: (unblockable: boolean) => number;
    };
  }
}
window.__duel = {
  ready: true,
  coreVersion: CORE_VERSION,
  ticks: () => combat.world.tick,
  lastInput: () => last,
  audioState: () => audio.state,
  touchVisible: () => input.touch.visible,
  hero: () => ({ x: combat.hero.x, z: combat.hero.z, hp: combat.hero.hp, state: combat.hero.state }),
  foes: () => combat.foes().length,
  drawCalls: () => renderer.info.render.calls,
  modelsLoaded: () => duelModels !== null,
  debugAttack: (unblockable) => {
    const f = combat.foes()[0];
    if (f) combat.startFoeAttack(f, unblockable ? SWEEP : { ...JAB, windup: 2 });
    return combat.telegraphs().length;
  },
};
