/** Render tiers. Phone gets half-resolution bloom, capped particles and one InstancedMesh per foe type. */
export type TierId = 'phone' | 'tablet' | 'desktop';

export interface RenderTier {
  id: TierId;
  /** Device pixel ratio cap for the main render target. */
  maxPixelRatio: number;
  /** Bloom render scale relative to the canvas. */
  bloomScale: number;
  /** Instances reserved per foe type (the sim's global cap is separate). */
  foePoolSize: number;
  /** Desktop and tablet add a wireframe overlay mesh per foe type; phone keeps one mesh per type. */
  wireOverlay: boolean;
  /** Particle budget (used from the FX slice on). */
  particles: number;
  /** Distant wireframe monoliths around the arena. */
  monoliths: number;
}

export const TIERS: Record<TierId, RenderTier> = {
  phone: { id: 'phone', maxPixelRatio: 1.5, bloomScale: 0.5, foePoolSize: 400, wireOverlay: false, particles: 400, monoliths: 8 },
  tablet: { id: 'tablet', maxPixelRatio: 1.75, bloomScale: 0.6, foePoolSize: 400, wireOverlay: true, particles: 700, monoliths: 12 },
  desktop: { id: 'desktop', maxPixelRatio: 2, bloomScale: 0.75, foePoolSize: 400, wireOverlay: true, particles: 900, monoliths: 18 },
};

/**
 * Pick a tier from device facts. `override` (from `?tier=`) wins when valid.
 * Coarse pointers with a short side under 600 CSS px are phones; other coarse pointers are tablets.
 */
export function pickTier(facts: { coarse: boolean; shortSide: number; override?: string | null }): RenderTier {
  const o = facts.override;
  if (o === 'phone' || o === 'tablet' || o === 'desktop') return TIERS[o];
  if (!facts.coarse) return TIERS.desktop;
  return facts.shortSide < 600 ? TIERS.phone : TIERS.tablet;
}
