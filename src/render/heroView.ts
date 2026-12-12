import * as THREE from 'three';
import { lerp, lerpAngle } from '../sim/math';
import type { Hero } from '../sim/world';
import { createHeroModel } from './models';

type HeroModel = ReturnType<typeof createHeroModel>;

export class HeroView {
  readonly model: HeroModel = createHeroModel();

  constructor(scene: THREE.Scene) {
    scene.add(this.model.root);
  }

  sync(h: Hero, alpha: number, time: number): void {
    const { root, parts: p } = this.model;
    root.position.set(lerp(h.prevX, h.x, alpha), 0, lerp(h.prevZ, h.z, alpha));
    root.rotation.y = lerpAngle(h.prevFacing, h.facing, alpha);
    const swing = Math.sin(h.walkPhase) * 0.55;
    p.leftLeg.rotation.x = swing;
    p.rightLeg.rotation.x = -swing;
    p.leftArm.rotation.x = -swing * 0.6;
    p.rightArm.rotation.x = Math.sin(h.walkPhase) * 0.35;
    p.capePivot.rotation.x = 0.2 + Math.abs(swing) * 0.45 + Math.sin(time * 4) * 0.08;
    p.bodyGroup.position.y = Math.abs(Math.sin(h.walkPhase)) * 0.08;
  }
}
