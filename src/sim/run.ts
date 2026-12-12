import { ARENA_HALF_SIZE, PILLARS } from './arena';
import { cardById, type CardDef } from './content/cards';
import { QUEST_STAGES, type StageDef } from './content/stages';
import { endlessWave } from './endless';
import { cardCost, draftOffer } from './shrine';
import type { EnemyKind } from './entities';
import type { InputFrame } from './input';
import { Rng } from './rng';
import { World } from './world';

export type RunStatus = 'playing' | 'stageClear' | 'won' | 'lost';
export type RunMode = 'quest' | 'endless';

/** Serializable run snapshot taken at stage checkpoints (mirrors save RunState, PRD §3.4). */
export interface RunSnapshot {
  runSeed: number;
  mode: RunMode;
  stage: number;
  heroHalfHearts: number;
  chronoGauge: number;
  starBoltCharges: number;
  runGems: number;
  draftedCards: string[];
}

const FIRST_WAVE_DELAY = 60;
const WAVE_DELAY = 90;
const CLEAR_DELAY = 75;
/** Endless runs reuse the Sky Temple arena with a few pots; seeds sit apart from quest stages. */
const ENDLESS_STAGE: StageDef = { name: 'Endless Chrono', pots: 4, waves: [] };
const ENDLESS_STREAM = 10_000;

/** One quest run: a sequence of stages, each a sequence of waves, played in a fresh World. */
export class Run {
  world: World;
  status: RunStatus = 'playing';
  /** 1-based stage number. */
  stage: number;
  waveIndex = -1;
  private waveTimer = FIRST_WAVE_DELAY;
  private clearTimer = -1;
  /** Endless: bumped each time a wave is cleared (the game checkpoints on change). */
  checkpointSerial = 0;
  draftedCards: string[];
  /** Cards bought at the current Shrine visit. */
  private boughtHere: string[] = [];
  score = 0;

  constructor(
    readonly runSeed: number,
    readonly mode: RunMode = 'quest',
    snap?: RunSnapshot,
  ) {
    // Quest: 1-based stage. Endless: waves cleared so far (the next wave is stage + 1).
    this.stage = snap?.stage ?? (mode === 'endless' ? 0 : 1);
    this.draftedCards = snap ? [...snap.draftedCards] : [];
    this.world = this.makeWorld(snap);
  }

  static fromSnapshot(s: RunSnapshot): Run {
    return new Run(s.runSeed, s.mode, s);
  }

  get stageDef(): StageDef {
    return this.mode === 'endless' ? ENDLESS_STAGE : (QUEST_STAGES[this.stage - 1] as StageDef);
  }

  get totalStages(): number {
    return this.mode === 'endless' ? Infinity : QUEST_STAGES.length;
  }

  get wavesInStage(): number {
    return this.stageDef.waves.length;
  }

  /** Endless: the wave currently on the field (or about to spawn). */
  get endlessWave(): number {
    return this.waveIndex >= 0 ? this.stage + 1 : this.stage;
  }

  snapshot(): RunSnapshot {
    const w = this.world;
    return {
      runSeed: this.runSeed,
      mode: this.mode,
      stage: this.stage,
      heroHalfHearts: w.hero.halfHearts,
      chronoGauge: w.chronoGauge,
      starBoltCharges: w.hero.boltCharges,
      runGems: w.runGems,
      draftedCards: [...this.draftedCards],
    };
  }

  private makeWorld(snap?: RunSnapshot): World {
    // Each stage gets its own deterministic stream: same seed + stage → same spawns.
    const stream = this.mode === 'endless' ? ENDLESS_STREAM + this.stage : this.stage;
    const w = new World(Rng.derive(this.runSeed, stream).state);
    if (snap) {
      w.hero.halfHearts = snap.heroHalfHearts;
      w.chronoGauge = snap.chronoGauge;
      w.hero.boltCharges = snap.starBoltCharges;
      w.runGems = snap.runGems;
    }
    for (const id of this.draftedCards) w.cards.add(id);
    for (let i = 0; i < this.stageDef.pots; i++) {
      const [x, z] = this.spawnPoint(w, 3.5, 0.75);
      w.spawnEnemy('pot', x, z);
    }
    return w;
  }

