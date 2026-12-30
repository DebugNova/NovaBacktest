// The page's copy of the candles. The worker sends only what changed; footprint cells are fetched when they are needed.
import { COLS } from './calc/desk.js';
export class Series {
  constructor() { this.cap = 0; this.n = 0; this.cvd = []; this.vwap = []; this.clear(); }
  clear() { this.n = 0; this.closed = 0; this.levels = new Map(); this.asked = new Set(); }
  room(n) { if (this.cap && n <= this.cap) return; this.cap = Math.max(2048, n * 2); const big = a => { const b = new Float64Array(this.cap); if (a) b.set(a.subarray(0, this.n)); return b; }; for (const c of COLS) this[c] = big(this[c]); this.cvd = [0, 1, 2, 3].map(i => big(this.cvd[i])); this.vwap = this.vwap.map(v => [big(v[0]), big(v[1])]); }
  apply(p) {
    if (p.first) { this.clear(); this.gen = p.gen; } this.room(p.n); for (const c of COLS) this[c].set(p[c], p.from); p.cvd.forEach((a, i) => this.cvd[i].set(a, p.from));
    while (this.vwap.length < p.vwap.length) this.vwap.push([new Float64Array(this.cap), new Float64Array(this.cap)]); this.vwap.length = p.vwap.length; p.vwap.forEach((v, i) => { this.vwap[i][0].set(v[0], p.from); this.vwap[i][1].set(v[1], p.from); }); this.n = p.n; this.closed = p.closed; this.kind = p.kind; this.size = p.size; if (p.cells) this.keep(p.cells);
  }
  keep(c) { let m = this.levels.get(c.g); if (!m) { if (this.levels.size > 5) this.levels.delete(this.levels.keys().next().value); this.levels.set(c.g, m = new Map()); } for (let i = c.a; i < c.b; i++) { const o = c.off[i - c.a], e = c.off[i - c.a + 1]; m.set(i, { lo: c.lo[i - c.a], buy: c.buy.subarray(o, e), sell: c.sell.subarray(o, e) }); } }
  cell(g, i) { return this.levels.get(g)?.get(i); }
  // First and last missing candle of a..b at grouping g.
  missing(g, a, b) { const m = this.levels.get(g); let x = -1, y = -1; for (let i = a; i < b; i++) if (!m?.has(i)) { if (x < 0) x = i; y = i; } return x < 0 ? null : [x, y + 1]; }
  // Candle that contains time t, or -1 if t lies before the first one.
  idx(t) { let lo = 0, hi = this.n; while (lo < hi) { const m = (lo + hi) >> 1; if (this.t[m] <= t) lo = m + 1; else hi = m; } return lo - 1; }
  vol(i) { return this.buy[i] + this.sell[i]; }
  delta(i) { return this.buy[i] - this.sell[i]; }
}
