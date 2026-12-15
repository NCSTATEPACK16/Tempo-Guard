# Session prompt 2 of 2 — Neon Rift

Paste everything below the line into a fresh Claude Code session. Open it in the **same repo folder the Clockwork Duel session created** (default `~/Documents/Gemini/arena-twins`). Start it once that session has merged its **M0 Foundation** slices, so the repo, CI and workspace exist. Run it as `/loop <this prompt>` if you want it to self-pace.

---

## Your job

Build **Neon Rift** to a beta-ready three.js web game in `games/rift/`. It shares its mechanics with a sister game, **Clockwork Duel**, through the `@arena/core` package in `packages/core/`. Another session is building Clockwork Duel and the core in parallel. The two games play by the same rules but look, sound and read completely differently.

For now the game runs locally (Vite dev server and `vite preview`, plus LAN testing on my iPhone and iPad). It goes to **Netlify** only once it passes the Beta gate at the end of this prompt. Do not create or connect a Netlify site before then.

Work **sequentially**: one slice at a time, in the order below. Finish each slice (tests green, PR merged) before starting the next. At the start of every slice, re-read `PROGRESS.md`, `packages/core/CORE_API.md` and this prompt's slice list.

## Ordering with the core (important)

- Read PROGRESS.md first. Then check for the git tag `core-v0.1`.
  - **No tag yet:** only do slices R1–R3 below. They live entirely in `games/rift/` and don't touch the sim kernel: art, environment, swarm rendering and story shell. Stub any game logic locally.
  - **Tagged:** build gameplay on top of `@arena/core`.
- You own `games/rift/`. Never edit `games/duel/`. Don't edit `packages/core/` until `core-v0.1` exists. After that, core changes go in a separate PR titled `core:` that:
  - Keeps Duel's tests green.
  - Updates `CORE_API.md` and PROGRESS.md's `## Core changelog`.
  - Is checked against `gh pr list` first for overlapping core work from the Duel session.
- If you need something from the core that isn't there yet, build it in `games/rift/` first. Propose moving it to the core once it works.

## Source material (read before writing code)

All of these are in `/Users/johnbradner/Documents/Gemini/chrono_knight`. Treat that folder as **read-only reference**: copy code out of it, never edit it.

| What | Path | Use it for |
|---|---|---|
| Rift prototype (the look and feel I approved) | `prototypes/rift/{main,data}.ts` on branch `proto/three-directions` | The synthwave grid shader, bloom composer, InstancedMesh swarms, weapons, passives, evolutions, timeline, tuned numbers. Port it; don't start over. |
| Shared prototype helpers | `prototypes/shared/*.ts` | Touch input, synth, particles, float text, shake |
| Genre research | `reports/Endless arena game design benchmarks.md` | Wave beats, draft/shop sizes, touch limits, boss rotation. Follow its P0/P1 recommendations. |
| Agent rules | `CLAUDE.md` in the new repo (written by the Duel session) | Invariants: pure sim, FIXED_DT, seeded rng, tuning tables, semantic actions, dispose, no CDN |

Tuning that already works in the prototype and should be kept as a starting point:
- Arc radius 3.0 + 0.1/level.
- Hero i-frames 0.9 s.
- Base HP 120.
- `xpNeed = 4 + 4l + 0.45l²`.
- Foe cap `min(CAP, 45 + 0.6t)`.
- Boss HP scales by `1 + t/900`.
- Heart drops 1.2%, guaranteed from elites.
- Effects lifetimes are ticked inside the sim step, so headless stepping works.

To read prototype files, use `git -C <chrono_knight> show proto/three-directions:<path>`.

## Same mechanics, Rift tuning

Use the core's shared contract: the four verbs plus stick, posture/Break/Deathblow, deflect, time power, telegraphs, the wave director, the shop and draft economy, and the run/meta shell. Rift changes the density and adds auto-weapons on top:

