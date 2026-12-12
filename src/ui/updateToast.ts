import { registerSW } from 'virtual:pwa-register';

/**
 * PRD §2.1: show "Update available — reload" between runs; never reload mid-run.
 * `canShowNow` lets the game hold the toast until the player is not in a run.
 */
export function setupUpdateToast(canShowNow: () => boolean): void {
  let pending = false;
  const updateSW = registerSW({
    onNeedRefresh() {
      pending = true;
      tryShow();
    },
  });

  function tryShow(): void {
    if (!pending || !canShowNow() || document.getElementById('update-toast')) return;
    const el = document.createElement('div');
    el.id = 'update-toast';
    el.className = 'toast';
    el.innerHTML = `<span>Update available</span><button type="button" data-act="reload">Reload</button><button type="button" data-act="later">Later</button>`;
    el.addEventListener('click', (e) => {
      const act = (e.target as HTMLElement).dataset.act;
      if (act === 'reload') void updateSW(true);
      if (act === 'later') {
        pending = false;
        el.remove();
      }
    });
    document.getElementById('ui')?.appendChild(el);
  }

  // Re-check whenever the game returns to a menu.
  window.addEventListener('tg:menu', tryShow);
}
