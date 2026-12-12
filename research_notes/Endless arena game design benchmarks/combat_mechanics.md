# Melee Arena Combat Mechanics and Enemy Design: Benchmarks for Tempo Guard

Research scope: moment-to-moment combat verbs, parry and dash numbers, enemy archetypes, game feel, boss structure and weapon variety in action roguelites and arena brawlers. Compared against Tempo Guard (3-hit combo, charged spin, 12-tick dash with 30-tick cooldown, block plus 9-tick/150 ms Perfect Parry, swing cuts projectiles, Star-Bolt x3, Chrono Slow, hit-stop 4/8/12 ticks, 12 half-hearts; slime, imp, wisp, beetle, one boss).

Method note: about 20 searches and fetches. Fandom wikis (Hades, Enter the Gungeon) returned HTTP 402 and could not be read, so several frame-data numbers I expected to source are listed under Gaps rather than stated as facts.

## Core verb sets and how weapons/aspects change the moveset

### Takeaway
The reference games share a small core of 4-6 verbs: attack, special, a ranged or utility "cast", dash, and sometimes a meter-gated super. Variety comes from swapping what those same buttons do (weapons and aspects), not from adding buttons. Tempo Guard has more verbs than Hades (attack, charge, dash, block/parry, bolt, Chrono) but only one weapon, so it has breadth without per-run moveset variety.