- **Feel:** horde survival with 150–400 foes on screen. Steering and building are the core skills, but the manual verbs still matter:
  - **Strike** is a manual blade. It cuts enemy shots and deals heavy damage to elites.
  - **Guard/deflect** reflects orbs and beams. A perfect deflect sends out a neon shockwave.
  - **Dash** passes through swarms with i-frames.
  - **Time power** is **Overdrive**: a slow-down charged by kills.
  - Posture and Break apply to elites and bosses only. Swarm fodder just dies.
- **Auto-weapons:** the prototype's 6 weapons, 8 passives and 6 evolutions fire on their own. Picks come from **in-run level-up drafts**: 3 choices, 4 with Luck, plus reroll and banish charges.
- **Shared shop:** at each **Rift Gate** (every sector boundary), a short shop opens using the core's `Offer`/`Rarity`/`Tag` types, paid with **shards**. It sells relics: build-defining trade-offs, weapon slots, and reroll/banish charges.
- **Run shape:**
  - The campaign is **3 sectors × 5 min**, with bosses at 5:00, 10:00 and 15:00.
  - Swarm events and elite waves come on a beat, not a line.
  - Then **Overload**, the endless mode: scaling plus a boss rotation.
  - Mobile sessions should stay at about 15 minutes or less. Use the research report to set the beat.

## Neon Rift: identity

