import * as THREE from 'three';
import { DisposeTracker, Particles, Shake, TelegraphView, Trail, loadGLB, outlineMaterial, toonRamp } from '@arena/core/render';
import type { CombatEvent } from '@arena/core/sim';
import type { DuelSim } from '../sim/duel';
import { ARENA_R, buildArena, type ArenaView } from './arena';
import { FoeActor, HeroActor, type ActorMats } from './actors';

export interface ViewOpts {
  phone: boolean;
  reducedMotion: boolean;
}

/** Everything three.js for Clockwork Duel: scene, actors, FX, camera. Reads the sim; never writes it. */
export class DuelView {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(40, 1, 0.1, 300);
  readonly res = new DisposeTracker();
  private readonly arena: ArenaView;
  private readonly key: THREE.DirectionalLight;
  private readonly mats: ActorMats;
  private heroSrc: THREE.Object3D | null = null;
  private botSrc: THREE.Object3D | null = null;
  hero: HeroActor | null = null;
  readonly foes = new Map<number, FoeActor>();
  private readonly dying: FoeActor[] = [];
  readonly fx: Particles;
  readonly shards: Particles;
  private readonly trail: Trail;
  readonly shake = new Shake();
  private readonly telegraphs: TelegraphView;
  private readonly bolts: THREE.InstancedMesh;
  private readonly marker: THREE.Mesh;
  private readonly camLook = new THREE.Vector3(0, 0.8, 2);
  private readonly tmp = new THREE.Vector3();
  private readonly m4 = new THREE.Matrix4();
  private readonly boltColor = new THREE.Color();
  private zoom = 0;
  time = 0;

