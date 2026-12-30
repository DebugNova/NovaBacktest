// The stored order book: blocks of changes, a full picture at the start of every minute. Shared by server, worker and tests.
// Block: u32 mark | u32 kind (1 picture, 2 changes, 3 gap) | u32 bytes | u32 number of entries | f64 time | content.
// Content is a list of small numbers (7 bits per byte). For each moment: ms since the last one, bids, asks; each side: count, then price steps and sizes.
export const BHEAD = 24, MARK = 0x4b4f4f42; // "BOOK"
export class Pack {
  constructor() { this.b = new Uint8Array(4096); this.n = 0; }
  num(v) { if (this.n + 10 > this.b.length) { const c = new Uint8Array(this.b.length * 2); c.set(this.b); this.b = c; } while (v > 127) { this.b[this.n++] = (v % 128) | 128; v = Math.floor(v / 128); } this.b[this.n++] = v; }
  side(rows) { const s = [...rows].sort((a, b) => a[0] - b[0]); this.num(s.length); let p = 0; for (const [q, v] of s) { this.num(q - p); this.num(v); p = q; } }
  moment(dt, bids, asks) { this.num(dt); this.side(bids); this.side(asks); }
  done() { return this.b.slice(0, this.n); }
}
export class Unpack {
  constructor(b) { this.b = b; this.i = 0; }
  num() { let v = 0, m = 1, x; do { if (this.i >= this.b.length) throw new Error('Block is cut off'); x = this.b[this.i++]; v += (x & 127) * m; m *= 128; } while (x > 127); return v; }
  side() { const n = this.num(), out = new Array(n); let p = 0; for (let k = 0; k < n; k++) { p += this.num(); out[k] = [p, this.num()]; } return out; }
}
export function moments(content, t0) { const u = new Unpack(content), out = []; let t = t0; while (u.i < content.length) { t += u.num(); out.push({ t, bids: u.side(), asks: u.side() }); } return out; }
export function blockHead(kind, bytes, count, t) { const b = new Uint8Array(BHEAD), v = new DataView(b.buffer); v.setUint32(0, MARK, true); v.setUint32(4, kind, true); v.setUint32(8, bytes, true); v.setUint32(12, count, true); v.setFloat64(16, t, true); return b; }
export function readBlockHead(b, i) { if (i + BHEAD > b.length) return null; const v = new DataView(b.buffer, b.byteOffset + i, BHEAD); if (v.getUint32(0, true) !== MARK) return null; return { at: i, kind: v.getUint32(4, true), bytes: v.getUint32(8, true), count: v.getUint32(12, true), t: v.getFloat64(16, true) }; }
