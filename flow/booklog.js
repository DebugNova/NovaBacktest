// Records the order book: a full picture every minute and the changes in between, squeezed and appended every few seconds.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { folder } from './tradelog.js';
import { dayName, dayOf } from '../public/js/flow/calc/format.js';
import { Pack, blockHead, readBlockHead, BHEAD } from '../public/js/flow/calc/bookformat.js';

export const bookFile = (symbol, day) => path.join(folder(symbol, 'book'), day + '.bin');
const FLUSH = 5000, SPAN = 0.02; // only prices within 2% of the middle are kept
// Block heads of a file, without reading the content. Stops at a block that a crash cut off.
export function blocks(file) {
  if (!fs.existsSync(file)) return []; const fd = fs.openSync(file, 'r'), size = fs.fstatSync(fd).size, out = [], b = Buffer.alloc(BHEAD); let i = 0;
  try { while (i + BHEAD <= size) { fs.readSync(fd, b, 0, BHEAD, i); const h = readBlockHead(b, 0); if (!h || i + BHEAD + h.bytes > size) break; h.at = i; out.push(h); i += BHEAD + h.bytes; } } finally { fs.closeSync(fd); } out.end = i; return out;
}
export class BookLog {
  constructor(symbol) { this.symbol = symbol; this.f = null; this.p = null; this.minute = 0; this.bytes = 0; }
  near(book, rows) { const [b, a] = book.best(), m = (b + a) / 2, lo = m * (1 - SPAN), hi = m * (1 + SPAN); return isFinite(m) ? rows.filter(r => r[0] >= lo && r[0] <= hi) : []; }
  open(t) {
    const day = dayOf(t); if (this.f?.day === day) return; this.close(); const file = bookFile(this.symbol, dayName(day)); fs.mkdirSync(path.dirname(file), { recursive: true });
    const b = blocks(file), end = b.end || 0; if (end && fs.statSync(file).size !== end) fs.truncateSync(file, end); this.f = { fd: fs.openSync(file, 'a'), day }; this.index = null;
  }
  write(kind, content, count, t) { const z = content.length ? zlib.deflateRawSync(content, { level: 4 }) : content, b = Buffer.concat([blockHead(kind, z.length, count, t), z]); let o = 0; while (o < b.length) o += fs.writeSync(this.f.fd, b, o); this.bytes += b.length; }
  // The picture is taken before the change is applied to the file, so the changes of a minute always follow a picture.
  picture(book, t) { this.flush(); this.open(t); const p = new Pack(); p.moment(0, this.near(book, [...book.bids]), this.near(book, [...book.asks])); this.write(1, p.done(), 1, t); this.minute = Math.floor(t / 60000); }
  change(book, e) {
    if (Math.floor(e.t / 60000) !== this.minute) return this.picture(book, e.t); // holds this change already
    const b = this.near(book, e.bids), a = this.near(book, e.asks); if (!b.length && !a.length) return;
    if (!this.p) this.p = { pack: new Pack(), t0: e.t, t: e.t, n: 0 }; const p = this.p, t = Math.max(p.t, e.t); p.pack.moment(t - p.t, b, a); p.t = t; p.n++; if (t - p.t0 >= FLUSH) this.flush();
  }
  gap(t) { this.flush(); if (!this.f) return; this.write(3, new Uint8Array(0), 0, t); this.minute = 0; }
  flush() { const p = this.p; if (!p || !this.f) return; this.p = null; this.write(2, p.pack.done(), p.n, p.t0); }
  close() { this.flush(); if (this.f) { fs.closeSync(this.f.fd); this.f = null; } }
}
// The blocks needed to draw from..to, starting with the last full picture before it.
export function readRange(symbol, day, from, to) {
  const file = bookFile(symbol, day), all = blocks(file); let a = 0; for (let i = 0; i < all.length; i++) { if (all[i].t > from && i > 0) break; if (all[i].kind === 1) a = i; }
  let z = a; while (z < all.length && all[z].t <= to) z++; if (z <= a) return Buffer.alloc(0);
  const s = all[a].at, e = all[z - 1].at + BHEAD + all[z - 1].bytes, out = Buffer.alloc(e - s), fd = fs.openSync(file, 'r'); try { fs.readSync(fd, out, 0, e - s, s); } finally { fs.closeSync(fd); } return out;
}
const infoCache = new Map();
export function bookInfo(symbol, day) { const file = bookFile(symbol, day); if (!fs.existsSync(file)) return null; const size = fs.statSync(file).size, k = file, c = infoCache.get(k); if (c && (c.size === size || Date.now() - c.at < 20000)) return c; const b = blocks(file), out = { size, at: Date.now(), from: b[0]?.t || 0, to: b.at(-1)?.t || 0, gaps: b.filter(x => x.kind === 3).length }; infoCache.set(k, out); return out; }
