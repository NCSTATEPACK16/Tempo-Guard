import { Rng } from './rng';

/** A spawnable foe type for the director. */
export interface RosterEntry {
  kind: string;
  /** Budget cost. */
  cost: number;
  /** First wave it can appear in. */
  minWave: number;
  /** Relative pick weight (default 1). */
  weight?: number;
  /** Last wave it appears in (e.g. retire fodder in endless). */
  maxWave?: number;
}

export interface DirectorConfig {
  roster: RosterEntry[];
  /** Budget spent on a normal wave. */
  budget: (wave: number) => number;
  /** Chance each non-swarm spawn is an elite. */
  eliteChance: (wave: number) => number;
  /** Elite modifiers; each elite gets one. */
  affixes?: string[];
  /** Boss every N waves (0 = never). Boss waves spawn the boss plus `bossEscort(wave)` budget. */
  bossEvery: number;
  /** Boss kinds, rotated in order. */
  bosses: string[];
  /** Budget of extra foes on a boss wave (default 0). */
  bossEscort?: (wave: number) => number;
  /** Swarm events: every N waves, add `count` of `kind`. */
  swarm?: { every: number; kind: string; count: number };
  /** Most foes alive at once. */
  liveCap: (wave: number) => number;
  /** Seconds between releases. */
  spawnGapSec: number;
  /** Waves before endless scaling kicks in. */
  campaignLength: number;
}

export interface PlannedSpawn {
  kind: string;
  elite: boolean;
  affix?: string;
  boss?: boolean;
  swarm?: boolean;
}

export interface WavePlan {
  wave: number;
  spawns: PlannedSpawn[];
  boss?: string;
  swarm: boolean;
}

/**
 * Super-linear wave scaling (research P0-7): linear through the campaign, then a quadratic
 * endless factor EF = m(m+1)/200 with m = wave − campaignLength.
 */
export function waveScaling(wave: number, campaignLength: number): { hp: number; dmg: number; speed: number } {
  const m = Math.max(0, wave - campaignLength);
  const ef = (m * (m + 1)) / 200;
  const lin = Math.max(0, wave - 1);
  return { hp: 1 + 0.12 * lin + 2.25 * ef, dmg: 1 + 0.06 * lin + ef, speed: 1 + Math.min(0.5, ef / 13) };
}

/**
 * Budget-based wave director. `plan(wave)` is a pure function of (seed, wave). At runtime,
 * `start(wave)` then `tick(dt, live)` each sim tick releases planned spawns one at a time,
 * at most every `spawnGapSec` and never above `liveCap`.
 */
export class WaveDirector {
  current: WavePlan | null = null;
  private queue: PlannedSpawn[] = [];
  private gap = 0;

  constructor(
    readonly cfg: DirectorConfig,
    readonly seed: number,
  ) {}

  isBossWave(wave: number): boolean {
    return this.cfg.bossEvery > 0 && wave % this.cfg.bossEvery === 0 && this.cfg.bosses.length > 0;
  }

  plan(wave: number): WavePlan {
    const rng = Rng.derive(this.seed, wave);
    const c = this.cfg;
    const spawns: PlannedSpawn[] = [];
    let boss: string | undefined;
    let budget = c.budget(wave);
    if (this.isBossWave(wave)) {
      boss = c.bosses[(wave / c.bossEvery - 1) % c.bosses.length];
      if (boss) spawns.push({ kind: boss, elite: false, boss: true });
      budget = c.bossEscort?.(wave) ?? 0;
    }
    const pool = c.roster.filter((r) => r.minWave <= wave && (r.maxWave === undefined || wave <= r.maxWave));
    const eliteP = c.eliteChance(wave);
    let guard = 0;
    while (budget > 0 && guard++ < 200) {
      const fits = pool.filter((r) => r.cost <= budget);
      if (fits.length === 0) break;
      const r = rng.weighted(fits.map((e) => [e, e.weight ?? 1] as const));
      budget -= r.cost;
      const elite = eliteP > 0 && rng.chance(eliteP);
      const affix = elite && c.affixes?.length ? rng.pick(c.affixes) : undefined;
      spawns.push(affix ? { kind: r.kind, elite, affix } : { kind: r.kind, elite });
    }
    const swarm = !!c.swarm && !boss && wave % c.swarm.every === 0;
    if (swarm && c.swarm) for (let i = 0; i < c.swarm.count; i++) spawns.push({ kind: c.swarm.kind, elite: false, swarm: true });
    // Bosses lead; then a seeded interleave so tough foes don't all arrive together.
    const lead = spawns.filter((s) => s.boss);
    const rest = rng.shuffle(spawns.filter((s) => !s.boss));
    return { wave, spawns: [...lead, ...rest], boss, swarm };
  }

  start(wave: number): WavePlan {
    this.current = this.plan(wave);
    this.queue = [...this.current.spawns];
    this.gap = 0;
    return this.current;
  }

  /** Planned spawns not yet released. */
  get remaining(): number {
    return this.queue.length;
  }

  /** Release at most one spawn this tick, respecting the gap and the live cap. */
  tick(dt: number, live: number): PlannedSpawn[] {
    if (!this.current || this.queue.length === 0) return [];
    this.gap -= dt;
    if (this.gap > 0) return [];
    const boss = this.queue[0]?.boss;
    if (!boss && live >= this.cfg.liveCap(this.current.wave)) return [];
    this.gap = this.cfg.spawnGapSec;
    return [this.queue.shift() as PlannedSpawn];
  }

  /** The wave is over: everything spawned and nothing alive. */
  cleared(live: number): boolean {
    return !!this.current && this.queue.length === 0 && live === 0;
  }
}
