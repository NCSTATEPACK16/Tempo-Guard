# CHRONO KNIGHT — Product Requirements & Engineering Specification (PRD)

**Document Purpose:** Model-agnostic Product Requirements Document (PRD) and Technical Architecture Specification for **CHRONO KNIGHT**, designed so any LLM coding agent (Gemini, Claude Code, etc.) or human engineer can implement, verify, and ship the full standing **Web PWA (Phase 1)** and **iOS App Store Release (Phase 2)** cleanly.

---

## 1. Executive Summary & Vision

**CHRONO KNIGHT** is a 3D SNES-throwback action-RPG roguelite arena game inspired by *The Legend of Zelda: A Link to the Past*, *Link's Awakening (Switch)*, and *Secret of Mana*. Players control **Aegis**, a procedurally generated articulated 3D knight, battling escalating waves of enemies across shifting elemental biomes, smashing clay pots for loot, parrying projectiles, spending Emerald Gems at the **Gem Shrine** between stages, and defeating the **Kronos Wyrm-Knight** before unlocking **Endless Chrono Mode**.

- **Platforms:**
  - **Phase 1 (Web PWA):** Desktop browsers (Chrome, Safari, Firefox, Edge) + iPad/iPhone Safari, hosted on **Netlify** (primary) with **Cloudflare Pages** as a secondary deployment target.
  - **Phase 2 (iOS App Store):** Self-contained **Capacitor v7 (`@capacitor/ios`)** native wrapper (`WKWebView`) with Game Center, native haptics, and `GCController` support.
- **Inputs:** First-class parity across **Bluetooth/USB Gamepads** (Xbox, DualSense, Switch Pro, MFi, 8BitDo), **Keyboard + Mouse**, and **Multi-Touch Virtual Controls** (iPad/iPhone).
- **Zero-External-Asset Core:** All 3D characters, props, textures, and 16-bit chiptune audio/SFX are procedurally generated in TypeScript/WebGL/Web Audio so bundle size stays tiny and offline caching is instantaneous.

---

## 2. Current Baseline (Prototype v0.1)

An initial playable prototype already exists in `chrono_knight/` (pure ES modules + Three.js `0.170.0` import map):
- `index.html`: Responsive HUD, title/pause/victory overlays, CRT scanline toggle, touch controls.
- `src/characters.js`: Procedural articulated 3D models (`createHeroModel`, `createSlimeModel`, `createImpModel`, `createMageModel`, `createGolemModel`, `createBossModel`, `createPotModel`, `createLootModel`).
- `src/audio.js`: `RetroAudio` Web Audio 16-bit synthesizer (looping BGM + 13 retro SFX).
- `src/input.js`: `InputManager` (Gamepad API + Keyboard/Mouse + Pointer-captured Touch Stick).
- `src/world.js`: `buildArena` (`27x27` Sky Temple Courtyard, pillars, flickering torches, starfield).
- `src/main.js`: 5-stage wave loop, 3-hit combo, hold-to-charge Spin Attack, Dash Roll, Star-Bolt, Chrono Nova, floating damage numbers, screen shake.

**Phase 1 migrates this prototype into a production Vite + TypeScript + `vite-pwa` architecture** while delivering the full v1.0 feature set below.

---

## 3. Release Phasing & Milestones

