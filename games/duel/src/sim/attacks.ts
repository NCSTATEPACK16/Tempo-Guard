import type { FoeAttackDef } from '@arena/core/sim';

/** Foe attacks, ported from the Duel prototype. Seconds, scaled by the foe's timeScale. */
export const ATTACKS: Record<string, FoeAttackDef> = {
  jab: { id: 'jab', windup: 0.5, active: 0.08, recover: 0.5, range: 1.7, arc: 0.3, dmg: 8, posture: 14, lunge: 3.5 },
  cut1: { id: 'cut1', windup: 0.55, active: 0.1, recover: 0.16, range: 2.1, arc: 0.1, dmg: 10, posture: 18, lunge: 4, next: 'cut2' },
  cut2: { id: 'cut2', windup: 0.32, active: 0.1, recover: 0.16, range: 2.1, arc: 0.1, dmg: 10, posture: 18, lunge: 4, next: 'cut3' },
  cut3: { id: 'cut3', windup: 0.42, active: 0.12, recover: 0.7, range: 2.3, arc: 0, dmg: 14, posture: 26, lunge: 6 },
  sweep: { id: 'sweep', windup: 0.85, active: 0.16, recover: 0.8, range: 2.9, arc: -0.5, dmg: 18, posture: 0, unblockable: true },
  thrust: { id: 'thrust', windup: 0.6, active: 0.1, recover: 0.6, range: 3.2, arc: 0.6, dmg: 14, posture: 30, lunge: 8, telegraph: 'line', width: 0.9 },
  volley: { id: 'volley', windup: 0.7, active: 0.05, recover: 0.9, range: 6, arc: 1, dmg: 9, posture: 22, shots: 1, spread: 0, telegraph: 'line', width: 0.35 },
  spread: { id: 'spread', windup: 0.8, active: 0.05, recover: 1.0, range: 6, arc: 1, dmg: 9, posture: 22, shots: 3, spread: 0.32, telegraph: 'sector' },
  // Pendulum Warden (Hour 4 boss)
  pswing: { id: 'pswing', windup: 0.95, active: 0.18, recover: 0.7, range: 3.8, arc: -0.2, dmg: 16, posture: 32, lunge: 4 },
  wcut1: { id: 'wcut1', windup: 0.6, active: 0.12, recover: 0.14, range: 3.2, arc: 0.1, dmg: 12, posture: 24, lunge: 6, next: 'wcut2' },
  wcut2: { id: 'wcut2', windup: 0.36, active: 0.12, recover: 0.8, range: 3.4, arc: 0, dmg: 14, posture: 28, lunge: 8 },
  wslam: { id: 'wslam', windup: 1.0, active: 0.15, recover: 1.0, range: 3.2, arc: -1, dmg: 22, posture: 0, unblockable: true },
  wtoll: { id: 'wtoll', windup: 0.9, active: 0.05, recover: 1.1, range: 4, arc: -1, dmg: 10, posture: 24, shots: 10, spread: Math.PI * 2, projectileSpeed: 9, telegraph: 'circle' },
};

/** Ranged attacks are chosen from any distance; melee ones only when the hero is close. */
export function isRanged(a: FoeAttackDef): boolean {
  return (a.shots ?? 0) > 0;
}
