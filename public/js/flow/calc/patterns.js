// Patterns on finished candles. Every threshold is a start value to test, not a proven number.
import { SELL } from './format.js';
import { footprint, imbalances, stacked, minRow } from './bars.js';

export const PARAMS = {
  absorption: { n: 20, factor: 2, close: 0.5, dominant: false }, initiative: { n: 20, volume: 1.5, pct: 15, close: 0.75, stack: 3, ratio: 3, min: 0 }, exhaustion: { count: 3, rows: 3, ratio: 3, min: 0 },
  cvd: { wing: 3, near: 0.15, n: 20, less: 0.5, back: 120 }, hidden: { minutes: 60, narrow: 0.6, parts: 6, need: 5, pct: 4 },
};
const median = a => { const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
export class Patterns {
  constructor(tape, bars, cvd, { group = 1, set = {} } = {}) { Object.assign(this, { tape, bars, cvd, group }); this.set = Object.fromEntries(Object.entries(PARAMS).map(([k, v]) => [k, { ...v, ...set[k] }])); this.low = []; this.high = []; this.lowBuy = []; this.highSell = []; this.at = 0; this.list = []; this.pivots = { lo: [], hi: [] }; }
  // Sells in the lowest and buys in the highest third of a candle.
  thirds(b) { if (this.low[b] !== undefined) return; const B = this.bars, h = B.h[b], l = B.l[b], e = l + (h - l) / 3, u = h - (h - l) / 3; let s = 0, y = 0, lb = 0, hs = 0; const [i, j] = B.range(b, this.tape); for (const [f, x, z] of this.tape.segs(i, j)) for (let k = x * 4; k < z * 4; k += 4) { const p = f.rows[k + 2]; const q = f.rows[k + 3]; if (f.rows[k + 1] >= SELL) { if (p <= e) s += q; if (p >= u) hs += q; } else { if (p >= u) y += q; if (p <= e) lb += q; } } this.low[b] = s; this.high[b] = y; this.lowBuy[b] = lb; this.highSell[b] = hs; }
  // +1: sellers absorbed at the low, -1: buyers absorbed at the high.
  absorption(b) {
    const { n, factor, close, dominant } = this.set.absorption, B = this.bars; if (b < n || B.h[b] === B.l[b]) return 0; for (let i = b - n; i <= b; i++) this.thirds(i); const mid = B.l[b] + (B.h[b] - B.l[b]) * close, lo = median(this.low.slice(b - n, b)), hi = median(this.high.slice(b - n, b));
    // dominant: the attackers must really have been in charge at that end of the candle.
    if (lo > 0 && this.low[b] >= factor * lo && (!dominant || this.low[b] > this.lowBuy[b] * 1.2) && B.c[b] >= mid) return 1; if (hi > 0 && this.high[b] >= factor * hi && (!dominant || this.high[b] > this.highSell[b] * 1.2) && B.c[b] <= B.h[b] - (B.h[b] - B.l[b]) * close) return -1; return 0;
  }
  initiative(b) {
    const s = this.set.initiative, B = this.bars; if (b < s.n || B.h[b] === B.l[b]) return 0; const v = []; for (let i = b - s.n; i < b; i++) v.push(B.volume(i)); if (B.volume(b) < s.volume * median(v)) return 0; const d = B.deltaPct(b), side = d >= s.pct ? 1 : d <= -s.pct ? -1 : 0; if (!side) return 0;
    const place = (B.c[b] - B.l[b]) / (B.h[b] - B.l[b]); if (side > 0 ? place < s.close : place > 1 - s.close) return 0; const fp = footprint(this.tape, B, b, this.group); return stacked(imbalances(fp, { ratio: s.ratio, min: minRow(fp, s.min) }), s.stack).some(z => z[2] === side) ? side : 0;
  }
  // -1: buyers are exhausted (look for shorts), +1: sellers are.
  exhaustion(b) {
    const s = this.set.exhaustion, B = this.bars; if (b < s.count) return 0; for (const side of [1, -1]) { let ok = true; for (let i = b - s.count + 1; i <= b && ok; i++) ok = (B.c[i] - B.c[i - 1]) * side > 0 && (i === b - s.count + 1 || B.volume(i) < B.volume(i - 1)); if (!ok) continue; const fp = footprint(this.tape, B, b, this.group), im = imbalances(fp, { ratio: s.ratio, min: minRow(fp, s.min) }), edge = side > 0 ? im.slice(-s.rows) : im.slice(0, s.rows); if (edge.includes(-side)) return -side; } return 0;
  }
  // Price is back at its last swing, CVD went clearly beyond, and this candle turns away.
  cvdAbsorption(b) {
    const s = this.set.cvd, B = this.bars, C = this.cvd; if (b < s.n + 1) return 0; let r = 0, dv = 0; for (let i = b - s.n; i < b; i++) { r += B.h[i] - B.l[i]; dv += Math.abs(B.delta(i)); } r /= s.n; dv /= s.n;
    const try1 = (list, side) => { const q = list.findLast(x => x.b < b - 1 && x.b >= b - s.back); if (!q) return false; const p = side > 0 ? B.l[b - 1] : B.h[b - 1]; if (Math.abs(p - q.p) > Math.max(1, s.near * r)) return false; for (let i = q.b + 1; i < b; i++) if ((B.c[i] - q.p) * side < 0) return false; const now = side > 0 ? C.l[b - 1] : C.h[b - 1]; return (q.v - now) * side >= s.less * dv && (B.c[b] - B.o[b]) * side > 0 && (B.c[b] - B.c[b - 1]) * side > 0; };
    return try1(this.pivots.lo, 1) ? 1 : try1(this.pivots.hi, -1) ? -1 : 0;
  }
  // Price goes nowhere while CVD moves one way the whole time: -1 hidden selling, +1 hidden buying.
  hidden(b) {
    const s = this.set.hidden, B = this.bars, C = this.cvd, len = s.minutes * 60000, end = B.t1[b], a = B.find(end - len), a0 = B.find(end - 5 * len); if (a < 1 || a0 < 0 || B.t0[a0] > end - 4 * len || b - a < s.parts) return 0; const span = (x, z) => { let h = -Infinity, l = Infinity; for (let i = x; i <= z; i++) { if (B.h[i] > h) h = B.h[i]; if (B.l[i] < l) l = B.l[i]; } return h - l; };
    let normal = 0; for (let k = 1; k <= 4; k++) normal += span(Math.max(0, B.find(end - (k + 1) * len)), B.find(end - k * len)) / 4; if (span(a, b) > s.narrow * normal) return 0; let up = 0, down = 0, v = 0; for (let i = a; i <= b; i++) v += B.volume(i);
    for (let k = 0; k < s.parts; k++) { const x = C.c[B.find(end - len + len * k / s.parts)], y = C.c[k === s.parts - 1 ? b : B.find(end - len + len * (k + 1) / s.parts)]; if (y > x) up++; else if (y < x) down++; } const d = 100 * (C.c[b] - C.c[a]) / v; return down >= s.need && d <= -s.pct ? -1 : up >= s.need && d >= s.pct ? 1 : 0;
  }
  // A swing is known only `wing` candles later.
  swings(b) { const w = this.set.cvd.wing, m = b - w, B = this.bars; if (m < w) return; let lo = true, hi = true; for (let i = m - w; i <= b; i++) { if (i === m) continue; if (B.l[i] < B.l[m] || i < m && B.l[i] === B.l[m]) lo = false; if (B.h[i] > B.h[m] || i < m && B.h[i] === B.h[m]) hi = false; } if (lo) this.pivots.lo.push({ b: m, p: B.l[m], v: this.cvd.l[m] }); if (hi) this.pivots.hi.push({ b: m, p: B.h[m], v: this.cvd.h[m] }); }
  // closed: number of finished candles.
  update(closed) {
    for (; this.at < closed; this.at++) { const b = this.at; for (const k of ['absorption', 'initiative', 'exhaustion', 'cvdAbsorption', 'hidden']) { const side = this[k](b); if (!side) continue; if (k === 'hidden') { const last = this.list.findLast(x => x.kind === k); if (last && last.side === side && this.bars.t1[b] - last.t < this.set.hidden.minutes * 60000) continue; } this.list.push({ kind: k, side, bar: b, t: this.bars.t1[b] }); } this.swings(b); } return this;
  }
}
// At least `count` big trades of one side in the zone within `minutes`, and no candle has closed beyond it. side: +1 buyers defend the zone.
export function levelAbsorption(big, bars, closed, zone, side, now, { count = 2, minutes = 15, size = 0 } = {}) {
  const from = now - minutes * 60000, hits = []; for (let i = big.length - 1; i >= 0 && big[i].t >= from; i--) { const x = big[i]; if (x.t <= now && x.side === -side && x.size >= size && x.price >= zone.low && x.price <= zone.high) hits.push(x); } if (hits.length < count) return null; const first = hits.at(-1).t;
  for (let b = closed - 1; b >= 0 && bars.t1[b] >= first; b--) if (side > 0 ? bars.c[b] < zone.low : bars.c[b] > zone.high) return null; return { hits: hits.reverse(), side };
}
