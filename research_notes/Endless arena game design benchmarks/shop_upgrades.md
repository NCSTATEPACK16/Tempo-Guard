# Between-wave shops and upgrade systems (items, cards, boons) in roguelite action and wave-survival games

Benchmark target: Tempo Guard's Gem Shrine. It shows 3 seeded cards from a pool of 8 (common 15 / rare 25 / epic 40 gems). It has no reroll, no stacking and no shop in Endless mode, and 25% of run gems bank for meta unlocks.

Research note: Fandom wikis (Hades, Risk of Rain 2, Archero) returned HTTP 402 to automated fetches. Where possible, figures come from wiki.gg mirrors, the Brotato community wiki (spellsandguns), teemo.dev and search snippets. Figures taken only from search snippets are marked as such.

## 1. Pool sizes: how many items comparable games ship, and the minimum pool players accept

### Takeaway
Every benchmark ships pools at least 4–5x larger than Tempo Guard's 8. Small or mobile titles sit at about 50 run abilities (Archero) or about 84 upgrades in 21 trees (20 Minutes Till Dawn). Larger PC titles run 100–240+ (Brotato 241 items, Hades 126 standard boons + 28 duos, RoR2 232 items). Small pools are only accepted when they combine with a second axis: weapons, gods, characters or evolutions.

