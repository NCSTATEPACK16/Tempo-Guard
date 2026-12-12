import * as THREE from 'three';
import type { SimEvent } from '../sim/entities';
import type { World } from '../sim/world';
import { buildArena, type Arena } from './arena';
import { compactModel } from './compact';
import { disposeObject } from './dispose';
import { EnemyViews } from './enemyView';
import { HeroView } from './heroView';
import { LootViews } from './lootView';
import { ProjectileViews } from './projectileView';
import { Vfx } from './vfx';

const CAM_HEIGHT = 14.8;
const CAM_BACK = 14.2;
const CAM_FOLLOW = 0.55;
const CAM_LOOK = 0.45;

/** Owns the three.js scene. Reads sim state; never writes it. */
export class GameRenderer {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(46, 16 / 9, 0.5, 120);
  private readonly arena: Arena;
  private readonly hero: HeroView;
  private readonly enemies: EnemyViews;
  private readonly projectiles: ProjectileViews;
  private readonly loot: LootViews;
  readonly vfx: Vfx;
  private time = 0;
  private slowMix = 0;
  reducedMotion = false;
  /** True between webglcontextlost and webglcontextrestored (AC-GL-1). */
  contextLost = false;
  onContextChange: (lost: boolean) => void = () => {};
  /** One instanced draw for every character's blob shadow. */
  private readonly blobs: THREE.InstancedMesh;
  private readonly tmp = new THREE.Object3D();
  private readonly bgNormal = new THREE.Color(0x090b16);
  private readonly bgSlow = new THREE.Color(0x1e1240);

