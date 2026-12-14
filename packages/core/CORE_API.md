# @arena/core API

This is the contract that Clockwork Duel (`games/duel`) and Neon Rift (`games/rift`) code against.

**Status: v0.1.1. The API froze at tag `core-v0.1`, and since then only additive changes have landed (see the changelog).**
- Additive changes, meaning new exports or optional fields, may land in either game's round PR. Note each one in ARENA_PROGRESS.md under `## Core changelog`.
- A breaking change needs its own PR titled `core:`. That PR updates both games and passes both games' tests. Check `gh pr list` for overlapping core work first.

## Entry points

| Import | Contents | Rules |
|---|---|---|
| `@arena/core` | Sim and platform, plus `CORE_VERSION` (`'0.1.0'`) | |
| `@arena/core/sim` | Pure sim kernel | No DOM, no three.js, no `Math.random` (ESLint-enforced in `src/sim/`) |
| `@arena/core/platform` | Browser layer: input devices, audio, save, PWA toast, rAF driver | May touch the DOM. Never import it from sim code. |
| `@arena/core/render` | three.js helpers: interpolation, dispose tracking, toon and outline, rig baking, particles, trails, shake, telegraph decals | Reads sim state and never writes it. It isn't re-exported from `@arena/core`, so sim-only code never loads three.js. |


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
  - `DEFAULT_TOUCH_BUTTONS` holds the labels and glyphs; games pass their own. Since 0.1.1, `TouchButton.size` (diameter) and `TouchButton.at` (centre offset from the safe bottom-right corner, mirrored for left-handed play) set the layout.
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

## Combat kernel (`@arena/core/sim`, `combat/`)

The shared verbs, posture and foe attack lifecycle. Games supply content (`ComboDef`, `FoeAttackDef` tables), tuning overrides and foe AI.

### `new Combat({ seed, tuning?, combo?, attacks?, bounds?, inputBufferTicks?, beforeTick?, afterTick? })`

`beforeTick` and `afterTick` (added in 0.1.1) run inside each unfrozen tick, before and after the combat systems. Use them for game AI and hazards, so those freeze during hit-stop too.

- `world`: the `World<CombatEntity, CombatEvent>`. Games read `world.drainEvents()` for VFX and audio.
- `hero`: the `Hero` entity. `tuning` holds `COMBAT_TUNING` merged with the overrides. `combo` is the active moveset; swap it to change Mainspring.
- `assist`: `{ deflectWindowBonus, aimCone }`. The game sets these from settings or the device, for example +2 ticks and a cone of -1 on touch.
- `attacks`: the table used to resolve `FoeAttackDef.next` chains. `bounds(x, z, r)` keeps bodies in the arena; it defaults to a circle of `tuning.arena.radius`.
- `step(input)`: one tick, run as time, then hero, then foes.
- `spawnFoe(FoeSpec)` returns a `Foe`. FoeSpec fields: `x`, `z`, `hp`, `maxPosture`, `radius`, `type?`, `facing?`, `mass?`, `flinchEvery?`, `superArmor?`, `phases?`, `windupMult?`, `baseTimeScale?`, `dmgMult?`.
- Queries: `foes()`, `foeById(id)`, `nearestFoe(range, filter?)`, `deflectWindow()`, `timeActive`.
- Foe control, for game AI:
  - `startFoeAttack(foe, def)` runs windup, then active (melee arc check, lunge), then recover, then a chain to `next`. The foe tracks the hero for the first 70% of the windup, then commits.
  - `foeGuard(foe, sec)`. While a foe guards, a light hit from the front only deals half posture.
  - Set `foe.wantVx` and `foe.wantVz` each tick; the kernel damps velocity toward them while the foe is idle or guarding.
- Hooks you can call:
  - `resolveIncoming(IncomingHit)` returns `'deflect' | 'block' | 'dodge' | 'hit'`. Use it for hazards and projectiles too.
  - `addPosture(foe, p)`, `damageFoe(foe, dmg, posture, heavy)`, `killFoe(foe, deathblow)`, `addTimeMeter(v)`, `softLock(range)`.
