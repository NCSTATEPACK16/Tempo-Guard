/** Sky Temple courtyard geometry shared by sim (collision) and render. */
export const ARENA_HALF_SIZE = 13.5;

export interface Pillar {
  x: number;
  z: number;
  radius: number;
}

export const PILLARS: readonly Pillar[] = [
  { x: -6.2, z: -6.2, radius: 0.95 },
  { x: 6.2, z: -6.2, radius: 0.95 },
  { x: -6.2, z: 6.2, radius: 0.95 },
  { x: 6.2, z: 6.2, radius: 0.95 },
];
