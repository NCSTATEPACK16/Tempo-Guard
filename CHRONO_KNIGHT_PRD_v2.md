# CHRONO KNIGHT (Working Title) — PRD v2 & Engineering Specification

> **Working Title Notice (R9):** *"Chrono Knight"* is a working title — verify Apple App Store and USPTO trademark availability before creating any public store page.

---

## 0. Game Design Brief *(must remain complete and locked before any M0+ code)*

- **One-line pitch:** A 16-bit SNES-spirit 3D roguelite arena brawler where a time-bending knight parries projectiles, slows time to 25% speed, and battles through shifting elemental shrines.
- **Genre / camera:** 3D Top-Down / Tilted 2.5D Action-RPG Arena Roguelite (`PerspectiveCamera` with smooth player follow).
- **Chrono mechanic (one sentence):** Landing a **Perfect Parry** or spending the **Chrono Gauge** triggers **Chrono Slow** — a 3-second time-dilation field that slows all enemies and projectiles to **25% speed** while Aegis moves and strikes at **100% speed**.
- **Controls:**
  - **Keyboard / Mouse:** `WASD`/Arrows (Move) · `Space`/`J`/LMB (Slash; hold `≥0.55s` for 360° Spin) · `Shift`/`K`/RMB (Dash) · `C`/`F` (Shield / Perfect Parry) · `E`/`L` (Star-Bolt) · `Q`/`R` (Chrono Slow / Nova) · `P`/`Esc` (Pause).
  - **Touch (iPad/iPhone):** Floating left virtual thumbstick + right-side action cluster (`A` Slash, `B` Dash, `X` Bolt, `Y` Chrono, `SHIELD` Parry); all hit targets `≥ 44×44 pt` inside `env(safe-area-inset-*)`.
  - **Gamepad (v1, Standard Mapping):** Left Stick / D-Pad (Move) · `A`/Cross (Slash/Spin) · `B`/Circle (Dash) · `L1`/`LB` (Shield/Parry) · `X`/Square (Star-Bolt) · `Y`/Triangle (Chrono Slow/Nova) · `Start` (Pause).
- **Core loop:**
  - **First 30 seconds:** Smash clay pots, dash through a slime lunge, land a 3-hit sword combo, and trigger a Perfect Parry into **Chrono Slow** to shred frozen-in-time enemies.
  - **A 5-minute session:** Clear 2–3 elemental arena stages, spend Emerald Gems (`♦`) on 3-card upgrades at the **Gem Shrine** (*Twin Star-Bolt*, *Chain Lightning*, *Mirror Aegis*, etc.), and challenge the 2-phase **Kronos Wyrm-Knight** boss.
  - **Over a week:** Unlock **Endless Chrono Mode**, collect lifetime Gems to unlock Knight Skins (*Solar Gold Armor*, *Shadow Tunic*, *Emerald Hero*) and Weapons (*Sunfire Greatsword*, *Frostbite Rapier*), and chase higher Endless wave scores.
- **Fail / win states:**
  - **Fail:** Hero HP reaches `0` ♥ → Game Over summary with lifetime Gem retention and instant retry.
  - **Win:** Defeat **Kronos Wyrm-Knight** (Stage 5) → Victory screen + unlock **Endless Chrono Mode**.
- **The one feature that makes it pointless if cut:** **Perfect Parry → Chrono Slow** (the rhythmic risk/reward loop of turning enemy attacks into time-dilated counterattack windows).
- **Comparables (3) and what this does that they don't:**
  1. *The Legend of Zelda: A Link to the Past / Link's Awakening (Switch)* — Adds roguelite between-stage upgrade drafts and a manual Time-Dilation parry mechanic in an instant-play browser/iPad arena.
  2. *Hades* — Distills fast dash-strike-boon roguelite combat into zero-download 3D WebGL2 with 16-bit procedural chiptune audio and instant controller/touch parity.
  3. *Vampire Survivors* — Replaces passive auto-shooting with active 3D directional swordplay, shield parrying, and skill-based boss fights.
