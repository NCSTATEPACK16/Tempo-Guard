// Generates Clockwork Duel's PWA icons (a brass clock face at dusk) as PNGs. No external assets.
// Run from games/duel: node scripts/gen-icons.mjs
import { writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

const DUSK = [42, 22, 56];
const BRASS = [214, 166, 74];
const BRASS_DARK = [120, 82, 34];
const FACE = [240, 226, 190];
const INK = [36, 20, 30];
const PINK = [255, 140, 180];

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * Math.max(0, Math.min(1, t)));
/** Distance from p to segment ab. */
function segDist(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - ax - dx * t, py - ay - dy * t);
}
/** Colour at normalized point (u, v) in [-1, 1], where the clock has radius r. */
function shade(u, v, r, aa) {
  const d = Math.hypot(u, v);
  let c = mix(DUSK, PINK, (v + 1) * 0.18);
  const cov = (edge) => Math.max(0, Math.min(1, (edge) / aa + 0.5));
  c = mix(c, BRASS_DARK, cov(r - d));
  c = mix(c, BRASS, cov(r * 0.94 - d));
  c = mix(c, FACE, cov(r * 0.8 - d));
  // Hour ticks.
  for (let h = 0; h < 12; h++) {
    const a = (h / 12) * Math.PI * 2;
    const s = Math.sin(a), k = -Math.cos(a);
    const len = h % 3 === 0 ? 0.16 : 0.08;
    const w = h % 3 === 0 ? 0.035 : 0.022;
    c = mix(c, INK, cov(w * r - segDist(u, v, s * r * 0.74, k * r * 0.74, s * r * (0.74 - len), k * r * (0.74 - len))));
  }
  // Hands at midnight-ish: minute straight up, hour slightly left.
  c = mix(c, INK, cov(0.05 * r - segDist(u, v, 0, 0, 0, -0.62 * r)));
  c = mix(c, BRASS_DARK, cov(0.07 * r - segDist(u, v, 0, 0, -0.2 * r, -0.38 * r)));
  c = mix(c, BRASS, cov(0.09 * r - d));
  return c;
}
function png(size, radius) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  const aa = 2 / size;
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    for (let x = 0; x < size; x++) {
      const u = ((x + 0.5) / size) * 2 - 1;
      const v = ((y + 0.5) / size) * 2 - 1;
      const c = shade(u, v, radius, aa);
      raw.set([...c.map(Math.round), 255], y * (size * 4 + 1) + 1 + x * 4);
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}
writeFileSync('public/pwa-192x192.png', png(192, 0.9));
writeFileSync('public/pwa-512x512.png', png(512, 0.9));
writeFileSync('public/maskable-512x512.png', png(512, 0.66));
writeFileSync('public/apple-touch-icon.png', png(180, 0.86));
console.log('icons written');
