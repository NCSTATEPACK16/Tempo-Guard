/**
 * Bloom post-processing with tiered resolution.
 * EffectComposer.setSize resizes every pass to full size, so the bloom pass is resized again
 * afterwards at `tier.bloomScale`; that's what makes phone bloom actually half-resolution.
 */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import type { RenderTier } from '../data/tiers';

export class PostFx {
  readonly composer: EffectComposer;
  readonly bloom: UnrealBloomPass;
  private readonly output: OutputPass;
  private readonly renderPass: RenderPass;
  /** Bloom buffer size in device pixels, for tests. */
  readonly bloomSize = { w: 0, h: 0 };

  constructor(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.Camera,
    private readonly tier: RenderTier,
  ) {
    this.composer = new EffectComposer(renderer);
    this.composer.setPixelRatio(renderer.getPixelRatio());
    this.renderPass = new RenderPass(scene, camera);
    this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.8, 0.38, 0.22);
    this.output = new OutputPass();
    this.composer.addPass(this.renderPass);
    this.composer.addPass(this.bloom);
    this.composer.addPass(this.output);
  }

  setSize(w: number, h: number, pixelRatio: number): void {
    this.composer.setPixelRatio(pixelRatio);
    this.composer.setSize(w, h);
    this.bloomSize.w = Math.max(1, Math.round(w * pixelRatio * this.tier.bloomScale));
    this.bloomSize.h = Math.max(1, Math.round(h * pixelRatio * this.tier.bloomScale));
    this.bloom.setSize(this.bloomSize.w, this.bloomSize.h);
  }

  render(dt: number): void {
    this.composer.render(dt);
  }

  dispose(): void {
    this.bloom.dispose();
    this.output.dispose();
    this.renderPass.dispose();
    this.composer.dispose();
  }
}
