import type { Combat, Foe } from '@arena/core/sim';
import './hud.css';

const ROMAN = ['', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
export const roman = (n: number): string => ROMAN[n] ?? String(n);

function bar(cls: string): HTMLDivElement {
  const d = document.createElement('div');
  d.className = `cd-bar ${cls}`;
  d.innerHTML = '<i></i>';
  return d;
}
function setFill(b: HTMLElement, v: number): void {
  (b.firstElementChild as HTMLElement).style.transform = `scaleX(${Math.max(0, Math.min(1, v))})`;
}

/** DOM HUD: hero HP / posture / time meter, the Hour, cogs, foe overhead bars, vignette and banners. */
export class Hud {
  readonly root: HTMLDivElement;
  private readonly hp = bar('hp');
  private readonly posture = bar('posture');
  private readonly time = bar('time');
  private readonly hour: HTMLDivElement;
  private readonly cogs: HTMLSpanElement;
  private readonly vignette: HTMLDivElement;
  private readonly foeBars = new Map<number, HTMLDivElement>();
  private readonly boss: HTMLDivElement;
  private bossId = 0;
  private bossPhases = 1;

  constructor(private readonly parent: HTMLElement = document.body) {
    this.root = document.createElement('div');
    this.root.className = 'cd-hud';
    this.root.dataset.testid = 'hud';
    const vitals = document.createElement('div');
    vitals.className = 'cd-vitals';
    vitals.append(this.hp, this.posture, this.time);
    this.hour = document.createElement('div');
    this.hour.className = 'cd-hour';
    this.cogs = document.createElement('span');
    this.cogs.className = 'cd-cogs';
    this.root.append(vitals, this.hour, this.cogs);
    this.vignette = document.createElement('div');
    this.vignette.className = 'cd-vignette';
    this.boss = document.createElement('div');
    this.boss.className = 'cd-boss';
    this.boss.dataset.testid = 'boss-bar';
    parent.append(this.vignette, this.root, this.boss);
  }

  /** Show a boss bar for foe `id` (0 hides it). */
  setBoss(id: number, title = '', phases = 1): void {
    this.bossId = id;
    this.bossPhases = phases;
    this.boss.classList.toggle('on', id !== 0);
    if (id) {
      this.boss.innerHTML = `<b>${title}</b>`;
      this.boss.append(bar('hp'), bar('posture'));
      const pips = document.createElement('div');
      pips.className = 'pips';
      this.boss.append(pips);
    }
  }

  /** A full-screen card (win, lose) with buttons; returns it. */
  card(html: string, buttons: { label: string; act: () => void }[]): HTMLDivElement {
    document.querySelector('.cd-card')?.remove();
    const c = document.createElement('div');
    c.className = 'cd-card';
    c.innerHTML = `<div class="inner">${html}<div class="btns"></div></div>`;
    const row = c.querySelector('.btns') as HTMLDivElement;
    for (const b of buttons) {
      const el = document.createElement('button');
      el.type = 'button';
      el.textContent = b.label;
      el.addEventListener('click', () => {
        c.remove();
        b.act();
      });
      row.appendChild(el);
    }
    this.parent.appendChild(c);
    (row.firstElementChild as HTMLButtonElement | null)?.focus();
    return c;
  }

  setHour(n: number, sub = ''): void {
    this.hour.innerHTML = `<b>HOUR ${roman(n)}</b>${sub ? `<small>${sub}</small>` : ''}`;
  }

  setCogs(n: number): void {
    this.cogs.textContent = `⚙ ${n}`;
  }

  banner(text: string, sub = ''): void {
    const b = document.createElement('div');
    b.className = 'cd-banner';
    b.innerHTML = `${text}${sub ? `<small>${sub}</small>` : ''}`;
    this.parent.appendChild(b);
    setTimeout(() => b.remove(), 1700);
  }

  update(c: Combat, project: (x: number, y: number, z: number) => { x: number; y: number; on: boolean }, scales: Map<number, number>): void {
    const h = c.hero;
    setFill(this.hp, h.hp / h.maxHp);
    setFill(this.posture, h.posture / h.maxPosture);
    this.posture.classList.toggle('hot', h.posture / h.maxPosture > 0.7);
    const T = c.tuning.time;
    setFill(this.time, h.time.activeTicks > 0 ? h.time.activeTicks / T.durationTicks : h.time.meter / T.meterMax);
    this.time.classList.toggle('full', h.time.meter >= T.meterMax);
    this.vignette.className = `cd-vignette${c.timeActive ? ' time' : h.hp < h.maxHp * 0.3 && h.state !== 'dead' ? ' low' : ''}`;
    const boss = this.bossId ? c.foeById(this.bossId) : undefined;
    if (this.bossId && !boss) this.setBoss(0);
    if (boss) {
      setFill(this.boss.children[1] as HTMLElement, boss.hp / boss.maxHp);
      setFill(this.boss.children[2] as HTMLElement, boss.posture / boss.maxPosture);
      (this.boss.children[3] as HTMLElement).textContent = '◆'.repeat(boss.phases) + '◇'.repeat(Math.max(0, this.bossPhases - boss.phases));
    }
    const seen = new Set<number>();
    for (const f of c.foes()) {
      if (f.id === this.bossId) continue;
      seen.add(f.id);
      const el = this.foeBar(f);
      const show = f.hp < f.maxHp || f.posture > 1;
      const s = scales.get(f.id) ?? 1;
      const p = project(f.x, 2.6 * s + 0.2, f.z);
      el.style.opacity = show && p.on ? '1' : '0';
      el.style.transform = `translate(${p.x - 28}px, ${p.y}px)`;
      setFill(el.children[0] as HTMLElement, f.hp / f.maxHp);
      setFill(el.children[1] as HTMLElement, f.posture / f.maxPosture);
      el.classList.toggle('broken', f.state === 'broken');
    }
    for (const [id, el] of this.foeBars)
      if (!seen.has(id)) {
        el.remove();
        this.foeBars.delete(id);
      }
  }

  private foeBar(f: Foe): HTMLDivElement {
    let el = this.foeBars.get(f.id);
    if (!el) {
      el = document.createElement('div');
      el.className = 'cd-foebar';
      el.append(bar('hp'), bar('posture'));
      this.parent.appendChild(el);
      this.foeBars.set(f.id, el);
    }
    return el;
  }

  dispose(): void {
    this.root.remove();
    this.vignette.remove();
    this.boss.remove();
    for (const el of this.foeBars.values()) el.remove();
    this.foeBars.clear();
  }
}