  constructor(private readonly canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;

    this.scene.background = new THREE.Color(0x090b16);
    this.scene.fog = new THREE.FogExp2(0x090b16, 0.018);
    this.camera.position.set(0, CAM_HEIGHT, CAM_BACK);
    this.camera.lookAt(0, 0, 0);
    this.addLights();
    this.arena = buildArena(this.scene);
    const a = this.arena;
    compactModel(a.group, [a.runeRing, a.innerRune, a.stars, ...a.torches.map((t) => t.flame)]);
    // Only the static arena casts real shadows, so the shadow map is drawn once, not every frame.
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.shadowMap.needsUpdate = true;
    a.group.traverse((o) => {
      if (o !== a.runeRing && o !== a.innerRune && !a.torches.some((t) => t.flame === o)) o.matrixAutoUpdate = false;
      o.updateMatrix();
    });
    this.blobs = new THREE.InstancedMesh(
      new THREE.CircleGeometry(1, 20).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.38, depthWrite: false }),
      96,
    );
    this.blobs.frustumCulled = false;
    this.blobs.renderOrder = -1;
    this.scene.add(this.blobs);
    this.hero = new HeroView(this.scene);
    this.enemies = new EnemyViews(this.scene);
    this.projectiles = new ProjectileViews(this.scene);
    this.loot = new LootViews(this.scene);
    this.vfx = new Vfx(this.scene, () => this.reducedMotion);
    this.resize();
    // AC-GL-1: keep the context restorable; three.js re-creates GPU resources on restore.
    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.contextLost = true;
      this.onContextChange(true);
    });
    canvas.addEventListener('webglcontextrestored', () => {
      this.contextLost = false;
      this.renderer.shadowMap.needsUpdate = true;
      this.resize();
      this.onContextChange(false);
    });
  }

  private addLights(): void {
    this.scene.add(new THREE.HemisphereLight(0x93c5fd, 0x1e1b4b, 1.15));
    const sun = new THREE.DirectionalLight(0xfffbeb, 2.3);
    sun.position.set(10, 18, 12);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.near = 2;
    sun.shadow.camera.far = 50;
    const sc = 17;
    Object.assign(sun.shadow.camera, { left: -sc, right: sc, top: sc, bottom: -sc });
    sun.shadow.bias = -0.0005;
    this.scene.add(sun);
    const rim = new THREE.DirectionalLight(0x6366f1, 0.9);
    rim.position.set(-12, 8, -10);
    this.scene.add(rim);
  }

  /** Match the drawing buffer to the canvas' CSS size (PRD §3.2). */
  resize(): void {
    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  render(world: World, alpha: number, frameDelta: number, events: readonly SimEvent[] = []): void {
    if (this.contextLost) return;
    this.time += frameDelta;
    for (const e of events) this.vfx.handle(e);
    this.hero.sync(world.hero, alpha, this.time);
    this.enemies.sync(world.enemies, alpha);
    this.projectiles.sync(world.projectiles, alpha, this.time);
    this.loot.sync(world.loot, world.hazards, alpha, this.time);
    this.vfx.update(frameDelta);
    this.updateBlobs(world, alpha);
    this.animateArena();
    // Chrono Slow tint (renders keep running during hit-stop).
    this.slowMix += ((world.slowActive ? 1 : 0) - this.slowMix) * Math.min(1, frameDelta * 8);
    const bg = this.scene.background as THREE.Color;
    bg.copy(this.bgNormal).lerp(this.bgSlow, this.slowMix);
    (this.scene.fog as THREE.FogExp2).color.copy(bg);
    this.renderer.toneMappingExposure = 1.1 - this.slowMix * 0.15;
    const hx = this.hero.model.root.position.x;
    const hz = this.hero.model.root.position.z;
    const k = Math.min(1, frameDelta * 6);
    this.camera.position.x += (hx * CAM_FOLLOW - this.camera.position.x) * k;
    this.camera.position.z += (hz * CAM_FOLLOW + CAM_BACK - this.camera.position.z) * k;
    this.camera.position.y = CAM_HEIGHT;
    if (this.vfx.shake > 0) {
      this.camera.position.x += (Math.random() - 0.5) * this.vfx.shake;
      this.camera.position.y += (Math.random() - 0.5) * this.vfx.shake;
    }
    this.camera.lookAt(hx * CAM_LOOK, 0.5, hz * CAM_LOOK);
    this.renderer.render(this.scene, this.camera);
  }

  private animateArena(): void {
    const t = this.time;
    for (const torch of this.arena.torches) {
      const f = Math.sin(t * 9 + torch.phase) * 0.5 + Math.sin(t * 23 + torch.phase) * 0.25;
      torch.light.intensity = 4.5 + f;
      torch.flame.scale.setScalar(1 + f * 0.12);
    }
    this.arena.runeRing.rotation.z = t * 0.25;
    this.arena.innerRune.rotation.z = -t * 0.4;
  }

  private updateBlobs(world: World, alpha: number): void {
    let n = 0;
    const put = (x: number, z: number, r: number) => {
      if (n >= this.blobs.instanceMatrix.count) return;
      this.tmp.position.set(x, 0.03, z);
      this.tmp.scale.setScalar(r);
      this.tmp.updateMatrix();
      this.blobs.setMatrixAt(n++, this.tmp.matrix);
    };
    const h = world.hero;
    put(h.prevX + (h.x - h.prevX) * alpha, h.prevZ + (h.z - h.prevZ) * alpha, h.radius * 1.15);
    for (const e of world.enemies) put(e.prevX + (e.x - e.prevX) * alpha, e.prevZ + (e.z - e.prevZ) * alpha, e.radius * 1.1);
    this.blobs.count = n;
    this.blobs.instanceMatrix.needsUpdate = true;
  }

  setColorblind(on: boolean): void {
    this.projectiles.setColorblind(on);
    this.loot.setColorblind(on);
  }

  /** AC-MEM-1 probe: live GPU geometries/textures and the last frame's draw calls. */
  get memory(): { geometries: number; textures: number; calls: number; objects: number } {
    let objects = 0;
    this.scene.traverse(() => objects++);
    const m = this.renderer.info.memory;
    return { geometries: m.geometries, textures: m.textures, calls: this.renderer.info.render.calls, objects };
  }

  get drawCalls(): number {
    return this.renderer.info.render.calls;
  }

  dispose(): void {
    this.scene.remove(this.blobs);
    this.blobs.geometry.dispose();
    (this.blobs.material as THREE.Material).dispose();
    this.blobs.dispose();
    this.enemies.dispose();
    this.projectiles.dispose();
    this.loot.dispose();
    this.vfx.dispose();
    disposeObject(this.scene);
    this.renderer.dispose();
  }
}
