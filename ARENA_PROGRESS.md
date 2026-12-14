# Arena games progress

Clockwork Duel and Neon Rift share `@arena/core`. Each game has its own section here. Tempo Guard's status stays in `PROGRESS.md`.

## Core

Owned by the Duel session until tag `core-v0.1`. Round 1 (branch `duel/round-1`) = slices 1–6, one PR. Round 2 = slices 7–10, round 3 = slices 11–16. after that either session may open a `core:` PR (check `gh pr list` first).

- [x] 1. Workspace scaffold
- [x] 2. Core sim kernel: fixed loop, rng, replay hash, math, entity/timeScale/hit-stop world
- [x] 3. Core platform: semantic input, audio, IndexedDB save + migrate, PWA toast, per-game netlify.toml
- [x] 4. Verbs, posture, deflect, dash i-frames, time power, hit-stop
- [x] 5. Telegraphs, attack-token cap, auto-aim, projectiles with reflection
- [x] 6. Render bridge + CORE_API.md, then tag `core-v0.1`

**Milestone flags for Neon Rift:**
- **M0 Foundation committed on duel/round-1 at 994926b** (slices 1–3: workspaces, `@arena/core/sim` kernel, `@arena/core/platform`). Neon Rift can branch from this commit.
- Round 1 merged to `main`: not yet
- `core-v0.1` tagged: not yet

## Clockwork Duel

**Done:**
- Slice 1, scaffold: `games/duel` boots a placeholder clock-face scene, with smoke e2e at desktop and phone sizes.
- Slice 2, core sim kernel: `FixedLoop`, `Rng`, `Hasher`, math, semantic input, `World` (entities, timeScale, hit-stop, unscaled countdowns, input buffer, events), and `runReplay`. A 600-tick replay hashes identically at 30, 60, 120 and 144 Hz.
- Slice 3, core platform: `InputManager` (keyboard and mouse, gamepad, touch stick plus four buttons in the safe area, left-handed mirror), `SynthAudio` with iOS unlock and resume plus an SFX palette, an IndexedDB save with `createMigrator` and an export codec, the PWA update toast, and `runRafLoop`. Duel has PWA (`registerType: 'prompt'`), generated icons, and a committed but unconnected `games/duel/netlify.toml`.
- Slice 4, combat kernel: the `Combat` class in `@arena/core`.
  - Strike: 3-hit combo, hold for a heavy, dash-strike.
  - Guard: deflect window with a spam penalty, block, guard break.
  - Dash: i-frames, cancels recovery, cooldown.
  - Time power: meter, per-entity foe `timeScale`, hero unaffected.
  - Posture on both sides, Break into Deathblow, multi-phase foes, foe attack lifecycle, hit-stop.
  - Numbers are ported from the Duel prototype. 22 acceptance tests, including a 600-tick duel replay at 60 and 120 Hz.
- Slice 5:
  - Telegraph data with circle, sector and line shapes, a progress fill and an unblockable flag.
  - An attack-token cap: 2 foes at once by default, with chains keeping their token.
  - Soft-lock auto-aim with an assist cone and `aimTarget()`.
  - Projectiles: fired by `shots` attacks, reflected on deflect (Mirror Buckler flag for blocks), cut by strikes, dodged by i-frames, and slowed by time power. 18 tests, including a 600-tick bolt duel replay.
- Slice 6, render bridge (`@arena/core/render`): interpolation, a dispose tracker, toon ramp and material, inverted-hull outlines, Blender rig baking and a GLB loader, instanced particles, trails, camera shake, and pooled telegraph decals with a progress-fill shader. 12 tests. The Duel placeholder now runs on the `Combat` kernel and these helpers. Its e2e forces both telegraph kinds so their shaders compile.
- Round 1 merged as #16 (c1d6fde). Tag `core-v0.1` is on that commit.
- Slice 7, Duel arena and hero:
  - **Sim** (`games/duel/src/sim`, pure):
    - `DuelSim` wraps `Combat` with Duel tuning (arena radius 11) and the foe content tables. Attacks are ported from the prototype with telegraph shapes; foes are Cogling, Duelist, Gunner and Halberdier.
    - Foe AI: approach and keep distance, strafe, guard reactions, cooldowns, attack tokens. It runs through `beforeTick`, so it freezes in hit-stop.
    - Foes spawn at the 12 numeral gates.
    - `ClockHands` hazard: the minute hand warns with a red line, then sweeps a full turn. It's unblockable (dash through it) and time power slows it.
  - **Render:**
    - The clock face is a canvas texture with stroked Roman numerals, so no font is needed. Around it: brass rim, hour hand on the current Hour, minute hand that glows red mid-sweep, lit numeral gates while a foe rises, background cogs, pendulum and dust.
    - Hero and automaton rigs are baked from the prototype GLBs (`public/models`) and keep the prototype's poses, trails, hit flashes and spawn rise.
    - Instanced bolts, a Broken marker, and a follow camera that leans toward nearby foes and zooms on deathblows.
  - **HUD:** HP, posture and time bars; HOUR label; cogs; foe overhead bars; vignettes for time power and low HP; banners. Touch uses the prototype layout (Strike 92 px, Guard 78, Dash 66, Time 58) and clears the HUD.
  - **Training Hour:** waves of coglings, then a duelist and a gunner, until slice 8's director replaces it.
  - **`?test`:** the sim advances only through `__duel.step(sec, script?)`, and the tab never auto-pauses.
  - **Bot results** (seed 3, Playwright desktop): an idle hero dies after 40 s, taking 13 hits. The scripted fighter (walk in, strike every 12 ticks, guard every 30) lasted 70 s with 21 kills, 2 deathblows and 1 deflect. No console errors.

