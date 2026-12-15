/** Instanced orbs (shots) and pickups: one draw each. */
import * as THREE from 'three';
import type { Projectile } from '@arena/core/sim';
import type { Pickup } from '../sim/pickups';

const m4 = new THREE.Matrix4();
const q4 = new THREE.Quaternion();
const e4 = new THREE.Euler();
const p4 = new THREE.Vector3();
const s4 = new THREE.Vector3();
const c4 = new THREE.Color();
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

export class OrbRenderer {
  private readonly mesh: THREE.InstancedMesh;
  constructor(private readonly parent: THREE.Object3D, cap = 400) {
    this.mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.24, 1), new THREE.MeshBasicMaterial({ color: 0xffffff }), cap);
    this.mesh.setColorAt(0, c4.set(0xffffff));
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    parent.add(this.mesh);
  }
  update(shots: Iterable<Projectile>, alpha: number, time: number): void {
    let i = 0;
    for (const p of shots) {
      if (p.dead || i >= this.mesh.instanceMatrix.count) continue;
      const s = 1 + Math.sin(time * 18 + p.id) * 0.15;
      m4.compose(p4.set(lerp(p.prevX, p.x, alpha), 0.8, lerp(p.prevZ, p.z, alpha)), q4.identity(), s4.set(s, s, s));
      this.mesh.setMatrixAt(i, m4);
      this.mesh.setColorAt(i, c4.setHex(p.faction === 'foe' ? 0xffd23f : 0x5ff3ff).multiplyScalar(1.6));
      i++;
    }
    this.mesh.count = i;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
  dispose(): void {
    this.parent.remove(this.mesh);
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
    this.mesh.dispose();
  }
}

export class PickupRenderer {
  private readonly mesh: THREE.InstancedMesh;
  constructor(private readonly parent: THREE.Object3D, cap = 700) {
    this.mesh = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.16), new THREE.MeshBasicMaterial({ color: 0xffffff }), cap);
    this.mesh.setColorAt(0, c4.set(0xffffff));
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    parent.add(this.mesh);
  }
  update(items: Iterable<Pickup>, alpha: number, time: number): void {
    let i = 0;
    for (const g of items) {
      if (g.taken || i >= this.mesh.instanceMatrix.count) continue;
      const s = g.kind === 'chest' ? 3.4 : g.kind === 'heart' ? 2.8 : g.v >= 20 ? 2.2 : g.v >= 5 ? 1.5 : 1;
      e4.set(0, time * 3 + g.x, 0);
      q4.setFromEuler(e4);
      m4.compose(p4.set(lerp(g.prevX, g.x, alpha), 0.35 + Math.sin(time * 4 + g.z) * 0.08, lerp(g.prevZ, g.z, alpha)), q4, s4.set(s, s * 1.4, s));
      this.mesh.setMatrixAt(i, m4);
      const col = g.kind === 'chest' ? 0xffd84a : g.kind === 'heart' ? 0xff2850 : g.v >= 20 ? 0xff4fe0 : g.v >= 5 ? 0x7dff8a : 0x5ff3ff;
      this.mesh.setColorAt(i, c4.setHex(col).multiplyScalar(1.3));
      i++;
    }
    this.mesh.count = i;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
  dispose(): void {
    this.parent.remove(this.mesh);
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
    this.mesh.dispose();
  }
}
