import type { EnemyKind } from '../entities';

export interface WaveDef {
  spawns: { kind: EnemyKind; count: number }[];
}

export interface StageDef {
  name: string;
  waves: WaveDef[];
  pots: number;
}

/** Sky Temple quest stages (PRD §0: 3 stages, Kronos Wyrm-Knight closes stage 3). */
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
  {
    name: 'Sky Temple II',
    pots: 6,
    waves: [
      { spawns: [{ kind: 'slime', count: 3 }, { kind: 'beetle', count: 1 }] },
      { spawns: [{ kind: 'imp', count: 2 }, { kind: 'slime', count: 2 }] },
      { spawns: [{ kind: 'beetle', count: 1 }, { kind: 'mage', count: 1 }, { kind: 'imp', count: 1 }] },
    ],
  },
  {
    name: 'Sky Temple III',
    pots: 4,
    waves: [
      { spawns: [{ kind: 'imp', count: 2 }, { kind: 'mage', count: 1 }, { kind: 'beetle', count: 1 }] },
      { spawns: [{ kind: 'boss', count: 1 }] },
    ],
  },
];