### Phase 1: Full Web PWA (`v1.0` — Netlify / Cloudflare Pages)
1. **M1 — Engine & Build Migration:** Vite + TypeScript + `vite-pwa` (Workbox `/sw.js`), Three.js `r170+` (pinned `three` + `@types/three`), fixed `1/60s` simulation accumulator, object pooling, strict GPU `.dispose()`, `webglcontextlost` recovery, Playwright WebGL2 CI.
2. **M2 — Combat Polish & Shield Parry:** Hit-stop freeze-frames (inside fixed loop), ribbon/mesh sword trails, dash afterimages, **Shield Block & Timed Projectile Parry**, and clear enemy attack telegraphs (ground decals + audio windup).
3. **M3 — Roguelite Progression, Biomes & Unlocks:** Between-stage **Gem Shrine** (3-card upgrade draft), 4 elemental biomes with arena hazards, 3 new enemy archetypes, Boss Phase 2 + Boss BGM track, **Endless Chrono Mode**, and unlockable **Knight Skins & Weapons**.
4. **M4 — Persistence & Supabase Integration:** Local `IndexedDB` cache + **Exportable/Importable Save Token** (mitigating Safari's 7-day ITP eviction), plus a clean `LeaderboardRepository` adapter wired to **Supabase** for global high scores and optional cloud save sync (`v1.1`).

### Phase 2: iOS App Store Release (`v2.0` — Capacitor `WKWebView`)
1. **M5 — Native Shell & Compliance:** `@capacitor/ios` (v7+, Xcode 16+), `server: { iosScheme: "https" }`, `WKWebViewConfiguration` media playback flags, `becomeFirstResponder()` / `GCController` bridge, native `scrollEnabled = false` + safe-area handling.
2. **M6 — Native Integrations & App Review Readiness:** Apple **Game Center** (`GameKit`) silent auth + leaderboards/achievements, native **CoreHaptics / `@capawesome/capacitor-haptics`**, native offline/Airplane Mode UI, Xcode Instruments Jetsam memory profiling, and App Store Review Notes (Guidelines 4.2, 4.7, 2.5.2, PLA §3.3.1(B)).

---

## 4. Gameplay & Feature Specification (v1.0)

### 4.1 Core Game Loop (Roguelite Arena + Endless Mode)
- **Main Quest (Stages 1–5):**
  - Stage 1: *Sky Temple Courtyard* — Slimes, Magma Slimes, Clay Pots.
  - Stage 2: *Magma Forge* — Clockwork Imps, Magma Slimes, Armored Beetles + lava border/fire geysers.
  - Stage 3: *Frost Sanctum* — Wisp Mages, Bomber Bats, Imps + low-friction ice patches & icicle telegraphs.
  - Stage 4: *Shadow Keep* — Crystal Golems, Wisp Mages, Dark Knight mini-boss + moving sawblades & spike traps.
  - Stage 5: *Kronos Throne* — **Kronos Wyrm-Knight** (2-Phase Boss: Phase 2 at <50% HP triggers faster attacks, radial + spiral orb barrages, and dedicated Boss BGM).
- **Endless Chrono Mode (Unlocked after Stage 5 Victory):**
  - Infinite scaling waves cycling biomes every 3 stages, with periodic mini-bosses and score multiplier escalation for leaderboard competition.

### 4.2 Combat & Controls
| Action | Gamepad (Standard) | Keyboard / Mouse | Touch | Mechanic Spec |
| :--- | :--- | :--- | :--- | :--- |
| **Move** | Left Stick / D-Pad | `WASD` / Arrows | Virtual Stick | 360° movement; 0.18 stick deadzone |
| **Slash / Spin** | `A` / Cross | `Space` / `J` / LMB | `A` Button | Tap = 3-hit combo; Hold `>=0.55s` = 360° Spin Attack |
| **Dash Roll** | `B` / Circle | `Shift` / `K` / RMB | `B` Button | 0.20s burst with invulnerability frames (i-frames) + afterimage |
| **Star-Bolt** | `X` / Square | `E` / `L` | `X` Button | 18 MP; piercing arcane projectile |
| **Chrono Nova** | `Y` / Triangle | `Q` / `R` | `Y` Button | 45 MP; radial AoE shockwave + knockback |
| **Shield / Parry** | `L1` / `LB` / `LT` | `C` / `F` | `SHIELD` Btn | Hold = Block (75% dmg reduction, costs stamina/MP); Tap within `180ms` of impact = **Perfect Parry** (0 dmg, reflects projectiles at 2x speed/dmg + 50ms hit-stop!) |
| **Pause** | `Start` / `Options` | `P` / `Esc` | `II` Button | Pauses fixed-step simulation & dims audio |

### 4.3 Between-Stage Gem Shrine (Roguelite Upgrade Draft)
After clearing each stage (except Stage 5 victory), a **Gem Shrine** modal/overlay appears offering **3 randomized Upgrade Cards** purchasable with collected Emerald Gems (`♦`) (plus 1 free reroll):
- **Heart Container (+1 Max ♥ & Full Heal)**
- **Twin Star-Bolt** (fires 2 angled bolts)
- **Chain Lightning** (sword finishers arc lightning to 2 nearby enemies)
- **Chrono Edge** (+25% sword reach & damage)
- **Mirror Aegis** (wider parry window + reflected orbs explode on impact)
- **Swift Boots** (+15% move speed & shorter dash cooldown)
- **Vampiric Gems** (every 10 gems collected restores 1/2 heart)

### 4.4 Biomes, Hazards & New Enemies
- **Biomes:** Swap floor procedural textures, fog/ambient lighting tint, and arena hazards cleanly with full `.dispose()` of old biome assets:
  1. *Sky Temple* (safe stone tiles, 4 pillars).
  2. *Magma Forge* (periodic telegraphed fire geysers on marked floor runes).
  3. *Frost Sanctum* (ice patches with lower velocity damping).
  4. *Shadow Keep* (timed floor spike traps + patrolling sawblade hazards).
- **New Procedural 3D Enemies:**
  - **Armored Beetle:** Curls into a shell, telegraphs a red line, and charges across the arena (stuns itself if it hits a pillar!).
  - **Bomber Bat:** Flaps overhead, drops pulsing timed bombs with expanding red radius decals.
  - **Dark Aegis (Mini-Boss):** Mirror knight that dashes and fires dark Star-Bolts.

### 4.5 Unlockable Knight Skins & Weapons
Purchased/unlocked with total lifetime Gems or Boss clears (persisted in save data):
- **Skins:** *Azure Aegis* (default), *Solar Gold Armor* (100 Gems), *Shadow Tunic* (Beat Stage 5), *Emerald Hero* (Reach Endless Wave 10).
- **Weapons:** *Chrono Blade* (balanced), *Sunfire Greatsword* (wider arc, slower swing, +damage), *Frostbite Rapier* (faster combo, applies slow).

### 4.6 Audio & Visual Juice
- **Dynamic 16-Bit Music (`RetroAudio`):**
  - Title/Menu theme, Main Adventure BGM, **Boss Phase BGM** (faster tempo, driving bassline), and Victory/Game Over jingles.
  - Pitch randomization (`±6%`) on repeated hit/slash SFX so combat sounds organic.
- **Combat Juice:**
  - **Hit-stop:** `35–60ms` simulation pause on Combo Finisher, Spin Attack, Perfect Parry, and Boss kills (decremented inside the fixed-step accumulator, never `setTimeout`).
  - **Telegraphs:** Glowing red ground circles/lines `0.6s` before Golem slams, Beetle charges, and Boss cleaves.
  - **Pooled VFX:** Pre-allocated particle pools, projectile pools, and floating damage number DOM pools to eliminate GC stutters.

---

## 5. Mandatory Technical Invariants (All LLMs Must Follow)

Every LLM implementing or modifying code in this repository **must** obey these rules derived from `Chrono Knight Web iOS Roadmap.md`:

### 5.1 Bundling, Dependencies & Rendering
1. **No CDN Import Maps in Production:** Bundle via **Vite + TypeScript + `vite-pwa`**. Pin exact matching versions of `three` (`>=0.170.0`) and `@types/three` in `package.json`. Import addons via `three/addons/...`. Generate root-scoped `/sw.js` via Workbox.
2. **WebGL 2.0 (`WebGLRenderer`):** Do not use WebGPU in production yet (Safari/Firefox compatibility gaps). Intercept `webglcontextlost` with `e.preventDefault()` and cleanly restore/reload state on `webglcontextrestored`.
3. **Draw-Call & Fill-Rate Budget:**
   - Target `< 100–150` draw calls/frame (hard cap `< 500`).
   - Use `InstancedMesh` for identical props/particles, `BatchedMesh` for shared-material varied meshes, and `mergeGeometries` for static arena geometry. Set `matrixAutoUpdate = false` on static objects.
   - Cap pixel ratio at `Math.min(window.devicePixelRatio, 2)`. Provide a quality toggle / automatic mobile shadow downgrade (`PCFSoftShadowMap` 1024px on desktop, 512px or blob shadows on low-end mobile).
4. **Strict GPU Memory Disposal:**
   - Explicitly call `.dispose()` on every removed `BufferGeometry`, `Material`, and `Texture` during biome/scene transitions to prevent iOS Jetsam terminations.
   - Expose a debug/CI check verifying `renderer.info.memory` (`geometries`, `textures`) stays flat across repeated stage restarts.

### 5.2 Fixed-Timestep Simulation Loop
1. Decouple simulation from `requestAnimationFrame` cadence:
   - Read monotonic time via `performance.now()`.
   - Clamp `frameDelta <= 0.25` seconds (preventing spiral of death on tab resume); cap inner substeps (e.g., max 5 steps/frame).
   - Advance physics, AI, cooldowns, and **hit-stop timers** in fixed `FIXED_DT = 1 / 60` (`16.67ms`) increments.
   - Interpolate visual mesh transforms between `prevState` and `currState` using `alpha = accumulator / FIXED_DT`.

### 5.3 iOS Safari & WebKit Constraints
1. **Viewport & Safe Areas:**
   - `<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover" />`.
   - Mount canvas full-bleed (`position: fixed; inset: 0; width: 100vw; height: 100dvh`), sync against `canvas.clientWidth`/`clientHeight`, and set `touch-action: none`.
   - Keep all interactive HUD/touch controls inside `max(20px, env(safe-area-inset-*))`. Never read CSS `env()` into JS via CSS custom properties on cold launch.
2. **iOS Web Audio:**
   - On iOS 16.4+/17+, set `if ('audioSession' in navigator) (navigator as any).audioSession.type = 'playback'` so game audio plays even when the hardware Ring/Silent switch is on.
   - Handle **both** `AudioContext.state === 'suspended'` and `'interrupted'` when resuming inside user gestures and on `visibilitychange` / `pageshow`.
3. **Storage & ITP Mitigation (7-Day Eviction):**
   - Treat `IndexedDB` / `localStorage` as a fast local cache only.
   - Implement an **Export/Import Save Token** (compact Base64/JSON string) in v1.0 so players never lose unlocks.
   - Abstract persistence behind a `SaveRepository` and `LeaderboardRepository` interface so **Supabase** (global leaderboards + optional anonymous/auth cloud saves) plugs in cleanly without touching game logic.

### 5.4 Phase 2: Capacitor iOS Wrapper Rules
When scaffolding `ios/` via `@capacitor/ios` (v7+):
1. Set `server: { iosScheme: "https" }` in `capacitor.config.ts` so `WKWebView` serves from `https://localhost` (avoiding CORS/mixed-content failures with Supabase).
2. Configure `WKWebViewConfiguration` *before* instantiating `WKWebView`: `allowsInlineMediaPlayback = true`, `mediaTypesRequiringUserActionForPlayback = []`.
3. Call `wkWebView.becomeFirstResponder()` on load AND/OR bridge Apple's native `GCController` framework in Swift so MFi/Xbox/PlayStation controllers work reliably inside `WKWebView`.
4. Disable native `ScrollView` bounce (`scrollEnabled = false`).
5. Implement **3–5 genuine native iOS integrations** to pass App Store Guideline 4.2:
   - Apple **Game Center** (`GameKit`) silent sign-in, leaderboards, and achievements (with guest fallback).
   - Native **Haptics** (`@capawesome/capacitor-haptics` or custom Swift `CAPBridgedPlugin`) on sword hits, parries, and damage.
   - Native **Offline / Network Retry UI** (zero browser error pages).
   - Hardware **Game Controller** (`GCController`) integration.
6. Ship **100% self-contained** code and assets inside the Xcode binary (complying with Guidelines 4.7 and 2.5.2 + PLA §3.3.1(B); no unreviewed remote JS/OTA feature drops).

---

## 6. Suggested Target Directory Structure (Phase 1)

```text
chrono_knight/
├── index.html
├── package.json
├── tsconfig.json
├── vite.config.ts              # Vite + vite-pwa (Workbox /sw.js)
├── playwright.config.ts        # --enable-unsafe-swiftshader WebGL2 CI
├── public/
│   └── icons/                  # PWA app icons (192x192, 512x512, apple-touch-icon)
├── src/
│   ├── main.ts                 # Bootstrap, fixed-timestep loop, state machine
│   ├── engine/
│   │   ├── Renderer.ts         # WebGL2 setup, DPR cap, context loss, memory monitor
│   │   ├── Pool.ts             # Object pooling (particles, projectiles, damage text)
│   │   └── Disposal.ts         # Recursive Three.js geometry/material/texture disposal
│   ├── game/
│   │   ├── GameState.ts        # Fixed-step simulation state & alpha interpolation
│   │   ├── Combat.ts           # Hitboxes, combo, spin, parry, hitstop, damage
│   │   ├── Upgrades.ts         # Gem Shrine upgrade card definitions & modifiers
│   │   ├── Biomes.ts           # 4 biomes + hazards + wave/endless definitions
│   │   └── Cosmetics.ts        # Unlockable Knight skins & weapon stats
│   ├── entities/
│   │   ├── HeroModel.ts        # Procedural Aegis model + skin/weapon variants
│   │   ├── EnemyModels.ts      # Slime, Imp, Mage, Golem, Beetle, Bat, Dark Aegis, Boss
│   │   └── PropModels.ts       # Pots, loot, shrine, hazard decals
│   ├── input/
│   │   └── InputManager.ts     # Gamepad API + Keyboard/Mouse + Multi-touch stick
│   ├── audio/
│   │   └── RetroAudio.ts       # 16-bit synth, Boss BGM, iOS audioSession & recovery
│   ├── storage/
│   │   ├── SaveManager.ts      # IndexedDB + Export/Import Save Token
│   │   └── LeaderboardRepo.ts  # Local + Supabase adapter interface
│   └── ui/
│       └── HUD.ts              # Safe-area HUD, Gem Shrine modal, Pause/Settings
└── tests/
    └── webgl2.spec.ts          # Playwright headless WebGL2 smoke & state tests
```

---

## 7. Verification & Definition of Done (Checklist)

Before any Phase 1 or Phase 2 milestone is marked complete:
- [ ] **Build & PWA:** `npm run build` succeeds with zero TypeScript errors; `vite-pwa` generates `/sw.js` at root; zero external CDN `<script type="importmap">` URLs remain.
- [ ] **Simulation & Memory:** `frameDelta <= 0.25s` clamped; transforms interpolated by `alpha`; `renderer.info.memory.geometries` and `textures` remain flat across 5+ full game restarts / biome switches.
- [ ] **Automated Playwright Suite:** `npx playwright test` passes on desktop (`1280x720`) and mobile (`390x844`) viewports with `--enable-unsafe-swiftshader`, asserting canvas mount, title → gameplay transition, zero `pageerror` exceptions, and graceful HTTP 500 fallback.
- [ ] **Physical iOS Safari Check:** Cold-start Home Screen PWA launch, portrait/landscape rotation under `viewport-fit=cover`, Silent switch audio playback (`audioSession.type = 'playback'`), background/lock-screen `"interrupted"` recovery, and Bluetooth controller pairing.
- [ ] **Phase 2 (Capacitor iOS) Gate:** `npx cap sync ios`, `iosScheme: "https"`, Airplane Mode native offline UI test, Xcode Instruments Jetsam memory profiling, `GCController` / `becomeFirstResponder()` controller test, and complete App Store Review Notes.
