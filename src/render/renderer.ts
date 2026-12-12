import * as THREE from 'three';
import type { World } from '../sim/world';
import { buildArena, type Arena } from './arena';
import { disposeObject } from './dispose';
import { HeroView } from './heroView';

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
  private time = 0;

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
    this.hero = new HeroView(this.scene);
    this.resize();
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

  render(world: World, alpha: number, frameDelta: number): void {
    this.time += frameDelta;
    this.hero.sync(world.hero, alpha, this.time);
    this.animateArena();
    const hx = this.hero.model.root.position.x;
    const hz = this.hero.model.root.position.z;
    const k = Math.min(1, frameDelta * 6);
    this.camera.position.x += (hx * CAM_FOLLOW - this.camera.position.x) * k;
    this.camera.position.z += (hz * CAM_FOLLOW + CAM_BACK - this.camera.position.z) * k;
    this.camera.position.y = CAM_HEIGHT;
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

  get drawCalls(): number {
    return this.renderer.info.render.calls;
  }

  dispose(): void {
    disposeObject(this.scene);
    this.renderer.dispose();
  }
}
