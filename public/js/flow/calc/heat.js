// Turns the order book into columns for the heatmap: one every 250 ms, always at full quarters of a second, so live and replay give the same picture.
import { Book } from './book.js';
import { BookWatch } from './bookwatch.js';

export const STEP = 250, ROWS = 1024;
const RING = 65536, MASK = RING - 1, REACH = 30000;
export class Heat {
  // group: ticks per base row. The sums per row are kept up to date with every change, so a column is only a copy.
  constructor({ group = 1, watch = {} } = {}) {
    this.g = group; this.book = new Book(); this.watch = new BookWatch({ group: group * 5, ...watch }); this.next = null; this.t = 0; this.on = false; this.out = []; this.marks = []; this.B = new Float64Array(RING); this.A = new Float64Array(RING); this.ref = 0; const k = Math.max(1, Math.round(this.watch.set.group / group)), W = this.watch.set.window;
    this.watch.group = () => { const [bb, ba] = this.book.best(), b = new Map(), a = new Map(), lo = Math.floor(bb / group / k) - W, hi = Math.floor(ba / group / k) + W; for (let i = lo; i <= hi; i++) { let x = 0, y = 0; for (let r = i * k; r < i * k + k; r++) { x += this.B[r & MASK]; y += this.A[r & MASK]; } if (x) b.set(i, x); if (y) a.set(i, y); } return { b, a, bb, ba }; };
  }
  put(side, p, s) { const m = side > 0 ? this.book.bids : this.book.asks, r = Math.floor(p / this.g), d = s - (m.get(p) || 0); this.book.update(side, p, s); if (d && Math.abs(r - this.ref) < REACH) (side > 0 ? this.B : this.A)[r & MASK] += d; }
  load(e) { this.book.load([], []); this.B.fill(0); this.A.fill(0); let hi = 0; for (const [p] of e.bids) if (p > hi) hi = p; this.ref = Math.floor(hi / this.g); for (const [p, s] of e.bids) if (s) this.put(1, p, s); for (const [p, s] of e.asks) if (s) this.put(-1, p, s); }
  event(e) {
    if (e.none) { this.on = false; this.next = null; return; }
    // Already part of the picture. Only a gap may come late: live learns of it after the last change. Columns drawn since then get the gap over them, like in a replay.
    if (e.t < this.t && !e.full && !(e.gap && this.on && e.t > this.start - STEP)) return;
    if (e.gap) { this.upTo(e.t); if (this.on) this.gapFrom = Math.max(this.start ?? 0, Math.ceil(e.t / STEP) * STEP); this.on = false; return; }
    if (!this.on) { if (!e.full) return; const n = Math.ceil(e.t / STEP) * STEP; if (this.gapFrom != null && n > this.gapFrom) this.out.push({ gap: true, t: this.gapFrom, to: n }); this.gapFrom = null; this.on = true; this.next = this.start = n; this.watch.wall.clear(); } else this.upTo(e.t);
    if (e.full) this.load(e); else { for (const [p, s] of e.bids) this.put(1, p, s); for (const [p, s] of e.asks) this.put(-1, p, s); } this.t = Math.max(this.t, e.t);
  }
  // A column shows the book after all changes up to and including its time.
  upTo(t) { while (this.on && this.next !== null && this.next < t) { this.column(this.next); this.next += STEP; } }
  trade(t, price, lots, side) { if (this.on) this.watch.trade(t, price, lots, side, this.book); }
  column(t) {
    const [bb, ba] = this.book.best(), g = this.g; if (!isFinite(bb) || !isFinite(ba)) return; const lo = Math.floor((bb + ba) / 2 / g) - ROWS / 2, b = new Float32Array(ROWS); if (Math.abs(lo - this.ref) > REACH / 3) this.load({ bids: [...this.book.bids], asks: [...this.book.asks] });
    for (let i = 0; i < ROWS; i++) { const x = this.B[(lo + i) & MASK], y = this.A[(lo + i) & MASK]; b[i] = y > x ? -y : x; } this.out.push({ t, lo, rows: b, bb, ba }); for (const m of this.watch.look(t, this.book)) this.marks.push(m);
  }
  take() { const o = [this.out, this.marks]; this.out = []; this.marks = []; return o; }
}

// The page keeps three levels of detail in rings of fixed size, so memory does not grow: 17 minutes, 68 minutes, 4.5 hours.
export const LEVELS = [250, 1000, 4000], CAP = 4096;
export class HeatStore {
  constructor() { this.L = LEVELS.map(step => ({ step, rows: new Float32Array(CAP * ROWS), t: new Float64Array(CAP).fill(-1), lo: new Int32Array(CAP), bb: new Float64Array(CAP), ba: new Float64Array(CAP), state: new Uint8Array(CAP) })); this.last = null; this.first = Infinity; }
  clear() { for (const l of this.L) { l.t.fill(-1); l.state.fill(0); } this.last = null; this.first = Infinity; }
  put(c) {
    if (c.gap) { for (const l of this.L) for (let t = Math.max(Math.ceil(c.t / l.step) * l.step, c.to - (CAP - 1) * l.step); t < c.to; t += l.step) { const k = (t / l.step) % CAP; l.t[k] = t; l.state[k] = 2; } this.last = null; return; }
    for (const l of this.L) { if (c.t % l.step) continue; const k = (c.t / l.step) % CAP, o = k * ROWS; l.t[k] = c.t; l.lo[k] = c.lo; l.bb[k] = c.bb; l.ba[k] = c.ba; l.state[k] = 1; const s = ((c.lo % ROWS) + ROWS) % ROWS; l.rows.set(c.rows.subarray(0, ROWS - s), o + s); if (s) l.rows.set(c.rows.subarray(ROWS - s), o); } this.last = c; if (c.t < this.first) this.first = c.t;
  }
  // State of column n of a level: 0 nothing, 1 book, 2 gap.
  state(i, n) { const l = this.L[i], k = n % CAP; return n >= 0 && l.t[k] === n * l.step ? l.state[k] : 0; }
  // Sizes of `count` rows of G base rows each, from row first * G on. Bids positive, asks negative. unknown: outside of what was recorded.
  sum(i, n, first, count, G, out, at, unknown = -1e30, gap = 1e30) {
    const st = this.state(i, n); if (st !== 1) { out.fill(st === 2 ? gap : unknown, at, at + count); return; } const l = this.L[i], k = n % CAP, o = k * ROWS, lo = l.lo[k], R = l.rows;
    for (let j = 0; j < count; j++) { let b = 0, a = 0, seen = false; for (let r = (first + j) * G, e = r + G; r < e; r++) if (r >= lo && r < lo + ROWS) { seen = true; const v = R[o + (((r % ROWS) + ROWS) % ROWS)]; if (v > 0) b += v; else a -= v; } out[at + j] = seen ? b >= a ? b : -a : unknown; }
  }
}
// Rows for the ladder: waiting sizes, what was traded in the last seconds, both sums.
export function ladder(book, g, n) {
  const [bb, ba] = book.best(); if (!isFinite(bb) || !isFinite(ba)) return null; const mid = Math.floor((bb + ba) / 2 / g), lo = mid - n, N = 2 * n + 1, bid = new Float64Array(N), ask = new Float64Array(N); for (const [p, s] of book.bids) { const r = Math.floor(p / g) - lo; if (r >= 0 && r < N) bid[r] += s; } for (const [p, s] of book.asks) { const r = Math.floor(p / g) - lo; if (r >= 0 && r < N) ask[r] += s; } return { g, lo, bid, ask, bb, ba };
}
