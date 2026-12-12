/**
 * Prototype input: floating left stick + configurable right-hand buttons
 * (touch), keyboard and gamepad, merged into one per-tick snapshot.
 * Buttons report pressed / released edges and hold duration so a single
 * button can carry tap and hold variants (Apple HIG: combine actions).
 */
export interface ButtonSpec {
  id: string;
  label: string;
  /** Short glyph shown large on the touch button. */
  glyph: string;
  /** Diameter in CSS px (Apple HIG minimum 44). */
  size: number;
  /** Position from the bottom-right safe corner, in px (right, bottom). */
  at: [number, number];
  keys: string[];
  pad: number[];
  color?: string;
}

const STICK_RADIUS = 58;
const DEADZONE = 0.14;

export class Input {
  moveX = 0;
  moveY = 0;
  /** True when the last input came from touch (games use this for assists). */
  touchMode = matchMedia('(pointer: coarse)').matches;
  private readonly held = new Set<string>();
  private readonly pressedQ = new Set<string>();
  private readonly releasedQ = new Set<string>();
  private pressedNow = new Set<string>();
  private releasedNow = new Set<string>();
  private readonly holdTicks = new Map<string, number>();
  private readonly keyMap = new Map<string, string>();
  private readonly keysDown = new Set<string>();
  private readonly touchHeld = new Set<string>();
  private padPrev: boolean[] = [];
  private stickId: number | null = null;
  private ox = 0;
  private oy = 0;
  private tx = 0;
  private ty = 0;
  readonly root: HTMLDivElement;
  private readonly base: HTMLDivElement;
  private readonly knob: HTMLDivElement;
  private readonly btnEls = new Map<string, HTMLDivElement>();
  private readonly pointerBtn = new Map<number, string>();

