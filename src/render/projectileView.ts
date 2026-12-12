import * as THREE from 'three';
import type { Projectile } from '../sim/entities';
import { lerp } from '../sim/math';

/** Pooled projectile meshes sharing one geometry and two materials. */
export class ProjectileViews {
  private readonly geo = new THREE.IcosahedronGeometry(0.26, 1);
  private readonly enemyMat = new THREE.MeshBasicMaterial({ color: 0xf43f5e });
  private readonly heroMat = new THREE.MeshBasicMaterial({ color: 0x7dd3fc });
  private readonly pool: THREE.Mesh[] = [];
  private readonly group = new THREE.Group();

  /** Colorblind-safe palette: orange enemy shots vs blue hero shots. */
  setColorblind(on: boolean): void {
    this.enemyMat.color.setHex(on ? 0xf97316 : 0xf43f5e);
    this.heroMat.color.setHex(on ? 0x60a5fa : 0x7dd3fc);
  }

  constructor(scene: THREE.Scene) {
    scene.add(this.group);
  }

  sync(projectiles: readonly Projectile[], alpha: number, time: number): void {
    while (this.pool.length < projectiles.length) {
      const m = new THREE.Mesh(this.geo, this.enemyMat);
      this.pool.push(m);
      this.group.add(m);
    }
    this.pool.forEach((m, i) => {
      const p = projectiles[i];
      m.visible = !!p;
      if (!p) return;
      m.material = p.faction === 'hero' ? this.heroMat : this.enemyMat;
      m.position.set(lerp(p.prevX, p.x, alpha), 0.85, lerp(p.prevZ, p.z, alpha));
      m.rotation.set(time * 6, time * 4, 0);
      m.scale.setScalar(p.reflected ? 1.3 : 1);
    });
  }

  dispose(): void {
    this.geo.dispose();
    this.enemyMat.dispose();
    this.heroMat.dispose();
  }
}
