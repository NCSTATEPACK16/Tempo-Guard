import * as THREE from 'three';
import { FIXED_DT, type Foe, type Hero } from '@arena/core';
import {
  bakeRig,
  loadGLB,
  outlineMaterial,
  rot,
  toonMaterial,
  type BakedRig,
  type DisposeTracker,
  type Trail,
} from '@arena/core/render';

export type DuelModelKey = 'hero' | 'automaton' | 'warden';

const MODEL_URLS: Record<DuelModelKey, string> = {
  hero: './models/duel_hero.glb',
  automaton: './models/duel_automaton.glb',
  warden: './models/pendulum_warden.glb',
};

const tmpBase = new THREE.Vector3();
const tmpTip = new THREE.Vector3();

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

export interface DuelModels {
  bake(key: DuelModelKey): BakedRig;
}

/** Load and cache all Clockwork Duel GLB assets, returning a factory for cheap baked rigs. */
export async function loadDuelModels(res: DisposeTracker, ramp: THREE.DataTexture): Promise<DuelModels> {
  const body = res.track(toonMaterial({ ramp, vertexColors: true }));
  const glow = res.track(new THREE.MeshBasicMaterial({ vertexColors: true }));
  const outline = res.track(outlineMaterial(0x1a0f08, 0.022));

  const [heroSrc, automatonSrc, wardenSrc] = await Promise.all([
    loadGLB(MODEL_URLS.hero),
    loadGLB(MODEL_URLS.automaton),
    loadGLB(MODEL_URLS.warden),
  ]);

  const sources: Record<DuelModelKey, THREE.Object3D> = {
    hero: heroSrc,
    automaton: automatonSrc,
    warden: wardenSrc,
  };

  return {
    bake(key: DuelModelKey): BakedRig {
      const rig = bakeRig(sources[key], key, { body, glow, outline });
      // YXZ order keeps shoulder yaw/pitch slashes clean without gimbal twist.
      for (const name of ['ArmR', 'ArmL', 'Torso']) {
        const joint = rig.j[name];
        if (joint) joint.rotation.order = 'YXZ';
      }
      return rig;
    },
  };
}

