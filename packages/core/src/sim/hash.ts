const f64 = new Float64Array(1);
const u32 = new Uint32Array(f64.buffer);

/**
 * Incremental FNV-1a hash for replay determinism checks. Numbers hash by their exact
 * IEEE-754 bits, so any drift shows. Each value is type-tagged and length-delimited.
 */
export class Hasher {
  private h = 0x811c9dc5;

  private byte(b: number): void {
    this.h ^= b & 0xff;
    this.h = Math.imul(this.h, 0x01000193);
  }

  private word(w: number): void {
    this.byte(w);
    this.byte(w >>> 8);
    this.byte(w >>> 16);
    this.byte(w >>> 24);
  }

  add(v: number | string | boolean): this {
    if (typeof v === 'number') {
      this.byte(1);
      f64[0] = v === 0 ? 0 : v; // fold -0 into 0
      this.word(u32[0] ?? 0);
      this.word(u32[1] ?? 0);
    } else if (typeof v === 'string') {
      this.byte(2);
      this.word(v.length);
      for (let i = 0; i < v.length; i++) this.word(v.charCodeAt(i));
    } else {
      this.byte(3);
      this.byte(v ? 1 : 0);
    }
    return this;
  }

  /** 8 lowercase hex digits. */
  digest(): string {
    return (this.h >>> 0).toString(16).padStart(8, '0');
  }
}
