# CHRONO KNIGHT — Deep Research & Expansion Brief

## 1. Project Overview
**CHRONO KNIGHT** is a zero-build, browser-based **3D SNES-throwback Action-RPG Arena Game** built with **Three.js (`0.170.0` ES Modules)**, procedural 3D articulated characters, a procedural 16-bit Web Audio synthesizer, and unified controls for **Laptop (Keyboard/Mouse + Gamepad)** and **iPad Safari (Bluetooth/MFi Gamepad + Multi-Touch Virtual Stick)**.

- **Target Vibe:** *The Legend of Zelda: A Link to the Past* / *Link's Awakening (Switch remake)* / *Secret of Mana* — toyetic 3D low-poly/chibi proportions, vibrant emissive accents, snappy combat, pot-smashing, and 16-bit chiptune audio.
- **Tech Constraints:** Pure HTML/CSS/ES6 Modules (`<script type="importmap">`), no bundler required, no external 3D `.glb` or `.mp3` assets (everything is procedurally generated in code so it runs instantly on any laptop or iPad over a local HTTP server).

---

## 2. Current Architecture & File Map
Located in `chrono_knight/`:

- `index.html`
  - Mobile/iPad-safe viewport (`viewport-fit=cover`, `user-scalable=no`, `touch-action: none`).
  - HUD: Heart containers (`#hearts-row`), Mana bar (`#mana-fill`), Spin-Charge bar (`#charge-wrap`), Stage badge, Boss HP bar (`#boss-bar-container`), live Gamepad connection badge (`#gamepad-badge`), CRT scanline toggle (`#crt-overlay`), SFX mute toggle, Pause, and Touch Controls toggle.
  - Overlays: `#title-overlay` and `#end-overlay` (Pause / Victory / Game Over).
- `src/audio.js` (`RetroAudio`)
  - Web Audio API synthesizer with iOS Safari unlock on user gesture.
  - 32-step looping heroic chiptune BGM (`square` lead + `triangle` bass + filtered noise hi-hat).
  - Procedural SFX: `playSlash`, `playSpinAttack`, `playChargeReady`, `playDash`, `playMagic`, `playNova`, `playHit`, `playEnemyPop`, `playHurt`, `playPickup`, `playPotBreak`, `playStageClear`, `playBossRoar`.
- `src/characters.js`
  - Procedural articulated 3D models with named pivot groups for animation:
    - `createHeroModel()` ("Aegis"): torso, chest crystal, plumed helmet, glowing eyes, billowing `capePivot`, shield, energy blade (`weaponPivot`), and foot `chargeRing`.
    - `createSlimeModel(variant)` (`green` / `magma`): translucent glossy dome, glowing core, squash-and-stretch body.
    - `createImpModel()`: horned brawler with spear and articulated legs/arms.
    - `createMageModel()`: floating hooded caster with orbiting arcane octahedron.
    - `createGolemModel()`: heavy stone/crystal brute with glowing core and visor.
    - `createBossModel()` ("Kronos Wyrm-Knight"): horned dark-iron colossus, floating pauldrons, crimson core, and greatblade.
    - `createPotModel()` & `createLootModel(type)` (`heart`, `mana`, `gem`).
- `src/input.js` (`InputManager`)
  - Unified polling per frame:
    - **Gamepad API** (`navigator.getGamepads()`): Left Stick (0.18 deadzone) + D-Pad, A/Cross (Attack/Hold Spin), B/Circle (Dash), X/Square (Star-Bolt), Y/Triangle (Chrono Nova), Start (Pause).
    - **Keyboard/Mouse**: `WASD`/Arrows, `Space`/`J`/LeftClick, `Shift`/`K`/RightClick, `E`/`L`, `Q`/`R`, `P`/`Esc`.
    - **Touch**: Auto-shown on touch devices without a paired controller; pointer-captured virtual joystick + 4 action buttons.
- `src/world.js` (`buildArena`)
  - `27x27` (`ARENA_HALF_SIZE = 13.5`) Sky Temple Courtyard with procedural checkerboard stone texture, rotating center Chrono Rune rings, perimeter walls, 4 tactical pillars (circle-collision), flickering torch `PointLight`s, and starfield backdrop.