/** State-driven combat pose + sword slash trail for the Clockwork Duelist Hero. */
export function animateHeroRig(rig: BakedRig, h: Hero, time: number, trail: Trail): void {
  const sp = Math.hypot(h.vx, h.vz);
  const stride = clamp(sp / 4.2, 0, 1);
  const walk = Math.sin(time * 10) * stride;
  const breathe = Math.sin(time * 2.6) * 0.03;

  rot(rig, 'LegL', walk * 0.65, 0, 0);
  rot(rig, 'LegR', -walk * 0.65, 0, 0);
  rot(rig, 'Head', 0, 0, 0);

  let armR: [number, number, number] = [-0.5 + walk * 0.25, 0.25, 0.15];
  let armL: [number, number, number] = [-0.7 - walk * 0.25, -0.25, -0.15];
  let torso: [number, number, number] = [0.06 + breathe, 0, 0];
  let sword: [number, number, number] = [1.4, 0, 0];
  let buck: [number, number, number] = [0, 0.2, 0];
  let trailOn = false;

  if (h.guarding) {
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

  const t = h.stateTicks * FIXED_DT;
  switch (h.state) {
    case 'swing': {
      const dur = h.combo === 2 ? 0.22 : 0.16;
      const k = clamp(t / dur, 0, 1);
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
      const c = clamp((h.chargeTicks * FIXED_DT) / 0.45, 0, 1);
      armR = [-0.9, 1.4, 0.4];
      torso = [0.15, 0.6 * c, 0];
      sword = [2.8, 0, 0];
      armL = [-1.2, -0.4, 0];
      break;
    }
    case 'heavy': {
      const k = clamp(t / 0.22, 0, 1);
      const e = 1 - (1 - k) ** 3;
      armR = [-1.55, 1.4 - e * 2.6, 0.15];
      torso = [0.3, 0.45 - e * 0.85, 0];
      sword = [3.0, 0, 0];
      trailOn = k < 1;
      break;
    }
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
      rot(rig, 'Head', -0.3, 0, 0);
      break;
    case 'execute': {
      const k = clamp(t / 0.28, 0, 1);
      armR = k < 1 ? [-3.0 + k * 0.6, 0, 0] : [-0.7, 0, 0];
      sword = [3.0, 0, 0];
      torso = k < 1 ? [-0.2, 0, 0] : [0.55, 0, 0];
      trailOn = k >= 0.6 && t < 0.42;
      break;
    }
    case 'dead':
      rig.root.rotation.x = -1.4;
      break;
  }
  if (h.state !== 'dead') rig.root.rotation.x = 0;

  rot(rig, 'ArmR', ...armR);
  rot(rig, 'ArmL', ...armL);
  rot(rig, 'Torso', ...torso);
  rot(rig, 'Sword', ...sword);
  rot(rig, 'Buckler', ...buck);

  if (trailOn && rig.j.Sword) {
    rig.root.updateMatrixWorld(true);
    const s = rig.j.Sword;
    trail.setColor(h.state === 'heavy' || h.state === 'execute' ? 0xffd84a : 0xfff0c8);
    trail.push(s.localToWorld(tmpBase.set(0, 0.3, 0)), s.localToWorld(tmpTip.set(0, 1.28, 0)));
  }
}

/** State-driven telegraph windup, slash/thrust follow-through, and pendulum swing for foes. */
export function animateFoeRig(rig: BakedRig, f: Foe, time: number): void {
  const sp = Math.hypot(f.vx, f.vz);
  const walk = Math.sin(time * 8) * clamp(sp / 3, 0, 1);
  rot(rig, 'LegL', walk * 0.6, 0, 0);
  rot(rig, 'LegR', -walk * 0.6, 0, 0);
  rot(rig, 'Head', 0, 0, 0);

  let armR: [number, number, number] = [-0.4, 0.1, 0.1];
  let armL: [number, number, number] = [-0.2 - walk * 0.3, 0, -0.1];
  let torso: [number, number, number] = [0.05, 0, 0];
  let weapon: [number, number, number] = [1.3, 0, 0];

  const a = f.attack;
  if (f.state === 'windup' && a) {
    const k = 1 - clamp(f.t / Math.max(0.05, a.windup), 0, 1);
    const tremor = k > 0.75 ? Math.sin(time * 60) * 0.05 : 0;
    if (a.unblockable || a.id === 'sweep') {
      armR = [-1.3, 1.9 * k, 0.3];
      torso = [0.1, 1.0 * k + tremor, 0];
      weapon = [2.6, 0, 0];
    } else if (a.id === 'jab') {
      armR = [-0.9 * k, 0.6 * k, 0.5];
      torso = [0, 0.5 * k + tremor, 0];
      weapon = [2.4, 0, 0];
    } else {
      armR = [-0.6 - 2.3 * k, 0.4 * k, 0];
      torso = [-0.2 * k, 0.3 * k + tremor, 0];
      weapon = [1.2 + 1.6 * k, 0, 0];
    }
  } else if ((f.state === 'active' || f.state === 'recover') && a) {
    const k = f.state === 'active' ? 1 - clamp(f.t / Math.max(0.05, a.active), 0, 1) : 1;
    if (a.unblockable || a.id === 'sweep') {
      armR = [-1.3, 1.9 - 3.8 * k, 0.3];
      torso = [0.1, 1.0 - 2.0 * k, 0];
      weapon = [2.6, 0, 0];
    } else if (a.id === 'jab') {
      armR = [-1.55, 0, 0];
      torso = [0.25, -0.2, 0];
      weapon = [3.0, 0, 0];
    } else {
      armR = [-2.9 + 2.3 * k, 0, 0];
      torso = [0.35 * k, -0.3 * k, 0];
      weapon = [2.8, 0, 0];
    }
  } else if (f.state === 'stun') {
    torso = [-0.4, 0, 0.15];
    armR = [0.3, 0, 0.5];
    armL = [0.3, 0, -0.5];
  } else if (f.state === 'broken') {
    torso = [0.6, 0, Math.sin(time * 3) * 0.08];
    armR = [0.4, 0, 0.3];
    armL = [0.4, 0, -0.3];
    rot(rig, 'Head', 0.5, 0, 0);
  }

  rot(rig, 'ArmR', ...armR);
  rot(rig, 'ArmL', ...armL);
  rot(rig, 'Torso', ...torso);
  for (const w of ['Sword', 'Halberd', 'Weapon']) {
    if (rig.j[w]) rot(rig, w, ...weapon);
  }

  if (rig.j.Pendulum) {
    const rate = f.state === 'windup' ? 8.0 : 3.2;
    rot(rig, 'Pendulum', 0, Math.sin(time * rate) * 0.38, 0);
  }
}