  constructor(canvasParent: HTMLElement, private readonly opts: ViewOpts) {
    this.renderer = new THREE.WebGLRenderer({ antialias: !opts.phone, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, opts.phone ? 2 : 1.75));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    canvasParent.appendChild(this.renderer.domElement);
    this.scene.fog = new THREE.Fog(0x8a4a52, 28, 70);

    // Warm key light (shadows), purple fill, pink rim.
    this.key = new THREE.DirectionalLight(0xffe0b0, 1.9);
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(opts.phone ? 1024 : 2048, opts.phone ? 1024 : 2048);
    const sc = this.key.shadow.camera;
    sc.left = sc.bottom = -14;
    sc.right = sc.top = 14;
    this.key.shadow.bias = -0.0006;
    this.scene.add(this.key, this.key.target);
    this.scene.add(new THREE.HemisphereLight(0xffd8a8, 0x4a2448, 0.9));
    const rim = new THREE.DirectionalLight(0xff7a9a, 1.3);
    rim.position.set(6, 5, -10);
    this.scene.add(rim);

    const ramp = this.res.track(toonRamp([70, 150, 230, 255]));
    this.mats = {
      ramp,
      outline: this.res.track(outlineMaterial(0x1b0d08, 0.03)),
      glow: this.res.track(new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false })),
    };
    this.arena = buildArena(this.scene, this.res, ramp, opts.phone);
    this.fx = new Particles(this.scene, opts.phone ? 380 : 700);
    this.shards = new Particles(this.scene, 200, new THREE.TetrahedronGeometry(0.5), false);
    const density = opts.reducedMotion ? 0.4 : opts.phone ? 0.75 : 1;
    this.fx.density = this.shards.density = density;
    this.shake.intensity = opts.reducedMotion ? 0.25 : 1;
    this.trail = new Trail(this.scene, 0xffe2a0, 16, 0.14);
    this.telegraphs = new TelegraphView(this.scene, { color: 0xffb347, danger: 0xff2a2a });
    this.bolts = new THREE.InstancedMesh(
      this.res.track(new THREE.SphereGeometry(0.22, 10, 8)),
      this.res.track(new THREE.MeshBasicMaterial({ toneMapped: false })),
      64,
    );
    this.bolts.count = 0;
    this.bolts.frustumCulled = false;
    this.bolts.setColorAt(0, new THREE.Color());
    this.scene.add(this.res.trackObject(this.bolts));
    this.marker = new THREE.Mesh(this.res.track(new THREE.OctahedronGeometry(0.28, 0)), this.res.track(new THREE.MeshBasicMaterial({ color: 0xff3a3a, toneMapped: false })));
    this.marker.visible = false;
    this.scene.add(this.res.trackObject(this.marker));
    this.resize();
  }

  /** Load the GLB models (local files in public/models). */
  async load(): Promise<void> {
    const base = import.meta.env.BASE_URL;
    [this.heroSrc, this.botSrc] = await Promise.all([loadGLB(`${base}models/duel_hero.glb`), loadGLB(`${base}models/duel_automaton.glb`)]);
    this.hero = new HeroActor(this.heroSrc, this.mats);
    this.scene.add(this.hero.rig.root);
  }

  get ready(): boolean {
    return this.hero !== null;
  }

  resize(): void {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  /** Screen position of a world point (CSS px) and whether it's in front of the camera. */
  project = (x: number, y: number, z: number): { x: number; y: number; on: boolean } => {
    const v = this.tmp.set(x, y, z).project(this.camera);
    return { x: (v.x * 0.5 + 0.5) * window.innerWidth, y: (-v.y * 0.5 + 0.5) * window.innerHeight, on: v.z < 1 };
  };

  /** Foe scale for HUD bar placement. */
  foeScales(): Map<number, number> {
    const m = new Map<number, number>();
    for (const [id, a] of this.foes) m.set(id, a.def.scale);
    return m;
  }

  onEvent(e: CombatEvent, sim: DuelSim): void {
    const fx = this.fx;
    switch (e.type) {
      case 'hit': {
        const a = this.foes.get(e.foe);
        if (a) a.flashT = 0.12;
        fx.burst({ at: { x: e.x, y: 1.2, z: e.z }, n: e.heavy ? 22 : 12, color: e.heavy ? 0xffd84a : 0xffe7b0, speed: e.heavy ? 9 : 6 });
        this.shake.add(e.heavy ? 0.35 : 0.08);
        break;
      }
      case 'deflect':
        fx.burst({ at: { x: e.x, y: 1.25, z: e.z }, n: 30, color: 0xfff2a0, speed: 9 });
        fx.burst({ at: { x: e.x, y: 1.25, z: e.z }, n: 12, color: 0x7fd3ff, speed: 5 });
        this.shards.burst({ at: { x: e.x, y: 1.2, z: e.z }, n: 6, color: 0xd89a3a, speed: 6, up: 4, life: 0.8, size: 0.12, grav: 14 });
        this.shake.add(0.25);
        break;
      case 'reflect':
        fx.burst({ at: { x: e.x, y: 1.1, z: e.z }, n: 18, color: 0xffe066, speed: 7 });
        break;
      case 'block':
        fx.burst({ at: { x: e.x, y: 1.1, z: e.z }, n: 10, color: 0x7fd3ff, speed: 4 });
        break;
      case 'projectileCut':
        fx.burst({ at: { x: e.x, y: 1.1, z: e.z }, n: 10, color: 0x7cf7ff, speed: 5 });
        break;
      case 'heroHurt':
        fx.burst({ at: { x: sim.hero.x, y: 1.1, z: sim.hero.z }, n: 14, color: 0xff4a3a, speed: 5, life: 0.4 });
        this.shake.add(0.5);
        break;
      case 'break': {
        const f = sim.combat.foeById(e.foe);
        if (f) fx.burst({ at: { x: f.x, y: 1.4, z: f.z }, n: 30, color: 0xff5a3a, speed: 8 });
        this.shake.add(0.4);
        break;
      }
      case 'deathblowStart':
        this.zoom = 1;
        break;
      case 'deathblow': {
        const f = sim.combat.foeById(e.foe);
        if (f) {
          fx.burst({ at: { x: f.x, y: 1.4, z: f.z }, n: 50, color: 0xff3a2a, speed: 10 });
          fx.burst({ at: { x: f.x, y: 1.2, z: f.z }, n: 40, color: 0xffd84a, speed: 12, up: 2, life: 0.6 });
        }
        this.shake.add(0.9);
        break;
      }
      case 'kill': {
        const a = this.foes.get(e.foe);
        if (a) {
          a.deadT = 0;
          this.foes.delete(e.foe);
          this.dying.push(a);
          this.shards.burst({ at: { x: e.x, y: 1, z: e.z }, n: 14, color: a.def.tint.M_Brass ?? 0xd89a3a, speed: 6, up: 6, life: 1.4, size: 0.22, grav: 16, drag: 1 });
        }
        fx.burst({ at: { x: e.x, y: 1, z: e.z }, n: 20, color: 0xffb347, speed: 6, life: 0.5 });
        break;
      }
      case 'dash':
        fx.burst({ at: { x: sim.hero.x, y: 0.2, z: sim.hero.z }, n: 10, color: 0xfff0c8, speed: 2, up: 1, life: 0.35, size: 0.2, grav: 0 });
        break;
    }
  }

  /** Create views for newly spawned foes. */
  private syncFoes(sim: DuelSim): void {
    if (!this.botSrc) return;
    for (const f of sim.combat.foes()) {
      if (this.foes.has(f.id)) continue;
      const b = sim.brain(f.id);
      if (!b) continue;
      const a = new FoeActor(this.botSrc, b.def, this.mats, b.elite, f.facing);
      this.scene.add(a.rig.root);
      this.foes.set(f.id, a);
      this.fx.burst({ at: { x: f.x, y: 0.4, z: f.z }, n: 26, color: b.elite ? 0xffd84a : 0xffa040, speed: 5, up: 4, life: 0.7, size: 0.18 });
      this.shards.burst({ at: { x: f.x, y: 0.3, z: f.z }, n: 8, color: 0xb07a3a, speed: 4, up: 5, life: 0.9, size: 0.2, grav: 14 });
    }
  }

  render(sim: DuelSim, alpha: number, dt: number, hour: number): void {
    this.time += dt;
    const t = this.time;
    const c = sim.combat;
    this.syncFoes(sim);
    if (this.hero) this.hero.update(c.hero, c, alpha, t, dt, this.trail);
    const gates: number[] = [];
    for (const [id, a] of this.foes) {
      const f = c.foeById(id);
      const b = sim.brain(id);
      if (!f) continue;
      a.update(f, alpha, t, dt, b?.spawnT ?? 0);
      if (b && b.spawnT > 0) gates.push(DuelView.gateOf(f.x, f.z));
    }
    for (let i = this.dying.length - 1; i >= 0; i--) {
      const a = this.dying[i] as FoeActor;
      if (!a.update(null, alpha, t, dt, 0)) {
        a.dispose();
        this.dying.splice(i, 1);
      }
    }
    const tgs = c.telegraphs();
    const hand = sim.hands.telegraph();
    this.telegraphs.update(hand ? [...tgs, hand] : tgs);
    this.arena.update(t, dt, { minuteAngle: sim.hands.angle, hour, sweeping: sim.hands.phase === 'sweep', gates });
    this.updateBolts(sim, alpha);
    this.fx.update(dt);
    this.shards.update(dt);
    this.trail.update(dt);
    this.updateCamera(sim, dt);
    this.renderer.render(this.scene, this.camera);
  }

  private static gateOf(x: number, z: number): number {
    const a = Math.atan2(x, -z);
    return ((Math.round((a / (Math.PI * 2)) * 12) % 12) + 12) % 12;
  }

  private updateBolts(sim: DuelSim, alpha: number): void {
    let n = 0;
    for (const p of sim.combat.projectiles()) {
      if (n >= 64) break;
      const x = p.prevX + (p.x - p.prevX) * alpha;
      const z = p.prevZ + (p.z - p.prevZ) * alpha;
      this.bolts.setMatrixAt(n, this.m4.makeTranslation(x, 1.1, z));
      this.bolts.setColorAt(n, this.boltColor.set(p.faction === 'hero' ? 0xffe066 : 0x7cf7ff));
      n++;
    }
    this.bolts.count = n;
    this.bolts.instanceMatrix.needsUpdate = true;
    if (this.bolts.instanceColor) this.bolts.instanceColor.needsUpdate = true;
  }

  private updateCamera(sim: DuelSim, dt: number): void {
    const h = sim.hero;
    this.zoom = Math.max(0, this.zoom - dt * 1.4);
    const z = this.opts.reducedMotion ? 0 : Math.min(1, this.zoom);
    const portraitish = window.innerWidth / window.innerHeight < 1.4;
    const dist = (portraitish ? 13 : 10.5) - z * 3.5;
    const k = 1 - Math.exp(-6 * dt);
    // Keep the hero and the nearest threat in frame: lean the look point toward the foes' centroid.
    let cx = 0;
    let cz = 0;
    let n = 0;
    for (const f of sim.combat.foes())
      if (Math.hypot(f.x - h.x, f.z - h.z) < 8) {
        cx += f.x;
        cz += f.z;
        n++;
      }
    const lx = n ? h.x * 0.8 + (cx / n) * 0.2 : h.x;
    const lz = n ? h.z * 0.8 + (cz / n) * 0.2 : h.z;
    this.camLook.set(this.camLook.x + (lx - this.camLook.x) * k, 0.8, this.camLook.z + (lz - 0.5 - this.camLook.z) * k);
    this.camera.position.set(this.camLook.x, dist * 0.78, this.camLook.z + dist * 0.82);
    this.camera.lookAt(this.camLook);
    this.shake.apply(this.camera, dt);
    this.key.position.set(this.camLook.x - 8, 16, this.camLook.z + 6);
    this.key.target.position.copy(this.camLook);
    const broken = sim.combat.foes().find((f) => f.state === 'broken');
    this.marker.visible = !!broken;
    if (broken) {
      const s = this.foes.get(broken.id)?.def.scale ?? 1;
      this.marker.position.set(broken.x, 3 * s + 0.3 + Math.sin(this.time * 6) * 0.1, broken.z);
      this.marker.rotation.y += dt * 4;
    }
  }

  /** Drop every foe view (a new run reuses foe ids). */
  resetRun(): void {
    for (const a of this.foes.values()) a.dispose();
    for (const a of this.dying) a.dispose();
    this.foes.clear();
    this.dying.length = 0;
    this.fx.clear();
    this.shards.clear();
  }

  dispose(): void {
    for (const a of this.foes.values()) a.dispose();
    for (const a of this.dying) a.dispose();
    this.foes.clear();
    this.dying.length = 0;
    this.hero?.dispose();
    this.fx.dispose();
    this.shards.dispose();
    this.trail.dispose();
    this.telegraphs.dispose();
    this.res.disposeAll();
    this.renderer.dispose();
  }
}

export { ARENA_R };
