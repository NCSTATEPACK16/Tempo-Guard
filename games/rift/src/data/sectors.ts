/**
 * Sector looks: palette and grid behaviour for each of the three campaign sectors.
 * Pure data plus a pure blend, so the renderer can cross-fade sectors without allocating materials.
 */
export type RGB = readonly [number, number, number];

export interface SectorLook {
  /** Fine grid line colour. */
  lineA: RGB;
  /** Major grid line colour (every 5th line). */
  lineB: RGB;
  /** Floor base colour near the hero. */
  floor: RGB;
  /** Clear / fog / sky colour. */
  sky: RGB;
  /** Horizon sun gradient, top and bottom. */
  sunTop: RGB;
  sunBottom: RGB;
  /** Grid scroll speed in world units per second (x, z). Cyan Drift slides; the others hold still. */
  driftX: number;
  driftZ: number;
  /** 0..1: line jitter and flicker bands (Magenta Static). */
  staticAmt: number;
  /** 0..1: the grid sags toward a sink and the outer floor darkens (Gold Collapse). */
  collapse: number;
  /** Dim radial pulse ring brightness. Kept low: the prototype's pulse was too bright. */
  pulse: number;
  /** Bloom strength for this sector. */
  bloom: number;
}

export interface SectorDef {
  id: 'cyan-drift' | 'magenta-static' | 'gold-collapse';
  name: string;
  look: SectorLook;
}

/** Colours are authored as sRGB hex and stored linear, because the shaders work in linear space. */
const lin = (c: number): number => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
const hex = (h: number): RGB => [lin(((h >> 16) & 255) / 255), lin(((h >> 8) & 255) / 255), lin((h & 255) / 255)];

export const SECTORS: readonly SectorDef[] = [
  {
    id: 'cyan-drift',
    name: 'Sector 1 · Cyan Drift',
    look: {
      lineA: hex(0x1fd8ff),
      lineB: hex(0x7af6ff),
      floor: hex(0x020a1c),
      sky: hex(0x030616),
      sunTop: hex(0x9ff8ff),
      sunBottom: hex(0x1f5bff),
      driftX: 0,
      driftZ: 0.9,
      staticAmt: 0,
      collapse: 0,
      pulse: 0.1,
      bloom: 0.75,
    },
  },
  {
    id: 'magenta-static',
    name: 'Sector 2 · Magenta Static',
    look: {
      lineA: hex(0xff2fc8),
      lineB: hex(0xff8ae6),
      floor: hex(0x12021a),
      sky: hex(0x0d0214),
      sunTop: hex(0xffd0f4),
      sunBottom: hex(0xb01aff),
      driftX: 0,
      driftZ: 0,
      staticAmt: 0.75,
      collapse: 0,
      pulse: 0.12,
      bloom: 0.82,
    },
  },
  {
    id: 'gold-collapse',
    name: 'Sector 3 · Gold Collapse',
    look: {
      lineA: hex(0xffb21f),
      lineB: hex(0xffe39a),
      floor: hex(0x150802),
      sky: hex(0x0e0402),
      sunTop: hex(0xfff0b0),
      sunBottom: hex(0xff3a10),
      driftX: 0,
      driftZ: 0,
      staticAmt: 0.1,
      collapse: 1,
      pulse: 0.14,
      bloom: 0.9,
    },
  },
];

const mixN = (a: number, b: number, t: number): number => a + (b - a) * t;
const mixC = (a: RGB, b: RGB, t: number): RGB => [mixN(a[0], b[0], t), mixN(a[1], b[1], t), mixN(a[2], b[2], t)];

/** Blend two looks; t is clamped to [0, 1]. */
export function blendLook(a: SectorLook, b: SectorLook, t: number): SectorLook {
  if (t <= 0) return a;
  if (t >= 1) return b;
  const k = t;
  return {
    lineA: mixC(a.lineA, b.lineA, k),
    lineB: mixC(a.lineB, b.lineB, k),
    floor: mixC(a.floor, b.floor, k),
    sky: mixC(a.sky, b.sky, k),
    sunTop: mixC(a.sunTop, b.sunTop, k),
    sunBottom: mixC(a.sunBottom, b.sunBottom, k),
    driftX: mixN(a.driftX, b.driftX, k),
    driftZ: mixN(a.driftZ, b.driftZ, k),
    staticAmt: mixN(a.staticAmt, b.staticAmt, k),
    collapse: mixN(a.collapse, b.collapse, k),
    pulse: mixN(a.pulse, b.pulse, k),
    bloom: mixN(a.bloom, b.bloom, k),
  };
}

/** Sector index for a campaign time in seconds (3 sectors x 5 minutes; Overload stays on the last look). */
export function sectorAt(seconds: number, sectorSeconds = 300): number {
  return Math.min(SECTORS.length - 1, Math.max(0, Math.floor(seconds / sectorSeconds)));
}
