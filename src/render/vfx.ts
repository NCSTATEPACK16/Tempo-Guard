import * as THREE from 'three';
import type { SimEvent } from '../sim/entities';
import { TUNING } from '../sim/tuning';

const MAX_PARTICLES = 512;

interface Particle {
  x: number;
  y: number;
  z: number;
  color: THREE.Color;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
}
interface Arc {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
  grow: number;
}

/** Short-lived effects driven by sim events. Cosmetic only, so it may use Math.random. */
export class Vfx {
  private readonly particleGeo = new THREE.BoxGeometry(0.14, 0.14, 0.14);
  private readonly particleMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  /** Every particle in one instanced draw call (PRD §3.2). */
  private readonly particleMesh: THREE.InstancedMesh;
  private readonly tmp = new THREE.Object3D();
  private readonly particles: Particle[] = [];
  private readonly arcs: Arc[] = [];
  shake = 0;

  constructor(private readonly scene: THREE.Scene, private readonly reducedMotion: () => boolean) {
    this.particleMesh = new THREE.InstancedMesh(this.particleGeo, this.particleMat, MAX_PARTICLES);
    this.particleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.particleMesh.setColorAt(0, new THREE.Color(0xffffff));
    this.particleMesh.count = 0;
    this.particleMesh.frustumCulled = false;
    scene.add(this.particleMesh);
  }

  handle(e: SimEvent): void {
    switch (e.type) {
      case 'swing': {
        const step = e.step;
        const r = TUNING.combo.range[step] ?? 2;
        this.arc(e.x, e.z, e.facing, r, step === 2 ? 0xfbbf24 : 0x38bdf8, step === 2 ? Math.PI * 1.4 : Math.PI * 0.85, 0.18);
        break;
      }
      case 'hit':
        this.burst(e.x, 0.6, e.z, 0xfef08a, 8, 4);
        this.addShake(0.12);
        break;
      case 'enemyDie':
        this.burst(e.x, 0.5, e.z, 0xa78bfa, 16, 6);
        break;
      case 'dash':
        this.burst(e.x, 0.2, e.z, 0xe2e8f0, 8, 3.5);
        break;
      case 'heroHurt':
        this.burst(e.x, 0.8, e.z, 0xef4444, 10, 4);
        this.addShake(0.3);
        break;
      case 'potBreak':
        this.burst(e.x, 0.4, e.z, 0xb45309, 12, 4);
        break;
      case 'pickup':
        this.burst(e.x, 0.5, e.z, e.kind === 'gem' ? 0x34d399 : 0xf43f5e, 6, 2.5);
        break;
      case 'hazard':
        this.arc(e.x, e.z, 0, e.radius, 0xc084fc, Math.PI * 2, 0.3, 0.4);
        this.addShake(0.15);
        break;
      case 'cut':
        this.burst(e.x, 0.85, e.z, 0x7dd3fc, 10, 4);
        break;
      case 'block':
        this.burst(e.x, 0.85, e.z, 0x94a3b8, 6, 3);
        break;
      case 'parry':
        this.arc(e.x, e.z, 0, 1.6, 0xfbbf24, Math.PI * 2, 0.35, 2.2);
        this.burst(e.x, 0.85, e.z, 0xfde68a, 18, 7);
        this.addShake(0.25);
        break;
      case 'chain': {
        // A short line of sparks from the bolt's target to the chained foe.
        for (let i = 0; i <= 6; i++) {
          const t = i / 6;
          this.burst(e.x + (e.x2 - e.x) * t, 0.8, e.z + (e.z2 - e.z) * t, 0x93c5fd, 2, 1.5);
        }
        break;
      }
      case 'armor':
        this.burst(e.x, 0.6, e.z, 0xfbbf24, 6, 3);
        break;
      case 'charge':
        this.burst(e.x, 0.15, e.z, 0xd6d3d1, 10, 3);
        this.addShake(0.08);
        break;
      case 'bossStagger':
        this.arc(e.x, e.z, 0, 2.4, 0xe11d48, Math.PI * 2, 0.45, 1.6);
        this.burst(e.x, 1.4, e.z, 0xfda4af, 22, 7);
        this.addShake(0.4);
        break;
      default:
        break;
    }
  }

  private addShake(m: number): void {
    if (!this.reducedMotion()) this.shake = Math.max(this.shake, m);
  }

  burst(x: number, y: number, z: number, color: number, count: number, speed: number): void {
    const c = new THREE.Color(color);
    for (let i = 0; i < count && this.particles.length < MAX_PARTICLES; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = (0.35 + Math.random() * 0.65) * speed;
      const life = 0.35 + Math.random() * 0.25;
      this.particles.push({ x, y, z, color: c, vx: Math.cos(a) * s, vy: 2 + Math.random() * 4.5, vz: Math.sin(a) * s, life, maxLife: life });
    }
  }

  arc(x: number, z: number, facing: number, radius: number, color: number, span: number, life: number, grow = 0): void {
    const geo = new THREE.RingGeometry(radius * 0.55, radius, 24, 1, -span / 2, span);
    const mat = new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: 0.9, depthWrite: false });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.rotation.z = facing - Math.PI / 2;
    mesh.position.set(x, 0.72, z);
    this.scene.add(mesh);
    this.arcs.push({ mesh, mat, life, maxLife: life, grow });
  }

  update(dt: number): void {
    let n = 0;
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i]!;
      p.life -= dt;
      if (p.life <= 0) continue;
      p.vy -= 14 * dt;
      p.x += p.vx * dt;
      p.y = Math.max(0.08, p.y + p.vy * dt);
      p.z += p.vz * dt;
      this.tmp.position.set(p.x, p.y, p.z);
      this.tmp.scale.setScalar(Math.max(0.01, p.life / p.maxLife));
      this.tmp.updateMatrix();
      this.particleMesh.setMatrixAt(n, this.tmp.matrix);
      this.particleMesh.setColorAt(n, p.color);
      this.particles[n++] = p;
    }
    this.particles.length = n;
    this.particleMesh.count = n;
    this.particleMesh.instanceMatrix.needsUpdate = true;
    if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
    for (let i = this.arcs.length - 1; i >= 0; i--) {
      const a = this.arcs[i]!;
      a.life -= dt;
      const t = Math.max(0, a.life / a.maxLife);
      a.mat.opacity = t * 0.9;
      if (a.grow) a.mesh.scale.setScalar(1 + (1 - t) * a.grow);
      if (a.life <= 0) {
        this.scene.remove(a.mesh);
        a.mesh.geometry.dispose();
        a.mat.dispose();
        this.arcs.splice(i, 1);
      }
    }
    this.shake = Math.max(0, this.shake - dt * 1.5);
  }

  dispose(): void {
    this.scene.remove(this.particleMesh);
    this.particleMesh.dispose();
    for (const a of this.arcs) {
      this.scene.remove(a.mesh);
      a.mesh.geometry.dispose();
      a.mat.dispose();
    }
    this.particleGeo.dispose();
    this.particleMat.dispose();
  }
}
