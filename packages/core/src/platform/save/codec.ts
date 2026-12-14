import { crc32 } from './crc32';
import { SaveError } from './migrate';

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

export interface SaveCodec<T> {
  /** `<prefix>.<base64 JSON>.<crc32 hex>` */
  encode(s: T): string;
  /** Decode, CRC check, parse and migrate. Throws SaveError. */
  decode(code: string): T;
}

/** Export/import codes for saves. `prefix` identifies the game and format, e.g. 'CD1'. */
export function createCodec<T>(prefix: string, migrate: (raw: unknown) => T): SaveCodec<T> {
  return {
    encode(s) {
      const json = JSON.stringify(s);
      return `${prefix}.${toBase64(json)}.${crc32(json).toString(16).padStart(8, '0')}`;
    },
    decode(code) {
      const parts = code.trim().split('.');
      if (parts.length !== 3 || parts[0] !== prefix) throw new SaveError('bad format');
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
      return migrate(raw);
    },
  };
}
