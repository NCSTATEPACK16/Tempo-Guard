/** True if b is within `range` of a and inside the arc (cosine of half-angle) around `facing`. */
export function inArc(ax: number, az: number, facing: number, bx: number, bz: number, range: number, arc: number): boolean {
  const dx = bx - ax;
  const dz = bz - az;
  const d = Math.hypot(dx, dz);
  if (d > range) return false;
  if (arc <= -1 || d < 0.01) return true;
  return (dx * Math.sin(facing) + dz * Math.cos(facing)) / d >= arc;
}

/** Exponential approach of v toward target at rate k over dt (frame-rate independent damping). */
export function damp(v: number, target: number, k: number, dt: number): number {
  return target + (v - target) * Math.exp(-k * dt);
}
