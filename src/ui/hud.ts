import { TUNING } from '../sim/tuning';
import type { Run } from '../sim/run';
import type { World } from '../sim/world';

/** Minimal in-run HUD: hearts, Chrono gauge, Star-Bolt charges. Updates DOM only on change. */
export class Hud {
  readonly root: HTMLDivElement;
  private readonly hearts: HTMLDivElement;
  private readonly gaugeFill: HTMLDivElement;
  private readonly bolts: HTMLDivElement;
  private readonly slowEl: HTMLDivElement;
  private readonly right: HTMLDivElement;
  private readonly boss: HTMLDivElement;
  private last = '';

  constructor(parent: HTMLElement) {
    this.root = document.createElement('div');
    this.root.className = 'hud';
    this.root.innerHTML = `
      <div class="hud-hearts" data-testid="hearts"></div>
      <div class="hud-gauge" aria-label="Chrono gauge"><div class="hud-gauge-fill"></div></div>
      <div class="hud-bolts"></div>
      <div class="hud-slow" data-testid="slow">CHRONO SLOW</div>`;
    this.boss = document.createElement('div');
    this.boss.className = 'hud-boss';
    this.boss.dataset.testid = 'boss-bar';
    this.boss.innerHTML = `<div class="hud-boss-name">Kronos Wyrm-Knight</div><div class="hud-boss-track"><div class="hud-boss-fill"></div></div>`;
    parent.appendChild(this.boss);
    this.right = document.createElement('div');
    this.right.className = 'hud-right';
    this.right.innerHTML = `<div class="hud-stage" data-testid="stage"></div><div class="hud-gems" data-testid="gems"></div><div class="hud-score"></div>`;
    parent.appendChild(this.right);
    parent.appendChild(this.root);
    this.hearts = this.root.querySelector('.hud-hearts') as HTMLDivElement;
    this.gaugeFill = this.root.querySelector('.hud-gauge-fill') as HTMLDivElement;
    this.bolts = this.root.querySelector('.hud-bolts') as HTMLDivElement;
    this.slowEl = this.root.querySelector('.hud-slow') as HTMLDivElement;
  }

  setVisible(v: boolean): void {
    this.root.style.display = this.right.style.display = v ? '' : 'none';
    if (!v) this.boss.classList.remove('on');
  }

  /** `override` shows a different world (the tutorial room) with the run's stage info hidden. */
  update(run: Run, override?: World): void {
    const w = override ?? run.world;
    this.right.style.visibility = override ? 'hidden' : '';
    const h = w.hero;
    const boss = w.enemies.find((e) => e.kind === 'boss');
    const key = `${w.maxHalfHearts}|${boss ? boss.hp : -1}|${h.halfHearts}|${Math.round(w.chronoGauge)}|${h.boltCharges}|${w.slowActive}|${w.runGems}|${run.totalScore}|${run.stage}|${run.waveIndex}`;
    if (key === this.last) return;
    this.last = key;
    const max = Math.ceil(w.maxHalfHearts / 2);
    let html = '';
    for (let i = 0; i < max; i++) {
      const v = h.halfHearts - i * 2;
      html += `<span class="heart ${v >= 2 ? 'full' : v === 1 ? 'half' : 'empty'}"></span>`;
    }
    this.hearts.innerHTML = html;
    this.gaugeFill.style.width = `${(w.chronoGauge / TUNING.chrono.gaugeMax) * 100}%`;
    this.gaugeFill.classList.toggle('ready', w.chronoGauge >= TUNING.chrono.manualCost);
    this.bolts.innerHTML = Array.from({ length: TUNING.starBolt.charges }, (_, i) => `<span class="bolt ${i < h.boltCharges ? 'on' : ''}"></span>`).join('');
    this.slowEl.classList.toggle('on', w.slowActive);
    const wave = Math.max(0, run.waveIndex + 1);
    (this.right.children[0] as HTMLElement).textContent =
      run.mode === 'endless' ? `Endless · Wave ${run.endlessWave}` : `Stage ${run.stage}/${run.totalStages} · Wave ${wave}/${run.wavesInStage}`;
    (this.right.children[1] as HTMLElement).textContent = `♦ ${w.runGems}`;
    (this.right.children[2] as HTMLElement).textContent = `${run.totalScore}`;
    document.body.classList.toggle('chrono-slow', w.slowActive);
    this.boss.classList.toggle('on', !!boss);
    if (boss) (this.boss.querySelector('.hud-boss-fill') as HTMLElement).style.width = `${(Math.max(0, boss.hp) / boss.maxHp) * 100}%`;
  }
}
