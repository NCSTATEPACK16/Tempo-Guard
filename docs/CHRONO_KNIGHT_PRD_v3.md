# TEMPO GUARD (formerly "Chrono Knight") — PRD v3 & Engineering Specification

> **Title:** Renamed to *"Tempo Guard"* on 2026-12-11 because "Chrono Knight" conflicts with existing IP. Run an official USPTO search before creating a public store page.

---

## 0. Game Design Brief *(must remain complete and locked before any M0+ code)*

- **Hero:** **Aegis, the Chrono Knight** (code ID: `hero`).
- **One-line pitch:** A 16-bit-inspired palette 3D roguelite arena brawler where a time-bending knight parries projectiles, slows time to 25% speed, and battles through an ancient sky temple.
- **Genre / camera:** 3D Top-Down / Tilted 2.5D Action-RPG Arena Roguelite (`PerspectiveCamera` with smooth player follow).
- **Chrono mechanic (one sentence):** Landing a **Perfect Parry** or spending the **Chrono Gauge** triggers **Chrono Slow** — a 3-second (`180` unscaled ticks) time-dilation field that slows all enemies and enemy projectiles to **25% speed** while Aegis moves and strikes at **100% speed**.
- **Controls & Orientation:**
  - **Orientation:** **Landscape-only on phones** (portrait shows a *"Rotate your device"* screen). **Landscape preferred on iPad**, and portrait is supported with a reflowed action cluster.
  - **Keyboard / Mouse:** `WASD`/Arrows (Move) · `Space`/`J`/LMB (Slash; hold `≥0.55s` for Charged Spin if enabled) · `Shift`/`K`/RMB (Dash) · `C`/`F` (Shield / Perfect Parry) · `E`/`L` (Star-Bolt) · `Q`/`R` (Chrono Slow) · `P`/`Esc` (Pause).
  - **Touch (iPad/iPhone):** Floating left virtual thumbstick + 5 right-side action buttons (`Slash`, `Dash`, `Bolt`, `Chrono`, `Shield`); all hit targets `≥ 44×44 pt` inside `env(safe-area-inset-*)`. *Stop-rule:* if M1 shows touch parry rate `< 70%`, move `Shield` to the largest button nearest the thumb's resting position.
  - **Gamepad (v1, Standard Mapping):** Left Stick / D-Pad (Move) · `A`/Cross (Slash) · `B`/Circle (Dash) · `L1`/`LB` (Shield/Parry) · `X`/Square (Star-Bolt) · `Y`/Triangle (Chrono Slow) · `Start` (Pause).
- **Core loop:**
  - **First 30 seconds:** Smash clay pots, dash through a slime lunge, land a 3-hit sword combo, and trigger a Perfect Parry into **Chrono Slow** to shred time-dilated enemies.
  - **A 5-minute session:** Clear the 3 Sky Temple stages, spend `runGems` (`♦`) on 3-card upgrades at the **Gem Shrine** (*Twin Star-Bolt*, *Chain Lightning*, *Mirror Shield*, etc.), and challenge **Kronos Wyrm-Knight** (Phase 1).
  - **Over a week:** Unlock **Endless Chrono Mode** in the Sky Temple arena, bank `25%` of unspent `runGems` into `lifetimeGems` each run, and push higher Endless wave scores.
- **Fail / win states:**
  - **Fail:** Hero HP reaches `0` ♥ → Game Over summary (`25%` of unspent `runGems` banked to `lifetimeGems`, `currentRun = null`) with instant retry.
  - **Win:** Defeat **Kronos Wyrm-Knight** (Stage 3 Boss) → Victory screen + unlock **Endless Chrono Mode**.
