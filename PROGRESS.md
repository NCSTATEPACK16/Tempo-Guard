# Tempo Guard — progress

Plan: milestones M0–M3 from `docs/CHRONO_KNIGHT_PRD_v3.md` §4, split into PR slices. M4 (launch) is the owner's.

## Slices
### M0 — Scaffold
- [x] 1. Vite + TS + three 0.187 pinned, ESLint sim rules, vitest, CLAUDE.md/AGENTS.md, rename to Tempo Guard
- [x] 2. Fixed 1/60 loop (clamp, substeps, interpolation alpha), `rng.ts`, input/audio/save interfaces — AC-LOOP-1/2
- [ ] 3. vite-plugin-pwa (prompt + update toast), netlify.toml, Playwright smoke, GitHub Actions CI — AC-BUILD-1, AC-CI-1
### M1 — Feel spike
- [ ] 4. Render layer: hero/imp models + arena ported from prototype, camera follow
- [ ] 5. Hero sim: move, 3-hit combo, dash + i-frames, hit-stop; keyboard/touch/gamepad
- [ ] 6. Imp + projectiles, Perfect Parry, reflect, Chrono Slow — AC-PARRY-1, AC-SLOW-1/2, AC-LOOP-3
### M2 — Vertical slice
- [ ] 7. Slime + Wisp Mage, Sky Temple stage 1, hearts, gems, win/lose/retry, HUD
- [ ] 8. UI state machine, tutorial room, pause on hidden, Settings, safe-area HUD, rotate screen — AC-VIEW-1/2
- [ ] 9. IndexedDB save, migrate + fixtures, CRC32 export/import, Continue — AC-SAVE-1..4, AC-CONTINUE-1
- [ ] 10. Audio port, 0.8× during Slow, resume suspended/interrupted, WebGL context loss — AC-AUDIO-1, AC-GL-1
### M3 — MVP content
- [ ] 11. Armored Beetle, stages 2–3, Kronos Wyrm-Knight Phase 1
- [ ] 12. Gem Shrine (6–8 cards), gem banking — AC-SHRINE-1, AC-GEM-1
- [ ] 13. Endless Chrono Mode, Home Screen tip, storage.persist — AC-ENDLESS-1
- [ ] 14. Perf pass: instancing, draw-call counter, dispose audit — AC-MEM-1

## In-flight
(none)

## Next
Slice 3.

## Gotchas
- TypeScript pinned to 6.0.x: typescript-eslint 8.75 does not support TS 7 yet.
- Name check (2026-12-11, web search only): no game or trademark "Tempo Guard" found; nearest is TEMP-GUARD (USPTO 99530644, class 11, not games). "Tempoknight" exists on Nintendo Switch, which is why Tempo Knight was rejected. Owner should still run an official USPTO search before a store page.

## Manual verification (owner)
(none yet)