### Cited Findings
- **Brotato (current):** "208 items in vanilla Brotato plus 33 items in Abyssal Terrors for 241 total." Many items have per-run caps (Limit 1: e.g. Anvil, Lucky Coin; Limit 3: e.g. Dangerous Bunny; Limit 5: Coupon; up to 20: Metal Detector, Pearl). Most items have no cap and stack freely. — [Brotato Wiki: Items](https://brotato.wiki.spellsandguns.com/Items)
- **Brotato (pre-launch history):** The June 2022 demo v0.1.0 update alone added 4 weapons, 2 characters and 32 items. A later Early Access update added 4 characters and 13 items. Early Access began 27 Sep 2022. I found no exact item count for the EA launch (search snippet). — [Brotato Fandom: Early Access](https://brotato.fandom.com/wiki/Early_Access); [Wikipedia: Brotato](https://en.wikipedia.org/wiki/Brotato)
- **Brotato weapons:** Up to 6 weapons per character (the Bull character is an exception), on top of the item pool (search snippet). — [Wikipedia: Brotato](https://en.wikipedia.org/wiki/Brotato)
- **Hades (1):** 9 Olympian gods with 13–15 standard boons each, totalling 126 standard Olympian boons. There are also 11 Chaos blessings (paired with 13 curses, giving 143 combinations), 12 Legendary boons and 28 distinct Duo boons, for 177 entries in all. — [teemo.dev Hades boons reference](https://teemo.dev/game-design/hades/systems/boons-and-gods-reference/)
- Other sources count 11 Legendaries (excluding Chaos) and 164 total Olympian boons (126 + 28 + 11) (search snippets). — [hades.wiki.gg Duo Boon](https://hades.wiki.gg/wiki/Hades:Duo_Boon); [PSNProfiles guide](https://psnprofiles.com/guide/13171-hades-olympians-chaos-boons-full-guide)
- **Hades tier structure:** 88 Tier-1 boons (no prerequisite), 38 Tier-2 boons (need a named prerequisite) and 12 Tier-3 boons (Duo/Legendary, need 2+ other boons). — [teemo.dev](https://teemo.dev/game-design/hades/systems/boons-and-gods-reference/)
- **Vampire Survivors:** 34 passive items in total (21 in the base game, 17 normal + 4 special; DLCs add 13). There are 6 passive slots. — [VS Wiki: Passive items](https://vampire.survivors.wiki/w/Passive_items)
- VS has up to 6 weapons chosen from level-ups. — [VS Wiki: Weapons](https://vampire.survivors.wiki/w/Weapons)
- The VS base-game evolution table has roughly 30 entries, plus 3 base unions and further DLC unions. The total count was not visible on the fetched page. — [VS Wiki: Evolution](https://vampire.survivors.wiki/w/Evolution)
- The Ode to Castlevania DLC is described as adding "over 40" weapon upgrades (search snippet). — [Nintendo Life](https://www.nintendolife.com/guides/vampire-survivors-ode-to-castlevania-all-weapon-evolutions)
- **Archero (mobile):** The general ability pool is about 50 abilities. A stage caps at 11 level-ups, so a player never sees the whole pool in one run. Each level-up offers a choice of 3. — [Deconstructor of Fun, 2019](https://www.deconstructoroffun.com/blog/2019/8/9/why-archero-banked-25m-but-leaves-25m-hanging-hlx9n)
- **20 Minutes Till Dawn:** 84 upgrades across 21 upgrade trees (4 per tree) and 24 runes. Weapon counts conflict: 8, 11 or 13 depending on source and patch. A separate count lists 68 gun upgrades. Each weapon has a level-20 evolution offering 3 unique choices (search snippets). — [20MTD wiki.gg Weapons](https://20minutestilldawn.wiki.gg/wiki/Weapons); [GameRant gun upgrades](https://gamerant.com/20-minutes-till-dawn-all-gun-upgrades-ranked-best-worst/); [Screen Rant](https://screenrant.com/every-weapon-evolution-20-minutes-till-dawn/)
- **Halls of Torment:** The Early Access build listed "14+ blessings" and "500+ traits". The full-release listing gives 25 blessings, 1000+ traits and 74 abilities and ability upgrades. Guides from earlier builds say 16 blessings, with 6 available at start. — [Godot showcase](https://godotengine.org/showcase/halls-of-torment/); [MetaGamerScore](https://metagamerscore.com/game/146803-halls-of-torment); [PC Invasion](https://www.pcinvasion.com/best-blessings-in-halls-of-torment/)
- **Risk of Rain 2 (current, all DLC):** "232 items and 46 equipment". By tier: Common 36, Uncommon 42, Legendary 36, Boss 25, Lunar 20, Void 14, Hex 14, Hallowed 11, N'tormat Page 8, Meal 5. Equipment is 30 standard, 5 Lunar and 11 Elite. Most items stack linearly; a few stack hyperbolically (e.g. Tougher Times, Stun Grenade). — [RoR2 wiki.gg Items](https://riskofrain2.wiki.gg/wiki/Items)
- **Soul Knight (mobile):** "a total of 458 weapons", including event-specific and Summoner's Artifact weapons (search snippet). — [Soul Knight Fandom](https://soul-knight.fandom.com/wiki/File:Sprite_Centennial_Carrot.png)
- **Dead Cells:** An older Gamepedia snapshot lists 47 Always, 20 Normal, 40 Rare and 3 Legendary enemy- or boss-dropped blueprints. These counts predate later DLCs. Most mutations must be unlocked via blueprints plus cells at the Collector (search snippet). — [Dead Cells Gamepedia Blueprints](https://deadcells.gamepedia.com/Blueprints); [Dead Cells wiki.gg Mutation](https://deadcells.wiki.gg/wiki/Mutation)
- **Slay the Spire:** Each card in a reward rolls rarity independently. The rare chance starts at −2% each act and rises by 1% per common card seen, resetting when a rare appears. Upgraded cards are not offered in Act 1. — [StS Fandom Card Rewards](https://slay-the-spire.fandom.com/wiki/Card_Rewards); [Steam discussion](https://steamcommunity.com/app/646570/discussions/0/1779387743947838332/)
- On repetition, the Archero analysis says "the problem isn't the grind, it's the constant grind of the same thing, same dungeon", and recommends endless modes and new content. — [Deconstructor of Fun](https://www.deconstructoroffun.com/blog/2019/8/9/why-archero-banked-25m-but-leaves-25m-hanging-hlx9n)

### Inferences
- **Pool-to-picks ratio:** With an 8-card pool, 3 offers per shrine and no stacking, a player sees most of the pool within a run or two. Archero's ratio is roughly 50 abilities to 11 picks (about 4.5:1). Hades offers roughly 126 boons to about 15–25 picks per run (more than 5:1).
- **Target size for Tempo Guard:** A pool of about 30–50 cards (about 4–5x picks per run) looks like the floor implied by the smallest successful benchmarks. A second axis (weapon, hero or "god"-style families) can multiply perceived variety.
- **Gating:** Hades shows that a few dozen base items plus a small prerequisite-gated tier (Tier 2/3 at about 40% of the pool) greatly increases perceived depth.

### Gaps
- I found no published study or developer statement giving a "minimum pool size before runs feel repetitive". The ratio above is my inference.
- No exact launch-day counts were found for Brotato EA (Sep 2022), Vampire Survivors EA (Dec 2021), Hades EA (Dec 2018) or Archero (2019).
- Slay the Spire per-character card counts and the relic total were not verified (Fandom blocked).
- Current exact totals for Dead Cells and Vampire Survivors were not verified.

## 2. Shop mechanics: offers, rerolls, locks, stacking, rarity odds, inflation, consumables

### Takeaway
Brotato is the best-documented wave-shop template. It has 4 slots, free and unlimited locking, rerolls that start at about 0.75×wave and rise by about 0.4×wave per reroll, wave-scaled prices, and tier odds that ramp per wave and are multiplied by Luck. Hades-style 3-choice offers use meta-purchased rerolls (Fated Persuasion) and consumable rarity boosts sold in-run. VS-style level-ups use limited Reroll, Skip and Banish charges bought as meta upgrades.

### Cited Findings
**Brotato shop** ([Brotato Wiki: Shop](https://brotato.wiki.spellsandguns.com/Shop))
- **Offers:** up to 4 items. Waves 1–2 show exactly 2 weapons and 2 items. Waves 3–5 guarantee 1 weapon. From wave 6 there are no guarantees. Base roll is 65% item / 35% weapon. Each item has a 5% chance of being drawn from the character's tag-matched pool.
- **Reroll cost:** Reroll Increase = `rounddown(0.40 × wave)` (min 1). First reroll = `rounddown(wave × 0.75) + Reroll Increase`. Each further reroll adds the Increase; for example, wave 5 starts at 5 and rises by +2 per reroll. The price resets every shop. There is no reroll limit except cost. 1 free reroll per Dangerous Bunny owned, and 1 free reroll for buying all 4 items.
- **Lock:** free and unlimited. Locked items persist through rerolls and between waves, and keep their price, so they are not inflated.
- **Price inflation:** `Final = (Base + Wave + Base × 0.1 × Wave) × ShopPriceMod`, rounded down, min 1. For example, an SMG with base 20 costs 23 in the first shop.
- **Tier odds by wave:**

  | Tier | Min wave | Gain per wave | Max |
  |---|---|---|---|
  | T2 | 2 | +6% | 60% |
  | T3 | 4 | +2% | 25% |
  | T4 | 8 | +0.23% | 8% |

  Formula: `(perWave × (wave − minWave − 1) + base) × (1 + Luck)`, so Luck 100 doubles the odds. Tiers are checked from T4 down.
- **Selling:** recycling returns 25% by default, or 60% with Recycling Machine. Coupons give −5% each (capped). Spyglass reduces reroll cost (capped at 90%).
- **Endless mode:** reroll prices are multiplied by an Endless Factor, so the shop continues into Endless.

**Hades** ([teemo.dev](https://teemo.dev/game-design/hades/systems/boons-and-gods-reference/))
- Each boon offer shows 3 choices.
- **Base rarity rolls (Olympian):** Rare 10%, Epic 5%, Legendary 12% (for eligible Tier-3 slots). Hermes rolls lower (6 / 3 / 1%).
- **Meta talents:** Olympian Favor gives +1% Rare per rank (40 ranks). Gods' Pride gives +1% Epic per rank (20 ranks). Gods' Legacy gives +1% Legendary/Duo per rank (10 ranks).
- **Rerolls are meta-bought.** Fated Persuasion has 4 ranks (10,000 Darkness in total), and each rank rerolls one boon offer or Charon's stock. Fated Authority has 8 ranks and rerolls a chamber's reward type.
- **Charon's shop:** Yarn of Ariadne (70 Obols) gives +100% Rare, +25% Epic and +10% Legendary for the next offer. Pom Slice (50 Obols) levels a random boon. A Styx Pom (300 Obols) gives +2 levels.
- **Sell-back** (Pool of Purging): 30 / 60 / 120 Obols by tier.
- **Duplicate handling:** duplicates do not stack as copies. Instead, Poms level boons with diminishing gains (0.40, 0.28, 0.196, 0.137, then a floor of 0.10). With no levelable boons, a Pom converts to 115 Obols.
- **New players:** a save's first run forces every offer to Common and excludes 5 gods.

**Vampire Survivors level-ups**
- Luck gives a chance of a 4th level-up choice.
- Reroll, Skip and Banish are PowerUps bought with gold between runs. Guides cite max 10 each, from 2 per rank. Older patches allowed fewer, and values vary by patch. Skip and Reroll are unavailable when the inventory is full.
- Banish removes an item from the run's pool. Items can also be banished pre-run in the Collection.
- Sources: [GameRant Luck](https://gamerant.com/vampire-survivors-luck-effects-stat/); [Escapist PowerUp order](https://www.escapistmagazine.com/best-vampire-survivors-powerup-order/); [VS Fandom Level up](https://vampire-survivors.fandom.com/wiki/Level_up); [VS Wiki Passive items](https://vampire.survivors.wiki/w/Passive_items)

**Archero** ([Deconstructor of Fun](https://www.deconstructoroffun.com/blog/2019/8/9/why-archero-banked-25m-but-leaves-25m-hanging-hlx9n))
- Picks are 1 of 3 on each level-up.
- Angels (2 per dungeon) offer heal or ability, so healing competes directly with power.
- A no-hit boss kill spawns a Devil offering a strong ability for max HP (a trade-off). Taking boss damage triggers a lucky wheel instead.
- Healing chests before bosses restore about half HP.

### Inferences
- **Reroll and lock:** Tempo Guard's 3-offer, no-reroll shrine is the most restrictive design in the set. A Brotato-style escalating reroll (cheap first, +N each, reset per shrine) plus a free lock is cheap to implement and is the standard.
- **Healing competes with power** in Archero's angels and Hades' Charon (food/heal items). This is a natural fit for a Heart Container-style card.
- **Rarity:** rarity odds that ramp with stage, with a luck multiplier and caps, keep high tiers rare early. This is a direct analogue for Tempo Guard's common/rare/epic tiers.

### Gaps
- Full Charon shop slot count and base prices for Hades were not retrieved.
- RoR2 chest rarity odds were truncated in the fetch and are not cited here.

## 3. Item design categories and what creates build variety

### Takeaway
The highest-variety systems layer three things. First, plain stat boosts as filler. Second, behaviour-changing items (status curses, new attack patterns). Third, conditional combo payoffs that require two specific earlier picks: Hades duo and legendary boons, VS evolutions, 20MTD tree capstones. Trade-off and curse items (Chaos boons, the Archero Devil, Brotato negative stats) add risk-reward decisions.

### Cited Findings
- **Hades boons:**
  - Each god has a signature status curse (Weak, Doom, Marked, Exposed, Chill, Hangover, Ruptured, Jolted), so picks from one god cohere into a theme.
  - Duo boons need one boon from each of two gods. Tier-3 boons need 2+ prior boons.
  - Chaos blessings come with a temporary curse first: 11 blessings × 13 curses gives 143 combinations.
  - Source: [teemo.dev](https://teemo.dev/game-design/hades/systems/boons-and-gods-reference/)
- **Vampire Survivors evolutions:** a maxed base weapon plus its matching passive, then a treasure chest (usually from a boss at or after 10 minutes), evolves the weapon. Unions merge several maxed weapons into one slot, freeing slots. — [VS Wiki: Evolution](https://vampire.survivors.wiki/w/Evolution)
- **20 Minutes Till Dawn:** 21 upgrade trees of 4 nodes each. Each weapon offers 3 unique evolution choices at level 20 (search snippets). — [GameRant](https://gamerant.com/20-minutes-till-dawn-all-gun-upgrades-ranked-best-worst/); [Screen Rant](https://screenrant.com/every-weapon-evolution-20-minutes-till-dawn/)
- **Brotato tags:**
  - Items carry tags such as stat tags, Consumable, Explosive, Structure, Pet, Economy, Curse, More Enemies, Less Enemies and Stand Still.
  - Characters have tags that bias shop draws (5% per item).
  - Many items pair a bonus with a penalty; for example, Entrepreneur removes 100% of Materials at wave start.
  - Sources: [Brotato Wiki: Items](https://brotato.wiki.spellsandguns.com/Items); [Brotato Wiki: Harvesting](https://brotato.wiki.spellsandguns.com/Harvesting)
- **RoR2:** almost every item stacks (mostly linearly), so duplicates are a core build mechanic. Lunar items are explicitly double-edged. — [RoR2 wiki.gg Items](https://riskofrain2.wiki.gg/wiki/Items)
- **Archero:** the Devil trades max HP for a strong ability. Ability randomness creates "lucky and smart" versus "blame the game" outcomes. — [Deconstructor of Fun](https://www.deconstructoroffun.com/blog/2019/8/9/why-archero-banked-25m-but-leaves-25m-hanging-hlx9n)

### Inferences
- Tempo Guard's 8 cards are mostly stat boosts (Swift Boots, Keen Edge, Chrono Battery, Quick Draw, Heart Container) plus 3 behaviour changers (Twin Star-Bolt, Chain Lightning, Mirror Shield). It has no synergy or evolution tier and no trade-off cards.
- **Cheapest variety gain:**
  - Add 3–4 thematic "families" (bolt, shield/parry, chrono, blade) whose cards share a tag.
  - Add a small set of duo-style cards that unlock only when one card from each of two families is owned (Hades Tier-3 pattern).
  - Add a few Devil/Chaos-style trade-off cards.
- Allowing stacking (RoR2/Brotato) or Pom-style levelling with diminishing returns turns duplicates into meaningful picks rather than dead offers.

### Gaps
- No developer postmortem (Supergiant, Blobfish, poncle) quantifying which category drives the most variety was retrieved.

## 4. Economy: currency per wave, interest/saving, risk-reward

### Takeaway
Brotato's economy is the clearest reference. Prices and rerolls scale linearly with wave number. "Harvesting" is a compounding interest stat (+5% of itself per wave) that pays out at wave end. Characters and items trade combat power against income. Hades sells rarity and levels for Obols and lets players sell boons back.

### Cited Findings
- **Brotato Harvesting:**
  - Pays Materials and XP equal to its value at each wave end, then grows by `ceil(0.05 × Harvesting)`; for example, 5 becomes 6.
  - Crown raises the growth to 13%. Farmer adds 3% but halves material drops. Entrepreneur multiplies Harvesting changes by 1.5 but wipes Materials each wave (cap 3000).
  - Saver gives +1% damage per 25 Materials held, rewarding saving.
  - In Endless (wave 21+), growth stops and Harvesting decays 20% per wave.
  - Source: [Brotato Wiki: Harvesting](https://brotato.wiki.spellsandguns.com/Harvesting)
- **Brotato prices:** prices inflate with `Base + Wave + 0.1 × Base × Wave`. Locking an item freezes its price, an implicit "buy-later" saving mechanic. — [Brotato Wiki: Shop](https://brotato.wiki.spellsandguns.com/Shop)
- **Hades:**
  - Sell-back at 30 / 60 / 120 Obols lets players liquidate boons.
  - Pom conversion to 115 Obols prevents dead rewards.
  - Rarity can be bought (Yarn, 70 Obols).
  - Source: [teemo.dev](https://teemo.dev/game-design/hades/systems/boons-and-gods-reference/)

### Inferences
- Tempo Guard's flat prices (15/25/40) with no wave scaling and no interest give few economic decisions. Options:
  - a small interest or "unspent gems carry over" bonus
  - a sell-back at about 25–50%
  - wave-scaled prices paired with rising gem drops
- An Endless-mode shop could follow Brotato's model: the shop continues with inflated reroll prices and decaying income, rather than being removed.

### Gaps
- Base material drops per enemy and per wave in Brotato were not found on the fetched pages.
- No sourced data was found on per-wave currency tuning curves in VS, 20MTD or Halls of Torment.

## 5. Meta progression between runs and its role in retention (especially mobile)

### Takeaway
Every benchmark uses meta currency for three things: permanent stat or odds upgrades (Hades Mirror, VS PowerUps, Halls of Torment blessings), unlocking new items into the pool (Dead Cells blueprints, Halls of Torment blessings growing from 6 to 16 to 25), and run-tool unlocks (rerolls and banishes). On mobile (Archero), weak or slow meta scaling was blamed for churn and a shortened LTV tail.

### Cited Findings
- **Hades Mirror of Night:** directly tunes the shop and boon layer. Rarity talents add up to +40% Rare, +20% Epic and +10% Legendary. Rerolls are bought with Darkness (Fated Persuasion, 10,000 total; Fated Authority, 11,000 total). — [teemo.dev](https://teemo.dev/game-design/hades/systems/boons-and-gods-reference/)
- **Vampire Survivors:** gold buys PowerUps, including Luck, Reroll, Skip and Banish (up to 10 each per guides). Items and weapons are unlocked into the pool via achievements. — [Escapist](https://www.escapistmagazine.com/best-vampire-survivors-powerup-order/); [GameRant](https://gamerant.com/vampire-survivors-luck-effects-stat/)
- **Halls of Torment:** 6 blessings at start, growing to 16 and later 25 as content expanded. There are 14+ blessings in Early Access. — [PC Invasion](https://www.pcinvasion.com/best-blessings-in-halls-of-torment/); [MetaGamerScore](https://metagamerscore.com/game/146803-halls-of-torment); [Godot showcase](https://godotengine.org/showcase/halls-of-torment/)
- **Dead Cells:** blueprints drop in-run and must be "banked" by spending cells at the Collector to add weapons and mutations to the pool permanently. — [Dead Cells wiki.gg Mutation](https://deadcells.wiki.gg/wiki/Mutation); [Gamepedia Blueprints](https://deadcells.gamepedia.com/Blueprints)
- **Archero (mobile):**
  - **Talents:** bought with coins on account level-up. The talent upgraded is chosen at random, and gains shrink after the first unlock (Strength 200, then +100).
  - **Equipment:** 6 slots. Drop chance is about 20% and always Common. Merging takes 3 identical items.
  - **Chests:** golden chest costs 60 gems (about $1) or a 24-hour ad wait. Obsidian chest costs 300 gems (about $3) or a 7-day wait.
  - **Revenue:** about $25–35M IAP in about 3 months.
  - The analysis argues that slow talent scaling and scarce drops shortened the LTV long tail and drove mid- and long-term churn. It notes the meta was added about one month before global launch, with too little balancing time.
  - Source: [Deconstructor of Fun](https://www.deconstructoroffun.com/blog/2019/8/9/why-archero-banked-25m-but-leaves-25m-hanging-hlx9n)

### Inferences
- Tempo Guard's meta (25% gem bank; skin 150, weapon 250) has only cosmetic and weapon sinks. Benchmarks commonly add:
  - "unlock card into pool" purchases, so the pool grows from 8 toward 30+ over time (Halls of Torment, Dead Cells, VS pattern)
  - meta-bought rerolls and banishes (Hades, VS)
  - small rarity-odds upgrades
- This gives the bank a steady sink and makes the early small pool feel intentional rather than thin.
- Hades forcing all-Common offers on the first run is a precedent for starting the pool small and expanding it.

### Gaps
- No public D1/D7/D30 retention figures were found that tie meta progression to retention for Archero, Soul Knight or VS mobile.
- The Archero analysis gives revenue but not retention percentages.
