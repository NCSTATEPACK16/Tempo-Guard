import { FixedLoop } from './engine/fixedLoop';
import type { InputManager } from './input/manager';
import type { GameRenderer } from './render/renderer';
import { Run } from './sim/run';
import type { Hud } from './ui/hud';
import { Screens } from './ui/screens';

export type GameState = 'title' | 'playing' | 'stageClear' | 'gameOver' | 'win';

/** Top-level flow: title → run → stage clear / game over / win. Expanded in slice 8. */
export class Game {
  state: GameState = 'title';
  run: Run;
  readonly loop: FixedLoop;
  private readonly screens: Screens;

  constructor(
    private readonly input: InputManager,
    private readonly view: GameRenderer,
    private readonly hud: Hud,
    uiRoot: HTMLElement,
    private readonly seedOverride?: number,
  ) {
    this.screens = new Screens(uiRoot);
    this.run = new Run(this.newSeed());
    this.loop = new FixedLoop(() => this.tick());
  }

  private newSeed(): number {
    return this.seedOverride ?? (Date.now() >>> 0);
  }

  get inRun(): boolean {
    return this.state === 'playing';
  }

  showTitle(): void {
    this.state = 'title';
    this.hud.setVisible(false);
    this.screens.show(
      'title',
      `<h1>Tempo Guard</h1><p class="tagline">Parry the shot. Slow the world. Strike back.</p>`,
      [{ label: 'Start', id: 'start', onClick: () => this.startRun() }],
    );
  }

  startRun(): void {
    this.run = new Run(this.newSeed());
    this.state = 'playing';
    this.screens.hide();
    this.hud.setVisible(true);
    this.loop.reset();
  }

  private tick(): void {
    if (this.state !== 'playing') return;
    this.run.step(this.input.poll());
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
    this.view.render(this.run.world, alpha, delta);
    this.hud.update(this.run);
  }
}