- **The one feature that makes it pointless if cut:** **Perfect Parry → Chrono Slow** (turning enemy attacks into time-dilated counterattack windows).
- **Comparables (3) and what this does that they don't:**
  1. *The Legend of Zelda: A Link to the Past / Link's Awakening (Switch)* — Adds roguelite between-stage upgrade drafts and a manual Time-Dilation parry mechanic in an instant-play browser/iPad arena.
  2. *Hades* — Hades rewards dash-aggression; Chrono Knight makes defense the offense: reading and parrying attacks converts them into slow-time damage windows.
  3. *Vampire Survivors* — Replaces passive auto-shooting with active 3D directional swordplay, shield parrying, and skill-based boss fights.
- **Content in MVP (`v1.0` Web Launch):**
  - `1` biome — **Sky Temple** (`3` stages + **Kronos Wyrm-Knight**, Phase 1) + **Endless Chrono Mode** in the same arena.
  - `4` enemy types: `Green Slime` (melee), `Clockwork Imp` (ranged/parryable projectile), `Wisp Mage` (area caster), `Armored Beetle` (armored charger).
  - `5` abilities: 3-hit Combo, Dash Roll, Star-Bolt, Shield / Perfect Parry, Chrono Slow (Charged Spin optional if time allows; *Nova* is removed).
  - **Gem Shrine** with `6–8` upgrade cards (including `card.mirror_shield`).
- **Post-launch content drops:**
  - `v1.1` — *Magma Forge* biome, `Magma Slime`, `Bomber Bat`, biome hazard, Kronos Phase 2, 3 skins + 2 weapons (avoiding green tunic + pointed cap + sword-and-shield silhouette), optional CRT filter, keyboard remap.
  - `v1.2+` — *Frost Sanctum*, *Shadow Keep*, `Crystal Golem`, `enemy.dark_knight`, remaining Shrine cards.
- **Procedural asset kit (build once, reuse):** One shared low-poly rig + animation system, one prop generator parameterized by biome palette, one chiptune sequencer. **MVP asset count:** `≤ 4` enemy rigs + `1` boss rig, `1` prop set, `2` music tracks (stage, boss).
- **Art direction & asset source:** Low-poly flat-shaded 3D using SNES-era limited palettes (`≤ 16` colors per biome), emissive accents for telegraphs, procedural chiptune audio, optional CRT filter (`v1.1`). **100% procedurally generated in code** (original/CC0-equivalent, zero external asset licensing risk).

---

## 0.1 Combat Tuning *(all values TUNABLE; single source of truth: `src/sim/tuning.ts`)*

| Parameter | Start Value | Notes |
| :--- | :--- | :--- |
| Sim tick | `1/60 s` | Fixed; never scaled |
| Perfect Parry window | `9` ticks (`150 ms`) after shield press | Input buffer: `4` ticks |
| Normal block | Shield held outside window: `50%` damage, no Slow | — |
| Parry on projectile | Reflects projectile at `1.5×` speed | Switches faction to `hero` |
| Chrono Gauge max | `100` | — |
| Gauge gain | Perfect Parry `+35` · melee hit landed `+5` · taking damage `+0` | — |
| Manual Chrono Slow cost | `100` (full gauge) | Perfect Parry triggers Slow for free |
| Chrono Slow duration | `180` **unscaled** ticks (`3.0 s` real time) | Cannot re-trigger or parry-trigger while active |
| Slow time scale | Enemies + enemy projectiles + enemy VFX: `0.25` · Hero + hero projectiles: `1.0` | — |
| Hit-stop | `4` ticks on hit · `8` ticks on Perfect Parry · `12` on boss stagger | Global freeze; affects hero too |
| Charged Spin hold *(if included)* | `33` ticks (`0.55 s`) | — |
| Dash | `12` ticks, i-frames ticks `2–9`, cooldown `30` ticks | — |
| Hero HP | `6 ♥` (`12` half-hearts) | — |
| Star-Bolt | `3` charges, recharge `1` per `120` ticks | — |
| Gems | `runGems` spent at Shrine, lost on death · `25%` of unspent `runGems` banked to `lifetimeGems` at run end | `Math.floor(0.25 * runGems)` |
| Shrine card cost | `15 / 25 / 40` `runGems` (common / rare / epic) | 3 distinct cards per Shrine |
| Endless scaling | Wave `n`: enemy count = `4 + n`; enemy HP `× (1 + 0.08n)`; new enemy type every `5` waves | — |
| Unlock prices (`v1.1`) | Skins `150` `lifetimeGems` · Weapons `250` `lifetimeGems` | — |

