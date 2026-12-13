/**
 * Core tuning defaults. Games override with `mergeTuning(CORE_TUNING, overrides)`.
 * Durations are in sim ticks (1 tick = 1/60 s) unless suffixed otherwise.
 */
export const FIXED_DT = 1 / 60;
export const TICK_HZ = 60;
/** Longest frame delta the loop will simulate, in seconds. */
export const MAX_FRAME_DELTA = 0.25;
/** Most fixed steps run in one rendered frame. */
export const MAX_SUBSTEPS = 5;

export const CORE_TUNING = {
  input: {
    /** Ticks a pressed action stays buffered for `World.consume`. */
    bufferTicks: 4,
  },
};

export type DeepPartial<T> = { [K in keyof T]?: T[K] extends object ? DeepPartial<T[K]> : T[K] };

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

/** Deep-merge overrides into a copy of `base`. Arrays and primitives replace; objects merge. */
export function mergeTuning<T extends object>(base: T, overrides: DeepPartial<T>): T {
  const out: Record<string, unknown> = { ...(base as Record<string, unknown>) };
  for (const [k, v] of Object.entries(overrides as Record<string, unknown>)) {
    if (v === undefined) continue;
    const cur = out[k];
    out[k] = isPlainObject(cur) && isPlainObject(v) ? mergeTuning(cur, v) : v;
  }
  return out as T;
}
