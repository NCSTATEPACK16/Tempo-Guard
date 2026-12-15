/**
 * The spawn director: walks the campaign timeline, trickles fodder in on the rate-and-mix curve under
 * the live cap, and fires set pieces on the beat (swarm rings, elites, breathers, the boss cue).
 */
import { CAMPAIGN, SECTOR_COUNT, SECTOR_SECONDS, keyAt, type Beat, type SectorPlan } from '../data/timeline';
import { RIFT } from './tuning';
import type { RiftRun } from './run';

export class Director {
  /** 0-based sector; stays on the last sector for Overload. */
  sector = 0;
  /** Seconds since the current sector started. */
  sectorTime = 0;
  private spawnAcc = 0;
  private beatIdx = 0;
  private breatherUntil = -1;
  private breatherMult = 1;
  /** A boss is due (raised by the boss beat; the boss slice consumes it). */
  bossDue = false;

  get plan(): SectorPlan {
    return CAMPAIGN[Math.min(this.sector, SECTOR_COUNT - 1)]!;
  }

  /** Live fodder cap at run time t. */
  static cap(t: number): number {
    const D = RIFT.director;
    return Math.min(D.cap, Math.floor(D.capBase + D.capPerSec * t));
  }

  /** Fodder HP multiplier at run time t. */
  static hpScale(t: number): number {
    const D = RIFT.director;
    return Math.pow(1 + t / D.hpDiv, D.hpPow);
  }

  /** Current spawns per second after breathers and bosses. */
  rate(bossUp: boolean): number {
    const k = keyAt(this.plan, this.sectorTime);
    let r = k.rate;
    if (this.sectorTime < this.breatherUntil) r *= this.breatherMult;
    if (bossUp) r *= RIFT.director.bossRateMult;
    return r;
  }

  get inBreather(): boolean {
    return this.sectorTime < this.breatherUntil;
  }

  /** Move to the next sector (after its boss falls, or straight away when no boss system runs). */
  nextSector(): void {
    this.sector++;
    this.sectorTime = 0;
    this.beatIdx = 0;
    this.breatherUntil = -1;
    this.bossDue = false;
  }

  tick(run: RiftRun, dt: number, bossUp: boolean): void {
    this.sectorTime += dt;
    const plan = this.plan;
    while (this.beatIdx < plan.beats.length && this.sectorTime >= plan.beats[this.beatIdx]!.t) {
      this.fire(run, plan.beats[this.beatIdx]!);
      this.beatIdx++;
    }

    this.spawnAcc += dt * this.rate(bossUp);
    const key = keyAt(plan, this.sectorTime);
    const mix = Object.entries(key.mix) as [string, number][];
    const cap = Director.cap(run.time);
    while (this.spawnAcc >= 1) {
      this.spawnAcc -= 1;
      if (run.swarm.count >= cap) continue;
      const id = run.rng.weighted(mix);
      const [x, z] = this.ringPoint(run);
      run.swarm.spawn(id, x, z, Director.hpScale(run.time), run.rng);
    }
  }

  private ringPoint(run: RiftRun): [number, number] {
    const D = RIFT.director;
    const a = run.rng.range(0, Math.PI * 2);
    const r = run.rng.range(D.ringMin, D.ringMax);
    return [run.hero.x + Math.cos(a) * r, run.hero.z + Math.sin(a) * r * D.ringZ];
  }

  private fire(run: RiftRun, b: Beat): void {
    const D = RIFT.director;
    const h = run.hero;
    switch (b.type) {
      case 'ring': {
        // A ring never breaks the live cap: the farthest stragglers despawn to make room for it.
        const cap = Director.cap(run.time);
        const n = Math.min(b.count, cap);
        const over = run.swarm.count + n - cap;
        if (over > 0) run.cullFarthest(over);
        for (let i = 0; i < n; i++) {
          const a = (i / n) * Math.PI * 2;
          run.swarm.spawn(b.foe, h.x + Math.cos(a) * D.beatRing, h.z + Math.sin(a) * D.beatRing * D.ringZ, Director.hpScale(run.time), run.rng);
        }
        run.beat({ type: 'ring', count: n });
        break;
      }
      case 'elite': {
        for (let i = 0; i < b.count; i++) {
          const [x, z] = this.ringPoint(run);
          run.spawnElite(x, z, Director.hpScale(run.time) * (1 + D.eliteHpPerSector * this.sector) * 0.35);
        }
        run.beat({ type: 'elite', count: b.count });
        break;
      }
      case 'breather':
        this.breatherUntil = b.until;
        this.breatherMult = b.rateMult;
        run.beat({ type: 'breather', count: 0 });
        break;
      case 'boss':
        this.bossDue = true;
        run.beat({ type: 'boss', count: 0 });
        break;
    }
  }

  static sectorSeconds = SECTOR_SECONDS;
}