  /** The Gem Shrine offer shown after clearing the current stage (AC-SHRINE-1). */
  shrineOffer(): CardDef[] {
    // Cards bought at this Shrine stay in the offer (shown as owned) so the 3 cards never reshuffle.
    const ownedBefore = this.draftedCards.filter((id) => !this.boughtHere.includes(id));
    return draftOffer(this.runSeed, this.stage, ownedBefore);
  }

  /** Buy a card from the current offer. Returns false if not offered, owned, or unaffordable. */
  buyCard(id: string): boolean {
    const card = cardById(id);
    const w = this.world;
    if (this.status !== 'stageClear' || !card || this.draftedCards.includes(id)) return false;
    if (!this.shrineOffer().some((c) => c.id === id)) return false;
    const cost = cardCost(card);
    if (w.runGems < cost) return false;
    w.runGems -= cost;
    this.draftedCards.push(id);
    this.boughtHere.push(id);
    w.cards.add(id);
    if (id === 'card.heart_container') w.hero.halfHearts = w.maxHalfHearts;
    w.emit({ type: 'card', id });
    return true;
  }

  /** Advance to the next stage (after a stage-clear screen / Shrine). */
  nextStage(): void {
    if (this.status !== 'stageClear') return;
    const snap = this.snapshot();
    this.score += this.world.score;
    this.stage++;
    snap.stage = this.stage;
    this.world = this.makeWorld(snap);
    this.waveIndex = -1;
    this.waveTimer = FIRST_WAVE_DELAY;
    this.clearTimer = -1;
    this.boughtHere = [];
    this.status = 'playing';
  }

  get totalScore(): number {
    return this.score + this.world.score;
  }

  step(input: InputFrame): void {
    if (this.status !== 'playing') return;
    const w = this.world;
    w.step(input);
    if (w.freezeTicks > 0) return;
    if (w.hero.halfHearts <= 0) {
      this.status = 'lost';
      return;
    }
    if (this.clearTimer >= 0) {
      if (--this.clearTimer <= 0) this.finishStage();
      return;
    }
    if (w.hostilesAlive > 0 || w.hazards.length > 0) return;
    if (this.mode === 'endless') {
      this.stepEndless();
      return;
    }
    if (--this.waveTimer > 0) return;
    if (this.waveIndex + 1 < this.wavesInStage) {
      this.waveIndex++;
      this.spawnWave();
      this.waveTimer = WAVE_DELAY;
    } else {
      this.clearTimer = CLEAR_DELAY;
    }
  }

  /** Endless: clear → short breather → next, larger wave. Never ends except by death. */
  private stepEndless(): void {
    if (this.waveIndex >= 0) {
      // The wave on the field was just cleared.
      this.stage++;
      this.waveIndex = -1;
      this.waveTimer = WAVE_DELAY;
      this.checkpointSerial++;
      return;
    }
    if (--this.waveTimer > 0) return;
    this.waveIndex = 0;
    for (const s of endlessWave(this.stage + 1, this.world.rng)) {
      const [x, z] = this.spawnPoint(this.world, 6, 1.5);
      this.world.spawnEnemy(s.kind, x, z, s.hp);
    }
  }

  private finishStage(): void {
    const w = this.world;
    // Vacuum up any gems left on the floor.
    for (const l of w.loot) if (l.kind === 'gem' && !l.dead) w.runGems += l.value;
    w.loot = [];
    this.status = this.stage >= this.totalStages ? 'won' : 'stageClear';
  }

  private spawnWave(): void {
    const wave = this.stageDef.waves[this.waveIndex];
    if (!wave) return;
    for (const s of wave.spawns) {
      for (let i = 0; i < s.count; i++) {
        const [x, z] = this.spawnPoint(this.world, 6, 1.5);
        this.world.spawnEnemy(s.kind as EnemyKind, x, z);
      }
    }
  }

  /** A point inside the arena, at least `minDist` from the hero and clear of pillars. */
  private spawnPoint(w: World, minDist: number, wallMargin: number): [number, number] {
    const lim = ARENA_HALF_SIZE - wallMargin;
    for (let tries = 0; tries < 40; tries++) {
      const x = w.rng.range(-lim, lim);
      const z = w.rng.range(-lim, lim);
      if (Math.hypot(x - w.hero.x, z - w.hero.z) < minDist) continue;
      if (PILLARS.some((p) => Math.hypot(x - p.x, z - p.z) < p.radius + 1)) continue;
      return [x, z];
    }
    return [0, -lim];
  }
}

