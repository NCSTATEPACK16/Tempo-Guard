# Session prompt 1 of 2 — Clockwork Duel (and the shared core)

Paste everything below the line into a fresh Claude Code session opened in an **empty folder** (suggested: `~/Documents/Gemini/arena-twins`). Run it as `/loop <this prompt>` if you want it to self-pace slice by slice. Start this session **before** the Neon Rift session (prompt 2): this one builds the shared core that Rift depends on.

---

## Your job

Build **Clockwork Duel** to a beta-ready three.js web game. Along the way, build the **shared core** that a second game, **Neon Rift**, will also use. Both games have the same mechanics but different art, visuals and stories. A second session builds Neon Rift in parallel in the same repo. Your work is the foundation it builds on, so the core's API must stay stable and documented.

For now the game runs locally (Vite dev server and `vite preview`, plus LAN testing on my iPhone and iPad). It goes to **Netlify** only once it passes the Beta gate at the end of this prompt. Do not create or connect a Netlify site before then.

Work **sequentially**: one slice at a time, in the order below. Finish each slice (tests green, PR merged) before starting the next. At the start of every slice, re-read `PROGRESS.md` and this prompt's slice list.

## Source material (read before writing code)

All of these are in `/Users/johnbradner/Documents/Gemini/chrono_knight`. Treat that folder as **read-only reference**: copy code out of it, never edit it.

| What | Path | Use it for |
|---|---|---|
| Duel prototype (the look and feel I approved) | `prototypes/duel/{main,data,arena}.ts` on branch `proto/three-directions` | Combat design, attack data, workshop items, arena, toon look. Port it; don't start over. |
| Shared prototype helpers | `prototypes/shared/{engine,input,audio,fx,rig,ui}.ts`, `proto.css` | Touch input, synth, particles, trails, toon ramp, outline, rig baking |
| Blender model script | `prototypes/blender/build_models.py`, `prototypes/assets/duel_*.glb` | Headless Blender model pipeline (Blender 5.2 CLI, `--background`) |
| Production architecture | `src/engine/fixedLoop.ts`, `src/sim/{rng,hash,math,tuning,world}.ts`, `src/input/*`, `src/save/*`, `src/audio/*`, `src/ui/updateToast.ts`, `src/render/dispose.ts` | Fixed-step loop, seeded RNG, replay hash, semantic input, IndexedDB save with migrate + CRC32, PWA update toast, dispose tracking. Copy these patterns and their tests. |
| Tooling | `vite.config.ts`, `eslint.config.js`, `playwright.config.ts`, `.github/workflows/ci.yml`, `netlify.toml` | Starting configs |
| Genre research | `reports/Endless arena game design benchmarks.md` | Wave escalation, shop size (≥30 items), parry cost/reward, touch-control limits, boss rotation. Follow its P0/P1 recommendations. |
| Agent rules to inherit | `CLAUDE.md` | Same invariants (listed below) |

To see the prototype run, use `git -C <chrono_knight> show proto/three-directions:<path>`, or check out that branch in a separate worktree.

## Repo and layout

1. Ask me once to confirm the GitHub repo name (default `NCSTATEPACK16/arena-twins`, private). Then create it with `gh`, `git init`, and push an initial commit on `main`. All later work goes through branches and PRs.
2. Use npm workspaces:

```
packages/core/        @arena/core: pure TS sim kernel + thin three.js/DOM helpers (see contract)
  src/sim/            no DOM, no three, no Math.random (ESLint-enforced)
  src/render/         shared three.js helpers (toon ramp, outline, particles, dispose tracker, interpolation)
  src/platform/       input (touch/keyboard/gamepad → semantic actions), audio, save, PWA toast, UI shell
  CORE_API.md         the contract the Rift session codes against; keep it current
games/duel/           Clockwork Duel app: Vite entry, content tables, art, story, game-specific sim rules
games/rift/           owned by the Rift session; never edit it
tools/blender/        headless Blender scripts that emit GLBs into games/<game>/public/models
CLAUDE.md = AGENTS.md, PROGRESS.md, .github/workflows/ci.yml
```

3. `npm run dev:duel`, `npm run build:duel`, `npm run preview:duel`, plus root `lint`, `typecheck`, `test` (vitest across workspaces) and `e2e` (Playwright with `--enable-unsafe-swiftshader`, desktop 1280×720 and phone 844×390).
4. CI runs lint, typecheck, test, both builds and e2e. A PR merges only when CI is green.

## Invariants (put these in CLAUDE.md)

