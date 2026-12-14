import type { ActionName } from '../../sim/input';
import type { ActionEdges } from './edges';

export interface TouchButton {
  action: Exclude<ActionName, 'pause'>;
  label: string;
  /** Short glyph drawn large on the button. */
  glyph: string;
  /** CSS colour for the button's ring. */
  color?: string;
  /** Diameter in CSS px (default by order: 92, 72, 68, 60). Since 0.1.1. */
  size?: number;
  /** Centre offset (right, bottom) in px from the safe bottom-right corner (mirrored when left-handed). Since 0.1.1. */
  at?: [number, number];
}

export interface TouchOptions {
  buttons?: TouchButton[];
  /** Mirror the layout: stick on the right, buttons on the left. */
  leftHanded?: boolean;
}

export const DEFAULT_TOUCH_BUTTONS: TouchButton[] = [
  { action: 'strike', label: 'Strike', glyph: '⚔', color: '#f5c451' },
  { action: 'guard', label: 'Guard', glyph: '⛨', color: '#7fd1c1' },
  { action: 'dash', label: 'Dash', glyph: '»', color: '#c7b3ff' },
  { action: 'time', label: 'Time', glyph: '◷', color: '#ff9ec4' },
];

const STICK_RADIUS = 58;
const DEADZONE = 0.14;
const FOLLOW = 1.35;
/** Button diameters (CSS px; Apple HIG minimum is 44). Primary first. */
const SIZES = [92, 72, 68, 60];
/** Button centres measured from the safe bottom-right corner (right, bottom) in px. */
const SPOTS: [number, number][] = [
  [66, 60],
  [160, 40],
  [56, 160],
  [146, 136],
];

const CSS = `
.ac-touch{position:fixed;inset:0;pointer-events:none;z-index:20;--sl:env(safe-area-inset-left,0px);--sr:env(safe-area-inset-right,0px);--sb:env(safe-area-inset-bottom,0px);--st:env(safe-area-inset-top,0px);-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}
.ac-touch.hidden{display:none}
.ac-stick-zone{position:absolute;left:0;top:18%;bottom:0;width:46%;pointer-events:auto;touch-action:none}
.ac-touch.lefty .ac-stick-zone{left:auto;right:0}
.ac-stick{position:absolute;width:116px;height:116px;margin:-58px 0 0 -58px;border-radius:50%;border:3px solid rgba(255,240,210,.35);background:rgba(20,10,30,.3);display:none}
.ac-stick.on{display:block}
.ac-knob{position:absolute;left:50%;top:50%;width:52px;height:52px;margin:-26px 0 0 -26px;border-radius:50%;background:rgba(255,230,180,.7)}
.ac-btn{position:absolute;transform:translate(50%,50%);border-radius:50%;display:flex;flex-direction:column;align-items:center;justify-content:center;pointer-events:auto;touch-action:none;color:#fff7e6;font:600 11px/1 system-ui,sans-serif;background:radial-gradient(circle at 50% 40%,rgba(60,35,70,.75),rgba(25,12,35,.8));border:3px solid var(--c,#f5c451);box-shadow:0 2px 8px rgba(0,0,0,.35);-webkit-tap-highlight-color:transparent}
.ac-btn .g{font-size:24px;line-height:1}
.ac-btn .l{margin-top:2px;opacity:.85}
.ac-btn.down{filter:brightness(1.5);transform:translate(50%,50%) scale(.94)}
.ac-btn .m{position:absolute;inset:-6px;border-radius:50%;background:conic-gradient(var(--c,#f5c451) calc(var(--m,0)*360deg),transparent 0);-webkit-mask:radial-gradient(circle,transparent 62%,#000 63%);mask:radial-gradient(circle,transparent 62%,#000 63%);opacity:.9;pointer-events:none}
.ac-btn.ready{box-shadow:0 0 14px var(--c,#f5c451)}
.ac-btn.off{opacity:.4}
.ac-pause{position:absolute;top:calc(var(--st) + 10px);right:calc(var(--sr) + 10px);width:48px;height:48px;border-radius:10px;display:flex;align-items:center;justify-content:center;pointer-events:auto;touch-action:none;color:#fff7e6;font:700 16px system-ui,sans-serif;background:rgba(25,12,35,.6);border:2px solid rgba(255,240,210,.45)}
.ac-touch.lefty .ac-pause{right:auto;left:calc(var(--sl) + 10px)}
`;

