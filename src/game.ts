import { FixedLoop } from './engine/fixedLoop';
import type { InputManager } from './input/manager';
import type { GameRenderer } from './render/renderer';
import { defaultSave, type SaveData, type Settings } from './save/schema';
import { Run } from './sim/run';
import { Tutorial } from './sim/tutorial';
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
  | 'stageClear'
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
  ) {
    this.screens = new Screens(uiRoot);
    this.hints = new TutorialHints(uiRoot);
    this.save = save ?? defaultSave();
    this.run = new Run(this.newSeed());
    this.loop = new FixedLoop(() => this.tick());
    this.applySettings(this.save.settings);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') this.pause();
    });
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
    if (opts.skipToPlay) this.startRun();
    else if (!this.save.progress.tutorialDone && !opts.skipTutorial) this.startTutorial();
    else this.showTitle();
  }

  applySettings(s: Settings): void {
    this.save.settings = s;
    this.input.setTouchOverride(s.touchOverride);
    this.view.reducedMotion = s.reducedMotion;
    this.view.setColorblind(s.colorblindMode);
    document.body.classList.toggle('reduced-motion', s.reducedMotion);
  }

  // ---- states -------------------------------------------------------------

  showTitle(): void {
    this.state = 'title';
    this.tutorial = null;
    this.hints.hide();
    this.hud.setVisible(false);
    this.screens.show(
      'title',
      `<h1>Tempo Guard</h1><p class="tagline">Parry the shot. Slow the world. Strike back.</p>`,
      [
        { label: 'Start', id: 'start', onClick: () => this.startRun() },
        { label: 'Tutorial', id: 'tutorial', onClick: () => this.startTutorial() },
        { label: 'Settings', id: 'settings', onClick: () => this.openSettings('title') },
      ],
    );
  }

  startTutorial(): void {
    this.tutorial = new Tutorial();
    this.state = 'firstRun';
    this.screens.hide();
    this.hud.setVisible(true);
    this.loop.reset();
  }

  private finishTutorial(): void {
    this.save.progress.tutorialDone = true;
    this.hints.hide();
    this.tutorial = null;
    this.startRun();
  }

  startRun(): void {
    this.tutorial = null;
    this.hints.hide();
    this.run = new Run(this.newSeed());
    this.state = 'playing';
    this.screens.hide();
    this.hud.setVisible(true);
    this.loop.reset();
  }

  pause(): void {
    if (this.state !== 'playing' && this.state !== 'firstRun') return;
    this.pausedFrom = this.state;
    this.state = 'paused';
    const buttons = [
      { label: 'Resume', id: 'resume', onClick: () => this.resume() },
      { label: 'Settings', id: 'settings', onClick: () => this.openSettings('paused') },
    ];
    if (this.pausedFrom === 'firstRun') buttons.push({ label: 'Skip tutorial', id: 'skip', onClick: () => this.finishTutorial() });
    buttons.push({ label: 'Quit', id: 'quit', onClick: () => this.showTitle() });
    this.screens.show('paused', `<h2>Paused</h2>`, buttons);
  }

  resume(): void {
    if (this.state !== 'paused') return;
    this.state = this.pausedFrom;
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
    this.run.step(frame);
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
    return `<div class="stats"><span>Stage</span><span>${r.stage}</span><span>Gems</span><span>♦ ${r.world.runGems}</span><span>Score</span><span>${r.totalScore}</span></div>`;
  }

  private onStageClear(): void {
    this.state = 'stageClear';
    this.screens.show('stageClear', `<h2>Stage ${this.run.stage} clear!</h2>${this.statsHtml()}`, [
      {
        label: 'Continue',
        id: 'continue',
        onClick: () => {
          this.run.nextStage();
          this.state = 'playing';
          this.screens.hide();
          this.loop.reset();
        },
      },
    ]);
  }

  private onGameOver(): void {
    this.state = 'gameOver';
    this.screens.show('gameOver', `<h2>Game Over</h2>${this.statsHtml()}`, [
      { label: 'Retry', id: 'retry', onClick: () => this.startRun() },
      { label: 'Title', id: 'title', onClick: () => this.showTitle() },
    ]);
  }

  private onWin(): void {
    this.state = 'win';
    this.screens.show('win', `<h2>Victory!</h2><p class="tagline">The Sky Temple is safe — for now.</p>${this.statsHtml()}`, [
      { label: 'Play again', id: 'again', onClick: () => this.startRun() },
      { label: 'Title', id: 'title', onClick: () => this.showTitle() },
    ]);
  }

  render(alpha: number, delta: number): void {
    this.view.render(this.activeWorld, alpha, delta);
    this.hud.update(this.run, this.tutorial?.world);
    if (this.tutorial && this.state === 'firstRun') this.hints.update(this.tutorial.step, this.input.lastDevice);
  }
}
