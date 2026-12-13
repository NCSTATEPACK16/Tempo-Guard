export function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/** Move `v` toward `target` by at most `maxStep`. */
export function approach(v: number, target: number, maxStep: number): number {
  return v < target ? Math.min(v + maxStep, target) : Math.max(v - maxStep, target);
}

/** Shortest signed angle from a to b, in (-PI, PI]. */
export function angleDelta(a: number, b: number): number {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d <= -Math.PI) d += Math.PI * 2;
  return d;
}

export function lerpAngle(a: number, b: number, t: number): number {
  return a + angleDelta(a, b) * t;
}

export function dist2(ax: number, az: number, bx: number, bz: number): number {
  const dx = bx - ax;
  const dz = bz - az;
  return dx * dx + dz * dz;
}

/** Unit vector and original length; (0, 0) stays zero. */
export function normalize(x: number, z: number): { x: number; z: number; len: number } {
  const len = Math.hypot(x, z);
  return len > 0 ? { x: x / len, z: z / len, len } : { x: 0, z: 0, len: 0 };
}

/** Facing angle for a direction on the ground plane; 0 faces +z. */
export function facingOf(x: number, z: number): number {
  return Math.atan2(x, z);
}
