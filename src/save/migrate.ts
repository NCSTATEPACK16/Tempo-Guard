import { defaultSave, SAVE_VERSION, type SaveData } from './schema';

export class SaveError extends Error {}

type Json = Record<string, unknown>;

function isObj(v: unknown): v is Json {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

/** Deep-fill missing keys from defaults; keep known-typed values from `src`. */
function fill<T>(defaults: T, src: unknown): T {
  if (!isObj(defaults) || !isObj(src)) {
    if (Array.isArray(defaults)) return (Array.isArray(src) ? src : defaults) as T;
    return (typeof src === typeof defaults ? src : defaults) as T;
  }
  const out: Json = {};
  for (const [k, dv] of Object.entries(defaults)) {
    const sv = src[k];
    if (dv === null) out[k] = sv === undefined ? null : sv;
    else out[k] = sv === undefined ? dv : fill(dv, sv);
  }
  return out as T;
}

/** Each step upgrades version N → N+1. Add one entry and one fixture per new saveVersion. */
const STEPS: Record<number, (s: Json) => Json> = {
  // 0 → 1: pre-release saves had no saveVersion; defaults fill the rest.
  0: (s) => ({ ...s, saveVersion: 1 }),
};

/** PRD §3.4 migrate(save): upgrades step-by-step and validates the result. Throws SaveError. */
export function migrate(raw: unknown): SaveData {
  if (!isObj(raw)) throw new SaveError('not an object');
  let s: Json = { ...raw };
  let v = typeof s.saveVersion === 'number' ? s.saveVersion : 0;
  if (!Number.isInteger(v) || v < 0 || v > SAVE_VERSION) throw new SaveError(`unknown saveVersion ${String(s.saveVersion)}`);
  while (v < SAVE_VERSION) {
    const step = STEPS[v];
    if (!step) throw new SaveError(`no migration from ${v}`);
    s = step(s);
    v++;
  }
  const out = fill(defaultSave(), s);
  validate(out);
  return out;
}

function validate(s: SaveData): void {
  if (s.saveVersion !== SAVE_VERSION) throw new SaveError('bad version');
  const r = s.currentRun;
  if (r !== null) {
    if (!isObj(r)) throw new SaveError('bad currentRun');
    for (const k of ['runSeed', 'stage', 'heroHalfHearts', 'chronoGauge', 'starBoltCharges', 'runGems'] as const) {
      if (typeof r[k] !== 'number' || !Number.isFinite(r[k])) throw new SaveError(`bad currentRun.${k}`);
    }
    if (r.mode !== 'quest' && r.mode !== 'endless') throw new SaveError('bad mode');
    if (!Array.isArray(r.draftedCards)) throw new SaveError('bad draftedCards');
  }
  if (!['auto', 'on', 'off'].includes(s.settings.touchOverride)) throw new SaveError('bad touchOverride');
}
