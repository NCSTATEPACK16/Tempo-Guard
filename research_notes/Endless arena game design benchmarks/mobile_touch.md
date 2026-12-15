# Mobile Touch Action/Arena Combat on iPhone and iPad: Design Constraints and Best Practices

Scope note: researched December 2026 with about 17 searches and fetches. Apple HIG pages were fetched in full and are primary sources. Game-specific claims come mostly from reviews (TouchArcade, Pocket Gamer, MacStories, Gamezebo, Shacknews) and App Store listings. Several requested numbers (mobile parry windows, measured iOS touch-to-photon latency on current hardware) were **not** findable in reliable form; they are listed under Gaps.

## 1. Control schemes in top mobile action games

### Takeaway
The best-selling mobile action roguelites cut input down to one thumb: movement only, with automatic attacks and auto-aim (Archero, Survivor.io, Vampire Survivors, Brotato with optional manual aim). Ports with denser controls, such as Dead Cells, Hades and Diablo Immortal, get by on auto-attack or auto-aim modes and movable, resizable buttons, and reviewers still recommend a controller for them. Apple's HIG explicitly recommends fewer on-screen buttons, combining actions into one control (tap vs hold), a floating stick, and 44x44 pt minimum targets.

### Cited Findings
**Apple HIG (primary, updated June 9, 2025)**
- Frequently used virtual controls must be at least **44x44 pt**. Less important controls such as menus can be **28x28 pt** minimum — [Apple HIG: Game controls](https://developer.apple.com/design/human-interface-guidelines/game-controls.md)
- iOS/iPadOS default button size is 44x44 pt and minimum is 28x28 pt. Minimum text size is 11 pt and default is 17 pt — [Apple HIG: Designing for games](https://developer.apple.com/design/human-interface-guidelines/designing-for-games.md)
- Virtual controls "benefit games that offer a large number of actions or require players to control movement". Developers should look for chances to reduce overlapping virtual controls by mapping actions to in-game gestures (e.g. tap an object instead of a select button) — [Apple HIG: Game controls](https://developer.apple.com/design/human-interface-guidelines/game-controls.md)
- "Combine functionality into a single control": redesign mechanics that need simultaneous or sequential multi-button presses. Use double-tap or touch-and-hold for variants (e.g. hold for a powered-up attack), and merge walk and sprint into one control — [Apple HIG: Game controls](https://developer.apple.com/design/human-interface-guidelines/game-controls.md)
- Movement goes on the left and camera on the right, with input areas as large as possible. Show the virtual thumbstick **wherever the thumb lands** rather than at a fixed position. Pan the camera by direct touch, not a second stick — [Apple HIG: Game controls](https://developer.apple.com/design/human-interface-guidelines/game-controls.md)
- Frequently used buttons go near the thumb, outside the circular regions reserved for movement and camera. Secondary controls (menus) go at the top. Controls must respect safe areas and must not overlap the Home indicator or Dynamic Island. The HIG includes an iPhone-landscape placement heat map — [Apple HIG: Game controls](https://developer.apple.com/design/human-interface-guidelines/game-controls.md)
- Show and hide controls by context. For example, hide the movement stick until the screen is touched and hide unavailable actions to reduce clutter — [Apple HIG: Game controls](https://developer.apple.com/design/human-interface-guidelines/game-controls.md)
- Use action symbols (e.g. a weapon icon), not abstract shapes or controller names like A/X/R1 — [Apple HIG: Game controls](https://developer.apple.com/design/human-interface-guidelines/game-controls.md)
- Players should be able to customize "type size, game control mapping, motion intensity, and sound balance" — [Apple HIG: Designing for games](https://developer.apple.com/design/human-interface-guidelines/designing-for-games.md)
- Layouts must handle 16:10, 19.5:9 and 4:3 aspect ratios (iPad is 4:3-ish and iPhone is 19.5:9), in both orientations if supported. Use relative constraints rather than fixed layouts — [Apple HIG: Designing for games](https://developer.apple.com/design/human-interface-guidelines/designing-for-games.md)
- Apple's Touch Controller framework (Metal games) offers buttons, d-pads and thumbsticks. By default the virtual controller shows when no physical controller is connected and hides when one connects — [Apple dev docs: adding virtual controls](https://developer.apple.com/documentation/gamecontroller/adding-virtual-controls-to-games-that-support-game-controllers-in-ios.md); [TouchController](https://developer.apple.com/documentation/touchcontroller.md)
- WWDC26 session 358 covers touch control layouts, on-screen interaction design and feedback, using Dredge as an example (not fetched in full) — [WWDC26 358](https://developer.apple.com/videos/play/wwdc2026/358/)

**Archero / Survivor.io (Habby): one thumb, stop-to-shoot**
- Archero is controlled with one thumb. The hero auto-aims and fires only while standing still, so moving and shooting are mutually exclusive — [App Store story](https://apps.apple.com/jo/story/id1466746068); [Pocket Gamer guide](https://www.pocketgamer.com/archero/how-to-play-archero-the-latest-free-mobile-rogueli)
- Deconstructor of Fun frames the loop as two states, Move and Shoot, and credits the one-touch joystick as well suited to mobile — [Deconstructor of Fun](https://www.deconstructoroffun.com/blog/2019/8/9/why-archero-banked-25m-but-leaves-25m-hanging-hlx9n)
- Survivor.io follows Archero with one-finger control and auto-aim — [Naavik](https://naavik.co/deep-dives/survivorio-archeros-footsteps/)
- Some players call stop-to-shoot annoying. One indie dev says this kind of rule exists to stop auto-targeting from becoming trivially kiteable — [itch.io comment](https://itch.io/post/6713048)

**Vampire Survivors / Brotato: movement-only, portrait-friendly**
- Vampire Survivors mobile is a single-stick game (move only, attacks are automatic) and "perfect for portable and portrait play with your thumb". TouchArcade's reviewer disliked touch on iPad but found an external controller "great" — [TouchArcade review](https://toucharcade.com/2022/12/09/vampire-survivors-mobile-review-controller-cloud-save-sync-dlc-unlock-iphone-ipad-pro/)
- One review argues that unreliable controls "easily become the main enemy" in a game about threading through crowds — [Pocket Gamer review](https://www.pocketgamer.com/vampire-survivors/review)
- Brotato mobile is described as a one-handed arena shooter that "fits perfectly for mobile". It adds an optional active manual-aim mode, unlike Vampire Survivors' auto-battle — [TapTap first impressions](https://www.taptap.io/post/4955890); [148apps review](https://148apps.com/reviews/brotato-review)

**Soul Knight / Otherworld Legends (ChillyRoom)**
- Soul Knight's App Store listing advertises auto-aim. Forum players are split: some say it dulls the challenge, others say it lets them focus on movement and dodging — [Soul Knight App Store](https://apps.apple.com/gb/app/id1184159988); [TouchArcade Soul Knight review](https://toucharcade.com/2017/03/10/soul-knight-review/)
- Gamezebo praises Otherworld Legends' (melee hack-and-slash) touch controls as slick. Its main weaknesses are less complex combat and tough bosses. TouchArcade calls it more skill-based than Soul Knight — [Gamezebo](https://www.gamezebo.com/reviews/otherworld-legends-review-mobile-hack-and-slash-done-pretty-well/); [TouchArcade](https://toucharcade.com/?p=271200)

**Dead Cells mobile (Playdigious): closest analog to a skill-heavy melee game**
- It ships with two modes, **Original and Auto-Hit**. Auto-Hit automatically does the melee attack on enemies within range, and the developers found it "the preferred way to play" — [TouchArcade](https://toucharcade.com/?p=252515); [App Store](https://apps.apple.com/gb/app/id1389752090)
- The default stick floats on the left but can be fixed in place. There is optional **swipe-to-dodge**, and every button can be moved and resized — [MacStories](https://www.macstories.net/reviews/game-day-dead-cells/); [TouchArcade](https://toucharcade.com/?p=252515)
- App Store reviewers say the controls take time to learn. Some ask for even larger buttons and more attack buttons and point to Terraria's customization as best-in-class — [App Store](https://apps.apple.com/gb/app/id1389752090)

**Hades (Netflix, iOS 2024): dense-input port**
- Touch buttons can be moved and resized, but only within the 16:9 gameplay area. TouchArcade recommends enlarging the interact button because the default is too small — [TouchArcade review](https://toucharcade.com/2024/03/20/hades-ios-review-2024-controller-support-cloud-saves-vs-switch-steam-deck-netflix-games/)
- Pocket Gamer (iPhone 13 Pro) reported frequent misclicks and missed inputs and recommended a controller. Shacknews found the controls "a little unwieldy" with a muscle-memory learning curve. TouchArcade (iPhone 15 Pro/14 Plus) was pleasantly surprised — [Pocket Gamer](https://www.pocketgamer.com/hades/review/); [Shacknews](https://shacknews.com/article/139166/hades-ios-netflix-games-impressions); [TouchArcade](https://toucharcade.com/2024/03/20/hades-ios-review-2024-controller-support-cloud-saves-vs-switch-steam-deck-netflix-games/)

**Diablo Immortal / Wild Rift (stick plus skill cluster)**
- Diablo Immortal uses a joystick on one side, and on the other a large primary attack button with skills arranged around it. Skills **auto-aim at the nearest enemy**, and holding a skill button aims it manually. Players choose between two combat layouts, and skill-aim sensitivity is adjustable — [Den of Geek](https://www.denofgeek.com/games/diablo-immortal-control-options-supported-controllers-mouse-keyboard); [Fextralife Controls](https://diabloimmortal.wiki.fextralife.com/Controls); [App Store story](https://apps.apple.com/gb/story/id1623747263)
- Blizzard added an option to reposition skill buttons and planned finer per-button control later. Whether that shipped is unconfirmed — [Blizzard news](https://news.blizzard.com/en-us/article/23814052/diablo-immortal-cut-down-demons-with-a-controller)
- Blizzard says the UI was built mobile-first, so UI elements are larger — [Blizzard PC article](https://news.blizzard.com/en-gb/article/23797159/making-diablo-immortal-for-pc)
- Wild Rift was rebuilt from scratch for mobile with dual-stick controls and an aiming system that makes targeting easier. Some point-and-click spells became skillshots. Riot declined tap-to-move controls because adding them would mean rebuilding large parts of the game — [Dot Esports](https://dotesports.com/league-of-legends/news/the-differences-between-wild-rift-and-summoners-rift); [Android Central](https://www.androidcentral.com/league-of-legends-wild-rift)

**Ergonomics research**
- Occlusion by thumbs is a recognized problem. Researchers note multi-touch makes it worse and study tilt as a way to avoid it — [Carleton GI2015 poster](https://www.csit.carleton.ca/~rteather/pdfs/GI2015_poster1.pdf); [Teather et al.](https://www.csit.carleton.ca/~rteather/pdfs/fp2010.pdf)
- A study of mobile game UI interaction patterns recommends a joystick "secondary comfort zone" (13.8–27.5 mm) as the design area, partly to limit occlusion of the combat area. This comes from the search snippet only; the PDF did not parse — [arXiv 2110.08753](https://arxiv.org/pdf/2110.08753)

### Inferences
- **Button count:** the commercial hits run 0 action buttons (Archero, Vampire Survivors) to 1 (Brotato's aim toggle). Dense ports run 4–6 (Diablo Immortal: attack plus about 3 skills plus potion/ultimate; Hades: attack, special, cast, dash, call, interact) and get the most "misclicks, recommend a controller" reviews. Tempo Guard's stick plus 5 buttons (attack, dash, parry, Star-Bolt, Chrono) sits at the dense end, about where Hades and Diablo Immortal are.
- HIG-aligned reductions for Tempo Guard: (a) floating left stick; (b) one large primary attack button with dash, parry and Bolt around it in a Diablo-style arc; (c) Chrono at the top or as a contextual/glowing button that only appears when charged (HIG "show and hide controls"); (d) a tap-vs-hold merge, e.g. tap = attack and hold = Bolt, or swipe-on-right-half = dash as in Dead Cells' swipe-to-dodge; (e) a move/resize layout editor; (f) an optional assist mode in the spirit of Dead Cells Auto-Hit, e.g. auto-attack or auto-facing to the nearest enemy.
- Auto-aim or soft target assist is close to universal in the genre on mobile. Without it, top-down melee on touch has no right stick for facing, so facing must come from the move direction or from auto-target.
- iPad: the HIG gives no iPad-specific button sizes. Because pt sizes stay the same while the screen is larger, thumbs reach a smaller share of the screen and buttons should anchor to the corners. Note that TouchArcade disliked touch play for Vampire Survivors specifically on iPad.

### Gaps
- No primary source gives exact on-screen button counts or pt sizes for these games. The counts above are inferred from reviews and descriptions.
- No developer postmortem was found that explains why Habby chose stop-to-shoot.
- No source was found on iPad-specific layout differences for these titles.

## 2. Timing mechanics on touch: latency, windows, buffering, assists

### Takeaway
Modern iPhones have low touch latency natively; one developer reports about one 120 Hz frame for touch dispatch on the 14 Pro. A Safari/PWA game, however, is capped at **60 Hz requestAnimationFrame by default**, even on ProMotion devices. Touch also has no tactile edge, so players can't feel a button before pressing it. No reliable published data was found on how mobile games size parry windows relative to console. Tempo Guard's 150 ms (9 ticks at 60 Hz) is close to Phantom Blade Zero's *easiest*-mode perfect parry (about 170 ms), which suggests a touch version should be at least that generous and ideally have an assist option.

### Cited Findings
- 2013 Agawi TouchMarks measured iPhone 5 touch-to-display response at **55 ms** against 114 ms for the best Android phone tested, with a spread of about 16 ms consistent with 60 Hz refresh — [iMore](https://www.imore.com/iphone-5-touchscreen-latency-measured-found-be-25-times-faster-closest-android-device); [MacRumors](https://www.macrumors.com/2013/09/21/iphone-5-touch-screen-twice-as-fast-as-android-touch-screen/amp/)
- A developer forum post says Apple's WWDC 2015 talk gave maximum touch latency as **2 frames (about 32 ms)**. The poster's own crude test did not match that — [Apple Dev Forums](https://developer.apple.com/forums/thread/71301)
- One developer reports that on the iPhone 14 Pro, touches are dispatched just before the next vsync, so the latency is about **one 120 Hz frame (about 8 ms)**. This is a developer observation, not a benchmark — [Apple Dev Forums](https://developer.apple.com/forums/thread/736327)
- iPhone X and iPhone 8 sample touch at **120 Hz** even on 60 Hz panels — [Macworld](https://www.macworld.com/article/3235709/iphone-x-samples-touch-input-at-120hz-for-faster-smoother-response.html)
- DXOMARK's methodology for touch-to-display latency in games uses a robot tapper, a 1,200 fps camera and 30 runs per device. Its published article names only Black Shark phones, with no iPhone numbers in text — [DXOMARK](https://www.dxomark.com/the-importance-of-touch-to-display-response-time-in-gaming)
- **Safari caps requestAnimationFrame at 60 fps by default on ProMotion devices** via the "Prefer Page Rendering Updates near 60fps" feature flag, which is on by default. Turning it off allows 120 Hz on iPhone 13–15 Pro and M4 iPad Pro (fixed in iOS 18 beta 2). The WebKit bug has been open since 2017 — [WebKit bug 173434](https://bugs.webkit.org/show_bug.cgi?id=173434); [WebKit bug 272165](https://bugs.webkit.org/show_bug.cgi?id=272165)
- The flag reportedly did not affect Home Screen web apps (PWAs) at the time of the bug report, so PWAs stayed at 60 fps — [WebKit bug 272226](https://bugs.webkit.org/show_bug.cgi?id=272226). A 2026 Japanese blog says the default is still 60 Hz and that users must turn the flag off manually — [gori.me](https://gori.me/?p=173098)
- A developer report says rAF is throttled to 60 Hz while CSS animations run at 120 Hz — [Ionic forum](https://forum.ionicframework.com/t/ios-limited-to-60hz-any-way-to-get-120hz-on-promotion-displays/247000)
- Phantom Blade Zero's perfect parry is **10 frames (about 170 ms) on the easiest mode, 8 frames (about 130 ms) on the middle modes and 6 frames (about 100 ms) on the hardest**. Mashing within 0.4 s cuts the next window to about a third (console/PC reference) — [AllThings.How](https://allthings.how/phantom-blade-zero-how-to-parry/)
- Training advice for parry: time the press to audio cues (the swoosh or shout) when visuals are hard to track — [iTechGuides](https://www.itechguides.com/parry-dodge-counter-a-practical-training-guide-for-action-games)
- Apple's HIG says virtual controls feel unresponsive without visual *and* tactile press states. It recommends a glow visible even under the finger, plus sound and haptics — [Apple HIG: Game controls](https://developer.apple.com/design/human-interface-guidelines/game-controls.md)

### Inferences
- Tempo Guard's sim is fixed at 60 Hz, so the Safari 60 Hz rAF cap costs little in sim terms. It does mean 16.7 ms of display quantization on top of touch pipeline latency. A reasonable end-to-end estimate for Safari touch is about 50–80 ms, extrapolating from native numbers plus browser compositing. **This is unverified**, and the team should measure it with a 240 fps phone camera.
- A 150 ms window against perhaps 50–80 ms of input-to-photon delay, plus no tactile button edge, is tight but workable *if* the parry cue is telegraphed early and audio-led. Common mitigations: an input buffer, so a parry pressed up to about 100 ms early still activates when the window opens; window size scaled by difficulty or assist setting; and a wider "imperfect parry/block" zone around the perfect window.
- Reviewers' "missed inputs" complaints (Hades) usually come from finger drift off small buttons, not latency. Larger hit areas than the visible art (invisible padding to about 60–70 pt) and touch-down (not touch-up) activation are standard fixes. This is a design inference, not a cited figure.

### Gaps
- No reliable modern (2023–2026) measured touch-to-photon latency was found for ProMotion iPhones or iPad Pro, native or Safari.
- No published data was found comparing parry or dodge window sizes in mobile games against their console versions. No mobile game postmortem was found that discusses widening timing windows for touch.
- No data was found on Safari's pointer/touch event delivery latency against native UITouch.

## 3. Session length and structure

### Takeaway
Typical mobile game sessions are short. In GameAnalytics' 2025 benchmarks the median is about 5–6 minutes and the top tier about 8–9 minutes. Midcore games see 6–7 sessions per day. A 3-stage quest of "several minutes" fits well inside that envelope. Runs must survive interruptions (pause/resume on backgrounding). Portrait one-thumb play is a big reason the casual-leaning hits did well, while landscape two-thumb play is the norm for skill-based action.

### Cited Findings
- GameAnalytics 2025 (about 11,600 titles): **top-tier games average 8–9 minutes per session and median-tier games 5–6 minutes**, with averages declining. Oceania has the longest average at 6.85 minutes; Africa and Asia are about 5 — [GameAnalytics 2025 benchmarks PDF](https://investgame.net/wp-content/uploads/2025/02/2025-GameAnalytics-Mobile-Gaming-Benchmarks.pdf); [GameDevReports summary](https://gamedevreports.substack.com/p/gameanalytics-mobile-gaming-benchmarks)
- Multiplayer titles have the longest sessions at 8–9 minutes. **Midcore titles lead in frequency at 6–7 sessions per day** — [GameDevReports summary](https://gamedevreports.substack.com/p/gameanalytics-mobile-gaming-benchmarks)
- Adjust 2026 reports far higher app-level figures: action games average **43.8 minutes** per session, the highest genre. This metric is not comparable to GameAnalytics' per-session figures — [Adjust 2026 via GameDevReports](https://gamedevreports.substack.com/p/adjust-gaming-app-insights-report)
- Vampire Survivors is praised as perfect for portrait one-thumb play. Brotato is described as one-handed — [TouchArcade](https://toucharcade.com/2022/12/09/vampire-survivors-mobile-review-controller-cloud-save-sync-dlc-unlock-iphone-ipad-pro/); [TapTap](https://www.taptap.io/post/4955890)
- Archero is one-thumb by design — [App Store story](https://apps.apple.com/jo/story/id1466746068)
- Apple: let people play as soon as possible and teach through play rather than with up-front tutorials. GameSave/iCloud lets players resume on another device — [Apple HIG: Designing for games](https://developer.apple.com/design/human-interface-guidelines/designing-for-games.md)

### Inferences
- A 3-stage quest of about 5–10 minutes matches the top-tier per-session benchmark. Endless mode needs natural stopping points (wave milestones) and **auto-pause on `visibilitychange`/`pagehide`**, because iOS kills or freezes backgrounded Safari tabs and PWAs. Ideally it should also save a mid-run snapshot so a phone call doesn't end the run.
- Tempo Guard is landscape-only with two thumbs, which rules out one-handed play. That is acceptable for a skill-based melee game (Dead Cells, Hades and Diablo Immortal are all landscape) but gives up the "play in line at the store" niche Vampire Survivors and Archero own.

### Gaps
- No source was found giving average *run* lengths for Archero, Soul Knight, Vampire Survivors mobile or similar (Vampire Survivors' standard run is 30 minutes by design, but no source for that was retrieved in this pass).
- No genre-specific session data for roguelites was found.

## 4. Common player and review complaints, and what top-rated games do differently

### Takeaway
The recurring complaints are controls (misclicks, small buttons, thumbs hiding the action, "needs a controller"), plus monetization in the F2P titles. The top-rated games answer this with fewer inputs (auto-attack, auto-aim), full layout customization (move, resize, fixed or floating stick), optional assist modes, and controller support with cloud saves.

### Cited Findings
- Hades iOS: misclicks and missed inputs, controller recommended (Pocket Gamer); a learning curve (Shacknews); a too-small default interact button and buttons confined to the 16:9 area (TouchArcade) — [Pocket Gamer](https://www.pocketgamer.com/hades/review/); [Shacknews](https://shacknews.com/article/139166/hades-ios-netflix-games-impressions); [TouchArcade](https://toucharcade.com/2024/03/20/hades-ios-review-2024-controller-support-cloud-saves-vs-switch-steam-deck-netflix-games/)
- Dead Cells: App Store users say controls take time to learn and ask for larger buttons — [App Store](https://apps.apple.com/gb/app/id1389752090)
- Vampire Survivors: "unreliable controls" as the main enemy (Pocket Gamer); touch disliked on iPad (TouchArcade) — [Pocket Gamer](https://www.pocketgamer.com/vampire-survivors/review); [TouchArcade](https://toucharcade.com/2022/12/09/vampire-survivors-mobile-review-controller-cloud-save-sync-dlc-unlock-iphone-ipad-pro/)
- Otherworld Legends: tough boss fights; TouchArcade criticizes the IAP setup ("missed the mark") — [Gamezebo](https://www.gamezebo.com/reviews/otherworld-legends-review-mobile-hack-and-slash-done-pretty-well/); [TouchArcade](https://toucharcade.com/?p=271200)
- Archero difficulty ramp: dodging starts easy and later becomes "no escape" (a guide-site characterization) — [EaseGame](https://easegame.com/blog/from-easy-dodging-to-no-escape-archero-difficulty-guide)
- Auto-aim divides players: it "dulls the challenge" for some and lets others "focus on movement and dodging" — [TouchArcade Soul Knight](https://toucharcade.com/games/soul-knight)
- On-screen controls are widely seen as frustrating because of occlusion and the lack of tactile feedback — [Carleton GI2015](https://www.csit.carleton.ca/~rteather/pdfs/GI2015_poster1.pdf)
- HIG: provide great defaults, then customization of control mapping, type size and motion intensity — [Apple HIG](https://developer.apple.com/design/human-interface-guidelines/designing-for-games.md)

### Inferences
- What sets the top games apart: (1) they ship an assist or auto mode as a first-class option (Dead Cells Auto-Hit); (2) every button can be moved and resized, with a floating-or-fixed stick choice; (3) controller support plus cloud saves are standard selling points in TouchArcade's review headlines. Tempo Guard's planned controller and keyboard support covers (3) except cloud save.
- Difficulty spikes look harsher on touch because input error adds to skill demand. Tempo Guard's difficulty curve should be playtested on touch specifically, not only with a controller or keyboard.

### Gaps
- No systematic App Store review text analysis (e.g. AppFollow/Sensor Tower complaint taxonomies) for action games was found.
- No quantitative "percentage of 1-star reviews citing controls" figure was found.

## 5. Haptics, screen-shake and feedback; performance (60/120 Hz)

### Takeaway
On native iOS, haptics are a core part of button feedback per the HIG. In Safari/PWA, the Vibration API is **not supported**. The only route is a non-standard hack (clicking the label of a hidden `<input type="checkbox" switch>`, iOS 17.4/18+), which gives only a fixed light tick and could break in any update. So Tempo Guard must carry feedback through visuals (glow under the finger, hit-stop, shake) and audio. Performance target: 60 fps is what Safari delivers by default. 120 Hz is available only to users who turn off a hidden feature flag.

### Cited Findings
- HIG: "Always include visible and tactile press states". Use a glow visible under the finger, combined with sound and haptics — [Apple HIG: Game controls](https://developer.apple.com/design/human-interface-guidelines/game-controls.md)
- HIG: adopt Core Haptics to "help players feel the action" — [Apple HIG: Designing for games](https://developer.apple.com/design/human-interface-guidelines/designing-for-games.md)
- `navigator.vibrate` is unsupported in iOS Safari. Apple cites abuse risk — [Apple Dev Forums](https://developer.apple.com/forums/thread/760504); [caniuse](https://caniuse.com/mdn-api_navigator_vibrate)
- Workaround: Safari (iOS 18; one library says 17.4) emits haptic feedback when a `<input type="checkbox" switch>` is toggled. Calling `click()` on its associated label triggers it programmatically. It reportedly works in installed PWAs too. Treat it as progressive enhancement — [Ionic issue 29942](https://github.com/ionic-team/ionic-framework/issues/29942); [WebKit bug 285120](https://bugs.webkit.org/show_bug.cgi?id=285120); [ios-haptics README](https://app.unpkg.com/ios-haptics@0.0.8/files/README.md)
- A polyfill (ios-vibrator-pro-max) worked only on iOS 18–18.3, showing how fragile these hacks are — [ecosyste.ms](https://awesome.ecosyste.ms/projects/github.com%2Fsamdenty%2Fios-vibrator-pro-max)
- Software Mansion argues the web deliberately refuses native-level tactility — [Software Mansion blog](https://swmansion.com/blog/haptic-feedback-on-the-web-why-the-web-deliberately-refuses-to-be-as-tactile-as-native-apps)
- HIG: let players customize **motion intensity** (relevant to screen-shake) — [Apple HIG](https://developer.apple.com/design/human-interface-guidelines/designing-for-games.md)
- Safari rAF is 60 fps by default on ProMotion. 120 Hz requires a user-toggled feature flag, and PWAs were historically stuck at 60 — [WebKit 173434](https://bugs.webkit.org/show_bug.cgi?id=173434); [WebKit 272226](https://bugs.webkit.org/show_bug.cgi?id=272226)

### Inferences
- Treat the switch-haptic hack, if used at all, as a single "parry success" or "hit" tick behind a settings toggle. The game must not depend on it.
- Screen-shake should respect a reduce-motion setting (`prefers-reduced-motion`) plus an in-game slider, per HIG motion-intensity guidance.
- Thermal throttling on phones in long Endless sessions is a known concern, but no source was retrieved. Budget for a stable 60 fps with headroom rather than chasing 120 fps.

### Gaps
- No measured data on thermal throttling or frame-time stability for three.js/WebGL games in iOS Safari was found.
- No source was found on screen-shake magnitude conventions for mobile vs console.

## 6. Retention levers in premium (non-gacha) mobile roguelites

### Takeaway
Daily seeded runs (Dead Cells-style: unlimited attempts, best score counts), frequent and meaningful meta-unlocks, in-run challenge objectives, and achievements/leaderboards (Game Center) are the standard premium levers. The evidence is mostly anecdotal or descriptive rather than controlled.

### Cited Findings
- Dead Cells' daily run allows unlimited attempts and records only the day's top score. The main appeal to developers is longevity, giving players a reason to return each day — [Game Developer: "The 24-hour ticket: examining daily runs"](https://gamedeveloper.com/design/the-24-hour-ticket-examining-daily-runs-)
- Hoplite (a premium iOS roguelike) added a daily challenge mode — [TouchArcade](https://toucharcade.com/2015/05/18/hoplite-daily-challenge-update)
- Dice of Kalma's Daily Mode offers a fresh challenge every 24 hours — [Pocket Gamer](https://www.pocketgamer.com/dice-of-kalma/300-000-downloads/)
- One developer postmortem (anecdotal): after reworking meta-progression so unlocks were more frequent and impactful, and adding in-run challenge objectives with bonus rewards, **D1 retention rose from 25% to 40%** — [Wayline blog](https://www.wayline.io/blog/early-access-nightmare-roguelike-retention)
- Apple recommends Game Center for achievements, leaderboards and challenges, and GameSave for cross-device resume — [Apple HIG](https://developer.apple.com/design/human-interface-guidelines/designing-for-games.md)
- Vampire Survivors mobile's TouchArcade review headline highlights controller support, cloud save sync and DLC unlocks as selling points — [TouchArcade](https://toucharcade.com/2022/12/09/vampire-survivors-mobile-review-controller-cloud-save-sync-dlc-unlock-iphone-ipad-pro/)

### Inferences
- For a Safari PWA, Game Center is unavailable. Equivalents are local achievements, a seeded daily run (Tempo Guard's sim already routes randomness through `src/sim/rng.ts`, so a date-seeded daily is cheap), local best-score boards, and an unlock track. Endless mode with a daily seed is the most direct "reason to return" lever.

### Gaps
- No controlled or industry-wide data on retention uplift from daily runs or achievements in premium mobile games was found.
- Retention figures for specific premium titles (Dead Cells, Slay the Spire, Vampire Survivors mobile) were not found.
