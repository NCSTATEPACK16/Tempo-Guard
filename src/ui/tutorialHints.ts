import type { TutorialStep } from '../sim/content/tutorial';

/** Wordless hints: key caps on keyboard, pulsing buttons on touch, pad glyphs on gamepad. */
const KEYS: Record<TutorialStep, string[]> = {
  move: ['W', 'A', 'S', 'D'],
  slash: ['J', '␣'],
  dash: ['K', '⇧'],
  parry: ['C', 'F'],
  done: [],
};
const PAD: Record<TutorialStep, string> = { move: 'L', slash: 'A', dash: 'B', parry: 'LB', done: '' };
const TOUCH_BTN: Partial<Record<TutorialStep, string>> = { slash: '.btn-attack', dash: '.btn-dash', parry: '.btn-parry' };
const ICON: Record<TutorialStep, string> = { move: '✥', slash: '⚔', dash: '»', parry: '⛨', done: '✓' };

export class TutorialHints {
  private readonly el: HTMLDivElement;
  private last = '';

  constructor(private readonly parent: HTMLElement) {
    this.el = document.createElement('div');
    this.el.className = 'tut-hint';
    this.el.dataset.testid = 'tutorial-hint';
    parent.appendChild(this.el);
    this.hide();
  }

  update(step: TutorialStep, device: 'keyboard' | 'touch' | 'gamepad'): void {
    const key = `${step}|${device}`;
    if (key === this.last) return;
    this.last = key;
    this.el.style.display = '';
    this.el.dataset.step = step;
    const caps =
      device === 'gamepad'
        ? `<span class="cap pad">${PAD[step]}</span>`
        : device === 'touch'
          ? ''
          : KEYS[step].map((k) => `<span class="cap">${k}</span>`).join('');
    this.el.innerHTML = `<span class="tut-icon">${ICON[step]}</span>${caps}`;
    for (const b of this.parent.querySelectorAll('.touch-btn.hint')) b.classList.remove('hint');
    const sel = TOUCH_BTN[step];
    if (device === 'touch' && sel) this.parent.querySelector(sel)?.classList.add('hint');
  }

  hide(): void {
    this.el.style.display = 'none';
    this.last = '';
    for (const b of this.parent.querySelectorAll('.touch-btn.hint')) b.classList.remove('hint');
  }
}
