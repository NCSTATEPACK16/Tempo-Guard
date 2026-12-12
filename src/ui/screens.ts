/** Tiny overlay-screen helper. Each screen is a `.screen[data-screen]` inside #ui. */
export interface ScreenButton {
  label: string;
  id: string;
  onClick: () => void;
}

export class Screens {
  private current: HTMLElement | null = null;

  constructor(private readonly root: HTMLElement) {}

  get name(): string | null {
    return this.current?.dataset.screen ?? null;
  }

  show(name: string, bodyHtml: string, buttons: ScreenButton[]): HTMLElement {
    this.hide();
    const el = document.createElement('div');
    el.className = 'screen';
    el.dataset.screen = name;
    el.innerHTML = `${bodyHtml}<div class="row">${buttons.map((b) => `<button type="button" data-btn="${b.id}">${b.label}</button>`).join('')}</div>`;
    for (const b of buttons) el.querySelector(`[data-btn="${b.id}"]`)?.addEventListener('click', b.onClick);
    this.root.appendChild(el);
    this.current = el;
    (el.querySelector('button') as HTMLButtonElement | null)?.focus();
    window.dispatchEvent(new Event('tg:menu'));
    return el;
  }

  hide(): void {
    this.current?.remove();
    this.current = null;
  }
}