Enemy HP/damage table: one row per enemy in `src/sim/content/enemies.ts`, tuned during M2 playtesting.

---

## 1. Agent Collaboration & Architecture Invariants

- **Primary Implementer & Handoff Rule:** **Gemini** is the primary implementer; **Claude Code** acts as secondary implementer/PR reviewer when Gemini hits context or weekly quota limits. Both agents obey `CLAUDE.md` (mirrored identically to `AGENTS.md`) at the repository root.
- **PR-Boundary Handoff:** Agents switch **only at a merged-PR boundary**. If Gemini hits quota mid-task, it stops, commits WIP to a feature branch, and writes `PROGRESS.md` (*Done / In-flight with file list / Next step / Gotchas*). Claude Code either finishes that branch from `PROGRESS.md` or discards it—it never starts parallel work on `main`. CI (lint rules, unit ACs, Playwright) decides correctness; style disagreements are resolved by `CLAUDE.md`.
- **Web-First Discipline:** The web build ships first and must meet **§G Success Metrics** before iOS work starts. From day one, bundle all code/assets locally (no CDN), dispose GPU resources on unload, and keep **input**, **audio**, and **save** behind small interfaces.
- **Leaderboards:** Game Center only, in the iOS phase (`v2.0`). **No web backend for leaderboards or accounts.**

---

## 2. Core Engine, Rendering & Determinism

### 2.1 Bundling & Three.js Pinning
- **Graphics API:** **WebGL 2.0** via `THREE.WebGLRenderer` (WebGPU support across Safari/Firefox remains incomplete; WebGL2 is the required production path) [1]. Intercept `webglcontextlost` with `e.preventDefault()` and cleanly restore/reload state on `webglcontextrestored`.
- **Bundler & Version Pin:** Bundle via **Vite + TypeScript + `vite-pwa`** (Workbox). Pin the latest **Three.js `r18x`** and matching **`@types/three`** in `package.json` at project start (hard floor: `r163`). Import addons via `three/addons/...`. Zero runtime CDN `<script type="importmap">` URLs in production HTML.
- **Service Worker Update Strategy:** Configure `vite-pwa` with `registerType: 'prompt'` and display an in-game **"Update available — reload"** toast between runs. **Never auto-reload mid-run.**
- **Deploy Target & Size:** **Netlify**; keep cached PWA assets under **50 MB**.

### 2.2 Fixed-Timestep Simulation, Time-Dilation & Determinism
- **Fixed Loop:**
  - Read monotonic time via `performance.now()`.
  - Clamp `frameDelta <= 0.25` s and cap inner substeps (max `5` steps/frame).
  - Interpolate visual transforms between `prevState` and `currState` using `alpha = accumulator / FIXED_DT`.