- **Content in MVP (v1.0 Web Launch):** `4` elemental biomes (`5` Main Quest stages + Endless Mode) · `8` procedural 3D enemy/boss types (`Green Slime`, `Magma Slime`, `Clockwork Imp`, `Wisp Mage`, `Crystal Golem`, `Armored Beetle`, `Bomber Bat`, `Dark Aegis`, plus `Kronos Wyrm-Knight` 2-phase Boss) · `6` player abilities (3-hit Combo, Charged Spin, Dash Roll, Star-Bolt, Shield/Parry, Chrono Slow/Nova).
- **Art direction & asset source:** Vibrant toyetic low-poly/voxel-inspired 3D with glowing emissive accents and procedural 16-bit Web Audio; **100% procedurally generated in code** (effectively CC0 / original, zero external asset licensing risk).

---

## 1. Agent Collaboration & Architecture Invariants (R2, R7)

- **Primary Implementer & Handoff Model:** **Gemini** is the primary implementer. When Gemini hits context/weekly quota limits, **Claude Code** acts as the secondary implementer/PR reviewer. To prevent architecture drift, **neither agent invents module boundaries independently** — both agents must read and obey `CLAUDE.md` (mirrored identically to `AGENTS.md`) at the repository root, which defines module ownership, lint rules, and architectural invariants.
- **Web-First Discipline (R2):** The web build ships first and must meet its **Success Metrics (§G)** before any iOS native work starts. From day one, the web build bundles all code and assets locally (no CDN), disposes GPU resources on unload, and keeps **input**, **audio**, and **save** behind small TypeScript interfaces so a later Capacitor port only swaps implementations. Server persistence (Supabase) and native iOS integrations are **out of scope** until the iOS Port / post-v1.0 phase.

---

## 2. Core Engine, Rendering & Determinism (R3, R4, R13)

### 2.1 Bundling & Three.js Pinning (R4)
- **Graphics API:** **WebGL 2.0** via `THREE.WebGLRenderer` (WebGPU support across Safari/Firefox remains incomplete; WebGL2 is the required production path) [1]. Intercept `webglcontextlost` with `e.preventDefault()` and cleanly restore/reload state on `webglcontextrestored`.
- **Bundler & Version Pin:** Bundle via **Vite + TypeScript + `vite-pwa`** (Workbox). Pin the latest **Three.js `r18x`** and matching **`@types/three`** in `package.json` at project start (hard floor: `r163`). Import addons via `three/addons/...`. Zero runtime CDN `<script type="importmap">` URLs in production HTML.
- **Service Worker Update Strategy:** Configure `vite-pwa` with `registerType: 'prompt'` and display an in-game **"Update available — reload"** toast between runs. **Never auto-reload mid-run.**
- **Deploy Target & Size:** Primary deploy on **Netlify** (with **Cloudflare Pages** as secondary option); keep total cached PWA assets under **50 MB**.

### 2.2 Fixed-Timestep Simulation & Seeded Determinism (R3)
- **Fixed Loop:** Decouple simulation from `requestAnimationFrame` cadence:
  - Read monotonic time via `performance.now()`.
  - Clamp `frameDelta <= 0.25` s and cap inner substeps (max `5` steps/frame) to prevent spiral-of-death on tab resume.
  - Advance physics, AI, cooldowns, **Chrono Slow time-dilation**, and **hit-stop freeze-frames** in fixed `FIXED_DT = 1 / 60` (`16.67 ms`) increments.
  - Interpolate visual transforms between `prevState` and `currState` using `alpha = accumulator / FIXED_DT`.
- **Determinism:** All gameplay randomness (wave spawns, loot drops, Gem Shrine card drafts) must go through `src/sim/rng.ts` (seeded PRNG, e.g., `mulberry32`). **`Math.random()` is banned in `src/sim/`** (enforced via ESLint rule).

