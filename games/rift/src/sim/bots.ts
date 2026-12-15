/**
 * Scripted input sources for replays, tests and the in-browser bot. Pure functions of the tick (or of
 * sim state), so a run driven by one is fully deterministic.
 */
import { emptyInput, type InputFrame, type InputScript } from '@arena/core/sim';
import type { RiftRun } from './run';

/** Circles wide, swings on a rhythm, dashes now and then: a fixed script for determinism tests. */
export const circleScript: InputScript = (tick) => {
  const f = emptyInput();
  const a = tick * 0.012;
  f.moveX = Math.cos(a);
  f.moveZ = Math.sin(a);
  if (tick % 20 === 0) f.pressed.strike = f.held.strike = true;
  if (tick % 150 === 75) f.pressed.dash = f.held.dash = true;
  if (tick % 97 === 0) f.pressed.guard = f.held.guard = true;
  return f;
};

/** Never touches anything. */
export const idleScript: InputScript = () => emptyInput();

/**
 * A kiting bot that reads the sim: runs away from the local crowd's centre of mass (biased into a
 * slow orbit so it doesn't pin itself), strikes when fodder is close, deflects incoming orbs, dashes
 * when cornered, and fires Overdrive when full.
 */
export function kiteBot(run: RiftRun): InputFrame {
  const f = emptyInput();
  const h = run.hero;
  let cx = 0;
  let cz = 0;
  let w = 0;
  let close = 0;
  for (const o of run.swarm.list) {
    const dx = o.x - h.x;
    const dz = o.z - h.z;
    const d2 = dx * dx + dz * dz;
    if (d2 > 100) continue;
    const k = 1 / (d2 + 1);
    cx += dx * k;
    cz += dz * k;
    w += k;
    if (d2 < 4) close++;
  }
  for (const e of run.combat.foes()) {
    const dx = e.x - h.x;
    const dz = e.z - h.z;
    const k = 4 / (dx * dx + dz * dz + 1);
    cx += dx * k;
    cz += dz * k;
    w += k;
  }
  let mx = 0;
  let mz = 0;
  if (w > 0) {
    mx = -cx / w;
    mz = -cz / w;
  }
  // Orbit: add a perpendicular component so the bot circles rather than backs into a wall of foes.
  const t = run.time;
  mx += Math.cos(t * 0.3) * 0.35 - mz * 0.6;
  mz += Math.sin(t * 0.3) * 0.35 + mx * 0.6;
  // Drift toward uncollected gems when nothing is close.
  if (close === 0) {
    let best = 64;
    for (const g of run.pickups.list) {
      const d2 = (g.x - h.x) ** 2 + (g.z - h.z) ** 2;
      if (d2 < best) {
        best = d2;
        mx = (g.x - h.x) * 0.5 + mx * 0.5;
        mz = (g.z - h.z) * 0.5 + mz * 0.5;
      }
    }
  }
  const len = Math.hypot(mx, mz) || 1;
  f.moveX = mx / len;
  f.moveZ = mz / len;
  const tick = run.combat.world.tick;
  if (close > 0 && tick % 8 === 0) f.pressed.strike = f.held.strike = true;
  for (const p of run.combat.projectiles()) {
    if (p.faction !== 'foe' || p.dead) continue;
    const d = Math.hypot(p.x - h.x, p.z - h.z);
    if (d < 1.6 && tick % 3 === 0) f.pressed.guard = f.held.guard = true;
  }
  if (close >= 5) f.pressed.dash = f.held.dash = true;
  if (h.time.meter >= run.combat.tuning.time.meterMax) f.pressed.time = f.held.time = true;
  return f;
}
