import { ACTIONS, emptyActions, type ActionName, type InputFrame } from '../sim/input';

const STICK_RADIUS = 56; // px of travel for full deflection
const DEADZONE = 0.12;

const BUTTONS: { action: ActionName; label: string; cls: string }[] = [
  { action: 'attack', label: 'Slash', cls: 'btn-attack' },
  { action: 'parry', label: 'Shield', cls: 'btn-parry' },
  { action: 'dash', label: 'Dash', cls: 'btn-dash' },
  { action: 'bolt', label: 'Bolt', cls: 'btn-bolt' },
  { action: 'chrono', label: 'Chrono', cls: 'btn-chrono' },
];

/**
 * Touch controls (PRD §0): floating left thumbstick + 5 right-side buttons,
 * every target ≥ 44×44 pt inside the safe area.
 */
export class TouchControls {
  readonly root: HTMLDivElement;
  private readonly stickBase: HTMLDivElement;
  private readonly stickKnob: HTMLDivElement;
  private stickId: number | null = null;
  private originX = 0;
  private originY = 0;
  private moveX = 0;
  private moveY = 0;
  private readonly held = emptyActions();
  private pressed = emptyActions();
  /** pointerId → action, so multi-touch works. */
  private readonly buttonPointers = new Map<number, ActionName>();
  lastUsed = 0;

  constructor(parent: HTMLElement) {
    this.root = document.createElement('div');
    this.root.className = 'touch-controls';
    this.root.dataset.testid = 'touch-controls';
    this.root.innerHTML = `
      <div class="touch-stick-zone"></div>
      <div class="touch-stick-base"><div class="touch-stick-knob"></div></div>
      <div class="touch-pause" data-action="pause" role="button" aria-label="Pause">II</div>
      <div class="touch-buttons">${BUTTONS.map((b) => `<div class="touch-btn ${b.cls}" data-action="${b.action}" role="button" aria-label="${b.label}">${b.label}</div>`).join('')}</div>`;
    parent.appendChild(this.root);
    this.stickBase = this.root.querySelector('.touch-stick-base') as HTMLDivElement;
    this.stickKnob = this.root.querySelector('.touch-stick-knob') as HTMLDivElement;
    const zone = this.root.querySelector('.touch-stick-zone') as HTMLDivElement;

    zone.addEventListener('pointerdown', this.onStickDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('pointercancel', this.onPointerUp);
    for (const el of this.root.querySelectorAll<HTMLElement>('[data-action]')) {
      el.addEventListener('pointerdown', (e) => this.onButtonDown(e, el));
    }
    this.setVisible(false);
  }

  setVisible(v: boolean): void {
    this.root.style.display = v ? '' : 'none';
    if (!v) this.reset();
  }

  private reset(): void {
    this.stickId = null;
    this.moveX = this.moveY = 0;
    this.stickBase.classList.remove('active');
    for (const a of ACTIONS) this.held[a] = false;
    this.buttonPointers.clear();
  }

  private onStickDown = (e: PointerEvent): void => {
    if (this.stickId !== null) return;
    e.preventDefault();
    this.stickId = e.pointerId;
    this.originX = e.clientX;
    this.originY = e.clientY;
    this.stickBase.style.left = `${e.clientX}px`;
    this.stickBase.style.top = `${e.clientY}px`;
    this.stickBase.classList.add('active');
    this.stickKnob.style.transform = 'translate(-50%, -50%)';
    this.lastUsed = performance.now();
  };

  private onButtonDown(e: PointerEvent, el: HTMLElement): void {
    e.preventDefault();
    const a = el.dataset.action as ActionName;
    this.buttonPointers.set(e.pointerId, a);
    this.held[a] = true;
    this.pressed[a] = true;
    el.classList.add('down');
    this.lastUsed = performance.now();
  }

  private onPointerMove = (e: PointerEvent): void => {
    if (e.pointerId !== this.stickId) return;
    let dx = (e.clientX - this.originX) / STICK_RADIUS;
    let dy = (e.clientY - this.originY) / STICK_RADIUS;
    const len = Math.hypot(dx, dy);
    if (len > 1) {
      dx /= len;
      dy /= len;
    }
    const mag = Math.min(1, len);
    if (mag < DEADZONE) {
      this.moveX = this.moveY = 0;
    } else {
      this.moveX = dx;
      this.moveY = dy;
    }
    this.stickKnob.style.transform = `translate(calc(-50% + ${dx * STICK_RADIUS}px), calc(-50% + ${dy * STICK_RADIUS}px))`;
  };

  private onPointerUp = (e: PointerEvent): void => {
    if (e.pointerId === this.stickId) {
      this.stickId = null;
      this.moveX = this.moveY = 0;
      this.stickBase.classList.remove('active');
      return;
    }
    const a = this.buttonPointers.get(e.pointerId);
    if (a) {
      this.buttonPointers.delete(e.pointerId);
      if (![...this.buttonPointers.values()].includes(a)) {
        this.held[a] = false;
        this.root.querySelector(`[data-action="${a}"]`)?.classList.remove('down');
      }
    }
  };

  contribute(frame: InputFrame): void {
    frame.moveX += this.moveX;
    frame.moveY += this.moveY;
    for (const a of ACTIONS) {
      if (this.held[a]) frame.held[a] = true;
      if (this.pressed[a]) frame.pressed[a] = true;
    }
    this.pressed = emptyActions();
  }

  dispose(): void {
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('pointercancel', this.onPointerUp);
    this.root.remove();
  }
}