### Cited Findings
- Hades has 6 Infernal Arms (Stygian Blade, Eternal Spear, Shield of Chaos, Heart-Seeking Bow, Twin Fists, Adamant Rail). Each has 2 alternate aspects plus 1 hidden aspect, so 4 forms per weapon and 24 movesets in total counting the base form. Each weapon is defined by two inputs, Attack and Special. Dash changes some moves, for example the Twin Fists' Special becomes a single hit after a dash. Aspects are unlocked and upgraded with Titan Blood. — [Hades Wiki (wiki.gg): Infernal Arms](https://hades.wiki.gg/wiki/Infernal_Arms)
- In Hades the dash works as a dash-strike combined with attacks, and PC Gamer called it "the real star" of the moveset. — [PC Gamer review, via search summary](https://www.pcgamer.com/hades-review)
- Hades II adds a meter-gated layer. Omega Moves are triggered by holding Attack or Special and releasing once the Magick gauge is full. Holding Dash sprints. Aspects change these verbs: Aspect of Melinoë channels Omega moves 10-30% faster by rank; Aspect of Momus re-fires Omega moves in place up to 3 times at a 4 s delay (rank 1) to 2 s (rank 5), though one guide says 1.5 s; the Sister Blades' Eos aspect grows attacks over 4 s and resets on Sprint. — [Maxroll aspect overview](https://maxroll.gg/hades-2/guides/hades-2-weapon-and-aspect-overview); [Mobalytics Nocturnal Aspects](https://mobalytics.gg/hades-2/wiki/nocturnal-aspects); [GamesRadar Hades 2 aspects](https://www.gamesradar.com/games/hades/hades-2-weapon-aspects)
- Hades II weapon aspects can only be brewed after all five Nocturnal Arms are unlocked, so the game has 5 weapons. — [Vandal: Hades 2 aspects](https://vandal.elespanol.com/en/hades-2/hades-2-how-to-upgrade-weapons-and-unlock-their-aspects.html)
- Dead Cells has 4 loadout slots: 2 weapons (melee, ranged or shield) plus 2 skills (grenades, traps, turrets), on top of roll/dodge and jump. — [Gamepressure Dead Cells weapons/shields](https://www.gamepressure.com/dead-cells/weapons-and-shields/z9a1b5); [PocketGamer tier list](https://www.pocketgamer.com/dead-cells/weapon-tier-list)
- Dead Cells' designers intended a ranged-then-melee exchange: shoot, then dash in to finish. When players didn't play that way, they added ammo that returns on kill. — [Game Developer: how watching people play Dead Cells influenced designers](https://gamedeveloper.com/design/how-watching-people-play-i-dead-cells-i-incorrectly-influenced-its-designers)
- Hyper Light Drifter's specials come from combining dash and attack: pressing both at once, or attacking shortly after dashing. Chain dashing (re-dashing on timing) is practiced up to 100 chains and described as "invaluable against bosses." — [Game Informer: HLD tips from its creators](https://www.gameinformer.com/b/features/archive/2016/07/26/seven-hyper-light-drifter-tips-from-its-creators-and-four-from-us.aspx)
- Beau Blyth, HLD's programmer, described the dash effect as his "claim to fame" in the game. — [Medium/Subpixel: Beau Blyth interview](https://medium.com/subpixelfilms-com/big-stakes-and-small-details-beau-blyth-on-samurai-gunn-hyper-light-drifter-and-the-joys-and-7c6f51cbb8fa)
- Motion Twin spent about 2 years on combat for Windblown (its Dead Cells successor), scrapped it, and rebuilt it in 3 weeks, saying they "need to be able to dare to kill a feature." — [PC Gamer](https://www.pcgamer.com/games/roguelike/for-their-new-roguelite-the-dead-cells-team-scrapped-2-years-of-work-on-combat-and-redid-it-in-just-3-weeks-we-need-to-be-able-to-dare-to-kill-a-feature-when-it-doesnt-work)

### Inferences
- Tempo Guard's 6 verbs (attack/combo, charged spin, dash, block+parry, Star-Bolt, Chrono) already exceed Hades I's 5 (Attack, Special, Cast, Dash, Call). The gap is not verb count but **verb remapping**: a second weapon or "aspect" that redefines attack and charge would bring per-run variety in line with genre norms.
- Hades and HLD both get a lot of depth from **dash-cancel / dash-attack** interactions. Tempo Guard doesn't list a dash-attack or dash-cancel out of the combo. It's worth checking whether the finisher lunge or charged spin can be cancelled by dash, and whether a dash-strike exists.
- Hades II's Omega layer (hold to spend a resource for an enhanced move) is similar to Tempo Guard's charged spin plus Chrono gauge. Tempo Guard could tie a gauge-spending enhanced version to existing inputs instead of adding buttons.

### Gaps
- Soul Knight, Archero and Otherworld Legends: no sourced verb counts found this session. My general knowledge is that Archero has auto-attack while stationary plus movement only, and Soul Knight has shoot + character skill + weapon swap, but these are unverified here.
- Hades I aspect specifics (for example Aspect of Arthur adding a holy aura, Guan Yu's lifesteal Special) could not be read because the per-weapon Fandom pages returned HTTP 402.
- Dead Cells' current item counts conflict: about 50 weapons (Game Developer, 2017-era), versus 56 weapons + 14 shields + 45 skills (GamersDecide, 2021, unverified), versus "over a hundred". No authoritative 2025-26 count was found.

## Parry design and dash/i-frame numbers

### Takeaway
The best-documented benchmark is Sekiro: a 12-frame (200 ms) deflect window at 60 fps, which shrinks to 4 frames and then 0 if the player spams. The reward is posture damage that builds toward a guaranteed kill, plus a short stagger. Tempo Guard's 9-tick (150 ms) Perfect Parry is tighter than Sekiro's base window, and there is no sourced evidence of an anti-spam rule or a posture-style payoff on melee enemies beyond the beetle.

### Cited Findings
- Sekiro's deflect window is 12 frames by default, about 0.2 s before the hit lands. Each recent Guard release shrinks it, down to 4 frames and to 0 if pressed too fast. The penalty resets after 30 frames or on a successful deflect. — [Sekiro Fextralife wiki: Deflection](https://sekiroshadowsdietwice.wiki.fextralife.com/Deflection)
- In Sekiro, a deflect builds the enemy's Posture "by a significant amount" and briefly staggers most enemies, opening a counterattack window. Deflecting several attacks in a short span increases posture damage per deflect. — [Sekiro Fextralife wiki: Deflection](https://sekiroshadowsdietwice.wiki.fextralife.com/Deflection)
- A DSAnimStudio frame analysis (reported second-hand) places Sekiro's deflect at frames 1-12, then block frames 13-36. Some readings of the same wiki cite 30 frames; that figure is an outlier and I treat it as unconfirmed. — [Steam discussion](https://steamcommunity.com/app/814380/discussions/0/1745645926459743476) (community source)
- In Dead Cells, if no attack arrives during a shield's parry window, the player can't block or parry again for 0.6 s. A non-shockwave attack or bomb that hits during the window is fully negated, and the player can keep parrying. — [Dead Cells Wiki: Shields](https://deadcells.gamepedia.com/Shields)
- Hades dash: a guide says you normally get "a few frames of invincibility in the middle of a dash," and Athena's boon substantially extends that window on both sides. Players report that the dash itself has i-frames but the dash-strike does not. — [PC Gamer: 8 things every Hades player should know](https://www.pcgamer.com/hades-guide-tips-and-tricks); [Steam discussion](https://steamcommunity.com/app/1145360/discussions/0/1736635816361430168)
- A game-feel guide suggests hit-stop as skill feedback: about 2 frames for a light jab and about 12 frames for a perfect parry. — [gamejuice: hit-stop frame trick](https://gamejuice.pages.dev/articles/hit-stop-frame-trick) (non-primary)
- In Hades II, blocking while charging Omega moves is bypassed by some attacks, and the game only shows an "UNBLOCKABLE" notice after the fact. A critic calls this a legibility failure. — [nex-3: Hades II Has a Legibility Problem](https://nex-3.com/blog/hades-ii-has-a-legibility-problem/)

### Inferences
- Tempo Guard's 150 ms parry is about 75% of Sekiro's 200 ms. Sekiro supports that window with slow, heavily animated single-target duels. In a multi-enemy arena with a top-down camera, 150 ms is likely on the harsh side unless every parryable attack has a strong, consistent wind-up flash. Consider 10-12 ticks (167-200 ms), or tune per attack.
- Sekiro's anti-spam rule (window shrinks on rapid re-press) and Dead Cells' 0.6 s whiff lockout are both **costs for a missed parry**. Tempo Guard's spec doesn't mention a whiff penalty. Without one, block-mashing may be dominant, because block already gives 50% reduction.
- Sekiro's reward escalates: consecutive deflects do more posture damage and lead to a guaranteed deathblow. Tempo Guard's parry rewards are a reflected shot (1.5x speed), Chrono gauge, and beetle stun. A **posture/stagger meter on all enemies** (or a parry-to-riposte bonus) would make parrying melee attacks pay off, not just parrying projectiles.
- Hades II's "UNBLOCKABLE" complaint is a direct warning: any attack Tempo Guard's parry can't handle needs a distinct pre-attack color or icon (the Sekiro-style "perilous" cue convention), shown before the attack, not after.
- Tempo Guard's dash (12 ticks i-frames = 200 ms; 30-tick = 500 ms cooldown) gives i-frames for the whole dash, which is more generous than Hades' mid-dash-only window. The 500 ms cooldown is a bigger restriction than in Hades, where dash chains are limited by charges instead.

### Gaps
- Exact Hades dash i-frame frame counts, dash cooldown, and the base number of dash charges were not found in a readable source (Fandom returned 402).
- Enter the Gungeon dodge-roll i-frame duration: the wiki.gg page I fetched was about the studio, not the mechanic, and the Fandom page returned 402. Unverified.
- Hollow Knight, Nine Sols and Dead Cells parry windows in milliseconds: no primary frame data found.
- Hyper Light Drifter dash i-frame and chain-timing windows: no developer numbers found.

## Enemy archetype taxonomy

### Takeaway
Design writing agrees that each enemy should **demand a distinct player response**, not just differ in HP or damage. The most commonly cited core set is: rusher/charger, ranged/sniper, tank/shielded, area-denial/bomber, and support (healer/buffer), with summoners and exploders as frequent additions. Tempo Guard covers melee (slime), ranged (imp), caster (wisp) and armored/charger (beetle). It lacks support/buffer, summoner, area-denial/trail-layer, exploder, swarmer and elite modifiers.

### Cited Findings
- Harvey Smith argues enemies should be defined by distinct functions that force a change in player behavior. He criticizes enemies that differ only in stats (damage, HP) because they produce the same reaction every time. His examples: Defender's Lander (a timed-priority target that transforms if ignored), Mutant (erratic headlong rusher), Bomber (passive but leaves a stationary explosive trail you must route around), a land crocodile that is fast in straight lines but slow to turn (beaten by zigzagging), an armored variant immune to the default weapon (forces a weapon swap), and Quake 2's Medic, which heals other enemies and whose role was poorly communicated, so players treated it as a generic tough enemy. — [Game Developer: Designing Enemies With Distinct Functions (Harvey Smith)](https://www.gamedeveloper.com/design/designing-enemies-with-distinct-functions)
- A Game Developer combat-pillars piece lists shield, heavy, sniper and bomber enemies, each tied to a specific player response (for example, a shield enemy challenges the precision of the basic attack), and recommends subclasses for variety. — [Game Developer: The Fundamental Pillars of a Combat System](https://gamedeveloper.com/design/the-fundamental-pillars-of-a-combat-system)
- A tank / damage-dealer / support trinity: the tank draws attention and opens space, the damage dealer snipes from range, and a support heals the tank, which forces target-priority decisions. The article also recommends a visible wind-up before a tank's slam. — [Wayline: Designing Engaging Enemy Archetypes](https://www.wayline.io/blog/designing-engaging-enemy-archetypes)
- How ranged and melee attacks are distributed shapes an action game's sub-genre, and an attack's travel distance determines which player response works. — [Signals and Light: enemy ranged and melee combat](https://signalsandlight.substack.com/p/how-does-enemy-ranged-and-melee-combat)
- Dead Cells example of archetypes combined with terrain: flying ranged enemies in the Ramparts are hard to handle on open ground, so players pull one enemy into a more open space or use freeze grenades or flashbangs (Steve Filby). — [Game Developer: Designing each of the 50 weapons in Dead Cells](https://www.gamedeveloper.com/design/designing-each-of-the-50-weapons-in-i-dead-cells-i-to-feel-distinctive)
- A game-specific taxonomy defines summoner (spawns lesser enemies or controls drone pets) and heavy/charger (closes distance with charge or dash skills) as separate roles. — [2Worlds docs: role archetypes](https://2worlds.gitbook.io/2worlds-documentation/enemies-and-dungeon-system/enemy-types/role-archetypes) (game-specific, low authority)

### Inferences
- Mapping Tempo Guard's roster to the taxonomy: slime = basic melee/fodder; imp = ranged; wisp = caster/ranged variant; beetle = tank + charger (armored front, telegraphed charge, punish on wall hit). That is **2.5 distinct functions**: melee pressure, ranged pressure, and armor/positioning.
- Missing functions that would each force a new response:
  - **Support/buffer** (shields or heals allies): forces target priority and works well with Star-Bolt as a sniping tool.
  - **Summoner**: forces a race against a spawn timer, as with Smith's Lander.
  - **Area-denial / trail-layer** (Defender's Bomber): forces route planning, and pairs naturally with dash.
  - **Exploder** (suicide rusher): forces spacing, and could be a parry or knockback target to redirect into groups.
  - **Swarmer** (many weak units): makes the charged spin and AoE matter.
  - **Elite modifiers** (shielded, hasted, splitting): cheap variety on top of existing enemies.
- Tempo Guard's parry-reflect mechanic suggests a **parry-specific** archetype, for example an enemy whose shots are only damageable when reflected, or one that only takes damage while stunned. This would make the signature mechanic required rather than optional.

### Gaps
- No survey or quantitative source was found ranking which archetypes are "necessary." The consensus is qualitative.
- No sourced enemy roster counts for Hades, Dead Cells or Gungeon were retrieved this session.

## Game feel: hit-stop, screen shake, knockback, juice, style meters

### Takeaway
Hit-stop should scale with hit weight: about 2-5 frames for light hits up to about 12 frames for parries and finishers, with 20+ frames reading as a bug. It works best combined with sound, camera shake, knockback and particles. Tempo Guard's 4/8/12 ticks fits that range. The main juice items to check are knockback, camera kick, enemy flash, slowdown after hit-stop, and death effects, plus whether there is any combo or style counter.

### Cited Findings
- Dead Cells' hit feedback borrows from fighting games: particles, stop frames, slowdowns. A critical hit freezes the game for 1 frame, then slows down for a few tenths of a second, with blood spray and a specific impact sound. Animators extend effects by about 0.2 s to make a weapon feel heavy (Sébastien Bénard, Steve Filby). — [Game Developer: Dead Cells 50 weapons](https://www.gamedeveloper.com/design/designing-each-of-the-50-weapons-in-i-dead-cells-i-to-feel-distinctive)
- Dead Cells weapons are 3D models rendered as pixel art, so a programmer can change a swing's timing (for example, a pause before the hit) and re-test within 30-60 minutes instead of 3-4 days of re-animation. — [Game Developer: Dead Cells 50 weapons](https://www.gamedeveloper.com/design/designing-each-of-the-50-weapons-in-i-dead-cells-i-to-feel-distinctive)
- Hit-stop guidance: light hits around 2-3 frames, longer than about 20 frames feels like a bug, perfect parry around 12 frames. — [gamejuice: hit-stop frame trick](https://gamejuice.pages.dev/articles/hit-stop-frame-trick) (secondary). Other recommendations: 60-120 ms ([DEV: Godot screen shake and hit-stop](https://dev.to/saltmire/godot-4-screen-shake-and-hit-stop-in-one-script-11eh)); 0.03 s for light hits up to 0.2 s for finishers ([Getly](https://www.getly.store/store/procedural-pixel-works-mwgcav1z/posts/game-feel-in-godot-4-hit-stop-screen-shake-and-impact-sprites-in-60-lines)); 3-5 frames for a sword strike ([Hackread](https://hackread.com/the-juice-factor-designing-game-feel/)).
- Super Smash Bros. Melee caps hitlag at 20 frames; later entries allow up to 30. — [SmashWiki: Hitlag](https://ssbwiki.com/Hitlag)
- A 2022 study found hit-stop, sound coherence and camera control strongly affect how players perceive impact, and neglecting any one of them undermines the feel. — [arXiv 2208.06155](https://arxiv.org/abs/2208.06155)
- Jan Willem Nijman's "The Art of Screenshake" adds about 30 small tweaks to a plain shooter. A recreation lists: animation, lower enemy HP/time-to-kill, higher fire rate, bigger and faster bullets, muzzle flash, impact effects, enemy knockback, camera lerp, screenshake, player knockback, hit pause, weapon recoil, and permanence (smoke, corpses). — [DK Liao recreation devlog](https://dkliao.itch.io/the-art-of-screenshake-recreation/devlog/451576/quick-breakdown-of-all-the-effects); [Game Developer: Vlambeer co-founder shares advice](https://gamedeveloper.com/design/vlambeer-co-founder-shares-advice-on-building-better-action-games); [Univ. Bayreuth GxD handout](https://medienwissenschaft.uni-bayreuth.de/wp-content/uploads/GxD-10-Game-Feel.pdf)
- In Nuclear Throne, firing a pistol kicks the camera back a few pixels from the aim point and applies a screenshake value that decays quickly. — [Game Developer: Vlambeer co-founder shares advice](https://gamedeveloper.com/design/vlambeer-co-founder-shares-advice-on-building-better-action-games)

### Inferences
- Tempo Guard's 4/8/12-tick hit-stop matches the cited ranges: 4 ticks (67 ms) for a light hit, 12 ticks (200 ms) for a parry or finisher. It's on the heavy side for basic combo hits in a multi-enemy arena. If combat feels sticky against crowds, try 2-3 ticks on hits 1-2.
- The Dead Cells pattern of a short freeze, then brief slowdown, maps neatly onto Tempo Guard's existing per-entity `timeScale`: a brief slowdown after the hit-stop on crits or finishers is cheap to add.
- Checklist from Nijman and Dead Cells to audit in Tempo Guard: enemy knockback per combo hit, player recoil on finisher, camera kick toward the hit direction, enemy white-flash, permanence (debris or scorch marks), and directional particles. The spec mentions none of these.
- No reference game in this research uses style meters (the Devil May Cry convention). Hades and Dead Cells rely on hit feedback rather than combo counters. A combo counter is optional; Chrono gauge already serves as a performance meter.

### Gaps
- No primary frame data on Hades' hit-stop or screenshake values was found.
- No sourced data on damage numbers (on vs. off) in Hades or Dead Cells. My understanding is that Hades shows damage numbers, but this is unverified here.

## Boss design for short-session games

### Takeaway
The recurring principles: a telegraph, react, punish loop; phases that add new patterns rather than more HP or damage; later phases that shorten telegraphs; and patterns that stay learnable across runs with different builds. Hades II is criticized for drifting toward arena-wide area attacks with poor telegraphs, a cautionary example. Tempo Guard's single boss with 3 attacks plus a stagger every 12 damage is a reasonable skeleton but has fewer moves and no stated phase escalation.

### Cited Findings
- Each significant boss ability has three moments: telegraph, reaction window, punish. Later phases and harder variants shrink the telegraph windows for players who have mastered the baseline. — [Salt & Steel design doc: boss design](https://salt-and-steel.pages.dev/docs/15/boss-design) (indie design doc, low authority)
- A common mistake is simply raising the boss's health and damage each phase. Instead, add new attack patterns, environmental hazards, or changes to weaknesses. — [molbv: Boss phases: readable, learnable, beatable](https://molbv.github.io/blog/2025-07-08-boss-phases.html)
- Hades brings the roguelike genre's modular design into boss fights through randomization and player-controlled difficulty. — [Game Developer: Boss fights will never be the same](https://gamedeveloper.com/design/boss-fights-will-never-be-the-same)
- Hades has only 4 boss arenas but "tremendous variety within every battle." — [DualShockers: Hades best bosses](https://www.dualshockers.com/hades-best-bosses/)
- Hades I bosses mostly use melee hitboxes around themselves and outward projectiles, so players learn a close-attack-dodge rhythm. Hades II bosses lean on arena-wide red-zone area attacks, waves that require i-frames, and fast melee with attached area effects, which pushes players to mid-range and favors ranged builds. Specific readability failures: Cerberus's paw-slam shockwave hits behind him and comes out faster than some combo recovery; Polyphemus's landing circle is hidden by dust for about 1 s and his 180-degree stomp wave is dimly colored; Hecate's aim lines rotate much faster than the attacks they telegraph. — [nex-3: Hades II Has a Legibility Problem](https://nex-3.com/blog/hades-ii-has-a-legibility-problem/)
- HLD lead designer Alx Preston framed level and encounter design around the question of what is fair and unfair. — [Game Developer: How Hyper Light Drifter balances difficulty with fairness](https://gamedeveloper.com/design/how-i-hyper-light-drifter-i-balances-difficulty-with-fairness)
- Sekiro's posture system is a break meter: deflects build posture, and filling it opens a deathblow. — [Sekiro Fextralife wiki: Deflection](https://sekiroshadowsdietwice.wiki.fextralife.com/Deflection)

### Inferences
- Tempo Guard's boss: 3 attack types (projectile ring, lunge, ground slam) plus a stagger every 12 damage. Common practice suggests adding at least one phase transition (for example at 50% HP) that introduces 1-2 new patterns or changes the arena (hazards, adds), rather than only speeding up attacks.
- The stagger every 12 damage is a break system, like Sekiro's posture. To tie it to the signature mechanic, parried or reflected projectiles could fill the stagger bar faster than raw damage, which rewards parrying.
- Hades I is the safer model for a melee-focused hero: boss hitboxes close to the body plus outward projectiles, so melee range stays viable. Avoid Hades II-style arena-wide AoEs that push the player to mid-range, because they undermine sword play.
- Telegraph checklist from the Hades II critique: (1) shockwaves shouldn't hit the "safe" side unless clearly shown; (2) telegraph visuals must match attack speed; (3) ground indicators must not be hidden by VFX; (4) wind-ups must be longer than the player's own attack recovery, so the 3-hit combo plus finisher lunge can't lock the player into unavoidable hits.
- For an endless arena, multiple bosses or boss variants (rotating, or with modifiers) would match Hades' approach of one fixed boss per biome with randomized elements and opt-in difficulty (Heat).

### Gaps
- No primary source gave telegraph durations in ms for Hades or Dead Cells bosses.
- No sourced phase or attack counts per boss in Hades (for example, Megaera's or Theseus and Asterius's movesets) were retrieved; the Fandom wiki was blocked.

## Weapon variety and keeping runs fresh

### Takeaway
Comparable games ship 5-6 core weapons with 3-4 variants each (Hades I: 6 x 4 = 24 movesets; Hades II: 5 weapons with aspects), or very large pools of simpler items (Dead Cells: about 50-56 weapons plus 14 shields plus about 45 skills). Motion Twin's rule: every weapon must play differently, with conditional bonuses that change how you position. Tempo Guard has one weapon, which is the largest variety gap compared with these games.

### Cited Findings
- Hades I: 6 weapons, each with 4 forms (base + 2 alternates + 1 hidden), unlocked with Chthonic Keys (1-8 keys each) and upgraded with Titan Blood. — [Hades Wiki (wiki.gg): Infernal Arms](https://hades.wiki.gg/wiki/Infernal_Arms)
- Hades II: 5 Nocturnal Arms. Aspects (for example Melinoë, Circe, Momus for the Witch's Staff) change resource and Omega behavior: faster channel, Serenity buff after a hit count (12 or 21 hits depending on source) giving 40-120% Omega damage for 5 s, or Omega moves repeating. — [Maxroll](https://maxroll.gg/hades-2/guides/hades-2-weapon-and-aspect-overview); [Mobalytics](https://mobalytics.gg/hades-2/wiki/nocturnal-aspects)
- Dead Cells principles (Steve Filby): take weapons the team likes from other games and make each "unique and interesting within the game"; several short swords that play the same add nothing; rising difficulty forces players to swap off the starting sword; weapons return as iterations (the basic sword's later version crits below 50% HP); conditional bonuses (the dagger crits only on backstab). — [Game Developer: Dead Cells 50 weapons](https://www.gamedeveloper.com/design/designing-each-of-the-50-weapons-in-i-dead-cells-i-to-feel-distinctive)
- Dead Cells item counts conflict: "50 weapons" (Game Developer); 56 weapons, 14 shields and 45 skills (GamersDecide, 2021); "over a hundred" items (blog). — [Game Developer](https://www.gamedeveloper.com/design/designing-each-of-the-50-weapons-in-i-dead-cells-i-to-feel-distinctive); [GamersDecide](https://gamersdecide.com/articles/dead-cells-best-weapons); [Choost Games blog](https://choostgames.com/blog/dead-cells-weapon-tier-list/)
- Monster Hunter inspired Motion Twin's weapon design in Windblown: deep individual weapons so "there's always more to learn." — [GamesRadar](https://gamesradar.com/games/roguelike/monster-hunter-was-a-big-inspiration-for-both-co-op-combat-and-weapon-design-on-dead-cells-devs-new-roguelike-the-depth-of-each-weapon-means-theres-always-more-to-learn)

### Inferences
- Lowest-cost path for Tempo Guard: Hades-style **aspects of the one sword**, where each changes what the combo finisher, charged spin and parry reward do (for example, a parry that heals, a spin that pulls enemies in, a finisher that launches a wave). That gives 3-4 movesets without new animation rigs.
- Mid-cost path: 2-3 alternate weapons (spear: long reach, slow; twin blades: fast, short reach; hammer: slow, guard-breaking) using the same inputs. Even 3 weapons x 3 aspects = 9 movesets would land in Hades' range.
- Dead Cells' "conditional bonus" rule (backstab crit, low-HP crit) fits the beetle's front armor and could apply across the roster: weapons that reward hitting from behind, or hitting staggered or slowed enemies, would tie into Chrono Slow.

### Gaps
- No sourced weapon counts for Soul Knight (hundreds, unverified), Enter the Gungeon (200+ guns, unverified), Archero or Otherworld Legends.
- No data found on how many weapons players typically use per run, or on retention effects of weapon variety.
