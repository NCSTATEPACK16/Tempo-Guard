# Tempo Guard — agent rules (mirrored to AGENTS.md; keep identical)

Spec: `docs/CHRONO_KNIGHT_PRD_v3.md` (PRD v3). Title is **Tempo Guard** (formerly "Chrono Knight"); hero is **Aegis**.
Status and next step: `PROGRESS.md`. Original prototype: git tag `prototype-v0`.

## Commands
- `npm run dev` · `npm run build` · `npm run preview`
- `npm run lint` · `npm run typecheck` · `npm test` (vitest unit ACs) · `npm run e2e` (Playwright)
- A slice is done only when lint, test, build and e2e all pass locally and in CI.

## Architecture invariants
- `src/sim/` is pure TypeScript: no DOM, no three.js, no `Math.random()` (ESLint enforces). Randomness goes through `src/sim/rng.ts`.
- `FIXED_DT = 1/60` never changes. Time dilation is per-entity `timeScale`; Chrono Slow, hit-stop and dash i-frames count **unscaled** ticks. Hit-stop (`freezeTicks`) freezes everything including Slow's countdown.
- All tunables live in `src/sim/tuning.ts`; never hard-code a number from PRD §0.1 elsewhere.
- `src/sim/` reads semantic actions only (`move`, `attack`, `dash`, `parry`, `bolt`, `chrono`, `pause`), never raw devices.
- Rendering reads sim state and interpolates by `alpha = accumulator / FIXED_DT`. Dispose every geometry/material/texture you remove.
- All assets are procedural and bundled locally. No CDN URLs.
- Input, audio and save sit behind the small interfaces in `src/input/`, `src/audio/`, `src/save/`.

## Workflow
- One PR per slice, branch `m<N>/<slug>`. Squash-merge once CI is green. Never push to `main` directly.
- Write the unit test for a sim AC before the code.
- Update `PROGRESS.md` (Done / In-flight / Next / Gotchas / Manual verification) in every PR.
- Handoff between agents happens only at a merged-PR boundary. If you must stop mid-slice: commit WIP to the branch and fill in "In-flight" in PROGRESS.md with the file list and next step.
- Style disputes are settled by this file; correctness by CI.

## Arena games (Clockwork Duel, Neon Rift)
Two more games live in this repo as npm workspaces, alongside Tempo Guard. Tempo Guard stays at the root, and root `npm run dev/build/test/e2e` still mean Tempo Guard.
- `packages/core/` (`@arena/core`): shared sim kernel plus thin three.js/DOM helpers. Its API is documented in `packages/core/CORE_API.md`.
- `games/duel/`: Clockwork Duel. `games/rift/`: Neon Rift. Each folder is owned by its own session, so never edit the other game's folder.
- `tools/blender/`: headless Blender scripts that emit GLBs into `games/<game>/public/models/`.
- Commands: `npm run dev:duel`, `build:duel`, `preview:duel`, `e2e:duel` (Rift adds its own `*:rift` scripts). Across all workspaces: `lint:games`, `typecheck:games`, `test:games`, `build:games`, `e2e:games`.
- Ports: Tempo Guard 5173/4173, Duel 5174/4174, Rift 5175/4175 (dev/preview).
- Workflow: one branch per round, `duel/round-<N>` or `rift/round-<N>`, cut from `main`. Core work rides on the same branch. Each slice ends with lint, typecheck, test, build and e2e run locally, then a commit and a push as backup. Open one PR per round once its milestones are done, then squash-merge when CI is green. Duel rounds: 1 = M0+M1 (then tag `core-v0.1`), 2 = M2, 3 = M3 to the Beta gate.
- After tag `core-v0.1`, a breaking core change needs its own PR titled `core:` that updates both games.
- Status lives in `ARENA_PROGRESS.md` (sections Core / Clockwork Duel / Neon Rift / Core changelog), not in `PROGRESS.md`.
- The invariants above apply to `packages/core/src/sim/` and `games/*/src/sim/`:
  - They are pure TypeScript with seeded rng only, and they read the semantic actions `move`, `strike`, `guard`, `dash`, `time`, `pause`.
  - `FIXED_DT = 1/60`, with per-entity `timeScale`. Time power, hit-stop and dash i-frames count unscaled ticks, and hit-stop freezes everything.
  - Tunables live in `tuning.ts`: core defaults plus per-game overrides. Content lives in data tables.
  - A 600-tick replay must hash identically at 60 Hz and 120 Hz render rates.
