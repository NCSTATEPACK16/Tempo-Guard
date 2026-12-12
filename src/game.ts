import type { AudioEngine, SfxId } from './audio/types';
import { NullAudio } from './audio/types';
import { FixedLoop } from './engine/fixedLoop';
import type { InputManager } from './input/manager';
import type { GameRenderer } from './render/renderer';
import { decodeSave, encodeSave } from './save/codec';
import { defaultSave, type SaveData, type Settings } from './save/schema';
import type { SaveStore } from './save/types';
import { bankedGems } from './sim/economy';
import { cardCost } from './sim/shrine';
import { Run, type RunMode } from './sim/run';
import { Tutorial } from './sim/tutorial';
import type { SimEvent } from './sim/entities';
import type { World } from './sim/world';
import type { Hud } from './ui/hud';
import { Screens } from './ui/screens';
import { bindSettings, settingsHtml } from './ui/settings';
import { TutorialHints } from './ui/tutorialHints';

/** PRD §3.1 required states (Shrine lands in M3; Continue in slice 9). */
export type GameState =
  | 'boot'
  | 'firstRun'
  | 'title'
  | 'playing'
  | 'paused'
  | 'settings'
  | 'shrine'
  | 'gameOver'
  | 'win'
  | 'error';

export class Game {
  state: GameState = 'boot';
  run: Run;
  tutorial: Tutorial | null = null;
  readonly loop: FixedLoop;
  save: SaveData;
  private readonly screens: Screens;
  private readonly hints: TutorialHints;
  /** Where Settings / Pause return to. */
  private resumeTo: GameState = 'title';
  private pausedFrom: 'playing' | 'firstRun' = 'playing';

