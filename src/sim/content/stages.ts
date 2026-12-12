import type { EnemyKind } from '../entities';

export interface WaveDef {
  spawns: { kind: EnemyKind; count: number }[];
}

export interface StageDef {
  name: string;
  waves: WaveDef[];
  pots: number;
}

/** Sky Temple quest stages. Stages 2–3 and the boss land in M3. */
export const QUEST_STAGES: StageDef[] = [
  {
    name: 'Sky Temple I',
    pots: 6,
    waves: [
      { spawns: [{ kind: 'slime', count: 3 }] },
      { spawns: [{ kind: 'slime', count: 2 }, { kind: 'imp', count: 1 }] },
      { spawns: [{ kind: 'imp', count: 2 }, { kind: 'mage', count: 1 }] },
    ],
  },
];
