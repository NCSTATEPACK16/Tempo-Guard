import * as THREE from 'three';
import type { Hazard, Loot } from '../sim/entities';
import { lerp } from '../sim/math';
import { disposeObject } from './dispose';
import { createLootModel } from './models';

/** Gem/heart pickups and Wisp Mage ground telegraphs. */
export class LootViews {
  private readonly loot = new Map<number, THREE.Group>();
  private readonly hazards = new Map<number, { ring: THREE.Mesh; fill: THREE.Mesh }>();
  private readonly ringGeo = new THREE.RingGeometry(0.92, 1, 40);
  private readonly fillGeo = new THREE.CircleGeometry(1, 40);
  private readonly ringMat = new THREE.MeshBasicMaterial({ color: 0xc084fc, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false });
  private readonly fillMat = new THREE.MeshBasicMaterial({ color: 0xa855f7, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false });

  constructor(private readonly scene: THREE.Scene) {}

  setColorblind(on: boolean): void {
    this.ringMat.color.setHex(on ? 0xfb923c : 0xc084fc);
    this.fillMat.color.setHex(on ? 0xf97316 : 0xa855f7);
  }

  sync(loot: readonly Loot[], hazards: readonly Hazard[], alpha: number, time: number): void {
    const live = new Set<number>();
    for (const l of loot) {
      live.add(l.id);
      let g = this.loot.get(l.id);
      if (!g) {
        g = createLootModel(l.kind === 'gem' ? 'gem' : 'heart');
        this.scene.add(g);
        this.loot.set(l.id, g);
      }
      g.position.set(lerp(l.prevX, l.x, alpha), 0.45 + Math.sin(time * 4 + l.id) * 0.1, lerp(l.prevZ, l.z, alpha));
      g.rotation.y = time * 2.5;
      g.visible = l.life > 2 || Math.floor(time * 8) % 2 === 0;
    }
    for (const [id, g] of this.loot) {
      if (live.has(id)) continue;
      this.scene.remove(g);
      disposeObject(g);
      this.loot.delete(id);
    }

    const liveH = new Set<number>();
    for (const h of hazards) {
      liveH.add(h.id);
      let v = this.hazards.get(h.id);
      if (!v) {
        const ring = new THREE.Mesh(this.ringGeo, this.ringMat);
        const fill = new THREE.Mesh(this.fillGeo, this.fillMat);
        for (const m of [ring, fill]) {
          m.rotation.x = -Math.PI / 2;
          this.scene.add(m);
        }
        v = { ring, fill };
        this.hazards.set(h.id, v);
      }
      const t = 1 - Math.max(0, h.fuse / h.maxFuse);
      v.ring.position.set(h.x, 0.06, h.z);
      v.ring.scale.setScalar(h.radius);
      v.fill.position.set(h.x, 0.05, h.z);
      v.fill.scale.setScalar(h.radius * Math.max(0.05, t));
    }
    for (const [id, v] of this.hazards) {
      if (liveH.has(id)) continue;
      this.scene.remove(v.ring, v.fill);
      this.hazards.delete(id);
    }
  }

  dispose(): void {
    for (const g of this.loot.values()) disposeObject(g);
    this.ringGeo.dispose();
    this.fillGeo.dispose();
    this.ringMat.dispose();
    this.fillMat.dispose();
  }
}