- `hash(extra?)`: replay hash including combat state.

### Verbs (semantic actions)

- **Strike.**
  - A tap runs the combo: `combo.hits`, with buffered presses chaining after `chainFrom`.
  - Holding strike after a swing ends charges for `combo.chargeTicks`; releasing then fires `combo.heavy`.
  - Strike during a dash fires `combo.dashStrike`.
  - A strike near a **Broken** foe (within `deathblow.range`) becomes a **Deathblow**. It lands at `deathblow.landTicks` and kills, or spends a phase.
- **Guard.**
  - A press opens the perfect-deflect window `deflectWindow()` (10 ticks by default, plus the assist bonus).
  - A hit inside the window is a **deflect**: no damage, a posture refund, time meter, hit-stop, and the attacker takes posture times 1.4 and recoils.
  - Holding guard after the window has closed **blocks**: 12% chip damage plus posture. A full posture bar means **Guard Broken** for 60 ticks.
  - A whiffed press shrinks the next window by 4 ticks, at most twice. The penalty clears after 40 ticks without a press, or on a landed deflect.
  - Unblockable attacks ignore guard.
- **Dash.** Gives 9 i-frame ticks of 12 and a 25-tick cooldown, and cancels swing, charge and hurt recovery. It's buffered.
- **Time.**
  - It needs a full meter. The meter fills from deflects (24), hits (4, or 6 heavy) and deathblows (15), and doesn't fill while active.
  - Active for 240 unscaled ticks, which pause during hit-stop. Foes run at `timeScale` 0.3 times their `baseTimeScale`. The hero always stays at 1.

### Posture
- Foe posture fills from hits and deflects. It recovers at 12% of max per second, starting 1.4 s after the last posture hit.
- A full bar means **Broken** for 2.4 s (scaled time). After that, the bar resets to 50%.
- Hero posture fills from blocks and recovers at 22/s, or 6/s while guarding.

### Types
`Hero`, `Foe`, `HeroState`, `FoeState`, `StrikeDef`, `ComboDef`, `FoeAttackDef` (seconds, scaled; includes `telegraph` and `width` for slice 5), `TimePower`, `CombatEvent`, `CombatTuning`, `COMBAT_TUNING`, `DEFAULT_COMBO`, `IncomingHit`, `HitResult`, `CombatAssist`, `FoeSpec`, plus the helpers `inArc` and `damp`.

### Events (`CombatEvent`)
`swing`, `charged`, `hit`, `foeGuarded`, `deflect`, `block`, `guardBroken`, `dodge`, `heroHurt`, `heroDeath`, `guardPress`, `dash`, `break`, `deathblowStart`, `deathblow`, `phase`, `kill`, `foeWindup`, `foeStrike`, `timeStart`, `timeEnd`.

### Telegraphs, tokens, aim and projectiles (slice 5)

- **`telegraphs(): Telegraph[]`** returns one entry per foe in windup: `{ foe, attack, shape, x, z, facing, range, arc, width, progress, unblockable }`.
  - `shape` comes from `FoeAttackDef.telegraph`. The default is `'circle'` when `arc` is -1 and `'sector'` otherwise; `'line'` uses `width`, which defaults to 0.6.
  - `progress` fills from 0 to 1 over the windup.
  - When `unblockable` is true, draw the telegraph red.
- **Attack tokens** (`tuning.ai.attackTokens`, default 2): `tryFoeAttack(foe, def)` starts an attack only while a token is free and returns whether it started.
  - A foe holds its token from windup through recover, including chained `next` attacks.
  - A Break, stun, phase change or death releases the token. `tokensInUse()` reports the count.
  - `startFoeAttack` always starts the attack and takes a token; it's meant for scripted bosses and tests.