- Sim code is pure TypeScript: no DOM, no three.js, no `Math.random()`. All randomness goes through a seeded `rng`.
- `FIXED_DT = 1/60` never changes. Time dilation is a per-entity `timeScale`. Time-power duration, hit-stop and dash i-frames count unscaled ticks. Hit-stop freezes everything.
- Render reads sim state and interpolates with `alpha = accumulator / FIXED_DT`. Dispose every geometry, material and texture you remove.
- Every tunable lives in a `tuning.ts` (core defaults plus per-game overrides). Content lives in data tables, not in logic.
- Sim reads semantic actions only: `move`, `strike`, `guard`, `dash`, `time`, `pause`.
- All assets are procedural or generated locally (Blender headless, code-generated audio). No CDN URLs. Fonts are bundled.
- Write the unit test for a sim acceptance check before the code. A replay of 600 ticks must hash identically at 60 Hz and 120 Hz render rates.

## Shared mechanics contract (what "same mechanics" means)

Put this in `packages/core`. Each game feeds it different content and tuning.

1. **Verbs (four buttons + stick):**
   - **Strike:** tap for a 3-hit combo, hold for a heavy attack.
   - **Guard:** hold to block (costs posture). Tap within the perfect window to **deflect**: a reflect or counter, plus posture damage to the attacker.
   - **Dash:** i-frames, cancels recovery, short cooldown.
   - **Time power:** a meter filled by deflects and kills. When used, foes slow down through per-entity `timeScale`.
2. **Posture:** both hero and foes have it. A foe at full posture is **Broken** and can be hit with a **Deathblow**. Spamming Guard is penalised. A missed parry has a cost; a landed one has a bigger reward (per the research report).
3. **Combat feel:** hit-stop, knockback, telegraphs (circle, sector and line shapes with a fill that shows progress), an attack-token cap so only N foes swing at once, and auto-aim/soft lock for touch.
4. **Wave director:** budget-based spawns per wave, elite modifiers, swarm events, a boss every N waves with two or more phases, then **Endless** scaling after the campaign.
5. **Build economy:** both of these use the same `Offer`/`Rarity`/`Tag` types:
   - A currency (Duel: cogs; Rift: shards) spent in a **shop between waves**: 4 offers, lock, escalating reroll, rarity tiers, tag synergies, trade-off items.
   - An optional **in-run draft** (level-up picks).
6. **Run and meta:**
   - Seeded runs.
   - Save and Continue at wave boundaries.
   - Light meta-unlocks that widen the item pool, not raw stat power-creep.
   - Best-run records.
7. **Shell:** title, pause, settings (volume, haptics where supported, reduced motion, left-handed layout, aim assist), the update toast, and a rotate-device screen.

Document every public type and function in `CORE_API.md`. When `core-v0.1` is tagged, treat the API as frozen. A later breaking change needs its own PR titled `core:`. That PR updates both games and passes both games' tests.

## Clockwork Duel: identity

- **Feel:** a deliberate posture duel against a few dangerous foes (1–8 on screen), not a horde. Reading telegraphs and deflecting is the core skill.
- **Art:**
  - Toon-shaded brass, verdigris and parchment, with ink outlines (inverted hull).
  - The arena is a giant clock face at dusk: rotating hands are hazards, and the numerals are spawn gates.
  - Warm key light, pink rim light, fog.
  - Keep the prototype's look and raise its quality:
    - Bevelled gears and filigree, generated with headless Blender.
    - Better silhouettes per enemy type.
    - Cloth or tassel secondary motion.
    - Sparks and shard VFX on deflects.
- **Story (working draft; keep text short, no walls of text):**
  - The city of **Meridian** keeps time for the world from its Great Clock. **The Clockmaker** has stopped it at the stroke of midnight to rebuild time to her design, and her automaton court now guards each hour.
  - You are **the Last Escapement**, a wind-up knight she discarded. You climb the clock face one hour at a time.
  - **The campaign is 12 Hours (12 waves).** Bosses come at Hour 4 (the **Pendulum Warden**), Hour 8 (the **Twin Hands**) and Hour 12 (**The Clockmaker**, three phases).
  - After Hour 12, **Overtime** is the endless mode.
  - Delivery:
    - A 3-panel illustrated intro (rendered in-engine).
    - One-line boss barks.
    - A **Codex** of automata that unlocks on first kill.
    - An ending card.
- **Roster target for beta:** 8 foe types. Keep the prototype's Cogling, Duelist, Gunner and Halberdier, and add:
  - A shield-bearer that needs a Break.
  - A bomber whose blasts can be deflected back.
  - A teleporting fencer.
  - A healer or winder that rewinds its allies.

  Plus 3 bosses and elite affixes (armored, hasted, mirrored, volatile).
- **Workshop target for beta:**
  - At least 36 items over the prototype's tags (Edge, Parry, Motion, Tempo, Body, Economy, Trade-off, Break).
  - 3 or more starting **Mainsprings** (character variants, e.g. heavy blade, twin daggers, chain-whip), each with its own combo strings.
  - Item synergies that show on the cards.

## Slices (one PR each, in order)

**M0 Foundation**
1. Workspace scaffold:
   - Vite multi-app, TS strict with `noUncheckedIndexedAccess`, ESLint rules.
   - vitest and Playwright smoke tests.
   - The CI workflow.
   - CLAUDE.md/AGENTS.md and PROGRESS.md.