- **Art:**
  - A synthwave void: an infinite glowing grid with pulse rings (keep them dim, since the prototype's pulse was too bright), a bloom pass, and a horizon sun.
  - Foes are wireframe and solid geometric swarms (box, tetra, octa, dodeca, icosa, torus), colour-coded by role.
  - The hero is a neon runner with a light-trail blade.
  - Everything is procedural: shaders and instanced geometry, no textures needed.
  - Each sector gets its own palette and grid behaviour: **Sector 1 Cyan Drift**, **Sector 2 Magenta Static**, **Sector 3 Gold Collapse**.
  - Phone tier: half-resolution bloom, capped particle counts, and one InstancedMesh per foe type.
- **Audio:** a synthwave arpeggio track that layers up as the foe count rises, side-chained to kills, with a distinct stinger per sector. Everything is synthesized; no samples from the web.
- **Story (working draft; keep text short, no walls of text):**
  - **The Lattice** is a city-sized simulation where the last people live as light. Something in **the Null** outside it is tearing **rifts** through the grid, and every rift pours out **Static**: geometric hunger that eats code.
  - You are **Vanta**, a courier program built to deliver one packet: the **Seed** that can patch the Lattice. You have to carry it through three collapsing sectors to the **Core Gate**.
  - The bosses are the Null's emissaries:
    - **Sector 1: The Tessellate**, a shape that splits into its own faces.
    - **Sector 2: The Choir**, a ring of synchronized turrets that sing beams.
    - **Sector 3: The Null Sun**, which eats the grid itself and shrinks the arena.
  - After the patch, **Overload** is the endless mode: holding the line while the Lattice reboots.
  - Delivery:
    - A 20-second animated intro of in-engine text on the grid.
    - One-line transmissions from **Dispatch**, Vanta's operator.
    - **Logs** that unlock on the first kill of each foe.
    - An ending sequence.
- **Roster target for beta:**
  - The prototype's drone, dart, brute and elite types.
  - A splitter.
  - An orb-turret whose shots can be deflected.
  - A charger that telegraphs a line.
  - A shielder that needs a Strike to break.
  - A mine-layer.

  Plus 3 bosses and elite affixes (overclocked, phased, mirrored, volatile).

## Slices (one PR each, in order)

**R-art: can start before `core-v0.1`**

1. Rift app scaffold:
   - Add `games/rift` with `dev:rift`, `build:rift` and `preview:rift`, plus a Playwright smoke test (desktop 1280×720, phone 844×390, zero page errors).
   - Wire it into CI. Coordinate the CI edit by keeping it additive.
2. Environment and post-processing:
   - The grid shader, horizon, sector palettes and bloom tiers.
   - A disposal-safe sector transition.
   - A dev-only scene to view it.
3. Swarm rendering:
   - An InstancedMesh pool per foe type.
   - Interpolation from a stub sim.
   - A perf counter that holds 400 foes at 60 fps on the phone tier in Playwright.

**R-play: needs `core-v0.1`**

4. Hero on the core verbs: Strike cuts shots, Guard/deflect reflects orbs, Dash, Overdrive. Write unit acceptance tests before the code, using the core's test helpers.
5. Swarm sim:
   - Spatial hash for separation and hit queries.
   - Contact damage.
   - The foe cap.
   - The timeline director.
   - XP gems and magnet.
   - Hearts.

   Test: a 600-tick replay hashes identically at 60 and 120 Hz.
6. Auto-weapons (port all 6), level-up draft UI with reroll and banish, passives, and the evolution rule (weapon Lv5 + paired passive).
7. Sector 1 vertical slice: 5 minutes, the Tessellate boss (2 phases), win/lose/retry, and Save/Continue at sector boundaries.
8. Rift Gate shop on the core economy (relics, slots, charges) and the story shell (intro, Dispatch lines, Logs). Settings and pause.

**R-beta**

9. Sectors 2–3, the Choir and the Null Sun, the remaining foe types, and elite affixes.
10. Overload (endless): scaling, boss rotation, best-time records, and meta-unlocks that widen the weapon and relic pool.
11. Audio pass: layered music, stingers, and SFX ducking under heavy swarms.
12. Perf and memory pass: a draw-call budget, memory flat across 20 reloads, WebGL context-loss handling, and auto-tiering when the frame rate drops.
13. First-time experience: a no-text first minute that teaches Strike-cuts-shots and deflect, plus assists (auto-aim strength, larger deflect window).

Rules for every PR: branch `rift/<n>-<slug>`, or `core/<n>-<slug>` for core changes. Run the checks locally (lint, typecheck, test, both builds, e2e) before pushing. Squash-merge yourself once CI is green; I authorize this for this repo. Never push to `main` directly. If CI fails 3 times on one slice, stop and ask me. Update PROGRESS.md (Done / In-flight / Next / Gotchas / Manual verification) in a `## Neon Rift` section in every PR.

## Verification habits

- After each gameplay slice, run the game in the browser pane at desktop size and at 844×390 with touch emulation. Then play it with a scripted bot through `window.__rift` (`step(sec)`, `dmgLog`, and a `?test` flag that disables auto-pause on hidden pages). Report survival time, level, the build drafted, and console errors.
- Use Context7 for three.js postprocessing and InstancedMesh, Vite, vite-plugin-pwa and Playwright APIs before using them.
- Add steps only a human can check to PROGRESS.md under **Manual verification**, e.g. "On iPhone: `npm run preview:rift -- --host`, play Sector 1, expect no frame drops below 50 fps at 300 foes and that the thumb stick never loses tracking".

## Beta gate (stop here and tell me)

Neon Rift is ready for beta testers when all of these hold:
- Sectors 1–3 and Overload are playable, with 9 foe types, 3 bosses, 6 weapons, 8 passives, 6 evolutions and at least 18 relics.
- A no-input bot dies in Sector 1, and a scripted kiting bot clears Sector 1. Both are logged.
- On the phone tier: 60 fps with 300 foes in Playwright, no console errors over a 15-minute soak, and memory flat across 20 reloads.
- Save/Continue, settings, the tutorial, reduced motion (no grid pulses or screen shake) and left-handed layout all work, and touch passes the manual iPhone check.
- Title check: search the App Store and the USPTO for "Neon Rift" and note the result. If it conflicts, propose 3 alternatives.
- All CI checks are green on `main`.

Then stop and ask me before:
- Creating the Netlify site (base dir `games/rift`).
- Choosing the beta URL.
- Adding a feedback link.
