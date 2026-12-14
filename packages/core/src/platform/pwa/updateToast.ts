/** The `registerSW` from `virtual:pwa-register` (vite-plugin-pwa). Games pass it in; core never imports the virtual module. */
export type RegisterSW = (opts: { onNeedRefresh?: () => void; onOfflineReady?: () => void }) => (reloadPage?: boolean) => Promise<void>;

export interface UpdateToastOptions {
  register: RegisterSW;
  /** False while a run is in progress: the toast waits and never reloads mid-run. */
  canShowNow: () => boolean;
  parent?: HTMLElement;
  /** Window event that re-checks (fire it when the game returns to a menu). Default 'arena:menu'. */
  recheckEvent?: string;
  text?: { message?: string; reload?: string; later?: string };
}

const CSS = `.ac-toast{position:fixed;left:50%;bottom:calc(env(safe-area-inset-bottom,0px) + 16px);transform:translateX(-50%);z-index:50;display:flex;gap:10px;align-items:center;padding:10px 14px;border-radius:12px;background:rgba(25,12,35,.92);color:#fff7e6;font:600 14px system-ui,sans-serif;box-shadow:0 4px 18px rgba(0,0,0,.4)}
.ac-toast button{min-width:44px;min-height:44px;padding:0 12px;border-radius:8px;border:2px solid rgba(255,240,210,.5);background:transparent;color:inherit;font:inherit}`;

/** "Update available · Reload · Later", shown only between runs (registerType 'prompt'). */
export function setupUpdateToast(opts: UpdateToastOptions): { show: () => void } {
  let pending = false;
  const updateSW = opts.register({
    onNeedRefresh() {
      pending = true;
      tryShow();
    },
  });

  function tryShow(): void {
    if (!pending || !opts.canShowNow() || document.querySelector('.ac-toast')) return;
    if (!document.querySelector('style[data-arena="toast"]')) {
      const s = document.createElement('style');
      s.dataset.arena = 'toast';
      s.textContent = CSS;
      document.head.appendChild(s);
    }
    const el = document.createElement('div');
    el.className = 'ac-toast';
    el.setAttribute('role', 'status');
    const t = opts.text ?? {};
    el.innerHTML = `<span>${t.message ?? 'Update available'}</span><button type="button" data-act="reload">${t.reload ?? 'Reload'}</button><button type="button" data-act="later">${t.later ?? 'Later'}</button>`;
    el.addEventListener('click', (e) => {
      const act = (e.target as HTMLElement).closest<HTMLElement>('[data-act]')?.dataset.act;
      if (act === 'reload') void updateSW(true);
      if (act === 'later') {
        pending = false;
        el.remove();
      }
    });
    (opts.parent ?? document.body).appendChild(el);
  }

  window.addEventListener(opts.recheckEvent ?? 'arena:menu', tryShow);
  return { show: tryShow };
}