### 2.3 Performance Budgets & GPU Memory Disposal (R13)
Measured on the **weakest test iPad (Safari, Home Screen standalone mode)**:
- **Frame rate:** `≥ 55 fps` sustained over 5 minutes of continuous play.
- **Draw calls:** `≤ 150` draw calls/frame in gameplay (use `InstancedMesh` for identical props/particles, `BatchedMesh` for shared-material varied meshes, `mergeGeometries` for static arena geometry; set `matrixAutoUpdate = false` on static objects).
- **Bundle & Load:** Main JS `≤ 1.5 MB` gzipped; first playable `≤ 4 s` on a typical home connection.
- **Pixel Ratio:** Cap DPR at `Math.min(window.devicePixelRatio, 2)`.
- **Memory & Disposal:** Explicitly call `.dispose()` on every removed `BufferGeometry`, `Material`, and `Texture` during biome/scene transitions. `renderer.info.memory` (`geometries`, `textures`) must remain **flat across 20 consecutive level/biome reloads**.

---

## 3. Web PWA, iOS Safari Constraints & Persistence (R3, R10, R11, R12)

### 3.1 Input, Required States & Settings (R10)
- **Input Abstraction (`src/input/`):** Exposes semantic actions (`move`, `attack`, `attackHold`, `dash`, `parry`, `magic`, `chrono`, `pause`) — `src/sim/` never reads raw keyboard, mouse, touch, or gamepad events.
- **Required Game States:**
  `Boot/Loading` · `First Run (no-text visual tutorial room)` · `Title` · `Playing` · `Paused (auto-pause on visibilitychange → hidden)` · `Gem Shrine` · `Settings` · `Game Over` · `Win` · `Error (asset fail / context lost)` · `Returning Player (Continue)`.
- **Settings Menu:**
  - `Master / SFX / Music` independent volume sliders
  - `Sound in silent mode (iOS)` toggle (default: **OFF**)
  - `Reduced motion` toggle (disables camera shake, shortens hit-stop flash)
  - `Colorblind-safe palette` toggle (high-contrast enemy telegraphs & loot shapes/outlines)
  - `CRT Scanlines` toggle & `Touch Controls` override (`Auto / On / Off`)
  - `Export save` (Base64 token) / `Import save`

### 3.2 iOS Safari Viewport & Safe Areas
- Set `<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover" />`.
- Mount canvas full-bleed (`position: fixed; inset: 0; width: 100vw; height: 100dvh`), synchronized against `canvas.clientWidth` / `clientHeight` (avoid `100vh` jumping and never read CSS `env()` into JS via CSS custom properties on cold launch).
- Apply `touch-action: none` and keep all interactive HUD/touch buttons inside `max(20px, env(safe-area-inset-*))` so the HUD stays clear of the Dynamic Island and home indicator in both portrait and landscape.

