/** The in-run HUD: HP and XP bars, level, clock, kills and the sector name. Plain DOM, updated per frame. */
const FONT = "font-family: ui-rounded, 'SF Pro Rounded', system-ui, sans-serif;";

export interface HudState {
  hp: number;
  maxHp: number;
  xp: number;
  xpNeed: number;
  level: number;
  time: number;
  kills: number;
  sector: string;
  foes: number;
}

export class Hud {
  private readonly root: HTMLDivElement;
  private readonly hp: HTMLDivElement;
  private readonly xp: HTMLDivElement;
  private readonly text: HTMLDivElement;
  private readonly clock: HTMLDivElement;
  private last = '';

  constructor() {
    this.root = document.createElement('div');
    this.root.dataset.hud = '';
    this.root.style.cssText = `${FONT} position:fixed; left:0; right:0; top:0; padding:max(8px, env(safe-area-inset-top)) max(12px, env(safe-area-inset-right)) 0 max(12px, env(safe-area-inset-left)); pointer-events:none; color:#e9fbff;`;
    const bar = (color: string, h: number): [HTMLDivElement, HTMLDivElement] => {
      const track = document.createElement('div');
      track.style.cssText = `height:${h}px; background:#ffffff1a; border-radius:${h}px; overflow:hidden; margin-top:4px;`;
      const fill = document.createElement('div');
      fill.style.cssText = `height:100%; width:100%; background:${color}; transform-origin:left; box-shadow:0 0 8px ${color};`;
      track.appendChild(fill);
      return [track, fill];
    };
    const [xpT, xpF] = bar('#5ff3ff', 6);
    const row = document.createElement('div');
    row.style.cssText = 'display:flex; align-items:center; gap:10px; margin-top:6px;';
    const [hpT, hpF] = bar('#ff3f8a', 8);
    hpT.style.cssText += 'flex:0 0 min(34vw, 240px); margin-top:0;';
    this.text = document.createElement('div');
    this.text.style.cssText = 'font-size:13px; opacity:0.9; text-shadow:0 1px 4px #000;';
    this.clock = document.createElement('div');
    this.clock.style.cssText = 'margin-left:auto; font-size:20px; font-weight:700; font-variant-numeric:tabular-nums; text-shadow:0 0 10px #5ff3ff;';
    row.append(hpT, this.text, this.clock);
    this.root.append(xpT, row);
    this.hp = hpF;
    this.xp = xpF;
    document.body.appendChild(this.root);
  }

  update(s: HudState): void {
    this.hp.style.transform = `scaleX(${Math.max(0, s.hp / s.maxHp)})`;
    this.xp.style.transform = `scaleX(${Math.min(1, s.xp / s.xpNeed)})`;
    const mm = Math.floor(s.time / 60);
    const ss = Math.floor(s.time % 60);
    const t = `Lv ${s.level} · ${Math.ceil(s.hp)}/${s.maxHp} · ${s.kills} kills · ${s.sector}|${mm}:${String(ss).padStart(2, '0')}`;
    if (t === this.last) return;
    this.last = t;
    const [left, clock] = t.split('|');
    this.text.textContent = left!;
    this.clock.textContent = clock!;
  }

  dispose(): void {
    this.root.remove();
  }
}
