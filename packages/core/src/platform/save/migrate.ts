export class SaveError extends Error {}

export type Json = Record<string, unknown>;

function isObj(v: unknown): v is Json {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

/** Deep-fill missing keys from defaults and keep values whose type matches the default's. */
function fill<T>(defaults: T, src: unknown): T {
  if (!isObj(defaults) || !isObj(src)) {
    if (Array.isArray(defaults)) return (Array.isArray(src) ? src : defaults) as T;
    return (typeof src === typeof defaults ? src : defaults) as T;
  }
  const out: Json = {};
  for (const [k, dv] of Object.entries(defaults)) {
    const sv = src[k];
    // A null default marks an optional object (e.g. the current run); keep whatever is there.
    if (dv === null) out[k] = sv === undefined ? null : sv;
    else out[k] = sv === undefined ? dv : fill(dv, sv);
  }
  return out as T;
}

export interface MigratorSpec<T extends { saveVersion: number }> {
  /** Current save version. */
  version: number;
  /** A fresh default save at `version`. */
  defaults: () => T;
  /** `steps[n]` upgrades a version-n save to n+1. Version 0 means "no saveVersion field". */
  steps: Record<number, (s: Json) => Json>;
  /** Throw SaveError if the filled save is invalid. */
  validate?: (s: T) => void;
}

/**
 * Builds `migrate(raw) → T`: upgrades step by step to `version`, fills missing keys
 * from defaults, then validates. Throws SaveError on anything it cannot read.
 */
export function createMigrator<T extends { saveVersion: number }>(spec: MigratorSpec<T>): (raw: unknown) => T {
  return (raw: unknown): T => {
    if (!isObj(raw)) throw new SaveError('not an object');
    let s: Json = { ...raw };
    let v = typeof s.saveVersion === 'number' ? s.saveVersion : 0;
    if (!Number.isInteger(v) || v < 0 || v > spec.version) throw new SaveError(`unknown saveVersion ${String(s.saveVersion)}`);
    while (v < spec.version) {
      const step = spec.steps[v];
      if (!step) throw new SaveError(`no migration from ${v}`);
      s = step(s);
      v++;
    }
    const out = fill(spec.defaults(), s);
    out.saveVersion = spec.version;
    spec.validate?.(out);
    return out;
  };
}
