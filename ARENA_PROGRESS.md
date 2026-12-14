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

**In-flight:** round 1 PR from `duel/round-1` (slices 1–6 done).

**Next:** the round 1 PR, merge, and tag `core-v0.1`. Then round 2 on `duel/round-2`, starting with slice 7: the arena, hero, camera, HUD and touch layout.

- [ ] 7. Arena + hero, camera, HUD, touch layout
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
- Tempo Guard's root e2e suite is load-sensitive on this Mac: it also fails 2 of 7 specs on a clean `main` checkout when other sessions are busy. Treat CI as the judge for it.
- Core never imports `virtual:pwa-register`. Games pass `registerSW` into `setupUpdateToast`.
- `scene.add(x)` returns the scene, not `x`. Chaining `.position` on it moves the whole scene. This hid the telegraph decals once.

**Manual verification:**
- On iPhone, landscape:
  1. Run `npm run build:duel`, then `npm run preview:duel`. It listens on the LAN, port 4174.
  2. Open `http://<mac-ip>:4174`.
  3. Tap once and expect the touch overlay. The four buttons should be reachable with the right thumb and clear the home indicator.
  4. Drag the stick and expect the pink marker to move.
  5. Tap Strike or Guard and expect a sound. With the ringer off, there's no sound until "sound in silent mode" ships in slice 10.

## Neon Rift

Owned by the Neon Rift session. Round 1 (branch `rift/round-1`) = R1–R3, one PR, opened after Duel's round-1 PR merges. Round 2 = R4–R8 (needs `core-v0.1`), round 3 = R9–R13 to the Beta gate.

**Done (on `rift/round-1`, not yet on `main`):**
- R1, scaffold: `games/rift` (`@arena/rift`), root scripts `dev:rift`, `build:rift`, `preview:rift`, `e2e:rift`, `perf:rift`. Playwright smoke at desktop 1280×720 and phone 844×390 with zero console/page errors. CI needed no edit: the existing `arena` and `arena-e2e` jobs already run every workspace through `-ws`.
- R2, environment: `src/render/environment.ts` draws the grid floor shader, horizon sun and glow band, and wireframe monoliths. Sector looks live in `src/data/sectors.ts`: Cyan Drift (grid slides), Magenta Static (glitch bands), Gold Collapse (the floor falls away past the arena). Sector changes cross-fade uniforms with a wipe front and allocate nothing; an e2e cycles sectors 24 times and checks GPU geometries, textures and programs stay flat. Bloom tiers are in `src/data/tiers.ts` and `src/render/post.ts`: phone bloom is half resolution (e2e-checked). Ambient pulse rings are dim; reduced motion turns off pulses, glitch bands and the wipe. Dev scene: `?dev&view=env` (keys 1/2/3, V camera, O Overdrive, M motion, P pulse).
- R3, swarm rendering: `src/render/swarm.ts` keeps one InstancedMesh pool per foe type (9 types) with a single "neon glass" fresnel shader; desktop and tablet add a wireframe overlay sharing the same buffers. It interpolates from `src/sim/stubSwarm.ts`, a pure seeded stub sim on `@arena/core`'s `World` (600-tick replay hashes identically at 60 and 120 Hz). `src/render/perf.ts` is the perf counter. Phone tier with 400 foes: 9 swarm draws, 45 total, 0.5–1 ms CPU per frame, 60.0 fps with 0 slow frames on the Mac GPU (`npm run perf:rift`).

**In-flight:** nothing. Round 1 waits for Duel's round-1 PR to merge, then rebase and open the PR.

**Next:** R4, hero on the core verbs (needs `core-v0.1`).

**Gotchas:**
- Sector colours are authored as sRGB hex and stored linear (`hex()` in `sectors.ts`); the shaders work in linear and `OutputPass` encodes.
- `EffectComposer.setSize` resizes every pass to full size, so `PostFx.setSize` resizes the bloom pass again at `tier.bloomScale`. The prototype set `bloom.resolution`, which the composer overwrote, so its phone bloom was never half-res.
- `renderer.info.autoReset` is off and reset once per frame; otherwise the composer's passes reset the draw-call count mid-frame.
- Monoliths are unculled so every buffer uploads on frame one; culled meshes upload lazily and look like a leak in the memory test.
- Headless CI renders with SwiftShader (~40 fps at 400 foes, GPU-bound, CPU < 1 ms). The swarm perf test always checks pools and draw budgets; the 60 fps assertion runs only with `RIFT_PERF_STRICT=1`. `perf:rift` sets that and `RIFT_GPU=1` (ANGLE/Metal on macOS).
- Ports: Rift dev 5175, preview 4175.

**Manual verification:**
- On iPhone: `npm run build:rift && npm run preview:rift`, open `http://<mac-ip>:4175/?dev&view=swarm`, expect the overlay to hold about 60 fps with 400 foes and the phone tier (`data-tier="phone"` on `<body>`).
- On iPad: open `?dev&view=env`, tap through the three sectors and Camera; expect smooth cross-fades, a visible horizon sun in vista mode, and no flashing with iOS Reduce Motion on.

## Core changelog

- 0.0.1 (slice 1): `FIXED_DT`, `TICK_HZ`, `CORE_VERSION`. Entry points `@arena/core` and `@arena/core/sim`.
- slice 2: sim kernel (`tuning`, `FixedLoop`, `Rng`, `Hasher`, math, input, `World`, `runReplay`). See CORE_API.md.
- slice 3: `@arena/core/platform` (input, audio, save, PWA toast, `runRafLoop`). See CORE_API.md.
- slice 4: `Combat` kernel, `COMBAT_TUNING`, `DEFAULT_COMBO`, combat types and events. `World.spawn` is now generic (`spawn<S extends E>`). See CORE_API.md.
- slice 6 (**v0.1.0**): `@arena/core/render`. `CORE_VERSION` is `'0.1.0'`. The API is frozen at tag `core-v0.1`.
- slice 5: `Projectile` entity, `telegraphs()`, `tryFoeAttack` and `tokensInUse()`, `aimTarget()`, `spawnProjectile`, `flags.blockReflects`, and the `foeFire`, `reflect`, `projectileCut` and `projectileHit` events.
