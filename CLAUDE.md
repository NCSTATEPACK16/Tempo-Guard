# Tempo Guard — agent rules (mirrored to AGENTS.md; keep identical)

Spec: `docs/CHRONO_KNIGHT_PRD_v3.md` (PRD v3). Title is **Tempo Guard** (formerly "Chrono Knight"); hero is **Aegis**.
Status and next step: `PROGRESS.md`. Old prototype for reference only: `prototype/` (deleted after M2).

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
