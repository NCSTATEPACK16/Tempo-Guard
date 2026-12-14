# @arena/core API

This is the contract that Clockwork Duel (`games/duel`) and Neon Rift (`games/rift`) code against.

**Status: pre-v0.1, unstable.** The API freezes when tag `core-v0.1` is pushed. After that, a breaking change needs its own `core:` PR that updates both games.

## Entry points

| Import | Contents | Rules |
|---|---|---|
| `@arena/core` | Everything below, plus `CORE_VERSION` | |
| `@arena/core/sim` | Pure sim kernel | No DOM, no three.js, no `Math.random` (ESLint-enforced in `src/sim/`) |
| `@arena/core/platform` | Browser layer: input devices, audio, save, PWA toast, rAF driver | May touch the DOM. Never import it from sim code. |

A later slice adds `@arena/core/render` (three.js helpers).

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

## Platform (`@arena/core/platform`)

### Loop driver
`runRafLoop(loop, render(alpha, frameDelta))` returns `stop()`. It drives a `FixedLoop` from requestAnimationFrame and restarts the clock when the tab becomes visible again.

### Input
- **`InputManager(opts?)`**: merges keyboard and mouse, gamepad (standard mapping) and touch.
  - Call `poll()` exactly once per sim tick. It returns an `InputFrame` whose move vector is clamped to length 1.
  - Options: `bindings` (a partial `Bindings`), `mouseTarget` (usually the canvas), `uiRoot`, `buttons` (`TouchButton[]`), `leftHanded`, `padDeadzone`.
  - `setTouchMode('auto' | 'on' | 'off')`. Auto shows the touch overlay on coarse pointers or after the first touch.
  - Also: `setLeftHanded(on)`, `holdTicks(action)` (for tap versus hold), `lastDevice`, `touch` (the `TouchControls`), and `dispose()`.
- **`DEFAULT_BINDINGS`**:
  - Keyboard: J or Space strike, K or F guard, L or Shift dash, I or Q time, Esc or P pause, WASD or arrows to move.
  - Mouse: left strike, right guard.
  - Pad: X or RB strike, LB or B guard, A dash, Y time, Start pause.
- **`TouchControls`**: a floating drag-follow stick on the left 46%, four buttons (diameters 92, 72, 68 and 60 px), and a 48 px pause button, all inside `env(safe-area-inset-*)`.
  - `setMeter(action, 0..1)` draws a radial ring, for example the time meter.
  - Also: `setDisabled`, `setLeftHanded` (mirrors the layout), `setVisible`, and `visible`.
  - `DEFAULT_TOUCH_BUTTONS` holds the labels and glyphs; games pass their own.
- **`ActionEdges`**: the DOM-free core of the above. `down(a, source)` and `up(a, source)` take a source key so presses are counted per device. `frame()` returns held, pressed and released edges; a tap shorter than one tick still shows as pressed. Also `clear(source?)` and `holdTicks(a)`.

### Audio
- **`AudioEngine` interface** (`state`, `unlock`, `setVolumes`, `setMusicRate`, `setSoundInSilentMode`, `dispose`) and `NullAudio`.
- **`SynthAudio({ createContext?, nav? })`**: code-generated audio.
  - `unlockOnFirstGesture()` installs listeners. `unlock()` creates the context once, then resumes it when it's `suspended` or iOS `interrupted`. `state` is `'locked' | 'running' | 'suspended'`.
  - `play(voices, pitch?)` plays on the SFX bus. `playMusic(steps, bpm)` and `stopMusic()` use the music bus; `setMusicRate` slows music (for example under time power).
  - It suspends while the tab is hidden. `setSoundInSilentMode(true)` sets `navigator.audioSession.type = 'playback'` and turning it off restores the previous type.
- **`Voice`, `MusicStep`, `midiHz`**, and `SFX`: a shared palette with `swing`, `hit`, `heavy`, `deflect`, `block`, `dash`, `hurt`, `coin`, `level`, `boom`, `break`, `warn`, `slow`, `buy`, `deny` and `ui`.

### Save
- **`createMigrator<T>({ version, defaults, steps, validate? })`** returns `migrate(raw) → T`.
  - It upgrades step by step (`steps[n]` turns n into n+1; version 0 means there's no `saveVersion`).
  - It deep-fills missing or wrongly typed keys from the defaults. A `null` default marks an optional object.
  - It then validates, and throws `SaveError` on anything it can't read.
- **`createCodec(prefix, migrate)`** returns `{ encode, decode }` for export codes of the form `<prefix>.<base64 JSON>.<crc32>`. It rejects tampering, truncation, a wrong prefix and garbage.
- **`SaveStore<T>`** (`load`, `save`, `clear`) has two implementations: `IdbSaveStore(dbName, migrate, key?)` and `MemorySaveStore`. `createSaveStore(dbName, migrate)` uses IndexedDB when available and falls back to memory. Also exported: `crc32`.

### PWA
`setupUpdateToast({ register, canShowNow, parent?, recheckEvent?, text? })`. Pass `registerSW` from `virtual:pwa-register`; core never imports the virtual module. The toast reads "Update available · Reload · Later" and appears only when `canShowNow()` is true. It re-checks on the `'arena:menu'` window event. Use vite-plugin-pwa with `registerType: 'prompt'`.