let styleInjected = false;
function injectStyle(): void {
  if (styleInjected) return;
  styleInjected = true;
  const s = document.createElement('style');
  s.dataset.arena = 'touch';
  s.textContent = CSS;
  document.head.appendChild(s);
}

/**
 * Floating left thumbstick (drag-follow) plus four right-thumb buttons and a pause button,
 * inside the safe area. Feeds an ActionEdges under source 'touch'.
 */
export class TouchControls {
  readonly root: HTMLDivElement;
  moveX = 0;
  moveZ = 0;
  lastUsed = 0;
  private readonly base: HTMLDivElement;
  private readonly knob: HTMLDivElement;
  private readonly btns = new Map<ActionName, HTMLDivElement>();
  private readonly pointerBtn = new Map<number, ActionName>();
  private stickId: number | null = null;
  private ox = 0;
  private oy = 0;
  private leftHanded: boolean;

  constructor(
    private readonly edges: ActionEdges,
    parent: HTMLElement,
    opts: TouchOptions = {},
  ) {
    injectStyle();
    this.leftHanded = opts.leftHanded ?? false;
    this.root = document.createElement('div');
    this.root.className = 'ac-touch hidden';
    this.root.dataset.testid = 'touch-controls';
    this.root.innerHTML = `<div class="ac-stick-zone"></div><div class="ac-stick"><div class="ac-knob"></div></div><div class="ac-pause" role="button" aria-label="Pause" data-action="pause">II</div>`;
    this.base = this.root.querySelector('.ac-stick') as HTMLDivElement;
    this.knob = this.root.querySelector('.ac-knob') as HTMLDivElement;
    const buttons = opts.buttons ?? DEFAULT_TOUCH_BUTTONS;
    buttons.forEach((b, i) => {
      const el = document.createElement('div');
      el.className = 'ac-btn';
      el.dataset.action = b.action;
      el.setAttribute('role', 'button');
      el.setAttribute('aria-label', b.label);
      const size = b.size ?? SIZES[i] ?? 60;
      el.dataset.at = JSON.stringify(b.at ?? SPOTS[i] ?? [0, 0]);
      el.style.width = el.style.height = `${size}px`;
      if (b.color) el.style.setProperty('--c', b.color);
      el.innerHTML = `<i class="m"></i><span class="g">${b.glyph}</span><span class="l">${b.label}</span>`;
      this.root.appendChild(el);
      this.btns.set(b.action, el);
    });
    this.layout();
    parent.appendChild(this.root);

    (this.root.querySelector('.ac-stick-zone') as HTMLDivElement).addEventListener('pointerdown', this.onStickDown);
    for (const el of this.root.querySelectorAll<HTMLElement>('[data-action]')) {
      el.addEventListener('pointerdown', (e) => this.onButtonDown(e, el));
    }
    window.addEventListener('pointermove', this.onMove);
    window.addEventListener('pointerup', this.onUp);
    window.addEventListener('pointercancel', this.onUp);
  }

  private layout(): void {
    this.root.classList.toggle('lefty', this.leftHanded);
    for (const el of this.btns.values()) {
      const [dx, dy] = JSON.parse(el.dataset.at ?? '[0,0]') as [number, number];
      // translate(50%,50%) puts the button centre on its right/bottom anchor point.
      el.style.bottom = `calc(var(--sb) + ${dy}px)`;
      if (this.leftHanded) {
        el.style.right = '';
        el.style.left = `calc(var(--sl) + ${dx}px - ${el.style.width})`;
      } else {
        el.style.left = '';
        el.style.right = `calc(var(--sr) + ${dx}px)`;
      }
    }
  }

