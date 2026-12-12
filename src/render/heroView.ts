import * as THREE from 'three';
import { lerp, lerpAngle } from '../sim/math';
import { TUNING } from '../sim/tuning';
import type { Hero } from '../sim/world';
import { compactModel } from './compact';
import { createHeroModel } from './models';

type HeroModel = ReturnType<typeof createHeroModel>;

export class HeroView {
  readonly model: HeroModel = createHeroModel();

  constructor(scene: THREE.Scene) {
    compactModel(this.model.root, Object.values(this.model.parts) as THREE.Object3D[]);
    scene.add(this.model.root);
  }

  sync(h: Hero, alpha: number, time: number): void {
    const { root, parts: p } = this.model;
    root.position.set(lerp(h.prevX, h.x, alpha), 0, lerp(h.prevZ, h.z, alpha));
    root.rotation.y = lerpAngle(h.prevFacing, h.facing, alpha);
    root.visible = h.invulnTicks <= 0 || Math.floor(h.invulnTicks / 4) % 2 === 0;

    if (h.dashAge >= 0) {
      p.bodyGroup.rotation.x = 0.45;
      p.capePivot.rotation.x = 0.9;
      p.leftLeg.rotation.x = 0.6;
      p.rightLeg.rotation.x = -0.6;
    } else {
      p.bodyGroup.rotation.x = 0;
      const swing = Math.sin(h.walkPhase) * 0.55;
      p.leftLeg.rotation.x = swing;
      p.rightLeg.rotation.x = -swing;
      p.capePivot.rotation.x = 0.2 + Math.abs(swing) * 0.45 + Math.sin(time * 4) * 0.08;
      p.bodyGroup.position.y = Math.abs(Math.sin(h.walkPhase)) * 0.08;
    }

    if (h.shieldUp) {
      p.leftArm.rotation.set(-1.35, 0.6, 0);
    } else {
      p.leftArm.rotation.set(-Math.sin(h.walkPhase) * 0.33, 0, 0);
    }

    if (h.swingTicks > 0) {
      const t = 1 - (h.swingTicks - alpha) / TUNING.combo.swingTicks;
      const dir = h.comboStep % 2 === 0 ? 1 : -1;
      p.rightArm.rotation.x = -Math.PI * 0.45;
      p.rightArm.rotation.y = dir * (-1.1 + Math.min(1, t) * 2.2);
      if (h.comboStep === 2) p.bodyGroup.rotation.y = -Math.min(1, t) * Math.PI * 2;
    } else {
      p.rightArm.rotation.x = Math.sin(h.walkPhase) * 0.35;
      p.rightArm.rotation.y = 0;
      p.bodyGroup.rotation.y = 0;
    }
  }
}
