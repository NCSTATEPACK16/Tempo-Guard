import { FIXED_DT, WaveDirector, waveScaling, type InputFrame } from '@arena/core/sim';
import { DuelSim } from './duel';
import { FOES } from './foes';
import { DUEL_DIRECTOR } from './hours';
import { DUEL } from './tuning';

export type RunMode = 'idle' | 'fight' | 'breather' | 'won' | 'lost';

export type RunEvent =
  | { type: 'hourStart'; hour: number; boss?: string }
  | { type: 'hourClear'; hour: number }
  | { type: 'bossSpawn'; foe: number; kind: string }
  | { type: 'bossPhase'; foe: number; kind: string; phase: number }
  | { type: 'bossDown'; kind: string }
  | { type: 'won'; hour: number }
  | { type: 'lost'; hour: number };

export interface RunStats {
  kills: number;
  deflects: number;
  deathblows: number;
  hurt: number;
  /** Unfrozen ticks spent in the run. */
  ticks: number;
}

/**
 * One climb up the clock: hours from the wave director, breathers between them, the boss hours,
 * and the win/lose outcome. Pure and deterministic; the shell renders and drives it.
 */
export class DuelRun {
  readonly sim: DuelSim;
  readonly director: WaveDirector;
  hour = 0;
  mode: RunMode = 'idle';
  /** Seconds left in a breather. */
  t = 0;
  readonly stats: RunStats = { kills: 0, deflects: 0, deathblows: 0, hurt: 0, ticks: 0 };
  private events: RunEvent[] = [];

  constructor(readonly seed: number) {
    this.sim = new DuelSim(seed);
    this.director = new WaveDirector(DUEL_DIRECTOR, seed);
  }

  /** Start (or jump to) an hour. */
  begin(hour = 1): void {
    this.hour = hour;
    this.mode = 'fight';
    const plan = this.director.start(hour);
    const hands = this.sim.hands;
    hands.hour = hour;
    hands.sweepEvery = hour >= DUEL.sweepFromHour && !plan.boss ? DUEL.sweepSec : 0;
    this.events.push({ type: 'hourStart', hour, boss: plan.boss });
  }

  drainEvents(): RunEvent[] {
    const e = this.events;
    this.events = [];
    return e;
  }

  /** One fixed tick. Run timers advance only on unfrozen ticks. */
  step(input: InputFrame): void {
    const before = this.sim.world.tick;
    this.sim.step(input);
    const ran = this.sim.world.tick !== before;
    for (const e of this.sim.peekEvents()) {
      if (e.type === 'kill') {
        this.stats.kills++;
        const def = FOES[e.foeType];
        if (def?.boss) this.events.push({ type: 'bossDown', kind: def.kind });
      }
      if (e.type === 'deflect') this.stats.deflects++;
      if (e.type === 'deathblow') this.stats.deathblows++;
      if (e.type === 'heroHurt') this.stats.hurt++;
      if (e.type === 'phase') {
        const f = this.sim.combat.foeById(e.foe);
        if (f) this.events.push({ type: 'bossPhase', foe: f.id, kind: f.type, phase: 2 });
      }
    }
    if (this.mode === 'lost' || this.mode === 'won' || this.mode === 'idle') return;
    if (this.sim.hero.state === 'dead') {
      this.mode = 'lost';
      this.events.push({ type: 'lost', hour: this.hour });
      return;
    }
    if (!ran) return;
    this.stats.ticks++;
    if (this.mode === 'breather') {
      this.t -= FIXED_DT;
      if (this.t <= 0) this.begin(this.hour + 1);
      return;
    }
    const live = this.sim.combat.foes().length;
    const sc = waveScaling(this.hour, DUEL_DIRECTOR.campaignLength);
    for (const s of this.director.tick(FIXED_DT, live)) {
      const f = this.sim.spawn(s.kind, { elite: s.elite, affix: s.affix, hpMult: sc.hp, dmgMult: sc.dmg });
      if (s.boss) this.events.push({ type: 'bossSpawn', foe: f.id, kind: s.kind });
    }
    if (this.director.cleared(this.sim.combat.foes().length)) {
      this.events.push({ type: 'hourClear', hour: this.hour });
      const h = this.sim.hero;
      h.hp = Math.min(h.maxHp, h.hp + Math.round(h.maxHp * DUEL.clearHeal));
      this.sim.hands.sweepEvery = 0;
      if (this.hour >= DUEL.finalHour) {
        this.mode = 'won';
        this.events.push({ type: 'won', hour: this.hour });
      } else {
        this.mode = 'breather';
        this.t = DUEL.breatherSec;
      }
    }
  }

  hash(): string {
    return this.sim.hash() + `|${this.hour}|${this.mode}|${this.t.toFixed(6)}|${this.director.remaining}`;
  }
}