  constructor(
    private readonly input: InputManager,
    private readonly view: GameRenderer,
    private readonly hud: Hud,
    uiRoot: HTMLElement,
    private readonly seedOverride?: number,
    save?: SaveData,
    private readonly store?: SaveStore,
    private readonly audio: AudioEngine = new NullAudio(),
  ) {
    this.screens = new Screens(uiRoot);
    this.hints = new TutorialHints(uiRoot);
    this.save = save ?? defaultSave();
    this.run = new Run(this.newSeed());
    this.loop = new FixedLoop(() => this.tick());
    this.applySettings(this.save.settings);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') {
        this.pause();
        void this.persist();
      }
    });
    // Audio can only start from a user gesture; retry resume on every gesture (PRD §3.3).
    const unlock = () => void this.audio.unlock().then(() => this.syncMusic());
    window.addEventListener('pointerdown', unlock, { capture: true });
    window.addEventListener('keydown', unlock, { capture: true });
    window.addEventListener('pageshow', unlock);
    this.view.onContextChange = (lost) => {
      if (lost) {
        this.pause();
        this.screens.show('error', `<h2>Restoring graphics…</h2><p class="tagline">Your run is safe.</p>`, []);
      } else if (this.state === 'paused') {
        this.pause(true);
      } else {
        this.showTitle();
      }
    };
  }

  private newSeed(): number {
    return this.seedOverride ?? (Date.now() >>> 0);
  }

  get inRun(): boolean {
    return this.state === 'playing' || this.state === 'paused' || this.state === 'firstRun';
  }

  /** World currently shown by the renderer. */
  get activeWorld(): World {
    return this.tutorial?.world ?? this.run.world;
  }

  /** Boot → First Run tutorial (once) or Title. */
  boot(opts: { skipToPlay?: boolean; skipTutorial?: boolean } = {}): void {
    this.save.progress.sessionCount++;
    this.save.stats.sessions++;
    void this.persist();
    if (opts.skipToPlay) this.startRun();
    else if (!this.save.progress.tutorialDone && !opts.skipTutorial) this.startTutorial();
    else this.showTitle();
  }

  /** Write the save (PRD §3.4: at checkpoints and on hide). Never throws. */
  async persist(): Promise<void> {
    if (!this.store) return;
    this.save.updatedAt = new Date().toISOString();
    try {
      await this.store.save(this.save);
    } catch (err) {
      console.warn('save failed', err);
    }
  }

  /** Stage checkpoint: the run snapshot that Continue restores. */
  private checkpoint(): void {
    this.save.currentRun = { ...this.run.snapshot() };
    this.save.progress.bestStage = Math.max(this.save.progress.bestStage, this.run.stage);
    void this.persist();
  }

  /** Run ended (death or win): bank 25% of unspent gems, clear the run, record stats. */
  private endRun(): void {
    const w = this.run.world;
    const p = this.save.progress;
    p.lifetimeGems += bankedGems(w.runGems);
    p.highScore = Math.max(p.highScore, this.run.totalScore);
    this.save.stats.perfectParries += w.perfectParries;
    if (this.run.mode === 'endless') {
      p.bestEndlessWave = Math.max(p.bestEndlessWave, this.run.stage);
      this.save.stats.bestEndlessWave = Math.max(this.save.stats.bestEndlessWave, this.run.stage);
    }
    this.save.currentRun = null;
    void this.persist();
  }

  applySettings(s: Settings): void {
    this.save.settings = s;
    void this.persist();
    this.input.setTouchOverride(s.touchOverride);
    this.view.reducedMotion = s.reducedMotion;
    this.view.setColorblind(s.colorblindMode);
    this.audio.setVolumes({ master: s.masterVol, sfx: s.sfxVol, music: s.musicVol });
    this.audio.setSoundInSilentMode(s.soundInSilentMode);
    document.body.classList.toggle('reduced-motion', s.reducedMotion);
  }

  // ---- states -------------------------------------------------------------

  showTitle(): void {
    this.state = 'title';
    this.audio.stopMusic();
    this.tutorial = null;
    this.hints.hide();
    this.hud.setVisible(false);
    this.screens.show(
      'title',
      `<h1>Tempo Guard</h1><p class="tagline">Parry the shot. Slow the world. Strike back.</p>${this.homeScreenTipHtml()}`,
      [
        ...(this.save.currentRun
          ? [{ label: `Continue · ${this.continueLabel(this.save.currentRun)}`, id: 'continue', onClick: () => this.continueRun() }]
          : []),
        { label: this.save.currentRun ? 'New run' : 'Start', id: 'start', onClick: () => this.startRun() },
        ...(this.save.progress.endlessUnlocked
          ? [{ label: `Endless${this.save.progress.bestEndlessWave ? ` · best ${this.save.progress.bestEndlessWave}` : ''}`, id: 'endless', onClick: () => this.startRun('endless') }]
          : []),
        { label: 'Tutorial', id: 'tutorial', onClick: () => this.startTutorial() },
        { label: 'Settings', id: 'settings', onClick: () => this.openSettings('title') },
      ],
    );
  }

  private continueLabel(r: { mode: RunMode; stage: number }): string {
    return r.mode === 'endless' ? `Endless wave ${r.stage + 1}` : `Stage ${r.stage}`;
  }

  /**
   * PRD §3.4: after the 2nd session on iOS Safari (not already a Home Screen app), a one-time
   * dismissible tip, since Home Screen web apps are exempt from ITP's 7-day storage deletion.
   */
  private homeScreenTipHtml(): string {
    const p = this.save.progress;
    const ios = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const standalone = window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
    const force = new URLSearchParams(location.search).has('hstip');
    if (p.homeScreenTipDismissed || p.sessionCount < 2 || standalone || !(ios || force)) return '';
    queueMicrotask(() =>
      document.querySelector('[data-act="dismiss-tip"]')?.addEventListener('click', (e) => {
        (e.currentTarget as HTMLElement).closest('.hs-tip')?.remove();
        p.homeScreenTipDismissed = true;
        void this.persist();
      }),
    );
    return `<div class="hs-tip" data-testid="hs-tip" role="note">Add Tempo Guard to your Home Screen (Share → Add to Home Screen) to keep your progress safe.
      <button type="button" data-act="dismiss-tip" aria-label="Dismiss tip">✕</button></div>`;
  }

  startTutorial(): void {
    this.tutorial = new Tutorial();
    this.state = 'firstRun';
    this.syncMusic();
    this.screens.hide();
    this.hud.setVisible(true);
    this.loop.reset();
  }

  /** Returning Player: restore the last stage checkpoint (PRD §3.1, AC-CONTINUE-1). */
  continueRun(): void {
    const snap = this.save.currentRun;
    if (!snap) return this.startRun();
    this.tutorial = null;
    this.hints.hide();
    this.run = Run.fromSnapshot(snap);
    this.state = 'playing';
    this.syncMusic();
    this.screens.hide();
    this.hud.setVisible(true);
    this.loop.reset();
  }

  private finishTutorial(): void {
    this.save.progress.tutorialDone = true;
    void this.persist();
    this.hints.hide();
    this.tutorial = null;
    this.startRun();
  }

  startRun(mode: RunMode = 'quest'): void {
    this.tutorial = null;
    this.hints.hide();
    this.run = new Run(this.newSeed(), mode);
    this.save.stats.runsStarted++;
    this.state = 'playing';
    this.screens.hide();
    this.hud.setVisible(true);
    this.loop.reset();
    this.checkpoint();
    this.syncMusic();
  }

  pause(reshow = false): void {
    if (!reshow) {
      if (this.state !== 'playing' && this.state !== 'firstRun') return;
      this.pausedFrom = this.state;
      this.state = 'paused';
      this.syncMusic();
    }
    const buttons = [
      { label: 'Resume', id: 'resume', onClick: () => this.resume() },
      { label: 'Settings', id: 'settings', onClick: () => this.openSettings('paused') },
    ];
    if (this.pausedFrom === 'firstRun') buttons.push({ label: 'Skip tutorial', id: 'skip', onClick: () => this.finishTutorial() });
    buttons.push({ label: 'Quit', id: 'quit', onClick: () => this.showTitle() });
    this.screens.show('paused', `<h2>Paused</h2>`, buttons);
  }

  resume(): void {
    if (this.state !== 'paused' || this.view.contextLost) return;
    this.state = this.pausedFrom;
    this.syncMusic();
    this.screens.hide();
    this.loop.reset();
  }

  openSettings(from: GameState): void {
    this.resumeTo = from;
    this.state = 'settings';
    const el = this.screens.show('settings', settingsHtml(this.save.settings), [
      { label: 'Back', id: 'back', onClick: () => this.closeSettings() },
    ]);
    bindSettings(el, { ...this.save.settings }, (s) => this.applySettings({ ...s }));
    this.bindSaveRow(el);
  }

  /** Export (Base64 + CRC32) / Import save (PRD §3.1, AC-SAVE-4). */
  private bindSaveRow(el: HTMLElement): void {
    const row = el.querySelector('[data-save-row]') as HTMLElement | null;
    if (!row) return;
    row.innerHTML = `<button type="button" data-act="export">Export save</button><button type="button" data-act="import">Import save</button>
      <textarea data-testid="save-code" rows="3" spellcheck="false" aria-label="Save code"></textarea>
      <button type="button" data-act="apply">Apply code</button><span class="save-msg" data-testid="save-msg" role="status"></span>`;
    const area = row.querySelector('textarea') as HTMLTextAreaElement;
    const msg = row.querySelector('.save-msg') as HTMLElement;
    row.querySelector('[data-act="export"]')?.addEventListener('click', () => {
      area.value = encodeSave(this.save);
      area.select();
      void navigator.clipboard?.writeText(area.value).catch(() => undefined);
      msg.textContent = 'Copied';
    });
    row.querySelector('[data-act="import"]')?.addEventListener('click', () => {
      area.value = '';
      area.focus();
      msg.textContent = 'Paste a code, then Apply';
    });
    row.querySelector('[data-act="apply"]')?.addEventListener('click', () => {
      try {
        const imported = decodeSave(area.value);
        this.save = imported;
        this.applySettings(imported.settings);
        msg.textContent = 'Save imported';
      } catch {
        msg.textContent = 'Invalid save code';
      }
    });
  }

  private closeSettings(): void {
    if (this.resumeTo === 'paused') {
      this.state = this.pausedFrom;
      this.pause();
    } else {
      this.showTitle();
    }
  }

  showError(message: string): void {
    this.state = 'error';
    this.hud.setVisible(false);
    this.screens.show('error', `<h2>Something went wrong</h2><p class="tagline">${message}</p>`, [
      { label: 'Reload', id: 'reload', onClick: () => location.reload() },
    ]);
  }

  // ---- audio --------------------------------------------------------------

  /** Stage music while a run is live; silence on menus and pause. */
  private syncMusic(): void {
    if (this.state === 'playing' || this.state === 'firstRun') this.audio.playMusic(this.run.world.enemies.some((e) => e.kind === 'boss') ? 'boss' : 'stage');
    else this.audio.stopMusic();
  }

  private static readonly EVENT_SFX: Partial<Record<SimEvent['type'], SfxId>> = {
    swing: 'slash',
    hit: 'hit',
    enemyDie: 'enemyDie',
    dash: 'dash',
    heroHurt: 'hurt',
    block: 'block',
    parry: 'parry',
    slowStart: 'chrono',
    shoot: 'shoot',
    bolt: 'bolt',
    potBreak: 'pot',
    cut: 'block',
    chain: 'bolt',
    armor: 'block',
    charge: 'dash',
    bossStagger: 'hit',
  };

  private playEventSounds(events: readonly SimEvent[]): void {
    for (const e of events) {
      const id = e.type === 'pickup' ? (e.kind === 'gem' ? 'gem' : 'ui') : Game.EVENT_SFX[e.type];
      if (id) this.audio.playSfx(id);
    }
  }

  // ---- simulation tick ----------------------------------------------------

  /** Test hook: run `n` sim ticks synchronously (CI software rendering is slow). */
  debugStep(n: number): void {
    for (let i = 0; i < n; i++) this.tick();
  }

  private tick(): void {
    const frame = this.input.poll();
    if (this.state === 'paused') {
      if (frame.pressed.pause) this.resume();
      return;
    }
    if (this.state !== 'playing' && this.state !== 'firstRun') return;
    if (frame.pressed.pause) {
      this.pause();
      return;
    }
    if (this.state === 'firstRun' && this.tutorial) {
      this.tutorial.stepSim(frame);
      if (this.tutorial.done) this.finishTutorial();
      return;
    }
    const serial = this.run.checkpointSerial;
    this.run.step(frame);
    if (this.run.checkpointSerial !== serial) this.checkpoint(); // Endless: between waves
    switch (this.run.status) {
      case 'lost':
        this.onGameOver();
        break;
      case 'won':
        this.onWin();
        break;
      case 'stageClear':
        this.onStageClear();
        break;
      default:
        break;
    }
  }

  private statsHtml(): string {
    const r = this.run;
    const where = r.mode === 'endless' ? `<span>Waves cleared</span><span>${r.stage}</span>` : `<span>Stage</span><span>${r.stage}</span>`;
    return `<div class="stats">${where}<span>Gems</span><span>♦ ${r.world.runGems}</span><span>Score</span><span>${r.totalScore}</span></div>`;
  }

  /** Stage clear → Gem Shrine (PRD §3.1): pick up to any number of the 3 offered cards. */
  private onStageClear(): void {
    this.state = 'shrine';
    this.audio.playSfx('win');
    this.renderShrine();
  }

  private renderShrine(): void {
    const r = this.run;
    const gems = r.world.runGems;
    const cards = r
      .shrineOffer()
      .map((c) => {
        const cost = cardCost(c);
        const owned = r.draftedCards.includes(c.id);
        const disabled = owned || gems < cost ? 'disabled' : '';
        return `<button type="button" class="card ${c.rarity}" data-card="${c.id}" ${disabled}>
          <span class="card-name">${c.name}</span><span class="card-text">${c.text}</span>
          <span class="card-cost">${owned ? 'Owned' : `♦ ${cost}`}</span></button>`;
      })
      .join('');
    const el = this.screens.show(
      'shrine',
      `<h2>Stage ${r.stage} clear!</h2><p class="tagline">Gem Shrine · ♦ <span data-testid="shrine-gems">${gems}</span></p><div class="cards">${cards}</div>`,
      [{ label: 'Continue', id: 'continue', onClick: () => this.leaveShrine() }],
    );
    for (const b of el.querySelectorAll<HTMLButtonElement>('[data-card]')) {
      b.addEventListener('click', () => {
        if (this.run.buyCard(b.dataset.card ?? '')) {
          this.audio.playSfx('gem');
          this.renderShrine();
        }
      });
    }
  }

  private leaveShrine(): void {
    this.run.nextStage();
    this.checkpoint();
    this.state = 'playing';
    this.screens.hide();
    this.loop.reset();
    this.syncMusic();
  }

  private onGameOver(): void {
    this.state = 'gameOver';
    this.audio.stopMusic();
    this.audio.playSfx('lose');
    const banked = bankedGems(this.run.world.runGems);
    this.endRun();
    const title = this.run.mode === 'endless' ? `Wave ${this.run.endlessWave}` : 'Game Over';
    this.screens.show('gameOver', `<h2>${title}</h2>${this.statsHtml()}<p class="tagline">♦ ${banked} banked · ${this.save.progress.lifetimeGems} total</p>`, [
      {
        label: 'Retry',
        id: 'retry',
        onClick: () => {
          this.save.stats.retriesAfterGameOver++;
          this.startRun(this.run.mode);
        },
      },
      { label: 'Title', id: 'title', onClick: () => this.showTitle() },
    ]);
  }

  private onWin(): void {
    this.state = 'win';
    this.audio.stopMusic();
    this.audio.playSfx('win');
    const firstWin = !this.save.progress.endlessUnlocked;
    this.save.progress.endlessUnlocked = true;
    this.endRun();
    // PRD §3.4: ask for persistent storage once, after the first win; ignore the result.
    if (firstWin) void navigator.storage?.persist?.().catch(() => false);
    this.screens.show('win', `<h2>Victory!</h2><p class="tagline">The Sky Temple is safe — for now.</p>${this.statsHtml()}`, [
      { label: 'Play again', id: 'again', onClick: () => this.startRun() },
      { label: 'Title', id: 'title', onClick: () => this.showTitle() },
    ]);
  }

  render(alpha: number, delta: number): void {
    if (this.state === 'playing') this.save.stats.totalPlaySeconds += delta;
    const world = this.activeWorld;
    const events = world.drainEvents();
    this.playEventSounds(events);
    this.audio.setMusicRate(world.slowActive ? 0.8 : 1);
    if (events.some((e) => e.type === 'enemyDie') || (this.state === 'playing' && world.tick % 60 === 0)) this.syncMusic();
    this.view.render(world, alpha, delta, events);
    this.hud.update(this.run, this.tutorial?.world);
    if (this.tutorial && this.state === 'firstRun') this.hints.update(this.tutorial.step, this.input.lastDevice);
  }
}