**In-flight:** round 2 on `duel/round-2`: slices 7–10, one PR when the round is done.

**Next:** slice 8: the wave director, Hours 1–4, the Pendulum Warden (2 phases), and win, lose and retry.

- [x] 7. Arena + hero, camera, HUD, touch layout
- [ ] 8. Wave director, Hours 1–4, Pendulum Warden
- [ ] 9. Workshop shop (18 items), Save/Continue
- [ ] 10. Story shell, settings, pause
- [ ] 11. Hours 5–12, Twin Hands, The Clockmaker, remaining foes, elite affixes
- [ ] 12. Workshop 36+ items, 3 Mainsprings, synergies, meta-unlocks
- [ ] 13. Overtime (endless)
- [ ] 14. Art and audio pass
- [ ] 15. Performance pass
- [ ] 16. First-time experience, assists

**Gotchas:**
- ESLint 10 looks config up per file. The root `eslint.config.js` ignores `packages/`, `games/` and `tools/`. Each workspace has its own `eslint.config.js` that calls `arenaConfig()` from `eslint.arena.js`.
- `@arena/core` exports point at TS source. Vite, vitest and tsc (`moduleResolution: Bundler`) consume it directly with no build step.
- Ports: Duel dev 5174, preview 4174.
- HUD headings use the Georgia/serif system font and the body uses system-ui; nothing is downloaded. A bundled font file is still to do (slice 14).
- `tools/blender/build_models_proto.py` is the prototype's Blender script as copied, including Ember models. Slice 14 trims it and adds props.
- Tempo Guard's root e2e suite is load-sensitive on this Mac: it also fails 2 of 7 specs on a clean `main` checkout when other sessions are busy. Treat CI as the judge for it.
- Core never imports `virtual:pwa-register`. Games pass `registerSW` into `setupUpdateToast`.
- `scene.add(x)` returns the scene, not `x`. Chaining `.position` on it moves the whole scene. This hid the telegraph decals once.

**Manual verification:**
- On iPhone, landscape, slice 7: start a run.
  1. Check that the HUD (top-left bars, HOUR I in the middle) doesn't collide with the Dynamic Island or the pause button.
  2. Deflect a Cogling jab by tapping Guard as the orange sector fills. Expect sparks and no damage.
  3. Run `__duel.cueHand()` from Safari's Web Inspector, or wait for slice 8's later Hours, and dash through the red minute hand.
- On iPhone, landscape:
  1. Run `npm run build:duel`, then `npm run preview:duel`. It listens on the LAN, port 4174.
  2. Open `http://<mac-ip>:4174`.
  3. Tap once and expect the touch overlay. The four buttons should be reachable with the right thumb and clear the home indicator.
  4. Drag the stick and expect the pink marker to move.
  5. Tap Strike or Guard and expect a sound. With the ringer off, there's no sound until "sound in silent mode" ships in slice 10.

## Neon Rift

Owned by the Neon Rift session.

## Core changelog

- 0.0.1 (slice 1): `FIXED_DT`, `TICK_HZ`, `CORE_VERSION`. Entry points `@arena/core` and `@arena/core/sim`.
- slice 2: sim kernel (`tuning`, `FixedLoop`, `Rng`, `Hasher`, math, input, `World`, `runReplay`). See CORE_API.md.
- slice 3: `@arena/core/platform` (input, audio, save, PWA toast, `runRafLoop`). See CORE_API.md.
- slice 4: `Combat` kernel, `COMBAT_TUNING`, `DEFAULT_COMBO`, combat types and events. `World.spawn` is now generic (`spawn<S extends E>`). See CORE_API.md.
- 0.1.1 (slice 7, additive): `CombatOptions.beforeTick` and `afterTick` (game AI and hazards inside the unfrozen tick), and `TouchButton.size` and `TouchButton.at` (custom touch layout).
- slice 6 (**v0.1.0**): `@arena/core/render`. `CORE_VERSION` is `'0.1.0'`. The API is frozen at tag `core-v0.1`.
- slice 5: `Projectile` entity, `telegraphs()`, `tryFoeAttack` and `tokensInUse()`, `aimTarget()`, `spawnProjectile`, `flags.blockReflects`, and the `foeFire`, `reflect`, `projectileCut` and `projectileHit` events.
