import { ARENA_HALF_SIZE, PILLARS } from './arena';
import type { InputFrame } from './input';
import { angleDelta, clamp } from './math';
import { Rng } from './rng';
import { FIXED_DT, TUNING } from './tuning';

/** Anything with a position the renderer interpolates. */
export interface Body {
  x: number;
  z: number;
  prevX: number;
  prevZ: number;
  /** Radians; 0 faces +z (toward camera). */
  facing: number;
  prevFacing: number;
  radius: number;
}

export interface Hero extends Body {
  vx: number;
  vz: number;
  halfHearts: number;
  /** Advances while walking; drives the walk animation. */
  walkPhase: number;
  moving: boolean;
}

function makeBody(x: number, z: number, radius: number, facing = Math.PI): Body {
  return { x, z, prevX: x, prevZ: z, facing, prevFacing: facing, radius };
}

export class World {
  tick = 0;
  readonly rng: Rng;
  readonly hero: Hero;

  constructor(seed = 1) {
    this.rng = new Rng(seed);
    this.hero = {
      ...makeBody(0, 4, TUNING.hero.radius),
      vx: 0,
      vz: 0,
      halfHearts: TUNING.hero.halfHearts,
      walkPhase: 0,
      moving: false,
    };
  }

  step(input: InputFrame): void {
    this.snapshotPrev();
    this.stepHero(input);
    this.tick++;
  }

  private snapshotPrev(): void {
    const h = this.hero;
    h.prevX = h.x;
    h.prevZ = h.z;
    h.prevFacing = h.facing;
  }

  private stepHero(input: InputFrame): void {
    const h = this.hero;
    const dt = FIXED_DT; // hero timeScale is always 1.0
    let mx = input.moveX;
    let mz = input.moveY;
    const len = Math.hypot(mx, mz);
    if (len > 1) {
      mx /= len;
      mz /= len;
    }
    const speed = TUNING.hero.moveSpeed;
    h.x += (mx * speed + h.vx) * dt;
    h.z += (mz * speed + h.vz) * dt;
    h.moving = len > 0.12;
    if (h.moving) {
      const target = Math.atan2(mx, mz);
      h.facing += angleDelta(h.facing, target) * Math.min(1, dt * TUNING.hero.turnRate);
      h.walkPhase += dt * 13;
    } else {
      h.walkPhase = 0;
    }
    const decay = Math.pow(0.001, dt);
    h.vx *= decay;
    h.vz *= decay;
    collideArena(h, TUNING.hero.arenaMargin);
  }
}

/** Keeps a body inside the arena walls and out of pillars. */
export function collideArena(b: Body, margin: number): void {
  const lim = ARENA_HALF_SIZE - margin;
  b.x = clamp(b.x, -lim, lim);
  b.z = clamp(b.z, -lim, lim);
  for (const p of PILLARS) {
    const dx = b.x - p.x;
    const dz = b.z - p.z;
    const min = p.radius + b.radius;
    const d2 = dx * dx + dz * dz;
    if (d2 < min * min) {
      const d = Math.sqrt(d2) || 0.0001;
      b.x = p.x + (dx / d) * min;
      b.z = p.z + (dz / d) * min;
    }
  }
}
