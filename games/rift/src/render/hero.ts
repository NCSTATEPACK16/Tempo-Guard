/** Vanta, the courier program: loads the Blender `vanta_hero.glb` rig with an instant procedural fallback. */
import * as THREE from 'three';
import { bakeRig, loadGLB, rot, type BakedRig } from '@arena/core/render';

export class HeroModel {
  readonly group = new THREE.Group();
  private readonly fallback = new THREE.Group();
  private readonly ring: THREE.Mesh;
  private readonly light: THREE.PointLight;
  private readonly geos: THREE.BufferGeometry[] = [];
  private readonly mats: THREE.Material[] = [];
  private rig: BakedRig | null = null;
  private rigMats: THREE.Material[] = [];
  private disposed = false;
  private time = 0;

  constructor(private readonly scene: THREE.Scene) {
    const dark = this.mat(new THREE.MeshBasicMaterial({ color: 0x0c0818 }));
    const cyan = this.mat(new THREE.MeshBasicMaterial({ color: 0x5ff3ff }));
    const pink = this.mat(new THREE.MeshBasicMaterial({ color: 0xff4fe0 }));
    const capeMat = this.mat(new THREE.MeshBasicMaterial({ color: 0x3a0a4a, side: THREE.DoubleSide }));
    const add = (g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, parent: THREE.Object3D = this.fallback): THREE.Mesh => {
      this.geos.push(g);
      const mesh = new THREE.Mesh(g, m);
      mesh.position.set(x, y, z);
      parent.add(mesh);
      return mesh;
    };
    add(new THREE.CapsuleGeometry(0.34, 0.55, 4, 10), dark, 0, 0.85, 0);
    add(new THREE.SphereGeometry(0.27, 14, 10), dark, 0, 1.5, 0);
    add(new THREE.BoxGeometry(0.4, 0.07, 0.12), cyan, 0, 1.52, 0.2);
    add(new THREE.TorusGeometry(0.36, 0.035, 6, 24), pink, 0, 0.72, 0).rotation.x = Math.PI / 2;
    add(new THREE.TorusGeometry(0.26, 0.03, 6, 20), cyan, 0, 1.25, 0).rotation.x = Math.PI / 2;
    add(new THREE.PlaneGeometry(0.62, 0.95, 1, 4), capeMat, 0, 0.85, -0.3);
    add(new THREE.BoxGeometry(0.62, 0.03, 0.03), pink, 0, 0.38, -0.32);
    add(new THREE.CylinderGeometry(0.22, 0.16, 0.5, 8), dark, 0, 0.28, 0);
    add(new THREE.TorusGeometry(0.2, 0.03, 6, 16), cyan, 0, 0.06, 0).rotation.x = Math.PI / 2;
    const blade = new THREE.Group();
    add(new THREE.BoxGeometry(0.06, 1.3, 0.02), cyan, 0, 0.75, 0, blade);
    add(new THREE.CylinderGeometry(0.04, 0.04, 0.25, 6), pink, 0, 0, 0, blade);
    blade.position.set(-0.42, 0.95, 0.1);
    blade.rotation.set(0.9, 0, 0.3);
    this.fallback.add(blade);
    this.group.add(this.fallback);

    const ringGeo = new THREE.RingGeometry(0.7, 0.8, 40);
    ringGeo.rotateX(-Math.PI / 2);
    this.geos.push(ringGeo);
    this.ring = new THREE.Mesh(ringGeo, this.mat(new THREE.MeshBasicMaterial({ color: 0x5ff3ff, transparent: true, opacity: 0.5 })));
    this.light = new THREE.PointLight(0x5ff3ff, 18, 10, 1.6);
    scene.add(this.group, this.ring, this.light);
  }

  /** Load `vanta_hero.glb` and swap the procedural fallback for the baked 6-joint rig. */
  async loadModel(): Promise<void> {
    const src = await loadGLB('./models/vanta_hero.glb');
    if (this.disposed) return;
    const body = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, metalness: 0.65 });
    const glow = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
    this.rigMats = [body, glow];
    this.rig = bakeRig(src, 'vanta', { body, glow, glowNames: ['M_Cyan', 'M_Magenta'], shadows: false });
    // Remove and dispose procedural fallback meshes so GPU memory stays flat.
    this.fallback.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) m.geometry.dispose();
    });
    this.group.remove(this.fallback);
    this.group.add(this.rig.root);
  }

  private mat<M extends THREE.Material>(m: M): M {
    this.mats.push(m);
    return m;
  }

  update(x: number, z: number, facing: number, dt: number): void {
    this.time += dt;
    this.group.position.set(x, Math.sin(this.time * 6) * 0.04, z);
    this.group.rotation.y = facing;
    if (this.rig) {
      const stride = Math.sin(this.time * 9) * 0.4;
      rot(this.rig, 'Torso', 0.12 + Math.sin(this.time * 3) * 0.03, 0, 0);
      rot(this.rig, 'LegL', stride, 0, 0);
      rot(this.rig, 'LegR', -stride, 0, 0);
      rot(this.rig, 'ArmL', -stride * 0.5, 0, -0.15);
      rot(this.rig, 'ArmR', -0.35 + Math.sin(this.time * 4) * 0.08, 0, 0.2);
    }
    this.ring.position.set(x, 0.03, z);
    this.ring.rotation.y = this.time;
    this.light.position.set(x, 2.2, z);
  }

  dispose(): void {
    this.disposed = true;
    this.scene.remove(this.group, this.ring, this.light);
    for (const g of this.geos) g.dispose();
    for (const m of this.mats) m.dispose();
    for (const m of this.rigMats) m.dispose();
  }
}
