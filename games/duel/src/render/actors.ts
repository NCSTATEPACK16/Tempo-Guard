import * as THREE from 'three';
import { bakeRig, rot, type BakedRig, type Trail } from '@arena/core/render';
import { lerpAngle, type Combat, type Foe, type Hero } from '@arena/core/sim';
import type { FoeDef } from '../sim/foes';

const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);
const tmpA = new THREE.Vector3();
const tmpB = new THREE.Vector3();

export interface ActorMats {
  outline: THREE.Material;
  glow: THREE.Material;
  ramp: THREE.Texture;
}

function prepRig(r: BakedRig): BakedRig {
  for (const n of ['ArmR', 'ArmL', 'Torso']) {
    const j = r.j[n];
    if (j) j.rotation.order = 'YXZ';
  }
  return r;
}

type V3 = [number, number, number];

/** The Last Escapement: a baked rig animated from the sim hero's state. */
export class HeroActor {
  readonly rig: BakedRig;
  readonly mat: THREE.MeshToonMaterial;
  private walk = 0;
  private smoothFacing = 0;

  constructor(src: THREE.Object3D, m: ActorMats) {
    this.mat = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: m.ramp });
    this.rig = prepRig(bakeRig(src, 'hero', { body: this.mat, glow: m.glow, outline: m.outline }));
  }

  swordSegment(): [THREE.Vector3, THREE.Vector3] {
    const s = this.rig.j.Sword as THREE.Object3D;
    return [s.localToWorld(tmpA.set(0, 0.3, 0)).clone(), s.localToWorld(tmpB.set(0, 1.28, 0)).clone()];
  }

  update(h: Hero, c: Combat, alpha: number, t: number, dt: number, trail: Trail): void {
    const r = this.rig;
    r.root.position.set(h.prevX + (h.x - h.prevX) * alpha, 0, h.prevZ + (h.z - h.prevZ) * alpha);
    const face = lerpAngle(h.prevFacing, h.facing, alpha);
    this.smoothFacing = lerpAngle(this.smoothFacing, face, 1 - Math.exp(-30 * dt));
    r.root.rotation.y = this.smoothFacing;
    const sp = Math.hypot(h.vx, h.vz);
    this.walk += sp * dt * 1.6;
    const walk = Math.sin(this.walk * 2.2) * Math.min(1, sp / 5);
    const bob = Math.abs(Math.cos(this.walk * 2.2)) * 0.06 * Math.min(1, sp / 5);
    const hips = r.j.Hips;
    if (hips && r.restPos.Hips) hips.position.y = r.restPos.Hips.y + bob + Math.sin(t * 2.4) * 0.015;
    rot(r, 'LegL', walk * 0.7, 0, 0);
    rot(r, 'LegR', -walk * 0.7, 0, 0);
    rot(r, 'Head', 0, 0, 0);
    let armR: V3 = [-0.35 + walk * 0.2, 0.2, 0.15];
    let armL: V3 = [-0.25 - walk * 0.25, 0, -0.1];
    let torso: V3 = [0.05, 0, 0];
    let sword: V3 = [1.2, 0, 0];
    let buck: V3 = [0, 0, 0];
    let trailOn = false;
    if (h.guarding && (h.state === 'free' || h.state === 'hurt')) {
      armL = [-1.45, -0.55, 0];
      buck = [0, 0.6, 0];
      torso = [0.12, 0.25, 0];
      armR = [-0.6, 0.4, 0.2];
    }
    if (h.deflectTicks > 0) {
      armL = [-1.65, -0.8, 0];
      buck = [0, 0.8, 0];
      torso = [0.15, 0.4, 0];
    }
    const st = h.stateTicks + alpha;
    switch (h.state) {
      case 'swing': {
        const k = clamp01(st / (h.combo === 2 ? 13 : 10));
        const e = 1 - (1 - k) ** 3;
        if (h.combo === 0) {
          armR = [-1.35, 1.7 - e * 3.3, 0.2];
          torso = [0.1, 0.6 - e * 1.1, 0];
          sword = [2.6, 0, 0];
        } else if (h.combo === 1) {
          armR = [-1.3, -1.5 + e * 3.1, -0.2];
          torso = [0.1, -0.5 + e * 1.0, 0];
          sword = [2.6, 0, 0];
        } else {
          armR = [-2.9 + e * 2.3, 0.1, 0];
          torso = [-0.15 + e * 0.45, 0, 0];
          sword = [2.9, 0, 0];
        }
        trailOn = k < 1;
        break;
      }
      case 'charge': {
        const k = clamp01(h.chargeTicks / c.combo.chargeTicks);
        armR = [-0.9, 1.4, 0.4];
        torso = [0.15, 0.6 * k, 0];
        sword = [2.8, 0, 0];
        armL = [-1.2, -0.4, 0];
        break;
      }
      case 'heavy':
        armR = [-1.55, 0.05, 0];
        torso = [0.3, -0.2, 0];
        sword = [3.0, 0, 0];
        trailOn = st < 13;
        break;
      case 'dash':
        torso = [0.45, 0, 0];
        armR = [0.4, 0, 0.3];
        armL = [0.4, 0, -0.3];
        break;
      case 'hurt':
      case 'broken':
        torso = [-0.35, 0, 0.1];
        armR = [0.2, 0, 0.5];
        armL = [0.2, 0, -0.5];
        rot(r, 'Head', -0.3, 0, 0);
        break;
      case 'execute': {
        const k = clamp01(st / c.tuning.deathblow.landTicks);
        armR = k < 1 ? [-3.0 + k * 0.6, 0, 0] : [-0.7, 0, 0];
        sword = [3.0, 0, 0];
        torso = k < 1 ? [-0.2, 0, 0] : [0.55, 0, 0];
        trailOn = k >= 0.8 && st < 24;
        break;
      }
    }
    r.root.rotation.x = h.state === 'dead' ? r.root.rotation.x + (-1.4 - r.root.rotation.x) * (1 - Math.exp(-4 * dt)) : 0;
    rot(r, 'ArmR', ...armR);
    rot(r, 'ArmL', ...armL);
    rot(r, 'Torso', ...torso);
    rot(r, 'Sword', ...sword);
    rot(r, 'Buckler', ...buck);
    r.root.updateMatrixWorld(true);
    if (trailOn) {
      const [a, b] = this.swordSegment();
      trail.push(a, b);
      trail.setColor(h.state === 'heavy' || h.state === 'execute' ? 0xffd84a : 0xfff0c8);
    }
    r.root.visible = !(h.invulnTicks > 0 && h.state !== 'dead' && Math.floor(t * 20) % 2 === 0);
    this.mat.emissive.setHex(h.deflectTicks > 0 ? 0x2a3a4a : c.timeActive ? 0x2a2208 : 0x000000);
  }

  dispose(): void {
    this.rig.root.removeFromParent();
    this.mat.dispose();
  }
}

