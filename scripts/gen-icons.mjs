// Generates the PWA icons as pixel art PNGs (no external assets). Run: node scripts/gen-icons.mjs
import { writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

// 16x16 sprite: a shield with a clock hand. Palette indices below.
const ART = [
  '................',
  '..############..',
  '.#ssssssssssss#.',
  '.#ssssggggssss#.',
  '.#sssgddddgsss#.',
  '.#ssgddwdddgss#.',
  '.#ssgddwdddgss#.',
  '.#ssgddwwwdgss#.',
  '.#ssgdddddgsss#.',
  '.#sssgggggssss#.',
  '..#ssssssssss#..',
  '..#ssssssssss#..',
  '...#ssssssss#...',
  '....#ssssss#....',
  '.....##ss##.....',
  '.......##.......',
];
const PAL = {
  '.': [11, 16, 38, 255],
  '#': [251, 191, 36, 255],
  s: [56, 189, 248, 255],
  g: [251, 191, 36, 255],
  d: [30, 41, 59, 255],
  w: [248, 250, 252, 255],
};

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
function png(size, padFrac) {
  const pad = Math.round(size * padFrac);
  const cell = (size - pad * 2) / 16;
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    for (let x = 0; x < size; x++) {
      const gx = Math.floor((x - pad) / cell);
      const gy = Math.floor((y - pad) / cell);
      const ch = gx >= 0 && gx < 16 && gy >= 0 && gy < 16 ? ART[gy][gx] : '.';
      const px = PAL[ch];
      raw.set(px, y * (size * 4 + 1) + 1 + x * 4);
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}
writeFileSync('public/pwa-192x192.png', png(192, 0.06));
writeFileSync('public/pwa-512x512.png', png(512, 0.06));
writeFileSync('public/maskable-512x512.png', png(512, 0.18));
writeFileSync('public/apple-touch-icon.png', png(180, 0.08));
console.log('icons written');