### 3.3 iOS Web Audio (R11)
- **Respect Silent Switch by Default:** Leave `navigator.audioSession.type` **unset** by default so iOS Safari treats Web Audio as ambient (respecting the hardware Ring/Silent switch and mixing with the player's own music).
- **Opt-In Override:** Only when the user enables Settings → **"Sound in silent mode (iOS)"**, set `if ('audioSession' in navigator) navigator.audioSession.type = 'playback'` (feature-detected Safari-only API) [2].
- **Interruption Recovery:** Check both `AudioContext.state === 'suspended'` and `'interrupted'` and call `audioCtx.resume()` inside user gestures and on `visibilitychange` / `pageshow` [3].

### 3.4 Persistence & Save Schema (R3)
- **Local-First Web Storage:** Saves live in **IndexedDB** (`saves` store), written on stage checkpoint and on `visibilitychange → hidden`.
- **ITP Mitigation:** Call `navigator.storage.persist()` once after the first win (ignore the return value) [4]. After the **2nd session on iOS Safari**, show a one-time dismissible tip: *"Add to Home Screen to keep your progress safe"* (Home Screen web apps maintain a separate counter and are exempt from WebKit ITP's 7-day script-writable storage eviction) [5].
- **No Backend in v1.0:** No accounts, no cookies, no server required for v1.0 launch. (Supabase leaderboards/cloud sync are deferred to post-launch `v1.1` behind a `LeaderboardRepository` interface.)
- **Versioned Save Schema:**
  ```ts
  interface SaveData {
    saveVersion: number; // e.g. 1
    seed: number;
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
    settings: {
      masterVol: number;
      sfxVol: number;
      musicVol: number;
      soundInSilentMode: boolean;
      reducedMotion: boolean;
      colorblindMode: boolean;
      crtEnabled: boolean;
      touchOverride: 'auto' | 'on' | 'off';
    };
    updatedAt: string; // ISO-8601
  }
  ```
- **`migrate(save)`:** Upgrades any older `saveVersion` step-by-step; include one test fixture per version in `tests/fixtures/saves/`.

---

## 4. Milestones & Web Success Metrics Gate (`§G`) (R6)

Every milestone ends with a **playable Netlify deploy**:

1. **M0 — Scaffold (~1 wk):** Vite + TypeScript + Three.js `r18x` pinned, `vite-pwa` (`registerType: 'prompt'`), `CLAUDE.md`/`AGENTS.md`, fixed `1/60s` loop, `src/sim/rng.ts`, input/audio/save interfaces, Playwright WebGL2 smoke test, Netlify deploy.
   - *Exit:* `AC-LOOP-1..3`, `AC-BUILD-1`, `AC-CI-1`.
2. **M1 — Tech Spike / Feel (3 days):** Aegis moveset + **Perfect Parry → Chrono Slow** + hit-stop on physical iPad Safari.
   - *Exit:* Performance budgets met (`≥55 fps`, `≤150` draw calls) on test iPad.
3. **M2 — Vertical Slice (~3–4 wk):** Sky Temple arena, Slime + Imp + Mage, win/lose/retry, no-text tutorial room, pause (`visibilitychange`), Settings menu, `IndexedDB` save + Export/Import, final-feel 16-bit SFX/BGM.
   - *Exit:* Gameplay ACs + `AC-SAVE-1..3`, `AC-AUDIO-1`, `AC-VIEW-1..2`.
4. **M3 — MVP Content:** Remaining 3 biomes (*Magma Forge*, *Frost Sanctum*, *Shadow Keep*), hazards, **Gem Shrine** upgrade draft, remaining enemies (*Golem*, *Beetle*, *Bat*, *Dark Aegis*), 2-phase **Kronos Wyrm-Knight** Boss + Boss BGM, Endless Mode, Knight Skins & Weapons.
   - *Exit:* All MVP content playable; `renderer.info.memory` flat across 20 reloads.
5. **M4 — Web Launch (`v1.0`):** Offline PWA verification, Home Screen tip, itch.io listing, `r/WebGames` & `r/threejs` launch post with gameplay GIF.

### §G — Web Success Metrics Gate (Required Before iOS Port Starts)
- Performance budgets verified on weakest test iPad (`≥ 55 fps`, `≤ 150` draw calls, `≤ 1.5 MB` gzipped, flat memory across 20 reloads).
- **100+ unique players** across Netlify / itch.io.
- **Zero critical** WebGL context-loss, Safari audio lock, or save-corruption bugs open.

---

## 5. Distribution & Monetization (R8)

- **Web (`v1.0`):** Free, no ads, no tracking, no third-party analytics SDKs. Hosted on **Netlify** (Cloudflare Pages secondary); listed on **itch.io**. First 100 players via itch.io + `r/WebGames` + `r/threejs` with a short gameplay GIF.
- **iOS (`v2.0`):** **Paid Premium ($2.99–$4.99, no ads, no IAP)**. Value proposition over free web version: native CoreHaptics feedback, seamless `GCController` hardware support, offline-guaranteed binary, and Apple Game Center leaderboards/achievements.
- **Privacy:** Zero third-party SDKs; App Privacy label **"Data Not Collected"** (unless/until Game Center is enabled, disclosed accurately).

---

## 6. Automated Testing & Release Verification

### 6.1 Headless WebGL2 Playwright Suite (`tests/`)
- Pass `args: ['--enable-unsafe-swiftshader']` in `playwright.config.ts` (never combine with `--disable-gpu`) [6].
- Run against `vite preview` across **desktop (`1280×720`)** and **mobile (`390×844`)** viewports:
  - Assert canvas mounts, WebGL2 context initializes, Title → Playing transition works, Pause/Settings/Export-Save work, and **zero uncaught `pageerror` exceptions** occur.
  - Assert `page.route` HTTP 500 interception renders a clean, non-hanging Error UI.
  - Assert `migrate(save)` unit tests pass for all `tests/fixtures/saves/*.json` fixtures.

### 6.2 Physical iOS Safari Verification
- Cold-start Home Screen PWA launch (offline + online).
- Portrait/landscape rotation under `viewport-fit=cover` — confirm HUD stays within safe-area insets around the Dynamic Island.
- Hardware Silent switch test (silent by default; plays when *"Sound in silent mode"* is enabled).
- Background / lock-screen `AudioContext` `"interrupted"` recovery.
- Physical Bluetooth controller pairing (MFi / Xbox / PlayStation / 8BitDo).

---

## 7. iOS Port (Post-Web Phase — `v2.0`) (R5)

> **Gate:** **Starts only after the web build meets §G success metrics.**

- **Wrapper:** **Capacitor 8.5+** (`@capacitor/ios`, `iOS 15+` deployment target, `Xcode 26+`; re-verify current major at phase start) [7].
- **WKWebView Configuration:**
  1. Set `server: { iosScheme: "https" }` in `capacitor.config.ts`.
  2. Configure `WKWebViewConfiguration` *before* instantiating `WKWebView` (`allowsInlineMediaPlayback = true`, `mediaTypesRequiringUserActionForPlayback = []`).
  3. Call `wkWebView.becomeFirstResponder()` at page load and/or bridge Apple's native `GCController` framework in Swift for reliable Bluetooth/MFi controller input.
  4. Disable native `ScrollView` bounce (`scrollEnabled = false`) and respect safe-area insets.
- **Native Integrations (Guideline 4.2):**
  - **Apple Game Center (`GameKit`):** Prefer a small custom Swift `CAPBridgedPlugin` (community Capacitor 8 forks have low adoption) for silent sign-in, leaderboards, and achievements with graceful guest fallback.
  - **Native Haptics:** Swift `CAPBridgedPlugin` or Capacitor Haptics plugin for sword impacts, parries, and damage.
  - **Native Offline Handling:** Clean offline/retry UI with zero browser chrome.
- **App Store Compliance:**
  - **Guideline 4.7:** Not applicable to a single self-contained game (4.7 governs apps that host external mini-apps). Keep all code self-contained in the binary; **no OTA changes to functionality (Guideline 2.5.2 / PLA §3.3.1(B))**.
  - **Verification:** `npx cap sync ios`, XCUITest Airplane Mode launch, Xcode Instruments memory profiling against iOS Jetsam limits, and versioned App Store Review Notes documenting every native integration.

---

### References
- [1] Three.js WebGLRenderer & WebGL2 Docs — https://threejs.org/docs/#api/en/renderers/WebGLRenderer
- [2] MDN `AudioSession` API — https://developer.mozilla.org/en-US/docs/Web/API/AudioSession
- [3] MDN `BaseAudioContext.state` (`interrupted` / `suspended`) — https://developer.mozilla.org/en-US/docs/Web/API/BaseAudioContext/state
- [4] MDN `StorageManager.persist()` — https://developer.mozilla.org/en-US/docs/Web/API/StorageManager/persist
- [5] WebKit Tracking Prevention (ITP & Home Screen Web Apps) — https://webkit.org/tracking-prevention/
- [6] Three.js / Chromium Headless WebGL2 (`--enable-unsafe-swiftshader`) — https://playwright.dev/docs/test-configuration
- [7] Capacitor iOS Documentation — https://capacitorjs.com/docs/ios
