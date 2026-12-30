// Trades on disk, one file per market and day. Live trades are appended, older missing ones are merged in by ID.
import fs from 'node:fs';
import path from 'node:path';
import { DIR } from './config.js';
import { head, readHead, open, put, gaps, sums, dayOf, dayName, HEAD, ROW, DAY, TMASK } from '../public/js/flow/calc/format.js';

export const folder = (symbol, kind) => path.join(DIR, symbol, kind);
export const tradeFile = (symbol, day) => path.join(folder(symbol, 'trades'), day + '.bin');
const metaFile = (symbol, day) => path.join(folder(symbol, 'trades'), day + '.json');
export function writeSafe(file, data) { fs.mkdirSync(path.dirname(file), { recursive: true }); const tmp = file + '.tmp', fd = fs.openSync(tmp, 'w'); try { for (const d of [].concat(data)) fs.writeSync(fd, typeof d === 'string' ? Buffer.from(d) : new Uint8Array(d.buffer, d.byteOffset, d.byteLength)); fs.fsyncSync(fd); } finally { fs.closeSync(fd); } fs.renameSync(tmp, file); }
// Windows refuses to swap a file while somebody reads it, for example a page that is loading the day. Then it is tried again a moment later.
export async function patient(f, ms = 30000) { for (const t0 = Date.now(); ;) { try { return f(); } catch (e) { if (!['EPERM', 'EBUSY', 'EACCES'].includes(e.code) || Date.now() - t0 > ms) throw e; await new Promise(r => setTimeout(r, 60)); } } }
export const readMeta = (symbol, day) => { try { return JSON.parse(fs.readFileSync(metaFile(symbol, day), 'utf8')); } catch { return null; } };
export const writeMeta = (symbol, day, m) => writeSafe(metaFile(symbol, day), JSON.stringify(m));
export function readDay(symbol, day) { const b = fs.readFileSync(tradeFile(symbol, day)); return open(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); }

// Trades here are { id, t, side, price, lots }.
export function pack(trades, day, mk) { const base = trades[0].id, rows = new Uint32Array(trades.length * 4); trades.forEach((x, i) => put(rows, i, x.id, x.t, x.side, x.price, x.lots, base, day)); return [head({ day, base, tick: mk.tick, step: mk.step }), rows]; }

