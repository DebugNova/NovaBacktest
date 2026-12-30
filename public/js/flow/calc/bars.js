// Candles by time, range, volume, trades or delta. The footprint is read from the tape when it is needed: a candle knows its first trade.
import { TMASK, SELL } from './format.js';
export const KINDS = ['time', 'range', 'volume', 'trades', 'delta'];
const COLS = ['i0', 't0', 't1', 'o', 'h', 'l', 'c', 'buy', 'sell', 'nb', 'ns', 'dmin', 'dmax'];
export class Bars {
  // size: milliseconds, ticks, lots or number of trades
  constructor(kind, size) { this.kind = kind; this.size = size; this.n = 0; this.i = 0; this.end = -1; this.cap = 1024; for (const c of COLS) this[c] = new Float64Array(this.cap); }
  grow() { this.cap *= 2; for (const c of COLS) { const a = new Float64Array(this.cap); a.set(this[c]); this[c] = a; } }
  update(tape) {
    const K = KINDS.indexOf(this.kind), S = this.size; let b = this.n - 1;
    for (const [f, a, z, g] of tape.segs(this.i)) {
      const R = f.rows, D = f.day;
      for (let i = a, k = a * 4; i < z; i++, k += 4) {
        const x = R[k + 1], p = R[k + 2], q = R[k + 3], sell = x >= SELL, t = D + (x & TMASK); let fresh = b < 0;
        if (!fresh) { if (K === 0) fresh = t >= this.end; else if (K === 1) fresh = Math.max(this.h[b], p) - Math.min(this.l[b], p) > S; else if (K === 2) fresh = this.buy[b] + this.sell[b] >= S; else if (K === 3) fresh = this.nb[b] + this.ns[b] >= S; else fresh = Math.abs(this.buy[b] - this.sell[b]) >= S; }
        if (fresh) { if (++b === this.cap) this.grow(); this.n = b + 1; if (K === 0) this.end = (Math.floor(t / S) + 1) * S; this.i0[b] = g + i - a; this.t0[b] = t; this.o[b] = this.h[b] = this.l[b] = p; }
        else { if (p > this.h[b]) this.h[b] = p; if (p < this.l[b]) this.l[b] = p; }
        this.t1[b] = t; this.c[b] = p; if (sell) { this.sell[b] += q; this.ns[b]++; } else { this.buy[b] += q; this.nb[b]++; }
        const d = this.buy[b] - this.sell[b]; if (d < this.dmin[b]) this.dmin[b] = d; if (d > this.dmax[b]) this.dmax[b] = d;
      }
    }
    this.i = tape.n; return this;
  }
  // How many candles are finished at time t. Only finished candles may cause a signal.
  closed(t) { if (!this.n) return 0; const b = this.n - 1, done = this.kind === 'time' ? t >= this.end : this.kind === 'volume' ? this.buy[b] + this.sell[b] >= this.size : this.kind === 'trades' ? this.nb[b] + this.ns[b] >= this.size : this.kind === 'delta' ? Math.abs(this.buy[b] - this.sell[b]) >= this.size : false; return done ? this.n : b; }
  slot(b) { return this.kind === 'time' ? Math.floor(this.t0[b] / this.size) * this.size : this.t0[b]; }
  volume(b) { return this.buy[b] + this.sell[b]; }
  delta(b) { return this.buy[b] - this.sell[b]; }
  deltaPct(b) { const v = this.volume(b); return v ? 100 * this.delta(b) / v : 0; }
  range(b, tape) { return [this.i0[b], b + 1 < this.n ? this.i0[b + 1] : Math.min(this.i, tape.n)]; }
  // Candle that contains time t (the last one that started at or before t), or -1.
  find(t) { let lo = 0, hi = this.n; while (lo < hi) { const m = (lo + hi) >> 1; if (this.slot(m) <= t) lo = m + 1; else hi = m; } return lo - 1; }
}
// Rows of one candle, joined to groups of g ticks. Row k starts at price (lo + k) * g.
export function footprint(tape, bars, b, g = 1) {
  const lo = Math.floor(bars.l[b] / g), n = Math.floor(bars.h[b] / g) - lo + 1, buy = new Float64Array(n), sell = new Float64Array(n), [a, z] = bars.range(b, tape);
  for (const [f, i, j] of tape.segs(a, z)) { const R = f.rows; for (let k = i * 4, e = j * 4; k < e; k += 4) { const r = Math.floor(R[k + 2] / g) - lo; if (R[k + 1] >= SELL) sell[r] += R[k + 3]; else buy[r] += R[k + 3]; } } return { lo, g, n, buy, sell };
}
// Diagonal comparison: a buyer competes with the seller one row below. Returns +1 or -1 per row.
export function imbalances(fp, { ratio = 3, min = 10 } = {}) {
  const out = new Int8Array(fp.n); for (let r = 0; r < fp.n; r++) { const buy = fp.buy[r], below = r ? fp.sell[r - 1] : 0, sell = fp.sell[r], above = r + 1 < fp.n ? fp.buy[r + 1] : 0; if (buy >= min && buy >= ratio * below) out[r] = 1; else if (sell >= min && sell >= ratio * above) out[r] = -1; } return out;
}
export function stacked(imb, count = 3) { const z = []; for (let i = 0; i < imb.length;) { let j = i; while (j < imb.length && imb[j] === imb[i]) j++; if (imb[i] && j - i >= count) z.push([i, j - 1, imb[i]]); i = j; } return z; }
// Smallest size that counts in an imbalance. 0 in the settings means: the average row of this candle.
export const minRow = (fp, set, lots = 1) => { if (set > 0) return set; let s = 0; for (let r = 0; r < fp.n; r++) s += fp.buy[r] + fp.sell[r]; return Math.max(lots, s / fp.n / 2); };
