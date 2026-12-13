# Arena games progress

Clockwork Duel and Neon Rift share `@arena/core`. Each game has its own section here. Tempo Guard's status stays in `PROGRESS.md`.

## Core

Owned by the Duel session until tag `core-v0.1`. Round 1 (branch `duel/round-1`) = slices 1–6, one PR. Round 2 = slices 7–10, round 3 = slices 11–16. after that either session may open a `core:` PR (check `gh pr list` first).

- [x] 1. Workspace scaffold
- [ ] 2. Core sim kernel: fixed loop, rng, replay hash, math, entity/timeScale/hit-stop world
- [ ] 3. Core platform: semantic input, audio, IndexedDB save + migrate, PWA toast, per-game netlify.toml
- [ ] 4. Verbs, posture, deflect, dash i-frames, time power, hit-stop
- [ ] 5. Telegraphs, attack-token cap, auto-aim, projectiles with reflection
- [ ] 6. Render bridge + CORE_API.md, then tag `core-v0.1`

**Milestone flags for Neon Rift:**
- M0 Foundation committed on `duel/round-1`: not yet (slices 1–3)
- Round 1 merged to `main`: not yet
- `core-v0.1` tagged: not yet

## Clockwork Duel

**Done:** slice 1 scaffold (`games/duel` boots a placeholder clock-face scene, smoke e2e at desktop and phone sizes).

**In-flight:** round 1 on `duel/round-1` (no PR until slices 1–6 are done).

**Next:** slice 2, core sim kernel.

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

**Manual verification:**
- None yet.

## Neon Rift

Owned by the Neon Rift session.

## Core changelog

- 0.0.1 (slice 1): `FIXED_DT`, `TICK_HZ`, `CORE_VERSION`. Entry points `@arena/core` and `@arena/core/sim`.