/** A clockwork automaton foe. Each owns its material (for hit flashes); geometry is shared per kind. */
export class FoeActor {
  readonly rig: BakedRig;
  readonly mat: THREE.MeshToonMaterial;
  private walk = 0;
  private smoothFacing: number;
  flashT = 0;
  /** Seconds since death (sinks into the face, then is removed). */
  deadT = -1;

  constructor(
    src: THREE.Object3D,
    readonly def: FoeDef,
    m: ActorMats,
    readonly elite: boolean,
    facing: number,
  ) {
    this.mat = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: m.ramp });
    this.rig = prepRig(bakeRig(src, def.kind, { body: this.mat, glow: m.glow, outline: m.outline, tint: def.tint }));
    this.rig.root.scale.setScalar(def.scale * (elite ? 1.12 : 1));
    if (def.kind === 'halberd') this.rig.j.Sword?.scale.set(1.3, 2.1, 1.3);
    this.smoothFacing = facing;
  }

  /** Returns false once the death animation has finished. */
  update(f: Foe | null, alpha: number, t: number, dt: number, spawnT: number): boolean {
    const r = this.rig;
    if (this.deadT >= 0 || !f) {
      if (this.deadT < 0) this.deadT = 0;
      this.deadT += dt;
      r.root.rotation.x = Math.min(1.5, this.deadT * 2.2);
      r.root.position.y = -Math.max(0, this.deadT - 0.7) * 0.8;
      rot(r, 'Torso', 0.3, 0, 0);
      return this.deadT < 2;
    }
    const x = f.prevX + (f.x - f.prevX) * alpha;
    const z = f.prevZ + (f.z - f.prevZ) * alpha;
    r.root.position.set(x, spawnT > 0 ? -1.6 * Math.min(1, spawnT / 0.8) : 0, z);
    this.smoothFacing = lerpAngle(this.smoothFacing, lerpAngle(f.prevFacing, f.facing, alpha), 1 - Math.exp(-20 * dt));
    r.root.rotation.y = this.smoothFacing;
    r.root.rotation.x = r.root.rotation.z = 0;
    const sp = Math.hypot(f.vx, f.vz);
    this.walk += sp * dt * 1.5;
    const walk = Math.sin(this.walk * 2.4) * Math.min(1, sp / 3);
    rot(r, 'LegL', walk * 0.6, 0, 0);
    rot(r, 'LegR', -walk * 0.6, 0, 0);
    rot(r, 'Head', 0, 0, 0);
    const gear = r.j.ChestGear;
    if (gear) gear.rotation.z += dt * (f.state === 'windup' ? 14 : 3);
    let armR: V3 = [-0.4, 0.1, 0.1];
    let armL: V3 = [-0.2 - walk * 0.3, 0, -0.1];
    let torso: V3 = [0.05, 0, 0];
    let sword: V3 = [1.3, 0, 0];
    const a = f.attack;
    const kind = a ? (a.shots ? 'shot' : a.unblockable ? 'sweep' : a.id === 'thrust' || a.id === 'jab' ? 'thrust' : 'cut') : '';
    if (f.state === 'windup' && a) {
      const total = a.windup * f.windupMult;
      const k = 1 - clamp01(f.t / total);
      const shakeA = k > 0.75 ? Math.sin(t * 60) * 0.05 : 0;
      if (kind === 'shot') {
        armR = [-1.5, 0, 0];
        armL = [-1.5, 0, 0];
        sword = [0, 0, 0];
      } else if (kind === 'sweep') {
        armR = [-1.3, 1.9 * k, 0.3];
        torso = [0.1, 1.0 * k + shakeA, 0];
        sword = [2.6, 0, 0];
      } else if (kind === 'thrust') {
        armR = [-0.9 * k, 0.6 * k, 0.5];
        torso = [0, 0.5 * k + shakeA, 0];
        sword = [2.4, 0, 0];
      } else {
        armR = [-0.6 - 2.3 * k, 0.4 * k, 0];
        torso = [-0.2 * k, 0.3 * k + shakeA, 0];
        sword = [1.2 + 1.6 * k, 0, 0];
      }
    } else if ((f.state === 'active' || f.state === 'recover') && a && !a.shots) {
      const k = f.state === 'active' ? 1 - clamp01(f.t / a.active) : 1;
      if (kind === 'sweep') {
        armR = [-1.3, 1.9 - 3.8 * k, 0.3];
        torso = [0.1, 1.0 - 2.0 * k, 0];
        sword = [2.6, 0, 0];
      } else if (kind === 'thrust') {
        armR = [-1.55, 0, 0];
        torso = [0.25, -0.2, 0];
        sword = [3.0, 0, 0];
      } else {
        armR = [-2.9 + 2.3 * k, 0, 0];
        torso = [0.35 * k, -0.3 * k, 0];
        sword = [2.8, 0, 0];
      }
    } else if (f.state === 'guard') {
      armR = [-1.4, -0.9, 0];
      sword = [1.57, 0, 1.2];
      torso = [0.1, -0.2, 0];
    } else if (f.state === 'stun') {
      torso = [-0.4, 0, 0.15];
      armR = [0.3, 0, 0.5];
      armL = [0.3, 0, -0.5];
    } else if (f.state === 'broken') {
      torso = [0.6, 0, Math.sin(t * 3) * 0.08];
      armR = [0.4, 0, 0.3];
      armL = [0.4, 0, -0.3];
      rot(r, 'Head', 0.5, 0, 0);
    }
    rot(r, 'ArmR', ...armR);
    rot(r, 'ArmL', ...armL);
    rot(r, 'Torso', ...torso);
    rot(r, 'Sword', ...sword);
    this.flashT = Math.max(0, this.flashT - dt);
    const unblock = f.state === 'windup' && !!a?.unblockable;
    this.mat.emissive.setHex(this.flashT > 0 ? 0x664433 : unblock ? (Math.floor(t * 16) % 2 ? 0x550000 : 0x220000) : f.state === 'broken' ? 0x331100 : 0x000000);
    return true;
  }

  dispose(): void {
    this.rig.root.removeFromParent();
    this.mat.dispose();
  }
}
