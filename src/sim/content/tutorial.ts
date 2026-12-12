/** No-text tutorial room (PRD §3.1 First Run). Steps complete by doing, not reading. */
export type TutorialStep = 'move' | 'slash' | 'dash' | 'parry' | 'done';

export const TUTORIAL_ORDER: TutorialStep[] = ['move', 'slash', 'dash', 'parry', 'done'];

export const TUTORIAL = {
  moveDistance: 3,
  slashHits: 3,
  dashes: 1,
  parries: 1,
  /** Training Imp fires slower shots. */
  impCooldown: [2.4, 2.8] as [number, number],
};
