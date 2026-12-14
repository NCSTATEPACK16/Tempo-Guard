import type * as THREE from 'three';
import { lerp, lerpAngle } from '../sim/math';

/** The interpolatable part of a sim entity. */
export interface Interpolatable {
  x: number;
  z: number;
  prevX: number;
  prevZ: number;
  facing: number;
  prevFacing: number;
}

/** Position and facing between the previous and current tick, `alpha` = accumulator / FIXED_DT. */
export function interpolate(e: Interpolatable, alpha: number): { x: number; z: number; facing: number } {
  return { x: lerp(e.prevX, e.x, alpha), z: lerp(e.prevZ, e.z, alpha), facing: lerpAngle(e.prevFacing, e.facing, alpha) };
}

/** Write an interpolated sim entity into a three.js object (y is left alone; facing → rotation.y). */
export function syncObject(obj: THREE.Object3D, e: Interpolatable, alpha: number): void {
  obj.position.x = lerp(e.prevX, e.x, alpha);
  obj.position.z = lerp(e.prevZ, e.z, alpha);
  obj.rotation.y = lerpAngle(e.prevFacing, e.facing, alpha);
}
