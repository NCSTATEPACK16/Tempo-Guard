import { Hasher } from './hash';
import { ACTIONS, emptyActions, type ActionName, type InputFrame } from './input';
import { Rng } from './rng';
import { CORE_TUNING, FIXED_DT } from './tuning';

/** Anything the renderer interpolates and the kernel steps. */
export interface Entity {
  id: number;
  x: number;
  z: number;
  /** Position at the start of the current tick (for render interpolation). */
  prevX: number;
  prevZ: number;
  /** Radians; 0 faces +z. */
  facing: number;
  prevFacing: number;
  radius: number;
  /** Per-entity time dilation. 1 = normal. Time power lowers foes' timeScale; the hero stays at 1. */
  timeScale: number;
  /** Set true to remove the entity at the end of the step. */
  dead: boolean;
}

/** Fields `spawn` fills in when omitted. */
type Defaulted = 'id' | 'prevX' | 'prevZ' | 'facing' | 'prevFacing' | 'timeScale' | 'dead';
export type SpawnSpec<E extends Entity> = Omit<E, Defaulted> & Partial<Pick<E, Exclude<Defaulted, 'id'>>>;

export interface WorldOptions {
  /** Ticks after the press tick that an action stays buffered for `consume`. Default `CORE_TUNING.input.bufferTicks`. */
  inputBufferTicks?: number;
}

/** A game update run once per unfrozen tick, after the kernel snapshot. */
export type Update<W> = (world: W, input: InputFrame) => void;

/**
 * Deterministic world kernel: tick counter, global hit-stop, seeded rng, entity list,
 * unscaled countdowns, action buffer and an event queue. Games keep their own state
 * beside it and pass their systems as the `update` callback to `step`.
 */
export class World<E extends Entity = Entity, Ev extends { type: string } = { type: string }> {
  /** Unfrozen ticks run so far. */
  tick = 0;
  /** Global hit-stop. While > 0, nothing advances (no update, no tick, no countdowns). */
  freezeTicks = 0;
  readonly rng: Rng;
  entities: E[] = [];
  private nextId = 1;
  private events: Ev[] = [];
  private lastStep: Ev[] = [];
  private readonly bufferTicks: number;
  private buffer: Record<ActionName, number> = { strike: 0, guard: 0, dash: 0, time: 0, pause: 0 };
  private heldNow = emptyActions();
  private countdowns = new Map<number, number>();
  private nextCountdown = 1;

  constructor(seed: number, opts: WorldOptions = {}) {
    this.rng = new Rng(seed);
    this.bufferTicks = opts.inputBufferTicks ?? CORE_TUNING.input.bufferTicks;
  }

  /** Scaled step for one entity: FIXED_DT * timeScale. */
  dt(e: Pick<Entity, 'timeScale'>): number {
    return FIXED_DT * e.timeScale;
  }

  /** Add an entity. With a union `E`, pass the member type: `spawn<Foe>({...})`. */
  spawn<S extends E = E>(spec: SpawnSpec<S>): S {
    const s = spec as SpawnSpec<S> & Partial<Entity>;
    const facing = s.facing ?? 0;
    const e = {
      ...spec,
      id: this.nextId++,
      prevX: s.prevX ?? s.x,
      prevZ: s.prevZ ?? s.z,
      facing,
      prevFacing: s.prevFacing ?? facing,
      timeScale: s.timeScale ?? 1,
      dead: s.dead ?? false,
    } as S;
    this.entities.push(e);
    return e;
  }

  byId(id: number): E | undefined {
    return this.entities.find((e) => e.id === id);
  }

  /** Start (or extend) a global freeze. Overlapping hit-stops take the max, they do not add. */
  hitStop(ticks: number): void {
    this.freezeTicks = Math.max(this.freezeTicks, Math.floor(ticks));
  }

  /** Start a countdown of unscaled, unfrozen ticks. Returns its id. */
  startCountdown(ticks: number): number {
    const id = this.nextCountdown++;
    this.countdowns.set(id, Math.max(0, Math.floor(ticks)));
    return id;
  }

  /** Ticks left on a countdown (0 when done or unknown). */
  countdown(id: number): number {
    return this.countdowns.get(id) ?? 0;
  }

  emit(e: Ev): void {
    this.lastStep.push(e);
    this.events.push(e);
  }

  /** All events since the last drain (render and audio consume these). */
  drainEvents(): Ev[] {
    const e = this.events;
    this.events = [];
    return e;
  }

  /** Events from the most recent step only. */
  get stepEvents(): readonly Ev[] {
    return this.lastStep;
  }

  /** True while `action` was pressed within the buffer window and not yet consumed. */
  buffered(action: ActionName): boolean {
    return this.buffer[action] > 0;
  }

  /** Take a buffered press. Returns true once per press. */
  consume(action: ActionName): boolean {
    if (this.buffer[action] <= 0) return false;
    this.buffer[action] = 0;
    return true;
  }

  /** Whether `action` is held this tick. */
  held(action: ActionName): boolean {
    return this.heldNow[action];
  }

  /**
   * One fixed tick. Snapshots prev positions, then either burns a hit-stop tick or runs
   * `update`, removes dead entities, ticks countdowns and the action buffer, and bumps `tick`.
   */
  step(input: InputFrame, update: Update<this>): void {
    this.lastStep = [];
    for (const a of ACTIONS) if (input.pressed[a]) this.buffer[a] = this.bufferTicks + 1;
    this.heldNow = input.held;
    for (const e of this.entities) {
      e.prevX = e.x;
      e.prevZ = e.z;
      e.prevFacing = e.facing;
    }
    if (this.freezeTicks > 0) {
      this.freezeTicks--;
      return;
    }
    update(this, input);
    if (this.entities.some((e) => e.dead)) this.entities = this.entities.filter((e) => !e.dead);
    for (const [id, left] of this.countdowns) {
      if (left <= 1) this.countdowns.delete(id);
      else this.countdowns.set(id, left - 1);
    }
    for (const a of ACTIONS) if (this.buffer[a] > 0) this.buffer[a]--;
    this.tick++;
  }

  /** Replay hash of kernel state; `extra` adds game state. */
  hash(extra?: (h: Hasher) => void): string {
    const h = new Hasher();
    h.add(this.tick).add(this.freezeTicks).add(this.rng.state).add(this.entities.length);
    for (const e of this.entities) h.add(e.id).add(e.x).add(e.z).add(e.facing).add(e.timeScale).add(e.dead);
    for (const [id, left] of this.countdowns) h.add(id).add(left);
    for (const a of ACTIONS) h.add(this.buffer[a]);
    extra?.(h);
    return h.digest();
  }
}
