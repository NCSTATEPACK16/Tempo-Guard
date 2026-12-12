import * as THREE from 'three';
import type { Enemy, EnemyKind } from '../sim/entities';
import { lerp, lerpAngle } from '../sim/math';
import { compactModel } from './compact';
import { disposeObject } from './dispose';
import {
  createBeetleModel,
  createBossModel,
  createImpModel,
  createMageModel,
  createPotModel,
  createSlimeModel,
} from './models';

interface AnyParts {
  bodyGroup: THREE.Group;
  leftLeg?: THREE.Object3D;
  rightLeg?: THREE.Object3D;
  rightArm?: THREE.Object3D;
  orb?: THREE.Object3D;
  core?: THREE.Object3D;
}
interface Model {
  root: THREE.Group;
  parts: AnyParts;
}

function createDummyModel(): Model {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.5, 1.4, 8), new THREE.MeshStandardMaterial({ color: 0x92400e }));
  mesh.position.y = 0.7;
  bodyGroup.add(mesh);
  root.add(bodyGroup);
  return { root, parts: { bodyGroup } };
}

const FACTORIES: Record<EnemyKind, () => Model> = {
  slime: () => createSlimeModel('green'),
  imp: createImpModel,
  mage: createMageModel,
  beetle: createBeetleModel,
  boss: createBossModel,
  dummy: createDummyModel,
  pot: () => {
    const root = new THREE.Group();
    const bodyGroup = createPotModel();
    root.add(bodyGroup);
    return { root, parts: { bodyGroup } };
  },
};

/** Keeps one model per live enemy; disposes models of removed enemies. */
export class EnemyViews {
  private readonly views = new Map<number, Model>();

  constructor(private readonly scene: THREE.Scene) {}

  sync(enemies: readonly Enemy[], alpha: number): void {
    const live = new Set<number>();
    for (const e of enemies) {
      live.add(e.id);
      let m = this.views.get(e.id);
      if (!m) {
        m = FACTORIES[e.kind]();
        compactModel(m.root, Object.values(m.parts) as THREE.Object3D[]);
        this.scene.add(m.root);
        this.views.set(e.id, m);
      }
      this.animate(e, m, alpha);
    }
    for (const [id, m] of this.views) {
      if (live.has(id)) continue;
      this.scene.remove(m.root);
      disposeObject(m.root);
      this.views.delete(id);
    }
  }

  private animate(e: Enemy, m: Model, alpha: number): void {
    const { root, parts: p } = m;
    root.position.set(lerp(e.prevX, e.x, alpha), 0, lerp(e.prevZ, e.z, alpha));
    root.rotation.y = lerpAngle(e.prevFacing, e.facing, alpha);
    const ph = e.animPhase;
    if (e.kind === 'pot') return;
    if (e.kind === 'slime') {
      const bounce = Math.abs(Math.sin(ph));
      p.bodyGroup.position.y = bounce * 0.35;
      p.bodyGroup.scale.set(1 + (1 - bounce) * 0.14, 0.85 + bounce * 0.25, 1 + (1 - bounce) * 0.14);
    } else {
      const swing = Math.sin(ph * 1.8) * 0.5;
      if (p.leftLeg) p.leftLeg.rotation.x = swing;
      if (p.rightLeg) p.rightLeg.rotation.x = -swing;
      if (p.orb) p.orb.rotation.y = ph;
      if (p.core) p.core.rotation.y = ph * 0.5;
    }
    // Telegraphs: every wind-up pulses; ranged wind-ups also raise the arm.
    const windup = e.kind === 'boss' ? e.aiState === 1 || e.aiState === 2 || e.aiState === 4 : e.aiState === 1;
    if (p.rightArm) p.rightArm.rotation.x = windup ? -2.2 : 0;
    const pulse = windup ? 1.08 + Math.sin(ph * 6) * 0.06 : 1;
    root.scale.setScalar(e.hurtTicks > 0 ? 1.14 : pulse);
    // Dazed beetle / staggered boss: tip over and wobble (the punish window).
    const opened = (e.kind === 'beetle' && e.aiState === 3) || (e.kind === 'boss' && e.aiState === 9);
    p.bodyGroup.rotation.z = opened ? Math.sin(ph * 4) * 0.25 : 0;
    p.bodyGroup.rotation.x = e.kind === 'beetle' && e.aiState === 2 ? 0.15 : opened && e.kind === 'boss' ? 0.3 : 0;
  }

  dispose(): void {
    for (const m of this.views.values()) {
      this.scene.remove(m.root);
      disposeObject(m.root);
    }
    this.views.clear();
  }
}