export class TradeLog {
  constructor(mk) { this.mk = mk; this.buf = []; this.f = null; this.lastId = null; this.lastT = 0; this.resume(); }
  // After a crash the last row may be torn: cut it off and go on.
  resume() {
    const dir = folder(this.mk.symbol, 'trades'); if (!fs.existsSync(dir)) return; const last = fs.readdirSync(dir).filter(x => /^\d{4}-\d\d-\d\d\.bin$/.test(x)).sort().at(-1); if (!last) return;
    this.openDay(Date.parse(last.slice(0, 10) + 'T00:00:00Z'));
  }
  openDay(day, firstId) {
    this.close(); const file = tradeFile(this.mk.symbol, dayName(day)); fs.mkdirSync(path.dirname(file), { recursive: true });
    if (!fs.existsSync(file) || fs.statSync(file).size < HEAD) { if (firstId == null) return; fs.writeFileSync(file, head({ day, base: firstId, tick: this.mk.tick, step: this.mk.step })); }
    const fd = fs.openSync(file, 'r+'), size = fs.fstatSync(fd).size, n = Math.floor((size - HEAD) / ROW), b = Buffer.alloc(HEAD); fs.readSync(fd, b, 0, HEAD, 0); const h = readHead(b);
    if (HEAD + n * ROW !== size) fs.ftruncateSync(fd, HEAD + n * ROW); this.f = { fd, day, base: h.base, n };
    if (n) { const r = Buffer.alloc(ROW); fs.readSync(fd, r, 0, ROW, HEAD + (n - 1) * ROW); this.lastId = h.base + r.readUInt32LE(0); this.lastT = day + (r.readUInt32LE(4) & TMASK); }
  }
  // Only trades that follow the last one. Repeated IDs, for example after a reconnect, are skipped.
  add(x) { if (this.lastId != null && x.id <= this.lastId) return false; this.lastId = x.id; this.lastT = x.t; this.buf.push(x); return true; }
  flush() {
    const b = this.buf; if (!b.length) return; this.buf = []; let i = 0;
    while (i < b.length) {
      const day = Math.max(this.f?.day ?? 0, dayOf(b[i].t)); if (!this.f || this.f.day !== day) { const keep = [this.lastId, this.lastT], old = this.f?.day; this.openDay(day, b[i].id); [this.lastId, this.lastT] = keep; if (old != null) this.onday?.(old); }
      let j = i; while (j < b.length && dayOf(b[j].t) <= day) j++;
      // A trade can carry a time a few milliseconds before midnight and still arrive after the first one of the new day.
      const rows = new Uint32Array((j - i) * 4); for (let k = i; k < j; k++) put(rows, k - i, b[k].id, Math.max(day, b[k].t), b[k].side, b[k].price, b[k].lots, this.f.base, day);
      const u = new Uint8Array(rows.buffer); let off = 0; while (off < u.length) off += fs.writeSync(this.f.fd, u, off, u.length - off, HEAD + this.f.n * ROW + off); this.f.n += j - i; i = j;
    }
  }
  // Put missing older trades of one day into its file.
  merge(day, trades) {
    if (!trades.length) return; this.flush(); const name = dayName(day), mine = this.f?.day === day, keep = [this.lastId, this.lastT]; if (mine) this.close(); try { mergeDay(this.mk, name, trades); } finally { if (mine) { this.openDay(day); [this.lastId, this.lastT] = keep; } }
  }
  close() { if (this.f) { fs.closeSync(this.f.fd); this.f = null; } }
}
export function mergeDay(mk, name, trades) {
  const day = Date.parse(name + 'T00:00:00Z'), file = tradeFile(mk.symbol, name), add = trades.filter(x => dayOf(x.t) === day).sort((a, b) => a.id - b.id); if (!add.length) return;
  if (!fs.existsSync(file)) return writeSafe(file, pack(add, day, mk));
  const f = readDay(mk.symbol, name), base = Math.min(f.n ? f.base + f.rows[0] : Infinity, add[0].id), out = new Uint32Array((f.n + add.length) * 4); let i = 0, j = 0, n = 0, last = -1;
  while (i < f.n || j < add.length) {
    const a = i < f.n ? f.base + f.rows[i * 4] : Infinity, b = j < add.length ? add[j].id : Infinity;
    if (a <= b) { if (a !== last) { const k = i * 4, o = n * 4; out[o] = a - base; out[o + 1] = f.rows[k + 1]; out[o + 2] = f.rows[k + 2]; out[o + 3] = f.rows[k + 3]; n++; last = a; } i++; }
    else { if (b !== last) { const x = add[j]; put(out, n++, b, x.t, x.side, x.price, x.lots, base, day); last = b; } j++; }
  }
  writeSafe(file, [head({ day, base, tick: f.tick, step: f.step }), out.subarray(0, n * 4)]);
}
// What the data page shows. Kept in a small file next to the day and calculated again only when the day changed.
export function dayInfo(symbol, name) {
  const file = tradeFile(symbol, name), size = fs.statSync(file).size, m = readMeta(symbol, name) || {}; if (m.size === size && m.sum) return m;
  const f = readDay(symbol, name), s = sums(f), g = gaps(f, m.firstId ?? null), end = f.n ? f.day + (f.rows[(f.n - 1) * 4 + 1] & TMASK) : f.day, start = f.n ? f.day + (f.rows[1] & TMASK) : f.day;
  const out = { source: 'live', ...m, size, sum: s, gaps: g.length, missing: g.reduce((a, x) => a + x.to - x.from + 1, 0), gapList: g.slice(0, 200), start, end }; writeMeta(symbol, name, out); return out;
}
export const wholeDay = i => i.source === 'history' || !i.missing && i.firstId != null && i.end - i.start > DAY - 120000;
