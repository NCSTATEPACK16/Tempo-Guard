/**
 * The campaign beat: 3 sectors × 5 minutes. Spawns follow a rate-and-mix curve per sector, punctuated by
 * set pieces on a beat (swarm rings, elites), a breather before each sector boss, and the boss at 5:00.
 * Times are seconds from the start of the sector. Numbers start from the prototype's tuned timeline.
 */
export const SECTOR_SECONDS = 300;
export const SECTOR_COUNT = 3;

export interface SpawnKey {
  /** Sector-relative start time. */
  t: number;
  /** Spawns per second. */
  rate: number;
  /** Fodder mix weights by foe id. */
  mix: Record<string, number>;
}

export type Beat =
  | { t: number; type: 'ring'; foe: string; count: number }
  | { t: number; type: 'elite'; count: number }
  | { t: number; type: 'breather'; until: number; rateMult: number }
  | { t: number; type: 'boss' };

export interface SectorPlan {
  keys: SpawnKey[];
  beats: Beat[];
}

export const CAMPAIGN: readonly SectorPlan[] = [
  {
    keys: [
      { t: 0, rate: 1.1, mix: { drone: 1 } },
      { t: 45, rate: 2.0, mix: { drone: 3, dart: 1 } },
      { t: 90, rate: 2.6, mix: { drone: 3, dart: 2, splitter: 1 } },
      { t: 150, rate: 3.4, mix: { drone: 3, dart: 2, splitter: 2, turret: 1 } },
      { t: 210, rate: 4.4, mix: { drone: 3, dart: 3, splitter: 2, turret: 2, brute: 1 } },
    ],
    beats: [
      { t: 90, type: 'elite', count: 1 },
      { t: 120, type: 'ring', foe: 'dart', count: 30 },
      { t: 180, type: 'elite', count: 1 },
      { t: 225, type: 'ring', foe: 'drone', count: 36 },
      { t: 270, type: 'breather', until: 300, rateMult: 0.35 },
      { t: 300, type: 'boss' },
    ],
  },
  {
    keys: [
      { t: 0, rate: 4.0, mix: { drone: 2, dart: 2, turret: 1 } },
      { t: 30, rate: 5.5, mix: { drone: 3, dart: 3, splitter: 2, turret: 2, brute: 2 } },
      { t: 120, rate: 6.5, mix: { drone: 2, dart: 4, splitter: 3, turret: 3, brute: 2 } },
      { t: 210, rate: 7.5, mix: { drone: 3, dart: 4, splitter: 3, turret: 3, brute: 3 } },
    ],
    beats: [
      { t: 60, type: 'elite', count: 1 },
      { t: 105, type: 'ring', foe: 'dart', count: 40 },
      { t: 150, type: 'elite', count: 2 },
      { t: 200, type: 'ring', foe: 'splitter', count: 18 },
      { t: 240, type: 'elite', count: 2 },
      { t: 270, type: 'breather', until: 300, rateMult: 0.35 },
      { t: 300, type: 'boss' },
    ],
  },
  {
    keys: [
      { t: 0, rate: 7.0, mix: { drone: 3, dart: 3, splitter: 2, turret: 2, brute: 2 } },
      { t: 60, rate: 8.5, mix: { drone: 2, dart: 4, splitter: 3, turret: 3, brute: 3 } },
      { t: 180, rate: 10, mix: { drone: 3, dart: 4, splitter: 3, turret: 3, brute: 4 } },
    ],
    beats: [
      { t: 45, type: 'elite', count: 2 },
      { t: 90, type: 'ring', foe: 'dart', count: 48 },
      { t: 140, type: 'elite', count: 2 },
      { t: 190, type: 'ring', foe: 'brute', count: 14 },
      { t: 230, type: 'elite', count: 3 },
      { t: 270, type: 'breather', until: 300, rateMult: 0.35 },
      { t: 300, type: 'boss' },
    ],
  },
];

/** The spawn key active at sector time t. */
export function keyAt(plan: SectorPlan, t: number): SpawnKey {
  let k = plan.keys[0]!;
  for (const s of plan.keys) if (t >= s.t) k = s;
  return k;
}