- **Auto-aim:** strikes soft-lock onto the nearest foe within `tuning.aim.range` inside `assist.aimCone`. A cone of -1 is full-circle, which is right for touch. `aimTarget()` returns that foe for the render highlight.
- **Projectiles:** a `Projectile` entity (`kind: 'projectile'`) with `faction`, `vx`, `vz`, `dmg`, `posture`, `life` (scaled seconds), `source`, `passedHero` and `reflected`.
  - A `FoeAttackDef` with `shots` fires at the start of its active phase. `spread` fans the shots; a spread of 2π gives an even ring. `projectileSpeed` defaults to `tuning.projectile.speed` (12).
  - Use `spawnProjectile(ProjectileSpec)` for hazards and items, and `projectiles()` to list them.
  - When a foe bolt reaches the hero, it goes through `resolveIncoming` with `projectile: true`:
    - A **deflect reflects** it. It turns hero-faction, aims back at its shooter (or the aim target), speeds up ×1.5, and deals `reflectPosture` (50) on impact.
    - A **block** destroys it, unless `flags.blockReflects` is on (Mirror Buckler), in which case it reflects.
    - A **dodge** lets it pass through. A **hit** destroys it.
  - A strike in its active window cuts foe bolts inside its arc.
  - Time power slows foe projectiles (their `timeScale`); reflected ones run at 1.
- **New events:** `foeFire`, `reflect`, `projectileCut`, `projectileHit`.
- **Tuning:** `ai.attackTokens`, and `projectile.{radius, speed, life, muzzle, reflectSpeedMult, reflectPosture, reflectDmgMult}`.

## Render bridge (`@arena/core/render`)

- **Interpolation:** `interpolate(e, alpha)` returns `{ x, z, facing }`, and `syncObject(obj, e, alpha)` writes the result into an `Object3D`, with facing going to `rotation.y`. Use `alpha` from `FixedLoop.advance` or `runRafLoop`.
- **Dispose:**
  - `disposeObject(root)` frees every geometry, material and material texture under `root` and detaches it.
  - `DisposeTracker` covers a whole level: `track(resource)`, `trackObject(tree)`, `disposeObjectNow(tree)`, `disposeAll()`, and `size`. Every geometry, material and texture a level creates should go through one, so a reload frees everything.
- **Toon look:**
  - `toonRamp(steps)` builds an N-band `DataTexture` with nearest filtering.
  - `toonMaterial({ ramp, color?, vertexColors?, emissive? })`.
  - `outlineMaterial(color?, width?)` is an inverted-hull ink outline (back faces pushed out along normals).
  - `addOutlines(root, mat)` adds an outline twin to each mesh, costing one extra draw per mesh.
- **Rigs:**
  - `bakeRig(src, key, { body, glow, tint?, outline?, skip?, glowNames?, shadows? })` returns a `BakedRig` with `{ root, j, rest, restPos, body, glow, outline }`. Each joint's direct meshes merge into one vertex-coloured body mesh, plus one glow mesh for the `M_Glow` and `M_Ember` materials. The bake is cached per source and key and shared across rigs.
  - `rot(rig, joint, x, y, z)` and `nudge(rig, joint, x, y, z)` pose a joint relative to its rest pose.
  - `disposeBake(src)` frees the shared geometry.
  - `loadGLB(url)` caches one load per URL; `forgetGLB(url)` drops it. Use local `public/models` URLs only.
- **FX:**
  - `Particles(parent, cap?, geo?, additive?)` draws up to `cap` particles in one instanced draw. Methods: `burst(BurstOpts)`, `update(dt)`, `clear()`, `dispose()`. `density` scales burst counts for reduced motion or the phone tier, and `alive` reports the live count.
  - `Trail(parent, color, segs?, life?)` is a ribbon: `push(base, tip)`, `update(dt)`, `setColor`, `dispose`.
  - `Shake` provides `add(amount)` and `apply(camera, dt)`. Call `apply` after placing the camera. `intensity` scales it, for example for reduced motion.
- **Telegraphs:** `TelegraphView(parent, { color?, danger?, y?, opacity? })` takes `update(combat.telegraphs())` each frame. It pools ground decals for circle, sector and line shapes, each with a progress fill, and draws unblockables in `danger` red. It costs one draw per active telegraph. Also `active` and `dispose()`.
