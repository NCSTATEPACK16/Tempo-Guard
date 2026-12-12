import { TUTORIAL, TUTORIAL_ORDER, type TutorialStep } from './content/tutorial';
import type { InputFrame } from './input';
import { TUNING } from './tuning';
import { World } from './world';

/** Drives the First Run room: a dummy to slash, then a training Imp to parry. The hero cannot die. */
export class Tutorial {
  readonly world = new World(7);
  step: TutorialStep = 'move';
  private startX: number;
  private startZ: number;
  private hits = 0;
  private dashes = 0;

  constructor() {
    this.startX = this.world.hero.x;
    this.startZ = this.world.hero.z;
    this.world.spawnEnemy('dummy', 0, -1);
  }

  get done(): boolean {
    return this.step === 'done';
  }

  stepSim(input: InputFrame): void {
    const w = this.world;
    w.step(input);
    w.hero.halfHearts = TUNING.hero.halfHearts;
    for (const e of w.stepEvents()) {
      if (e.type === 'hit') this.hits++;
      if (e.type === 'dash') this.dashes++;
    }
    switch (this.step) {
      case 'move':
        if (Math.hypot(w.hero.x - this.startX, w.hero.z - this.startZ) >= TUTORIAL.moveDistance) this.advance();
        break;
      case 'slash':
        if (this.hits >= TUTORIAL.slashHits) this.advance();
        break;
      case 'dash':
        if (this.dashes >= TUTORIAL.dashes) {
          this.advance();
          w.enemies = w.enemies.filter((e) => e.kind !== 'dummy');
          const imp = w.spawnEnemy('imp', 0, -7, 99);
          imp.aiTimer = 1.5;
        }
        break;
      case 'parry':
        for (const e of w.enemies) {
          if (e.kind === 'imp' && e.aiState === 0 && e.aiTimer > TUTORIAL.impCooldown[1]) e.aiTimer = TUTORIAL.impCooldown[0];
        }
        if (w.perfectParries >= TUTORIAL.parries) this.advance();
        break;
      default:
        break;
    }
  }

  private advance(): void {
    const i = TUTORIAL_ORDER.indexOf(this.step);
    this.step = TUTORIAL_ORDER[i + 1] ?? 'done';
  }
}