2. Core sim kernel:
   - Fixed loop, rng, replay hash, math, entity/timeScale/hit-stop world.
   - Unit tests for the loop and the replay hash.
3. Core platform:
   - Semantic input (touch stick plus four buttons with safe-area layout, keyboard, gamepad).
   - Audio synth and SFX bus with iOS unlock/resume.
   - IndexedDB save with `migrate`.
   - PWA plugin with `registerType: 'prompt'` and the update toast.
   - `netlify.toml` per game, committed but not connected.

**M1 Combat kernel (then tag `core-v0.1` and say so in PROGRESS.md)**

4. Verbs, posture, deflect window and buffer, dash i-frames, time power, hit-stop. Port the numbers from the Duel prototype into tuning.

   Acceptance checks with tests:
   - A perfect deflect inside the window reflects the attack.
   - A late deflect becomes a block.
   - Guard spam is penalised.
   - A Break enables a Deathblow.
   - Time power does not slow the hero.
5. Telegraphs, the attack-token cap, auto-aim, and the projectile system with reflection.
6. Render bridge: interpolation, a GLB/rig loader with baking (port `rig.ts`), toon/outline helpers, particles and trails, and the dispose tracker. Write `CORE_API.md`.

**M2 Duel vertical slice**

7. Duel arena (the clock face, with hazards) and hero, ported and polished. Camera follow, the HUD (HP, posture, time meter, wave), and touch layout tuned for iPhone landscape.
8. Wave director, Hours 1–4, and the Pendulum Warden boss (2 phases). Win, lose and retry.
9. Workshop shop (core economy types) with 18 items, lock and reroll. Save and Continue at Hour boundaries.
10. Story shell: the intro panels, boss barks, and the first Codex entries. Settings and pause.

**M3 Content to beta**

11. Hours 5–12, the Twin Hands and The Clockmaker, plus the remaining foe types and elite affixes.
12. Workshop to 36+ items, 3 Mainsprings, synergy display, and meta-unlocks.
13. Overtime (endless): scaling, boss rotation, best-hour records.
14. Art and audio pass:
    - Blender props and the boss models.
    - VFX polish.
    - A music track per act and a boss theme, all synthesized.
    - Reduced-motion variants.
15. Performance pass on the phone tier:
    - Draw-call budget ≤ 150.
    - Instancing.
    - Memory stays flat over 20 reloads.
    - Handling for WebGL context loss.
16. First-time experience: a no-text tutorial Hour 0 and difficulty assists (wider deflect window, auto-guard toggle).

Rules for every PR: branch `duel/<n>-<slug>`, or `core/<n>-<slug>` for core-only work. Run the checks locally (lint, typecheck, test, build, e2e) before pushing. Squash-merge yourself once CI is green; I authorize this for this repo. Never push to `main` directly. If CI fails 3 times on one slice, stop and ask me. Update PROGRESS.md (Done / In-flight / Next / Gotchas / Manual verification) in every PR.

## Coordinating with the Neon Rift session

- That session owns `games/rift/`. Never edit it.
- Until `core-v0.1` is tagged, you own `packages/core/`. After that, either session may open a `core:` PR. Before starting one, check open PRs (`gh pr list`) for overlapping core work.
- Note core changes and any new API in `CORE_API.md` and in a `## Core changelog` section in PROGRESS.md.

## Verification habits

- After each gameplay slice, run the game in the browser pane at desktop size and at 844×390 with touch emulation. Then play it with a scripted bot through a debug hook (`window.__duel` with `step(sec)` and a `?test` flag, as in the prototype). Report time-to-death, wave reached, and any console errors.
- Use Context7 for three.js, Vite, vite-plugin-pwa, Playwright and vitest APIs before using them.
- Add steps only a human can check to PROGRESS.md under **Manual verification**, e.g. "On iPhone: open `http://<mac-ip>:4173` from `npm run preview:duel -- --host`, deflect 10 Gunner bolts, expect ≥7 successes".

## Beta gate (stop here and tell me)

Clockwork Duel is ready for beta testers when all of these hold:
- Hours 1–12 and Overtime are playable, with 8 foe types, 3 bosses, 36+ items and 3 Mainsprings.
- A bot run with no inputs dies, and a scripted competent run reaches Hour 8. Both are logged in PROGRESS.md.
- On the phone tier, sim and render hold 60 fps at 1280×720 in Playwright. Draw calls stay ≤ 150. There are no console errors over a 15-minute soak.
- Save/Continue, settings, the tutorial, reduced motion and left-handed layout all work, and touch controls pass the manual iPhone check.
- Title check: search the App Store and the USPTO for "Clockwork Duel" and note the result. If it conflicts, propose 3 alternatives.
- All CI checks are green on `main`.

Then stop and ask me before:
- Creating the Netlify site (base dir `games/duel`).
- Choosing the beta URL.
- Adding a feedback link.
