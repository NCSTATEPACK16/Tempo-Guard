# Tempo Guard — progress

Plan: milestones M0–M3 from `docs/CHRONO_KNIGHT_PRD_v3.md` §4, split into PR slices. M4 (launch) is the owner's.

## Slices
### M0 — Scaffold
- [x] 1. Vite + TS + three 0.187 pinned, ESLint sim rules, vitest, CLAUDE.md/AGENTS.md, rename to Tempo Guard
- [x] 2. Fixed 1/60 loop (clamp, substeps, interpolation alpha), `rng.ts`, input/audio/save interfaces — AC-LOOP-1/2
- [x] 3. vite-plugin-pwa (prompt + update toast), netlify.toml, Playwright smoke, GitHub Actions CI — AC-BUILD-1, AC-CI-1
### M1 — Feel spike
- [x] 4. Render layer: all prototype models + arena ported to TS, camera follow, hero movement sim, keyboard/mouse input
- [x] 5. Hero sim: move, 3-hit combo, dash + i-frames, hit-stop; keyboard/touch/gamepad
- [x] 6. Imp + projectiles, Perfect Parry, reflect, Chrono Slow — AC-PARRY-1, AC-SLOW-1/2, AC-LOOP-3
### M2 — Vertical slice
- [x] 7. Slime + Wisp Mage, Sky Temple stage 1, hearts, gems, win/lose/retry, HUD
- [x] 8. UI state machine, tutorial room, pause on hidden, Settings, safe-area HUD, rotate screen — AC-VIEW-1/2
- [x] 9. IndexedDB save, migrate + fixtures, CRC32 export/import, Continue — AC-SAVE-1..4, AC-CONTINUE-1
- [x] 10. Audio port, 0.8× during Slow, resume suspended/interrupted, WebGL context loss — AC-AUDIO-1, AC-GL-1
### M3 — MVP content
- [x] 11. Armored Beetle, stages 2–3, Kronos Wyrm-Knight Phase 1
- [x] 12. Gem Shrine (6–8 cards), gem banking — AC-SHRINE-1, AC-GEM-1
- [x] 13. Endless Chrono Mode, Home Screen tip, storage.persist — AC-ENDLESS-1
- [x] 14. Perf pass: instancing, draw-call counter, dispose audit — AC-MEM-1

## In-flight
- **Art/combat direction prototypes** (branch `proto/three-directions`, preview-only PR — do not merge until a direction is chosen). Three throwaway playables under `prototypes/` (outside `src/sim`, no sim invariants apply), built from `reports/Endless arena game design benchmarks.md`:
  - A `prototypes/duel/` Clockwork Duel — toon/ink brass, posture & deflect duelling, endless waves + 22-part workshop, two-phase boss every 5th wave.
  - B `prototypes/rift/` Neon Rift — synthwave bloom horde survival, auto weapons, 6 weapons / 8 passives / 6 evolutions, 10-minute run with two bosses.
  - C `prototypes/ember/` Ember Shrine — painterly dusk ruins, Hades-style room brawler, 3 weapon aspects, Fox/Crane/Tortoise boons + duos, market, mini-boss, Ashen Warden, endless Heat.
  - Models are generated headless by `prototypes/blender/build_models.py` (Blender 5.2 CLI) into `prototypes/assets/*.glb`. Debug hooks: `window.__duel`, `window.__rift`, `window.__ember`; append `?test` to stop auto-pause when hidden.
  - Next: owner plays all three on iPhone/iPad from the Netlify preview, picks a direction; then fold the winning art/combat ideas into `src/` as M4+ slices.

## Next
M3 is complete. Next up (owner-driven): M4 web launch — Netlify production deploy, offline PWA verification on device, itch.io page, launch post. The Manual verification list below is the gate.

