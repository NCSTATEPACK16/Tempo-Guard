import { crc32 } from './crc32';
import { migrate, SaveError } from './migrate';
import type { SaveData } from './schema';

const PREFIX = 'TG1';

function toBase64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
}

function fromBase64(b64: string): string {
  const bin = atob(b64);
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
}

/** Export format: `TG1.<base64 JSON>.<crc32 hex of the JSON>` (PRD §3.4). */
export function encodeSave(s: SaveData): string {
  const json = JSON.stringify(s);
  return `${PREFIX}.${toBase64(json)}.${crc32(json).toString(16).padStart(8, '0')}`;
}

/** Decode → parse → CRC → schema/version check. Throws SaveError on any failure. */
export function decodeSave(code: string): SaveData {
  const parts = code.trim().split('.');
  if (parts.length !== 3 || parts[0] !== PREFIX) throw new SaveError('bad format');
  const [, b64, crcHex] = parts as [string, string, string];
  if (!/^[0-9a-f]{8}$/.test(crcHex)) throw new SaveError('bad checksum');
  let json: string;
  try {
    json = fromBase64(b64);
  } catch {
    throw new SaveError('bad base64');
  }
  if (crc32(json) !== parseInt(crcHex, 16)) throw new SaveError('checksum mismatch');
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    throw new SaveError('bad json');
  }
  if (typeof raw !== 'object' || raw === null || typeof (raw as { saveVersion?: unknown }).saveVersion !== 'number') {
    throw new SaveError('missing saveVersion');
  }
  return migrate(raw);
}