  setLeftHanded(on: boolean): void {
    this.leftHanded = on;
    this.layout();
  }

  setVisible(on: boolean): void {
    this.root.classList.toggle('hidden', !on);
    if (!on) this.reset();
  }

  get visible(): boolean {
    return !this.root.classList.contains('hidden');
  }

  /** Drive the radial meter ring on a button (0..1), e.g. the time meter or a cooldown. */
  setMeter(a: ActionName, v: number, ready = v >= 1): void {
    const el = this.btns.get(a);
    if (!el) return;
    el.style.setProperty('--m', String(Math.max(0, Math.min(1, v))));
    el.classList.toggle('ready', ready);
  }

  setDisabled(a: ActionName, off: boolean): void {
    this.btns.get(a)?.classList.toggle('off', off);
  }

  private reset(): void {
    this.stickId = null;
    this.moveX = this.moveZ = 0;
    this.base.classList.remove('on');
    for (const [, a] of this.pointerBtn) this.edges.up(a, 'touch');
    this.pointerBtn.clear();
    for (const el of this.btns.values()) el.classList.remove('down');
  }

  private onStickDown = (e: PointerEvent): void => {
    if (this.stickId !== null) return;
    e.preventDefault();
    this.stickId = e.pointerId;
    this.ox = e.clientX;
    this.oy = e.clientY;
    this.placeBase();
    this.base.classList.add('on');
    this.knob.style.transform = '';
    this.lastUsed = performance.now();
  };

  private placeBase(): void {
    this.base.style.left = `${this.ox}px`;
    this.base.style.top = `${this.oy}px`;
  }

  private onButtonDown(e: PointerEvent, el: HTMLElement): void {
    e.preventDefault();
    const a = el.dataset.action as ActionName;
    this.pointerBtn.set(e.pointerId, a);
    this.edges.down(a, 'touch');
    el.classList.add('down');
    this.lastUsed = performance.now();
  }

  private onMove = (e: PointerEvent): void => {
    if (e.pointerId !== this.stickId) return;
    let dx = (e.clientX - this.ox) / STICK_RADIUS;
    let dy = (e.clientY - this.oy) / STICK_RADIUS;
    const len = Math.hypot(dx, dy);
    // Drag-follow: the base trails the thumb so reversing direction stays cheap.
    if (len > FOLLOW) {
      this.ox += (dx / len) * (len - FOLLOW) * STICK_RADIUS;
      this.oy += (dy / len) * (len - FOLLOW) * STICK_RADIUS;
      this.placeBase();
      dx = (e.clientX - this.ox) / STICK_RADIUS;
      dy = (e.clientY - this.oy) / STICK_RADIUS;
    }
    const l2 = Math.hypot(dx, dy);
    if (l2 > 1) {
      dx /= l2;
      dy /= l2;
    }
    this.moveX = l2 < DEADZONE ? 0 : dx;
    this.moveZ = l2 < DEADZONE ? 0 : dy;
    this.knob.style.transform = `translate(${dx * STICK_RADIUS}px, ${dy * STICK_RADIUS}px)`;
  };

  private onUp = (e: PointerEvent): void => {
    if (e.pointerId === this.stickId) {
      this.stickId = null;
      this.moveX = this.moveZ = 0;
      this.base.classList.remove('on');
      return;
    }
    const a = this.pointerBtn.get(e.pointerId);
    if (!a) return;
    this.pointerBtn.delete(e.pointerId);
    if (![...this.pointerBtn.values()].includes(a)) {
      this.edges.up(a, 'touch');
      (a === 'pause' ? this.root.querySelector('.ac-pause') : this.btns.get(a))?.classList.remove('down');
    }
  };

  dispose(): void {
    window.removeEventListener('pointermove', this.onMove);
    window.removeEventListener('pointerup', this.onUp);
    window.removeEventListener('pointercancel', this.onUp);
    this.root.remove();
  }
}
