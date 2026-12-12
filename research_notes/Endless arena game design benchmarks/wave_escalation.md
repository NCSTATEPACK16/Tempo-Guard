# Wave escalation and pacing in endless and wave-survival action games

Benchmark for Tempo Guard's endless mode: wave n has 4+n enemies, enemy HP x(1 + 0.08n), a new type every 5 waves from a roster of 4, no rests, no elites, no modifiers, no endless boss.

Reference values for Tempo Guard, worked out from that formula: HP multiplier 1.4x at wave 5, 1.8x at wave 10, 2.6x at wave 20, 3.4x at wave 30. Enemy count 9 / 14 / 24 / 34 at those waves. Both grow linearly.

Note on access: Fandom wikis (vampire-survivors, riskofrain2, hades, archero) returned HTTP 402, and hallsoftorment.wiki.gg returned 401. Data was taken from the community wikis that did load (brotato.wiki.spellsandguns.com, vampire.survivors.wiki, riskofrain2.wiki.gg, 20minutestilldawn.wiki.gg).

## Q1. How comparable games scale enemy count, HP, damage and speed

### Takeaway
Linear per-wave HP growth is the norm for the "main" run (Brotato, RoR2 per level, VS Endless per cycle). The slope is far steeper than Tempo Guard's 8%, because player power also grows steeply. Every game adds a separate super-linear term once the run passes its intended length, which forces the run to end: a quadratic Endless Factor (Brotato), exponential 1.15^stages (RoR2), or an unkillable Reaper (VS). Speed is usually left flat in the main run and raised only by mutators or endless. Enemy density grows far more than Tempo Guard's 4+n: VS's on-screen minimum goes from 15 to 300 in 29 minutes.