## Gotchas
- Draw calls (PRD ≤ 150): characters use blob shadows (one InstancedMesh); only the static arena casts real shadows, and the shadow map renders once (`shadowMap.autoUpdate = false`, re-flagged on context restore). Static arena objects have `matrixAutoUpdate = false`. If you add a moving shadow caster, it will NOT update; use a blob instead.
- `compactModel(root, keep)` merges same-material leaf meshes; pass every animated part in `keep`. Particles are a single InstancedMesh (capacity 512).
- Measured headless (SwiftShader): idle 103 → 48 calls; stress scene (13 enemies + boss) 411 → 148. AC-MEM-1 covers 20 restarts. `__tg.memory()` exposes geometries/textures/calls.
- Endless: `Run(seed, 'endless')` uses one world for the whole run. `run.stage` = waves cleared (the snapshot stores this), `run.endlessWave` = the wave on the field. Seeds use `Rng.derive(runSeed, 10000 + stage)`. Clearing a wave bumps `checkpointSerial`, and the game checkpoints on change. Endless has no Shrine (post-MVP idea: a Shrine every 5 waves).
- Home Screen tip: shown on iOS (or with `?hstip`) when `sessionCount ≥ 2`, not already standalone, and not dismissed.
- Gem Shrine: game state `shrine` replaces the old stage-clear screen. `draftOffer(runSeed, stage, owned)` uses `Rng.derive(runSeed, 1000 + stage)`, so it never shares a stream with stage spawns. Cards bought during a visit stay in the offer (shown as Owned) so the three cards never reshuffle.
- Card effects are read from `world.cards` (a Set) at their hook points in world.ts. Magnitudes are in `TUNING.cards`. `Run.makeWorld` re-applies `draftedCards`, so cards survive stage changes and Continue.
- Armored Beetle (aiState 0 approach → 1 windup → 2 charge → 3 dazed). Front armor (cos > `TUNING.beetle.frontArmorCos` against the hit direction) blocks damage unless it is dazed or Chrono Slow is active. Walls/pillars daze it; a Perfect Parry on a charge stuns it and triggers Slow.
- Kronos Phase 1 (aiState 0 stalk, 1 orb ring, 2 lunge windup, 3 lunging, 4 ground slams, 9 stagger). It staggers every `TUNING.boss.staggerEvery` damage and takes only 15% knockback. Phase 2 is post-MVP.
- e2e debug hook: `__tg.debug.spawn(kind, x, z)`.
- Audio: `ChiptuneAudio` creates the AudioContext on the first pointerdown/keydown and retries `resume()` on every gesture and on `pageshow` (handles `suspended` and iOS `interrupted`). Music uses a lookahead scheduler; Chrono Slow sets music rate to 0.8×.
- WebGL context loss: the renderer calls `preventDefault()`, the game pauses behind a "Restoring graphics…" screen, and returns to the pause menu when the context is restored.
- `prototype/` was removed at the end of M2 (everything was ported); it is still available at tag `prototype-v0`.
- Saves: IndexedDB db `tempo-guard`, store `saves`, key `main`. Written at stage checkpoints (run start, next stage), on run end, on settings change and on `visibilitychange → hidden`. Continue restores the stage-start snapshot (mid-stage state is not saved, per PRD).
- Export code format: `TG1.<base64 JSON>.<crc32 hex>`. `decodeSave` checks format → base64 → CRC → JSON → version → schema.
- `progress.tutorialDone` was added to schema v1 before any release; `migrate` fills missing keys from defaults.
- AC-GEM-1 banking happens on both death and victory.
- e2e debug hook: `__tg.debug.step(n)` fast-forwards the sim because CI software rendering only reaches ~10 sim ticks/s.
- **Owner request (2026-12-11):** any sword swing destroys enemy projectiles inside the swing arc with no damage (`TUNING.combo.cutsProjectiles`). Only the shield's Perfect Parry reflects a shot and triggers Slow.
- `Run` wraps one `World` per stage. Each stage's RNG is `Rng.derive(runSeed, stage)`, so the same seed and stage always give the same spawns. `Run.snapshot()` is the checkpoint payload for saves.
- Pots are `EnemyKind 'pot'` with `prop: true`: no AI, and they don't count toward wave clears.
- **PRD conflict resolved:** §0.1 says Perfect Parry gives +35 gauge, but AC-PARRY-1 says "gauge unchanged". Implemented: a parry that *triggers* Slow leaves the gauge unchanged; a parry during an already-active Slow (which cannot re-trigger) grants +35.
- The shield only blocks or parries projectiles from the front half.
- A reflected projectile does 2× damage.
- Debug URL params: `?seed=N` fixes the RNG seed; `?play` skips the title screen.
- Input buffer: every action press is remembered for `inputBufferTicks` (4) ticks, so presses during recovery or hit-stop are not lost.
- `World.drainEvents()` returns sim events (swing, hit, parry...) for render/audio; drain once per frame.
- `window.__tg` is a read-only debug hook used by Playwright (hero position, tick, draw calls).
- Bundle: main JS ~140 KB gzip (budget 1.5 MB).
- Arena geometry (`ARENA_HALF_SIZE`, `PILLARS`) lives in `src/sim/arena.ts` so collision and rendering share it.
- `fsevents` install script is left unapproved (macOS-only optional dep); harmless.
- Boot Error UI lives inline in `index.html` because it must work when the JS bundle itself fails.
- TypeScript pinned to 6.0.x: typescript-eslint 8.75 does not support TS 7 yet.
- Name check (2026-12-11, web search only): no game or trademark "Tempo Guard" found; nearest is TEMP-GUARD (USPTO 99530644, class 11, not games). "Tempoknight" exists on Nintendo Switch, which is why Tempo Knight was rejected. Owner should still run an official USPTO search before a store page.

## Manual verification (owner)
- [ ] **Perf on the weakest iPad (PRD §3.2):** ≥ 55 fps over 5 minutes, and ≤ 150 draw calls (`__tg.memory().calls` in the Safari Web Inspector console) during Stage 3 and Endless wave 10.
- [ ] **Home Screen tip on iPad Safari:** appears on the 2nd visit, not inside the installed Home Screen app, and stays gone after ✕.
- [ ] **Endless difficulty curve:** wave 10+ should feel hard but fair.
- [ ] **Shrine economy:** a normal Stage 1 clear should afford about one card. Check that the prices (15/25/40) feel right and that each card's effect is noticeable.
- [ ] **Boss fairness:** reach Stage 3 and fight Kronos. Every attack (ring, lunge, slams) should be readable from its wind-up pulse, and the fight should take 1–3 minutes.
- [ ] **iOS audio:** with the Silent switch on, the game is silent by default; turning on Settings → "Sound in silent mode" makes it audible. Lock the phone or take a call mid-run, come back, and tap: sound resumes.
- [ ] **Music during Chrono Slow:** drops in pitch and tempo, then returns to normal.
- [ ] **Gamepad:** pair a controller, check stick/D-pad move, A slash, B dash, LB shield, X bolt, Y chrono, Start pause.
- [ ] **Touch feel (M1 exit):** on the weakest iPad, after 5 min of practice land ≥ 7/10 Perfect Parries on Imp shots (available after slice 6).
- [x] **Netlify:** site `tempo-gaurd` is connected; every PR gets a deploy preview. (Note: the site slug is spelled "gaurd".)
- [ ] **PWA install on iPad:** open the Netlify URL in Safari → Share → Add to Home Screen; launch it, confirm it opens fullscreen with the shield icon and works in Airplane Mode after one online load.