  constructor(private readonly specs: ButtonSpec[], opts: { fullStick?: boolean } = {}, parent: HTMLElement = document.body) {
    for (const s of specs) for (const k of s.keys) this.keyMap.set(k.toLowerCase(), s.id);
    this.root = document.createElement('div');
    this.root.className = 'px-touch';
    this.root.innerHTML = `<div class="px-stick-zone"></div><div class="px-stick"><div class="px-knob"></div></div>`;
    parent.appendChild(this.root);
    this.base = this.root.querySelector('.px-stick') as HTMLDivElement;
    this.knob = this.root.querySelector('.px-knob') as HTMLDivElement;
    for (const s of specs) {
      const el = document.createElement('div');
      el.className = 'px-btn';
      el.dataset.id = s.id;
      el.style.width = el.style.height = `${s.size}px`;
      el.style.right = `calc(var(--sr) + ${s.at[0]}px)`;
      el.style.bottom = `calc(var(--sb) + ${s.at[1]}px)`;
      if (s.color) el.style.setProperty('--c', s.color);
      el.innerHTML = `<span class="g">${s.glyph}</span><span class="l">${s.label}</span><i class="cd"></i>`;
      el.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        this.touchMode = true;
        this.pointerBtn.set(e.pointerId, s.id);
        this.touchHeld.add(s.id);
        this.pressedQ.add(s.id);
        el.classList.add('down');
      });
      this.root.appendChild(el);
      this.btnEls.set(s.id, el);
    }
    const zone = this.root.querySelector('.px-stick-zone') as HTMLDivElement;
    if (opts.fullStick) Object.assign(zone.style, { width: '100%', top: '12%' });
    zone.addEventListener('pointerdown', (e) => {
      if (this.stickId !== null) return;
      e.preventDefault();
      this.touchMode = true;
      this.stickId = e.pointerId;
      this.ox = e.clientX;
      this.oy = e.clientY;
      this.tx = this.ty = 0;
      this.base.style.left = `${e.clientX}px`;
      this.base.style.top = `${e.clientY}px`;
      this.base.classList.add('on');
      this.knob.style.transform = '';
    });
    addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.stickId) return;
      let dx = (e.clientX - this.ox) / STICK_RADIUS;
      let dy = (e.clientY - this.oy) / STICK_RADIUS;
      const len = Math.hypot(dx, dy);
      // drag-follow: the base trails the thumb so direction changes stay cheap
      if (len > 1.35) {
        this.ox += (dx / len) * (len - 1.35) * STICK_RADIUS;
        this.oy += (dy / len) * (len - 1.35) * STICK_RADIUS;
        this.base.style.left = `${this.ox}px`;
        this.base.style.top = `${this.oy}px`;
        dx = (e.clientX - this.ox) / STICK_RADIUS;
        dy = (e.clientY - this.oy) / STICK_RADIUS;
      }
      const l2 = Math.hypot(dx, dy);
      if (l2 > 1) {
        dx /= l2;
        dy /= l2;
      }
      this.tx = l2 < DEADZONE ? 0 : dx;
      this.ty = l2 < DEADZONE ? 0 : dy;
      this.knob.style.transform = `translate(${dx * STICK_RADIUS}px, ${dy * STICK_RADIUS}px)`;
    });
    const up = (e: PointerEvent): void => {
      if (e.pointerId === this.stickId) {
        this.stickId = null;
        this.tx = this.ty = 0;
        this.base.classList.remove('on');
        return;
      }
      const id = this.pointerBtn.get(e.pointerId);
      if (id) {
        this.pointerBtn.delete(e.pointerId);
        if (![...this.pointerBtn.values()].includes(id)) {
          this.touchHeld.delete(id);
          this.releasedQ.add(id);
          this.btnEls.get(id)?.classList.remove('down');
        }
      }
    };
    addEventListener('pointerup', up);
    addEventListener('pointercancel', up);
    addEventListener('keydown', (e) => {
      const k = e.key.toLowerCase();
      if (this.keysDown.has(k)) return;
      this.keysDown.add(k);
      if (!e.metaKey) this.touchMode = false;
      const id = this.keyMap.get(k);
      if (id) {
        this.pressedQ.add(id);
        e.preventDefault();
      }
    });
    addEventListener('keyup', (e) => {
      const k = e.key.toLowerCase();
      this.keysDown.delete(k);
      const id = this.keyMap.get(k);
      if (id && !this.keyHeld(id)) this.releasedQ.add(id);
    });
    addEventListener('blur', () => this.keysDown.clear());
    this.showTouch(this.touchMode);
  }

  showTouch(on: boolean): void {
    this.root.style.display = on ? '' : 'none';
  }

  private keyHeld(id: string): boolean {
    for (const [k, v] of this.keyMap) if (v === id && this.keysDown.has(k)) return true;
    return false;
  }

  /** Call once per fixed tick before the game reads input. */
  poll(): void {
    this.pressedNow = new Set(this.pressedQ);
    this.releasedNow = new Set(this.releasedQ);
    this.pressedQ.clear();
    this.releasedQ.clear();
    let mx = this.tx;
    let my = this.ty;
    const kd = (...ks: string[]): boolean => ks.some((k) => this.keysDown.has(k));
    if (kd('a', 'arrowleft')) mx -= 1;
    if (kd('d', 'arrowright')) mx += 1;
    if (kd('w', 'arrowup')) my -= 1;
    if (kd('s', 'arrowdown')) my += 1;
    const padHeld = new Set<string>();
    const pad = navigator.getGamepads?.().find((p) => p);
    if (pad) {
      const ax = pad.axes[0] ?? 0;
      const ay = pad.axes[1] ?? 0;
      if (Math.hypot(ax, ay) > 0.2) {
        mx += ax;
        my += ay;
        this.touchMode = false;
      }
      for (const s of this.specs) {
        const down = s.pad.some((i) => pad.buttons[i]?.pressed);
        if (down) padHeld.add(s.id);
        const was = s.pad.some((i) => this.padPrev[i]);
        if (down && !was) {
          this.pressedNow.add(s.id);
          this.touchMode = false;
        }
        if (!down && was) this.releasedNow.add(s.id);
      }
      this.padPrev = pad.buttons.map((b) => b.pressed);
    }
    const len = Math.hypot(mx, my);
    this.moveX = len > 1 ? mx / len : mx;
    this.moveY = len > 1 ? my / len : my;
    this.held.clear();
    for (const s of this.specs) {
      if (this.touchHeld.has(s.id) || this.keyHeld(s.id) || padHeld.has(s.id)) this.held.add(s.id);
      this.holdTicks.set(s.id, this.held.has(s.id) ? (this.holdTicks.get(s.id) ?? 0) + 1 : 0);
    }
    this.showTouch(this.touchMode);
  }

  pressed(id: string): boolean {
    return this.pressedNow.has(id);
  }
  released(id: string): boolean {
    return this.releasedNow.has(id);
  }
  down(id: string): boolean {
    return this.held.has(id);
  }
  ticks(id: string): number {
    return this.holdTicks.get(id) ?? 0;
  }
  /** Drive the radial cooldown / charge ring on a touch button (0..1). */
  setMeter(id: string, v: number, ready = v >= 1): void {
    const el = this.btnEls.get(id);
    if (!el) return;
    el.style.setProperty('--m', String(Math.max(0, Math.min(1, v))));
    el.classList.toggle('ready', ready);
  }
  setDisabled(id: string, off: boolean): void {
    this.btnEls.get(id)?.classList.toggle('off', off);
  }
  flash(id: string): void {
    const el = this.btnEls.get(id);
    if (!el) return;
    el.classList.remove('flash');
    void el.offsetWidth;
    el.classList.add('flash');
  }
}
