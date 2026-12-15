/** A foe type: stats for the sim, look for the renderer. */
export interface FoeDef {
  kind: string;
  name: string;
  hp: number;
  posture: number;
  /** Walk speed (units/s). */
  speed: number;
  radius: number;
  /** Preferred distance from the hero. */
  keep: number;
  attacks: string[];
  /** Chance per second (×6 window) to raise guard when the hero swings nearby. */
  guard: number;
  /** Light hits needed to flinch. */
  flinchEvery: number;
  mass: number;
  /** Cogs dropped. */
  cogs: number;
  /** Wave-director budget cost. */
  cost: number;
  /** Bosses: heavies never stun, lethal blows spend phases, extra attacks in phase 2. */
  boss?: boolean;
  superArmor?: boolean;
  phases?: number;
  phase2Attacks?: string[];
  /** Phase 2: summon `count` of `kind` every `everySec` (while fewer than `cap` foes live). */
  summon?: { kind: string; count: number; everySec: number; cap: number };
  /** Boss name and one-line barks (story shell). */
  title?: string;
  barks?: { spawn: string; phase2: string; death: string };
  // Render
  scale: number;
  tint: Record<string, number>;
}

const BRASS = { M_Brass: 0xd89a3a, M_Steel: 0x8c8f99, M_Dark: 0x2b2420, M_Glow: 0xffb347 };

export const FOES: Record<string, FoeDef> = {
  cogling: {
    kind: 'cogling', name: 'Cogling', hp: 26, posture: 36, speed: 3.6, radius: 0.45, keep: 1.3, attacks: ['jab'], guard: 0, flinchEvery: 1, mass: 1, cogs: 4, cost: 1,
    scale: 0.68, tint: { ...BRASS, M_Brass: 0xb07a3a, M_Glow: 0xffd27a },
  },
  duelist: {
    kind: 'duelist', name: 'Duelist', hp: 55, posture: 70, speed: 3.0, radius: 0.6, keep: 1.8, attacks: ['cut1', 'thrust'], guard: 0.35, flinchEvery: 2, mass: 1, cogs: 8, cost: 3,
    scale: 1.0, tint: { ...BRASS, M_Brass: 0xc23b2b, M_Glow: 0xffa040 },
  },
  gunner: {
    kind: 'gunner', name: 'Gunner', hp: 32, posture: 40, speed: 2.8, radius: 0.55, keep: 7, attacks: ['volley', 'spread'], guard: 0, flinchEvery: 1, mass: 1, cogs: 6, cost: 2,
    scale: 0.9, tint: { ...BRASS, M_Brass: 0x2f8f86, M_Glow: 0x7cf7ff },
  },
  halberd: {
    kind: 'halberd', name: 'Halberdier', hp: 85, posture: 95, speed: 2.4, radius: 0.75, keep: 2.4, attacks: ['sweep', 'thrust'], guard: 0.2, flinchEvery: 4, mass: 0.5, cogs: 10, cost: 4,
    scale: 1.25, tint: { ...BRASS, M_Brass: 0x4c5468, M_Steel: 0xb8bcc8, M_Glow: 0xff5a4a },
  },
  warden: {
    kind: 'warden', name: 'Pendulum Warden', hp: 320, posture: 160, speed: 2.4, radius: 1.2, keep: 2.8, attacks: ['pswing', 'wcut1', 'wslam'], guard: 0.2, flinchEvery: 0, mass: 0.2, cogs: 60, cost: 99,
    boss: true, superArmor: true, phases: 2, phase2Attacks: ['pswing', 'wcut1', 'wslam', 'wtoll'], summon: { kind: 'cogling', count: 2, everySec: 12, cap: 4 },
    title: 'The Pendulum Warden',
    barks: { spawn: 'Back and forth. Back and forth. You will not pass the fourth.', phase2: 'Tick — then tock. Feel the weight of the swing.', death: 'The pendulum… stills.' },
    scale: 2.0, tint: { ...BRASS, M_Brass: 0x9c7a2c, M_Steel: 0x3d3a48, M_Glow: 0x9fe8ff },
  },
};
