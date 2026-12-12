import type { World } from './world';

/** FNV-1a over a canonical dump of sim state; used by replay determinism tests (AC-LOOP-3). */
export function hashWorld(w: World): string {
  const parts: (number | string)[] = [w.tick, w.freezeTicks, w.slowTicks, w.chronoGauge, w.rng.state];
  const h = w.hero;
  parts.push(h.x, h.z, h.facing, h.halfHearts, h.dashAge, h.comboStep, h.swingTicks, h.boltCharges, h.shieldUp ? 1 : 0);
  for (const e of w.enemies) parts.push(e.id, e.kind, e.x, e.z, e.hp, e.aiState, e.aiTimer, e.timeScale);
  for (const p of w.projectiles) parts.push(p.id, p.faction, p.x, p.z, p.vx, p.vz, p.life);
  let hash = 0x811c9dc5;
  const str = parts.map((v) => (typeof v === 'number' ? v.toPrecision(12) : v)).join('|');
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}
