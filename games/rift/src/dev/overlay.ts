/** Small DOM overlays for the attract and dev views. Gameplay HUD arrives with the hero slice. */
import type { PerfSample } from '../render/perf';

function el<K extends keyof HTMLElementTagNameMap>(tag: K, css: string, text = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  e.style.cssText = css;
  e.textContent = text;
  return e;
}

const FONT = "font-family: ui-rounded, 'SF Pro Rounded', system-ui, sans-serif;";

export function mountTitle(sectorName: string): { setSector(name: string): void } {
  const wrap = el(
    'div',
    `${FONT} position:fixed; inset:0; display:flex; flex-direction:column; align-items:center; justify-content:flex-start;
     padding-top:max(9vh, env(safe-area-inset-top)); pointer-events:none; color:#e9fbff; text-align:center;`,
  );
  wrap.dataset.title = '';
  const logo = el('h1', 'margin:0; font-size:clamp(40px, 9vw, 96px); font-weight:800; font-style:italic; letter-spacing:0.02em; text-shadow:0 0 18px #2ff0ff, 0 0 42px #ff3fd0;', 'Neon Rift');
  const tag = el('p', 'margin:10px 0 0; font-size:clamp(14px, 2.2vw, 19px); opacity:0.9; text-shadow:0 1px 6px #000, 0 0 2px #000;', 'Carry the Seed through the dying Lattice.');
  const sector = el('p', 'margin:6px 0 0; font-size:13px; opacity:0.75; text-shadow:0 1px 6px #000;', sectorName);
  wrap.append(logo, tag, sector);
  document.body.appendChild(wrap);
  return { setSector: (name) => (sector.textContent = name) };
}

export function mountPerfOverlay(): { update(s: PerfSample, foes: number, calls: number): void } {
  const box = el('div', `${FONT} position:fixed; left:8px; top:8px; padding:6px 9px; background:rgba(0,0,0,0.55); color:#9ff; font-size:12px; line-height:1.4; border-radius:6px; pointer-events:none; white-space:pre;`);
  box.dataset.perf = '';
  document.body.appendChild(box);
  let n = 0;
  return {
    update(s, foes, calls) {
      if (n++ % 15) return;
      box.textContent = `${s.fps.toFixed(0)} fps · cpu ${s.cpuMs.toFixed(1)} ms (p95 ${s.cpuP95.toFixed(1)})\nfoes ${foes} · draws ${calls}`;
    },
  };
}

export interface DevPanelHandlers {
  sectors: string[];
  onSector(i: number): void;
  onCamera(): void;
  onOverdrive(): void;
  onMotion(): void;
  onPulse(): void;
}

export function mountDevPanel(h: DevPanelHandlers): void {
  const panel = el('div', `${FONT} position:fixed; right:8px; bottom:8px; display:flex; flex-wrap:wrap; gap:6px; max-width:340px; justify-content:flex-end;`);
  const btn = (label: string, fn: () => void): void => {
    const b = el('button', 'padding:8px 10px; border-radius:6px; border:1px solid #5ff3ff66; background:#0b0620cc; color:#e9fbff; font:inherit; font-size:13px;', label);
    b.addEventListener('click', fn);
    panel.appendChild(b);
  };
  h.sectors.forEach((name, i) => btn(name.split('·')[1]?.trim() ?? name, () => h.onSector(i)));
  btn('Camera', h.onCamera);
  btn('Overdrive', h.onOverdrive);
  btn('Motion', h.onMotion);
  btn('Pulse', h.onPulse);
  document.body.appendChild(panel);
  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if (k >= '1' && k <= '3') h.onSector(Number(k) - 1);
    else if (k === 'v') h.onCamera();
    else if (k === 'o') h.onOverdrive();
    else if (k === 'm') h.onMotion();
    else if (k === 'p') h.onPulse();
  });
}