### Cited Findings
**Brotato (20 waves + Endless)**
- Enemy HP = base + (wave − 1) × hp_per_wave, and damage scales the same way with its own per-wave value. Example: the Pursuer has 10 base HP and +24/wave, so it has 250 HP at wave 11 (about 25x its wave-1 HP). — [Brotato Wiki: Enemies](https://brotato.wiki.spellsandguns.com/Enemies)
- Enemy speed does not scale with wave or danger level. Some enemies roll a random speed within a range (Baby Alien 200–300, Fly 325–375). Player base speed is 450. — [Brotato Wiki: Enemies](https://brotato.wiki.spellsandguns.com/Enemies)
- At most 100 enemies can be on screen. Extra spawns despawn a random non-elite enemy. — [Brotato Wiki: Enemies](https://brotato.wiki.spellsandguns.com/Enemies)
- Endless formula (waves 21+): endless_wave = max(0, wave−20); endless_mult = 2.0 + max(0, (wave−35)×0.2); Endless_factor = (endless_wave×(endless_wave+1)/2)/100 × endless_mult. The factor is 0.02 at wave 21, 1.10 at wave 30, 2.40 at wave 35 and 6.30 at wave 40. — [Brotato Wiki: Endless Mode](https://brotato.wiki.spellsandguns.com/Endless_Mode)
- Endless damage = Damage×(1+EF), so +110% at wave 30. Endless max HP = HP×(1+EF×2.25), so +248% at wave 30. Endless speed = Speed×(1+min(1.75, EF/13.33)), capped at +175% (275% of base) from about wave 51. — [Brotato Wiki: Endless Mode](https://brotato.wiki.spellsandguns.com/Endless_Mode)
- Danger 5 adds +40% enemy HP and damage. Danger 1 adds more enemies. Higher danger levels make some enemies appear earlier: one listed as "13 D1:8" arrives at wave 13 on Danger 0 but wave 8 on Danger 1+. — [Brotato Wiki: Enemies](https://brotato.wiki.spellsandguns.com/Enemies)

**Vampire Survivors**
- Enemy HP can carry an "HP x Level" modifier, which multiplies its health by the player's level at the moment it spawns. Death's HP is reportedly 655,350 × player level. That figure is a secondhand quote of the wiki in a Steam thread. — [Steam discussion](https://steamcommunity.com/app/1794680/discussions/0/3194745319522985116)
- Curse (base 100%, uncapped) raises enemy speed, health, wave frequency and wave quantity by the curse percentage. Spawn interval is divided by total curse. Enemies on screen are hard-capped at 500. — [VS Wiki: Curse](https://vampire.survivors.wiki/w/Curse)
- Mad Forest per-minute minimum enemy counts and spawn intervals: 0:00 min 15 at 1.0 s; 1:00 min 30; 10:00 0.5 s; 15:00 min 100 at 0.1 s; 20:00 min 100 at 0.1 s; 29:00 min 300 at 0.1 s; 30:00 the Reaper (clears the screen, one more Reaper each minute after). — [VS Wiki: Mad Forest](https://vampire.survivors.wiki/w/Mad_Forest)
- Endless mode, per cycle after the first: enemies gain +100% of base HP, +50% spawn frequency and quantity, +25% damage, and the player's maximum incoming-damage cap drops by 1. — [VS Wiki: Endless](https://vampire.survivors.wiki/w/Endless)
- Hyper mode: +65–75% move speed for both player and enemies, +15–25% projectile speed, +50% gold. Inverse mode: enemies start at +200% HP and gain +5% HP and +0.5 move speed per minute. The page conflicts on speed: the update history says "1% movement speed every 2 minutes". — [VS Wiki: Endless](https://vampire.survivors.wiki/w/Endless)

**Risk of Rain 2 (continuous time-based director)**
- coeff = (playerFactor + minutes × timeFactor) × stageFactor, where playerFactor = 1 + 0.3×(players−1), timeFactor = 0.0506 × difficultyValue × players^0.2 (Drizzle 1, Rainstorm 2, Monsoon 3), and stageFactor = 1.15^stagesCompleted. — [RoR2 Wiki: Difficulty](https://riskofrain2.wiki.gg/wiki/Difficulty)
- Enemy level = 1 + (coeff − playerFactor)/0.33. Each level adds +30% of base HP and +20% of base damage (for example, Greater Wisp: 750 HP +225/level, 15 dmg +3/level). Level caps at 99. — [RoR2 Wiki: Difficulty](https://riskofrain2.wiki.gg/wiki/Difficulty)
- The difficulty bar has 9 named tiers (Easy → HAHAHAHA), each about +1 coeff. Calculated from the formula for solo play with no stages cleared, reaching coeff 2 takes about 19.8 min on Drizzle, 9.9 on Rainstorm and 6.6 on Monsoon. — [RoR2 Wiki: Difficulty](https://riskofrain2.wiki.gg/wiki/Difficulty) (derived)

**20 Minutes Till Dawn**
- The spawn system is per "session": SpawnCD seconds between spawn attempts, up to a max count. The count is multiplied by the darkness modifier and rounded down. — [20MTD Fandom (via search snippet)](https://20-minutes-till-dawn.fandom.com/wiki/Enemies)
- Forest base HP ranges: Tentacle Monster 24–250, Sploder 30–400, Lurker 50–500, Lamprey 60–500, Elder (elite) 1000, Winged Terror (elite) 18000, Shub-Niggurath (boss) 2500, Shoggoth (boss) 35000. The ranges suggest roughly 10x HP growth over a 20-minute run. — [20MTD Fandom: Forest](https://20-minutes-till-dawn.fandom.com/wiki/Forest)

### Inferences
- Tempo Guard's +8% HP per wave is very flat by comparison. Brotato's Pursuer gains 240% of its base HP per wave; RoR2 Monsoon solo gains about 90% of base HP every ~6.6 minutes (3 levels) before the 1.15^stage multiplier. Tempo Guard's curve is only flat-but-OK if the player gets almost no power growth between waves. With in-run upgrades, it will feel easier over time.
- Enemy-count growth (4+n) is also gentle. Survivors-likes treat density as the main pressure lever (VS 15 → 300 minimum). Arena brawlers like Hades use small counts (see Q2), so for a melee/parry game a count cap (for example 12–20 simultaneous) with HP/behavior escalation fits better than raw count.
- The recurring pattern is a linear main curve plus a super-linear "endless" term that starts after a target length. Brotato's is quadratic then accelerating; RoR2's is exponential per stage.

### Gaps
- Halls of Torment, Soul Knight, Magic Survival, Death Must Die, Archero and Survivor.io per-minute or per-wave stat formulas were not found (wikis blocked or no datamine located).
- No source gave exact Brotato enemy counts per wave or horde-size multipliers.

## Q2. Wave length and structure: duration, breathers, shops, elites, bosses, modifiers

### Takeaway
Successful games mark time with a fixed beat: a shop after every wave (Brotato), a boss or treasure every minute plus set-piece events every 5 minutes (VS), bosses at 5/10/15 minutes (Survivor.io), and bosses every 10 waves in endless (Brotato, Archero). Elites appear in the back half of a run and give a big reward. Tempo Guard has none of these beats.

### Cited Findings
- Brotato wave durations: waves 1–9 run 20, 25, 30 … 60 s (+5 s per wave). Wave 20 (boss) runs 90 s. Every endless wave runs 60 s. A shop sits between every wave. — [Brotato Wiki: Enemies](https://brotato.wiki.spellsandguns.com/Enemies); [Brotato Wiki: Endless Mode](https://brotato.wiki.spellsandguns.com/Endless_Mode)
- Brotato challenge waves: none on Danger 0–1. On Danger 2–3, one at wave 11 or 12. On Danger 4–5, three at waves 11/12, 14/15 and 17/18. Waves 11/12 and 14/15 are Horde (40%) or Elite (60%); 17/18 is always Elite. The incoming type is previewed in the shop. — [Brotato Wiki: Elite and Horde Waves](https://brotato.wiki.spellsandguns.com/Elite_and_Horde_Waves)
- A Brotato elite drops a Legendary crate and heals 100 HP, and an elite does not repeat within a run. Horde waves drop 35% fewer materials per enemy but more in total. Elites spawn at 75% HP on waves 11–12, have 700–750 base HP, and change behavior at HP thresholds or timers (for example, Rhino at 60% HP or 25 s). — [Brotato Wiki: Elite and Horde Waves](https://brotato.wiki.spellsandguns.com/Elite_and_Horde_Waves); [Brotato Wiki: Enemies](https://brotato.wiki.spellsandguns.com/Enemies)
- Brotato wave-20 boss: Predator or Invoker at random, 29,250 base HP. In endless, every 10th wave (30, 40, 50…) has both bosses. Endless runs 0–3 elite waves per 10-wave block, each block adds +1 elite to elite and boss waves, and horde waves stop after wave 20. — [Brotato Wiki: Endless Mode](https://brotato.wiki.spellsandguns.com/Endless_Mode)
- VS Mad Forest: a boss with a treasure chest at most minute marks (1:00 Glowing Bat, 5:00 Mantichana, 10:00 Giant Mantichana, 15:00 Giant Werewolf, 20:00 Giant Mummy, 25:00 Giant Blue Venus). Set-piece events: Flower Wall at 10, 15 and 25 min; Bat Swarms at 20 and 29 min. Density sometimes drops when a new phase starts (min 30 at 1:00 → 10 at 5:00), which creates breathers. — [VS Wiki: Mad Forest](https://vampire.survivors.wiki/w/Mad_Forest)
- VS stages have soft time limits of 15, 20 or 30 minutes. At the limit, the Reaper spawns and one more is added each minute. In Endless mode the waves restart (a "cycle") with buffs instead. — [VS Fandom: The Reaper (via search)](https://vampire-survivors.fandom.com/wiki/The_Reaper); [VS Wiki: Endless](https://vampire.survivors.wiki/w/Endless)
- Survivor.io Chapter 2 is about 15–16 min, with an elite around 2 min and bosses at 5, 10 and 15 min (fan guides). — [simplegameguide](https://simplegameguideorg.pages.dev/how-to-beat-chapter-2-survivor-io)
- Archero 2 chapters run about 50 stages with a boss every 10 (Chapter 54 guide), and angel blessings (heal or buff) usually come before bosses. Original Archero's Land of Doom has angel-only rooms at stages ending in 2, 4, 7 and 9. — [theriagames (search results)](https://theriagames.com/?p=107780); [Archero Fandom: Land of Doom](https://archero.fandom.com/wiki/Land_of_Doom)
- Director-style pacing: high-intensity waves alternate with lulls. A "breather" is a short window with almost no idle enemies, no waves, no specials and no mini-bosses (Space Marine 2 director reference). — [Megacrush Runtime Spawner docs](https://megacrush.gitbook.io/megacrush-unity-assets/runtime-spawner/runtime-spawner-user-manual/scriptable-objects/intensity-profile); [SM2 modding: spawn director](https://spacemarine2-modding.prismray.io/guides/modder_reference/enemy_spawn_director/)

### Inferences
- A cadence matching the genre for Tempo Guard: a breather or upgrade pick after each wave (Brotato-style shop), an elite wave every 3–5 waves, and a boss every 10 waves (Brotato endless, Archero). Waves can grow from about 20 s to about 60 s, then hold.
- Elites with HP-threshold behavior changes and a guaranteed big reward are a cheap way to add variety from an existing roster (for example, an "armored" or "enraged" version of the beetle).
- The quest boss could be reused as the wave-10/20/30 endless boss, with HP scaled by the endless factor.

### Gaps
- No usable data on Hades encounter structure (waves per chamber, armored elites from the Benefits Package condition). Hades wiki pages were blocked or 404.
- Halls of Torment boss and Lord minute marks, and Soul Knight floor/boss cadence, were not retrieved.

## Q3. Roster size and how enemy types are introduced

### Takeaway
Comparable games ship about 20 regular enemy types per biome plus elites and bosses, and introduce new types on a time or wave schedule (VS adds new types almost every minute). A roster of 4 sits an order of magnitude below the benchmarks. Variants (giant, elite, faster or recolored versions) are the standard way to stretch a roster.

### Cited Findings
- Brotato Crash Zone has about 22 regular enemies, 8 elites and 2 bosses; the Abyss DLC has about 23 regular, 9 elites and 2 bosses. — [Brotato Wiki: Enemies](https://brotato.wiki.spellsandguns.com/Enemies)
- Brotato enemies unlock on a wave schedule, and higher danger levels move some earlier (for example, wave 13 → wave 8). — [Brotato Wiki: Enemies](https://brotato.wiki.spellsandguns.com/Enemies)
- VS Mad Forest has about 19 distinct enemy entries over 30 min. That count comes from the wave table and includes Giant variants, which are reskins or upscales of base types (Mantichana → Giant Mantichana, Werewolf → Giant Werewolf). — [VS Wiki: Mad Forest](https://vampire.survivors.wiki/w/Mad_Forest)
- 20MTD Forest has 4 small enemy types, 2 elites and 2 bosses in one 20-minute run. Variety comes from darkness modifiers rather than roster size. — [20MTD Fandom: Forest](https://20-minutes-till-dawn.fandom.com/wiki/Forest)

### Inferences
- 20 Minutes Till Dawn shows a small roster can carry a run of about 20 minutes. Its run is short and capped, and the elites and bosses add variety. Tempo Guard's 4 types with no elites or bosses in endless is thinner than even 20MTD's 8 entries.
- A practical target: 4 base types, plus elite variants of each (4), plus 1–2 endless bosses, plus mixed compositions (a shooter behind charging beetles) gives about 10 distinct threats without new models.

### Gaps
- No design source gives an explicit "minimum roster for variety" number. The figures above are observations, not stated guidance.

## Q4. Avoiding sameness in endless, and guaranteeing the run ends

### Takeaway
Variety comes from stacking opt-in difficulty modifiers (Darkness 1–15, Danger 0–5, Curse, Hyper/Inverse, Hades' Pact with up to 63 Heat), cycling stage phases, and rotating set-piece events. The end is guaranteed by a super-linear term (quadratic or exponential) or by a hard enforcer (the Reaper).

### Cited Findings
- 20MTD Darkness levels stack one rule each: D1 small enemies spawn +25% more often; D2 small enemies +25% HP; D3 elites +50% HP; D4 bosses +50% HP; D5 elites deal 2x damage; D6 bosses deal 2x damage; D7 small enemies +15% speed; D8 elites +25% speed; D9 one fewer upgrade choice; D10 small enemies deal 2x damage in the last 5 min; D11 −15% XP; D12 small enemies +50% more HP (75% total); D13 elites +75% more (125% total); D14 bosses +100% more (150% total); D15 bosses attack 80% more often. — [20MTD Wiki: Darkness](https://20minutestilldawn.wiki.gg/wiki/Darkness)
- 20MTD Endless mode always runs at Darkness 0. — [20MTD Wiki (via search)](https://20minutestilldawn.wiki.gg/wiki/Modes)
- Hades Pact of Punishment has 15 conditions (16 in Hell Mode) that can be combined freely, up to 63 Heat. Some conditions change boss fights (all three Furies; a smaller Hydra arena). — [Hades Fandom: Heat (via search)](https://hades.fandom.com/wiki/Heat); [Prima Games](https://primagames.com/gaming/hades-guide-pact-of-punishment-modifiers-heat)
- The ways each game ends a run: Brotato's quadratic endless factor (HP +248% at wave 30, rising faster from wave 35); RoR2's 1.15^stages; VS's Reaper (one per minute after the limit, clears the screen) or Endless cycles (+100% HP, +50% spawns, +25% damage, damage cap −1 each cycle). — [Brotato Wiki: Endless Mode](https://brotato.wiki.spellsandguns.com/Endless_Mode); [RoR2 Wiki: Difficulty](https://riskofrain2.wiki.gg/wiki/Difficulty); [VS Wiki: Endless](https://vampire.survivors.wiki/w/Endless)
- Brotato endless raises shop prices with the endless factor (×(1+EF/5)) and reroll costs too, so the player's economy is squeezed as enemies grow. — [Brotato Wiki: Endless Mode](https://brotato.wiki.spellsandguns.com/Endless_Mode)

### Inferences
- Tempo Guard could adopt a 20MTD-style stacking ladder (one readable rule per level). It suits a small roster because every rule reuses existing enemies.
- To guarantee an end without the player feeling it as an arbitrary wall, switch on a Brotato-like quadratic term after a target wave (for example, wave 20): HP multiplier × (1 + k·m(m+1)/2) with m = waves past the target.

### Gaps
- Biome swaps in endless (for example, Soul Knight, Halls of Torment) were not documented here.

## Q5. Run and session length targets, especially mobile

### Takeaway
Standard runs cluster at 15–30 minutes (VS 15/20/30, 20MTD 20, Survivor.io about 15, Brotato about 20 waves, roughly 15–20 minutes worked out from its wave durations). Mobile session data varies a lot by source: medians of 5–9 minutes (GameAnalytics) against action-genre averages of about 44 minutes (Adjust).

### Cited Findings
- VS stages have soft limits of 15, 20 or 30 min. — [VS Fandom (via search)](https://vampire-survivors.fandom.com/wiki/The_Reaper)
- 20 Minutes Till Dawn's standard run is 20 min (title and mode). Endless has no time limit. — [20MTD Wiki: Modes (via search)](https://20minutestilldawn.wiki.gg/wiki/Modes)
- Survivor.io chapters run about 15–16 min, with bosses at 5, 10 and 15 min. — [simplegameguide](https://simplegameguideorg.pages.dev/how-to-beat-chapter-2-survivor-io)
- Brotato is 20 waves. Waves 1–9 sum to 360 s, waves 10–19 are listed only as "<" (exact durations not stated), and wave 20 is 90 s. A full run is roughly 15–20 min of combat plus shop time. — [Brotato Wiki: Enemies](https://brotato.wiki.spellsandguns.com/Enemies) (total estimated)
- GameAnalytics 2025 benchmarks: top-tier mobile games' average session is about 8–9 min; median tier about 5–6 min. — [GameDev Reports summary of GameAnalytics 2025](https://gamedevreports.substack.com/p/gameanalytics-mobile-gaming-benchmarks)
- Adjust Gaming App Insights reports action-game sessions of about 43.8 min (another summary says 45.15) and an overall gaming average of 30.75 min. Its method (app-level averages) differs from GameAnalytics'. — [GameDev Reports: Adjust 2026](https://gamedevreports.substack.com/p/adjust-gaming-app-insights-report)

### Inferences
- For a mobile PWA, a natural run target of about 10–15 min, with checkpoints (boss every 10 waves) roughly every 5 min, fits both survivors-like norms and the 5–9 min median mobile session. At about 30–45 s per wave plus a breather, 20 waves is about 12–15 min.

### Gaps
- No session-length data specific to survivors-likes on mobile was found. The Adjust and GameAnalytics figures are genre-wide or market-wide and conflict in method.