- **Time-Dilation Model:**
  - The global sim tick is always `FIXED_DT = 1/60`. **Never change `FIXED_DT` at runtime.**
  - Every entity has `timeScale` (default `1.0`). Movement, animation, AI timers, and cooldowns advance by `FIXED_DT * timeScale`.
  - During Chrono Slow: entities with `faction = 'enemy'` (including projectiles, spawners, hazards) get `timeScale = 0.25`; `hero` and hero projectiles stay `1.0`.
  - Slow duration (`180` ticks), hit-stop, and dash i-frames count **unscaled ticks**.
  - Hit-stop is a global `freezeTicks` counter: while `> 0`, no entity advances (hero included, and Slow's remaining ticks do not decrease); render keeps running (camera shake / flash).
  - Reflected projectiles switch faction to `'hero'` (`timeScale = 1.0`).
  - Music: pitch/tempo drop to `0.8×` during Slow (audio only; no sim effect).
- **Determinism:** All gameplay randomness (wave spawns, loot drops, Shrine drafts) goes through `src/sim/rng.ts` (seeded PRNG, e.g., `mulberry32`). **`Math.random()` is banned in `src/sim/`** (enforced via ESLint).

### 2.3 Performance Budgets & GPU Memory Disposal
Measured on the **weakest test iPad (Safari, Home Screen standalone mode)**:
- `≥ 55 fps` sustained over 5 minutes of play.
- `≤ 150` draw calls/frame in gameplay (`InstancedMesh`, `BatchedMesh`, `mergeGeometries`; `matrixAutoUpdate = false` on static objects).
- Main JS `≤ 1.5 MB` gzipped; first playable `≤ 4 s` on a typical home connection.
- DPR capped at `Math.min(window.devicePixelRatio, 2)`.
- Explicitly call `.dispose()` on every removed `BufferGeometry`, `Material`, and `Texture` on unload. `renderer.info.memory` (`geometries`, `textures`) must remain **flat across 20 consecutive level reloads**.

---

## 3. Web PWA, iOS Safari Constraints & Persistence

### 3.1 Input, Required States & Settings
- **Input (`src/input/`):** Exposes semantic actions (`move`, `attack`, `dash`, `parry`, `bolt`, `chrono`, `pause`) — `src/sim/` never reads raw devices.
- **Required States:**
  `Boot/Loading` · `First Run (no-text visual tutorial room)` · `Title` · `Playing` · `Paused (auto-pause on visibilitychange → hidden)` · `Gem Shrine` · `Settings` · `Game Over` · `Win` · `Error (asset fail / context lost)` · `Returning Player (Continue)`.
- **Settings Menu:**
  - `Master / SFX / Music` volume sliders
  - `Sound in silent mode (iOS)` toggle (default: **OFF**)
  - `Reduced motion` toggle (disables screen shake, shortens hit-stop flash)
  - `Colorblind-safe palette` toggle
  - `Touch Controls` override (`Auto / On / Off`)
  - `Export save` (Base64 + CRC32) / `Import save`
  - *(Note: CRT Scanlines and Keyboard Remap are deferred to `v1.1`.)*

### 3.2 iOS Safari Viewport & Safe Areas
- `<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover" />`.
- Full-bleed canvas (`position: fixed; inset: 0; width: 100vw; height: 100dvh`), synchronized against `canvas.clientWidth` / `clientHeight`, with `touch-action: none`.
- Interactive HUD/touch targets constrained inside `max(20px, env(safe-area-inset-*))` so the HUD stays clear of the Dynamic Island in portrait and landscape.

### 3.3 iOS Web Audio
- Leave `navigator.audioSession.type` **unset** by default (Safari treats it as ambient: respects the Silent switch and mixes with the player's music).
- Only when **"Sound in silent mode (iOS)"** is toggled ON, set `if ('audioSession' in navigator) navigator.audioSession.type = 'playback'` [2].
- Check both `AudioContext.state === 'suspended'` and `'interrupted'` when calling `audioCtx.resume()` on user gestures and `visibilitychange` / `pageshow` [3].

### 3.4 Persistence & Save Schema
- Saves live in **IndexedDB** (`saves` store), written at **stage checkpoints only** (mid-stage state is not saved) and on `visibilitychange → hidden`.
- Call `navigator.storage.persist()` once after the first win; ignore the result [4].
- After the **2nd session on iOS Safari**, show a one-time dismissible *"Add to Home Screen to keep your progress safe"* tip (Home Screen web apps are exempt from ITP's 7-day storage deletion) [5].
- **Import Save Validation:** Decode Base64 → JSON parse → schema check → `saveVersion` known → **CRC32 checksum** of payload matches. On any failure, show *"Invalid save code"* and leave the current save byte-identical.
- **Schema:**
  ```ts
  interface SaveData {
    saveVersion: 1;
    progress: {
      bestStage: number;
      bestEndlessWave: number;
      highScore: number;
      lifetimeGems: number;
      unlockedSkins: string[];
      unlockedWeapons: string[];
      selectedSkin: string;
      selectedWeapon: string;
      endlessUnlocked: boolean;
      sessionCount: number;
      homeScreenTipDismissed: boolean;
    };
    currentRun: RunState | null; // null = no run to continue
    settings: {
      masterVol: number;
      sfxVol: number;
      musicVol: number;
      soundInSilentMode: boolean;
      reducedMotion: boolean;
      colorblindMode: boolean;
      touchOverride: 'auto' | 'on' | 'off';
    };
    stats: LocalStats;
    updatedAt: string; // ISO-8601
  }

  interface RunState {
    runSeed: number;
    mode: 'quest' | 'endless';
    stage: number; // or wave for endless
    heroHalfHearts: number;
    chronoGauge: number;
    starBoltCharges: number;
    runGems: number;
    draftedCards: string[];
  }

  interface LocalStats {
    sessions: number;
    totalPlaySeconds: number;
    runsStarted: number;
    retriesAfterGameOver: number;
    perfectParries: number;
    bossReached: number;
    bossDefeated: number;
    bestEndlessWave: number;
  }
  ```
- **`migrate(save)`:** Upgrades any older `saveVersion` step-by-step; one fixture per version in `tests/fixtures/saves/`.

---

## 4. Milestones & Web Success Metrics Gate (`§G`)

Every milestone ends with a **playable Netlify deploy**:

1. **M0 — Scaffold (~1 wk):** Vite + TypeScript + Three.js `r18x` pinned, `vite-pwa` (`registerType: 'prompt'`), `CLAUDE.md`/`AGENTS.md`, fixed `1/60s` loop, `src/sim/rng.ts`, input/audio/save interfaces, Playwright smoke, Netlify deploy.
   - *Exit:* `AC-LOOP-1..3`, `AC-BUILD-1`, `AC-CI-1`.
2. **M1 — Tech Spike / Feel (3 days):** Aegis moveset + Imp projectile + Perfect Parry → Chrono Slow + hit-stop on keyboard and touch.
   - *Exit:*
     - **Performance:** `≥ 55 fps` over 5 min, `≤ 150` draw calls on the weakest test iPad.
     - **Determinism:** 600-tick scripted replay gives the identical hash at 60 Hz and 120 Hz render rates (`AC-PARRY-1`, `AC-SLOW-1..2`).
     - **Feel:** After 5 minutes of practice on touch, land `≥ 7/10` Perfect Parries on Imp projectiles and pass *"would I keep playing this?"*. (If `< 50%` after tuning, adjust window/buffer/button layout before M2.)
3. **M2 — Vertical Slice (~3–4 wk):** Sky Temple arena, Slime + Imp + Mage, win/lose/retry, no-text tutorial room, pause (`visibilitychange`), Settings, `IndexedDB` save + CRC32 Export/Import, final-feel 16-bit SFX/BGM.
   - *Exit:* Gameplay ACs + `AC-SAVE-1..4`, `AC-AUDIO-1`, `AC-VIEW-1..2`, `AC-CONTINUE-1`.
4. **M3 — MVP Content (~2 wk):** `Armored Beetle`, `Kronos Wyrm-Knight` (Phase 1), Gem Shrine draft (`6–8` cards), Endless Mode, 2 remaining Sky Temple stages.
   - *Exit:* `AC-GEM-1`, `AC-SHRINE-1`, `AC-ENDLESS-1`, `AC-MEM-1`.
5. **M4 — Web Launch (`v1.0`, ~0.5–1 wk):** Offline PWA verification, Home Screen tip, itch.io page, `r/WebGames` & `r/threejs` launch post with gameplay GIF.

### §G — Web Success Metrics Gate (all required before iOS Port starts)
**Measurement:** itch.io built-in stats (views/plays) + Netlify server-side request counts for unique visitors. Gameplay signals come from `LocalStats` plus an opt-in **"Send anonymous stats"** button on Game Over that POSTs aggregate counters (no IDs, no IP storage) to a Netlify Function (off by default).
1. Performance budgets (§2.3) verified on the weakest test iPad.
2. `≥ 100` players (itch.io plays + Netlify unique visitors).
3. Among opted-in reports (`n ≥ 20`): median session `≥ 5 min` · `≥ 50%` retry after first Game Over · `≥ 60%` land at least 1 Perfect Parry in their first run · `≥ 25%` reach the boss.
4. Zero open critical bugs (context loss, audio lock, save corruption).
5. Developer still plays it unprompted for a week after launch.

---

## 5. Distribution & Monetization

- **Web (`v1.0`):** Free, no ads, no tracking. Hosted on **Netlify**; listed on **itch.io**. First 100 players via itch.io + `r/WebGames` + `r/threejs` with a short gameplay GIF.
- **iOS (`v2.0`):** **Paid "Complete Edition" ($2.99–$4.99, no ads, no IAP).** The web build stays free with Sky Temple + Endless. iOS includes every biome released (`v1.1+` drops), native CoreHaptics, Apple Game Center leaderboards/achievements, and an App Store binary that works offline without a Home Screen install.
- **Privacy:** Zero third-party SDKs; App Privacy label **"Data Not Collected"** (unless/until Game Center is used, disclosed accurately).

---

## 6. iOS Port (Post-Web Phase — `v2.0`)

> **Gate:** **Starts only after the web build meets §G success metrics.**

- **Wrapper:** **Capacitor 8.5+** (`@capacitor/ios`, `iOS 15+` deployment target, `Xcode 26+`; re-verify current major at phase start) [7].
- **WKWebView Configuration:**
  1. `server: { iosScheme: "https" }` in `capacitor.config.ts`.
  2. Configure `WKWebViewConfiguration` *before* instantiating `WKWebView` (`allowsInlineMediaPlayback = true`, `mediaTypesRequiringUserActionForPlayback = []`).
  3. Call `wkWebView.becomeFirstResponder()` on load and/or bridge Apple's native `GCController` framework in Swift.
  4. Disable native `ScrollView` bounce (`scrollEnabled = false`) and respect safe-area insets.
- **Native Integrations (Guideline 4.2):**
  - **Apple Game Center (`GameKit`):** Prefer a small custom Swift `CAPBridgedPlugin` for silent sign-in, leaderboards, and achievements with guest fallback.
  - **Native Haptics:** Swift `CAPBridgedPlugin` / Capacitor Haptics for sword impacts, parries, and damage.
  - **Native Offline UI:** Clean offline/retry UI with zero browser chrome.
- **App Store Compliance:**
  - **Guideline 4.7:** Not applicable to a single self-contained game (4.7 governs apps hosting external mini-apps). Keep all code in the binary; **no OTA changes to functionality (Guideline 2.5.2 / PLA §3.3.1(B))**.
  - **Verification:** `npx cap sync ios`, XCUITest Airplane Mode launch, Xcode Instruments Jetsam memory profiling, physical controller test, and versioned App Store Review Notes.

---

## 7. Automated Testing & Physical Device Verification

- **Headless WebGL2 Playwright (`tests/`):** Pass `args: ['--enable-unsafe-swiftshader']` (never combine with `--disable-gpu`) [6]. Run against `vite preview` across desktop (`1280×720`) and mobile (`844×390` landscape) viewports.
- **Physical iOS Safari:** Cold-start Home Screen PWA launch, portrait/landscape rotation under `viewport-fit=cover` (HUD stays within safe-area insets around Dynamic Island), Silent switch behavior, background/lock-screen `"interrupted"` audio recovery, and Bluetooth controller pairing.

---

## 8. Acceptance Criteria (CI & Release Gate)

### Infrastructure & Platform ACs
- **AC-BUILD-1:** `npm run build` passes with zero TS errors; `vite-pwa` emits `/sw.js` at root; zero CDN importmap URLs remain in `dist/index.html`.
- **AC-CI-1:** `npx playwright test` passes on desktop & mobile viewports with `--enable-unsafe-swiftshader`, zero uncaught `pageerror` exceptions, and clean Error UI on `page.route` HTTP 500 interception.
- **AC-LOOP-1:** Simulation advances in fixed `1/60 s` steps decoupled from `requestAnimationFrame`; `frameDelta` clamped `<= 0.25 s`.
- **AC-LOOP-2:** Visual transforms interpolate by `alpha = accumulator / FIXED_DT`.
- **AC-LOOP-3:** 600-tick scripted replay produces identical state hash at 60 Hz and 120 Hz render rates.
- **AC-MEM-1:** `renderer.info.memory.geometries` and `textures` remain flat across 20 consecutive level reloads.
- **AC-GL-1:** `webglcontextlost` calls `e.preventDefault()` and recovers/reloads cleanly on `webglcontextrestored`.
- **AC-AUDIO-1:** `AudioContext` resumes cleanly from both `'suspended'` and `'interrupted'` states on user gesture; `audioSession.type` stays unset unless *"Sound in silent mode"* is ON.
- **AC-VIEW-1 / AC-VIEW-2:** Canvas fills `100dvh` with `touch-action: none`; all interactive HUD/touch targets (`≥ 44×44 pt`) stay inside `env(safe-area-inset-*)`.
- **AC-SAVE-1..3:** Saves persist in IndexedDB (`saves` store) on checkpoint and `visibilitychange → hidden`; `migrate(save)` upgrades all `tests/fixtures/saves/*.json` fixtures; `navigator.storage.persist()` is called once after first win.

### Gameplay ACs
- **AC-PARRY-1:** Shield pressed `0–8` ticks before projectile contact → projectile reflected at `1.5×` speed, Chrono Slow active for `180` unscaled ticks, gauge unchanged. Pressed `9+` ticks early or after contact → normal block or damage, no Slow. *(Unit test on sim.)*
- **AC-SLOW-1:** During Slow, an enemy with speed `v` moves `v × 0.25` per tick; hero moves at full speed; after `180` unscaled ticks every `timeScale` returns to `1.0`. *(Unit test.)*
- **AC-SLOW-2:** Hit-stop during Slow freezes everything; Slow's remaining ticks do not decrease during `freezeTicks`. *(Unit test.)*
- **AC-GEM-1:** On death, `lifetimeGems += Math.floor(0.25 * runGems)` and `currentRun = null`. *(Unit test.)*
- **AC-SHRINE-1:** Gem Shrine offers `3` distinct cards drawn via `src/sim/rng.ts`; same `runSeed` + same `stage` gives the same `3` cards. *(Unit test.)*
- **AC-CONTINUE-1:** Quit at Stage 2 checkpoint, reload page, *"Continue"* restores Stage 2 with identical hearts, gauge, gems, and cards. *(Playwright.)*
- **AC-SAVE-4:** Importing a tampered or truncated Base64/CRC32 code shows *"Invalid save code"* and leaves the existing save byte-identical. *(Playwright.)*
- **AC-ENDLESS-1:** Wave `n` spawns `4 + n` enemies with HP `× (1 + 0.08n)`. *(Unit test.)*

---

### References
- [1] Three.js `WebGLRenderer` Docs — https://threejs.org/docs/#api/en/renderers/WebGLRenderer
- [2] MDN `AudioSession` API — https://developer.mozilla.org/en-US/docs/Web/API/AudioSession
- [3] MDN `BaseAudioContext.state` — https://developer.mozilla.org/en-US/docs/Web/API/BaseAudioContext/state
- [4] MDN `StorageManager.persist()` — https://developer.mozilla.org/en-US/docs/Web/API/StorageManager/persist
- [5] WebKit Tracking Prevention (ITP & Home Screen Web Apps) — https://webkit.org/tracking-prevention/
- [6] Chromium blink-dev: *Intent to Remove: SwiftShader Fallback* — https://groups.google.com/a/chromium.org/g/blink-dev/c/yhFguWS_3pM
- [7] Capacitor iOS Documentation — https://capacitorjs.com/docs/ios