- `src/main.js`
  - `WebGLRenderer` (`PCFSoftShadowMap`, `ACESFilmicToneMapping`), 3-point + hemisphere lighting, smooth camera follow + screen shake.
  - Combat: 3-hit sword combo, hold-to-charge 360° Spin Attack, Dash Roll with i-frames, Star-Bolt projectile, Chrono Nova AoE, knockback, hit-flash, floating 3D-to-2D damage numbers, and 5 escalating stages ending with the Kronos Wyrm-Knight boss (radial orb ring, dash lunge, cleave shockwave).
- `play.command`
  - Serves `chrono_knight/` on `http://0.0.0.0:8899` for simultaneous laptop and iPad Wi-Fi play.

---

## 3. What We Want From Deep Research & Next-Phase Planning
Please analyze this codebase/architecture and provide **deep, actionable game design, visual polish, and technical implementation recommendations** across these areas:

### A. Combat Feel & SNES "Juice"
1. **Hit-stop / Freeze-frames**: How to cleanly implement 30–60ms hit-stop on heavy finishers, Spin Attacks, and boss hits without breaking `Clock.getDelta()` or camera smoothing.
2. **Sword Trail & VFX**: Upgrading the simple `RingGeometry` slash arc into a dynamic ribbon/mesh-trail or custom shader slash with additive blending, plus dash afterimage ghosts.
3. **Shield / Parry Mechanic**: Giving Aegis's left-arm shield an active purpose (e.g., L1/LB or timed block/parry that reflects Mage/Boss projectiles back—classic *A Link to the Past* / *Ocarina of Time* tennis!).
4. **Enemy Telegraphing**: Clear SNES-style attack windups (glowing ground danger decals, exclamation marks, charging audio cues) before Golem slams, Imp lunges, and Boss cleaves.

### B. Progression, Replayability & RPG Depth
1. **Between-Stage Shop / Shrine Upgrades**: Spending collected Emerald Gems (`♦`) between waves on SNES-style upgrades (e.g., *Heart Container +1*, *Blade Length/Damage*, *Twin Star-Bolts*, *Chain Lightning*, *Vampiric Gems*).
2. **Multi-Biome / Dynamic Arena Variations**: Shifting lighting, floor/pillar themes, or hazards (crumbling tiles, spike traps, ice/lava zones, moving sawblades) across stages or Endless Mode after Stage 5.
3. **Additional Procedural 3D Enemies & Mini-Bosses**: Designing 3–4 new distinct archetypes (e.g., *Armored Beetle* that curls & charges, *Bomber Bat* that drops timed bombs, *Shadow Link / Dark Aegis* mirror duel).
4. **Persistent High Scores & Save State**: `localStorage` leaderboard, unlockable Knight skins/palettes (e.g., *Gold Armor*, *Shadow Tunic*, *Hero of Time Green*), and NG+ / Hard Mode.

### C. Audio & Presentation Polish
1. **Dynamic 16-Bit Music**: Boss-phase BGM track (faster tempo, intense bassline) and Victory/Game Over jingles in `RetroAudio`, plus subtle stereo panning or pitch randomization on repeated SFX so hits never sound robotic.
2. **iPad & Controller Ergonomics**: Haptic feedback (`gamepad.vibrationActuator` where supported), iPad Safari fullscreen/PWA manifest (`apple-mobile-web-app-capable`), and smooth camera framing across 16:9 laptop vs 4:3 iPad aspect ratios.
3. **Performance Optimization**: Object pooling for particles/projectiles/floating damage numbers, shared geometries/materials to minimize GC spikes and draw calls on mobile Safari.

---

## 4. Desired Output Format
Please respond with:
1. **Prioritized Roadmap (Phase 1: High-Impact Polish, Phase 2: Depth & Replayability, Phase 3: Endgame & Content)**
2. **Concrete Technical Designs** (data structures, shader/geometry approaches, and state machine patterns tailored to our zero-build Three.js ES module setup)
3. **Specific Risks & Pitfalls** (especially around iPad Safari WebGL/WebAudio/Gamepad quirks and Three.js memory management).
