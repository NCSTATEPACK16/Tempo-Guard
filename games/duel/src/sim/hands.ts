import { angleDelta, type Combat, type Telegraph } from '@arena/core/sim';
import { DUEL } from './tuning';

export type HandPhase = 'idle' | 'warn' | 'sweep';

/**
 * The Great Clock's minute hand as an arena hazard. On cue it warns, then sweeps a full turn;
 * a hero it crosses takes an unblockable hit (dash through it). Time power slows it.
 */
export class ClockHands {
  /** Minute-hand angle (rad, 0 = +z / XII side facing the camera is π). */
  angle = 0;
  phase: HandPhase = 'idle';
  /** Seconds left in the current phase. */
  t = 0;
  /** Seconds between sweeps; 0 disables them. */
  sweepEvery = 0;
  private sinceSweep = 0;
  private hitThisSweep = false;
  /** Hour shown by the hour hand (1–12). */
  hour = 1;

  constructor(private readonly combat: Combat) {}

  /** Begin the warning now. */
  cue(): void {
    if (this.phase !== 'idle') return;
    this.phase = 'warn';
    this.t = DUEL.hands.warnSec;
    this.combat.world.emit({ type: 'foeWindup', foe: 0, attack: 'hand', unblockable: true });
  }

  step(): void {
    const c = this.combat;
    const scale = c.timeActive ? c.tuning.time.foeTimeScale : 1;
    const dt = c.world.dt({ timeScale: scale });
    const H = DUEL.hands;
    if (this.phase === 'idle') {
      this.angle += H.idleSpeed * dt;
      if (this.sweepEvery > 0) {
        this.sinceSweep += dt;
        if (this.sinceSweep >= this.sweepEvery) this.cue();
      }
      return;
    }
    this.t -= dt;
    if (this.phase === 'warn') {
      if (this.t <= 0) {
        this.phase = 'sweep';
        this.t = H.sweepSec;
        this.hitThisSweep = false;
        c.world.emit({ type: 'foeStrike', foe: 0, attack: 'hand' });
      }
      return;
    }
    const prev = this.angle;
    this.angle += ((Math.PI * 2) / H.sweepSec) * dt;
    const h = c.hero;
    const r = Math.hypot(h.x, h.z);
    if (!this.hitThisSweep && r <= H.length + h.radius) {
      const ha = Math.atan2(h.x, h.z);
      // Crossed if the hero's angle lies between prev and new (sweeping positive), widened by the hand width.
      const pad = Math.atan2(H.width + h.radius, Math.max(r, 0.5));
      const d0 = angleDelta(prev, ha);
      const span = this.angle - prev;
      if (d0 >= -pad && d0 <= span + pad) {
        const res = c.resolveIncoming({ dmg: H.dmg, posture: 0, unblockable: true, fromX: h.x - Math.sin(this.angle + Math.PI / 2), fromZ: h.z - Math.cos(this.angle + Math.PI / 2), source: 0 });
        if (res === 'hit') this.hitThisSweep = true;
      }
    }
    if (this.t <= 0) {
      this.phase = 'idle';
      this.sinceSweep = 0;
    }
  }

  /** The warning decal: a red line along the hand that fills as the sweep nears. */
  telegraph(): Telegraph | null {
    if (this.phase !== 'warn') return null;
    return {
      foe: 0,
      attack: 'hand',
      shape: 'line',
      x: 0,
      z: 0,
      facing: this.angle,
      range: DUEL.hands.length,
      arc: 1,
      width: DUEL.hands.width * 2,
      progress: 1 - this.t / DUEL.hands.warnSec,
      unblockable: true,
    };
  }
}
