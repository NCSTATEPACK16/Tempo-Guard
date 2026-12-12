import type { Settings } from '../save/schema';

/** Renders the Settings screen body and wires its controls (PRD §3.1). */
export function settingsHtml(s: Settings): string {
  const slider = (id: keyof Settings, label: string) =>
    `<label class="set-row"><span>${label}</span><input type="range" min="0" max="1" step="0.05" data-set="${id}" value="${s[id] as number}" /></label>`;
  const toggle = (id: keyof Settings, label: string) =>
    `<label class="set-row"><span>${label}</span><input type="checkbox" data-set="${id}" ${s[id] ? 'checked' : ''} /></label>`;
  return `<h2>Settings</h2>
    <div class="settings">
      ${slider('masterVol', 'Master volume')}
      ${slider('sfxVol', 'SFX volume')}
      ${slider('musicVol', 'Music volume')}
      ${toggle('soundInSilentMode', 'Sound in silent mode (iOS)')}
      ${toggle('reducedMotion', 'Reduced motion')}
      ${toggle('colorblindMode', 'Colorblind-safe palette')}
      <label class="set-row"><span>Touch controls</span>
        <select data-set="touchOverride">
          ${(['auto', 'on', 'off'] as const).map((v) => `<option value="${v}" ${s.touchOverride === v ? 'selected' : ''}>${v[0]!.toUpperCase()}${v.slice(1)}</option>`).join('')}
        </select>
      </label>
      <div class="set-row save-row" data-save-row></div>
    </div>`;
}

export function bindSettings(root: HTMLElement, s: Settings, onChange: (s: Settings) => void): void {
  for (const el of root.querySelectorAll<HTMLInputElement | HTMLSelectElement>('[data-set]')) {
    el.addEventListener('input', () => {
      const key = el.dataset.set as keyof Settings;
      if (el instanceof HTMLInputElement && el.type === 'checkbox') (s[key] as boolean) = el.checked;
      else if (el instanceof HTMLInputElement) (s[key] as number) = Number(el.value);
      else (s[key] as string) = el.value;
      onChange(s);
    });
  }
}
