# @arena/core API

This is the contract that Clockwork Duel (`games/duel`) and Neon Rift (`games/rift`) code against.

**Status: pre-v0.1, unstable.** The API freezes when tag `core-v0.1` is pushed. After that, a breaking change needs its own `core:` PR that updates both games.

## Entry points

| Import | Contents | Rules |
|---|---|---|
| `@arena/core` | Everything below, plus `CORE_VERSION` | |
| `@arena/core/sim` | Pure sim kernel | No DOM, no three.js, no `Math.random` (ESLint-enforced in `src/sim/`) |

Later slices add `@arena/core/render` (three.js helpers) and `@arena/core/platform` (input devices, audio, save, PWA toast, UI shell).

## Sim kernel (`@arena/core/sim`)

### Tuning (`tuning.ts`)

| Export | Meaning |
|---|---|
| `FIXED_DT = 1/60` | Fixed step in seconds. Never changes. |
| `TICK_HZ = 60` | Ticks per second. |
| `MAX_FRAME_DELTA = 0.25` | Longest frame delta simulated (seconds). |
| `MAX_SUBSTEPS = 5` | Most fixed steps per rendered frame. |
| `CORE_TUNING` | Core defaults: `input.bufferTicks` (4). Combat defaults arrive in slice 4. |
| `mergeTuning(base, overrides)` | Deep-merges a `DeepPartial<T>` into a copy of `base`. Objects merge; arrays and primitives replace. Games build their tuning as `mergeTuning(CORE_TUNING, {...})`. |
| `DeepPartial<T>` | Type helper for overrides. |

### `FixedLoop` (`loop.ts`)

```ts
const loop = new FixedLoop(() => game.step(input));
const { steps, alpha } = loop.advance(frameDeltaSeconds); // alpha = accumulator / FIXED_DT
loop.reset();
```
Pure, with no `requestAnimationFrame`. It clamps deltas to `MAX_FRAME_DELTA`, caps substeps at `MAX_SUBSTEPS` and ignores negative, NaN and infinite deltas. The render step interpolates with `alpha`.

### `Rng` (`rng.ts`)

A seeded mulberry32 generator, the only randomness allowed in sim code.

| Method | Returns |
|---|---|
| `new Rng(seed)` / `Rng.fromState(state)` / `Rng.derive(seed, key)` | A new stream, a resumed stream, or a child stream that depends only on `(seed, key)` (e.g. per-wave shop offers) |
| `state` | Internal state, for saving |
| `next()` | A float in [0, 1) |
| `int(min, max)` | An integer, inclusive |
| `range(min, max)` | A float in [min, max) |
| `chance(p)` | A boolean |
| `pick(items)` | One item (throws on empty) |
| `weighted([[item, w], ...])` | One item by weight (zero weight is never picked) |
| `shuffle(items)` | A shuffled copy |
| `sample(items, n)` | Up to `n` distinct items |

### `Hasher` (`hash.ts`)

`new Hasher().add(number | string | boolean)...digest()` returns 8 hex digits. It's FNV-1a over exact float bits, type-tagged.

### Math (`math.ts`)

`clamp`, `lerp`, `approach(v, target, maxStep)`, `angleDelta(a, b)` (shortest, in (-π, π]), `lerpAngle`, `dist2`, `normalize(x, z) → {x, z, len}`, `facingOf(x, z)` (0 faces +z).

### Input (`input.ts`)

- `ACTIONS = ['strike', 'guard', 'dash', 'time', 'pause']`, and `ActionName`. `move` is the analog vector.
- `InputFrame { moveX, moveZ, held, pressed, released }`. `moveX` and `moveZ` are in [-1, 1] with magnitude ≤ 1; +x is right and +z is toward the camera.
- `emptyActions()` and `emptyInput()`.
- `InputScript = (tick) => InputFrame`, a deterministic input source for bots, replays and tests.

### `World<E extends Entity, Ev extends {type}>` (`world.ts`)

This is the kernel. Games keep their own state beside it and pass their systems to `step`.

```ts
interface Entity { id; x; z; prevX; prevZ; facing; prevFacing; radius; timeScale; dead }
const w = new World<MyEntity, MyEvent>(seed, { inputBufferTicks?: number });
w.spawn({ x, z, radius, ...gameFields })   // fills id, prev*, facing=0, timeScale=1, dead=false
w.step(input, (world, input) => { /* game systems */ });
```

| Member | Behaviour |
|---|---|
| `tick` | Unfrozen ticks run so far. |
| `freezeTicks`, `hitStop(n)` | Global hit-stop. Overlapping calls take the max. While frozen, `step` only snapshots prev positions and records input presses: no update, no tick, no countdowns, no buffer decay. |
| `rng` | The world's `Rng`. |
| `entities`, `spawn(spec)`, `byId(id)` | The entity list. Entities with `dead = true` are removed at the end of the step. |
| `dt(e)` | `FIXED_DT * e.timeScale`. Use it for all scaled motion and timers. |
| `startCountdown(ticks)` → id, `countdown(id)` | Countdowns in unscaled ticks that pause during hit-stop. Use them for time power, dash i-frames and similar. Returns 0 when done. |
| `emit(ev)`, `drainEvents()`, `stepEvents` | The event queue for render and audio. `stepEvents` holds the latest step's events only. |
| `buffered(a)`, `consume(a)`, `held(a)` | The input buffer. A press stays consumable for `inputBufferTicks` ticks after the press tick, and `consume` returns true once per press. |
| `hash(extra?)` | Replay hash of kernel state. `extra(h)` adds game state. |

### Replay (`replay.ts`)

`runReplay({ make, script, ticks, renderHz })` returns `{ hash, ticks, game }`. It runs `ticks` fixed steps through a `FixedLoop` driven at `renderHz`, feeding `script(i)` on tick i. It's the determinism check: the hash must not depend on `renderHz`. Every game should have a test that runs its world for 600 ticks at 60 Hz and 120 Hz.
