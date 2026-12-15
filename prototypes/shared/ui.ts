/** Small DOM helpers shared by the prototypes. */
export function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', html = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html) e.innerHTML = html;
  return e;
}

export function banner(text: string, sub = '', color = '#fff'): void {
  const b = el('div', 'px-banner', `${text}${sub ? `<small>${sub}</small>` : ''}`);
  b.style.color = color;
  document.body.appendChild(b);
  setTimeout(() => b.remove(), 1700);
}

let flashEl: HTMLDivElement | null = null;
export function flash(color = '#fff', strength = 0.5, ms = 160): void {
  if (!flashEl) {
    flashEl = el('div', 'px-flash');
    document.body.appendChild(flashEl);
  }
  const f = flashEl;
  f.style.background = color;
  f.style.transition = 'none';
  f.style.opacity = String(strength);
  requestAnimationFrame(() => {
    f.style.transition = `opacity ${ms}ms ease-out`;
    f.style.opacity = '0';
  });
}

/** Full-screen overlay; returns it so callers can wire buttons via [data-act]. */
export function screen(html: string, bg: string, acts: Record<string, (e: HTMLElement) => void>): HTMLDivElement {
  const s = el('div', 'px-screen', html);
  s.style.background = bg;
  s.addEventListener('click', (ev) => {
    const t = (ev.target as HTMLElement).closest<HTMLElement>('[data-act]');
    if (!t || t.hasAttribute('disabled')) return;
    const fn = acts[t.dataset.act ?? ''];
    if (fn) {
      ev.stopPropagation();
      fn(t);
    }
  });
  document.body.appendChild(s);
  return s;
}

export const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
