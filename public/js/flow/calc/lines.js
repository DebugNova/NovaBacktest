// CVD, VWAP, big trades and the opening range. Each one reads on from where it stopped.
import { TMASK, SELL } from './format.js';
import { sessionAt, nyTime, weekAt } from './sessions.js';
import { profileOf, valueArea, autoGroup } from './profile.js';

const col = n => new Float64Array(n);
class Follow { // values per candle, growing with the candles
  constructor(cols) { this.cols = cols; this.cap = 1024; this.i = 0; this.b = -1; for (const c of cols) this[c] = col(this.cap); }
  room(n) { while (this.cap < n) { this.cap *= 2; for (const c of this.cols) { const a = col(this.cap); a.set(this[c]); this[c] = a; } } }
}
// Start again at: 'utc', 'cash' (9:30 New York), 'futures' (18:00 New York) or 'all' (never).
function nextStart(kind, t) { if (kind === 'all') return Infinity; if (kind === 'week') return weekAt(t).to; if (kind === 'cash') { const a = nyTime(t, 9.5); return a > t ? a : nyTime(a + 25 * 36e5, 9.5); } return sessionAt(kind, t).to; }
const thisStart = (kind, t) => kind === 'all' ? -Infinity : kind === 'week' ? weekAt(t).from : kind === 'cash' ? (nyTime(t, 9.5) <= t ? nyTime(t, 9.5) : nyTime(t - 24 * 36e5, 9.5)) : sessionAt(kind, t).from;

// CVD as candles. min and max filter by trade size in lots.
export class Cvd extends Follow {
  constructor({ start = 'utc', min = 0, max = Infinity } = {}) { super(['o', 'h', 'l', 'c']); Object.assign(this, { start, min, max }); this.v = 0; this.until = null; }
  update(tape, bars) {
    this.room(bars.n + 1); const { o, h, l, c, min, max } = this; let b = this.b, v = this.v, i0 = b + 1 < bars.n ? bars.i0[b + 1] : Infinity;
    for (const [f, a, z, g] of tape.segs(this.i)) for (let i = a, k = a * 4, R = f.rows; i < z; i++, k += 4) {
      const x = R[k + 1], t = f.day + (x & TMASK), n = g + i - a; let zero = false; if (this.until === null || t >= this.until) { v = 0; zero = true; this.until = nextStart(this.start, t); }
      if (n >= i0) { b++; o[b] = h[b] = l[b] = c[b] = v; i0 = b + 1 < bars.n ? bars.i0[b + 1] : Infinity; } else if (zero) { o[b] = h[b] = l[b] = 0; }
      const q = R[k + 3]; if (q >= min && q <= max) v += x >= SELL ? -q : q; if (v > h[b]) h[b] = v; if (v < l[b]) l[b] = v; c[b] = v;
    }
    this.b = b; this.v = v; this.i = tape.n; return this;
  }
}
// VWAP and standard deviation in ticks, per candle. `from` anchors it at a moment instead of a session.
export class Vwap extends Follow {
  // before(from, to, p0): sums of stored days that lie before the tape, or null when a part is missing. Only the week needs it.
  constructor({ start = 'utc', from = null } = {}, before = null) { super(['m', 's']); Object.assign(this, { start, from, before }); this.until = null; this.zero(0); }
  zero(p) { this.p0 = p; this.w = this.a = this.q = 0; }
  update(tape, bars) {
    this.room(bars.n + 1); let b = this.b, i0 = b + 1 < bars.n ? bars.i0[b + 1] : Infinity; const put = () => { if (b < 0) return; if (!this.w || this.blind) { this.m[b] = this.s[b] = NaN; return; } const e = this.a / this.w; this.m[b] = this.p0 + e; this.s[b] = Math.sqrt(Math.max(0, this.q / this.w - e * e)); };
    for (const [f, a, z, g] of tape.segs(this.i)) for (let i = a, k = a * 4, R = f.rows; i < z; i++, k += 4) {
      const t = f.day + (R[k + 1] & TMASK), p = R[k + 2], w = R[k + 3], n = g + i - a; if (n >= i0) { put(); b++; i0 = b + 1 < bars.n ? bars.i0[b + 1] : Infinity; }
      if (this.from !== null) { if (t < this.from) continue; if (!this.w) this.zero(p); } else if (this.until === null || t >= this.until) { const first = this.until === null; this.zero(p); this.blind = false; this.until = nextStart(this.start, t); if (first && this.start === 'week' && weekAt(t).from < f.day) { const s = this.before?.(weekAt(t).from, f.day, p); if (s) Object.assign(this, s); else this.blind = true; } }
      const e = p - this.p0; this.w += w; this.a += e * w; this.q += e * e * w;
    }
    this.b = b; put(); this.i = tape.n; return this;
  }
}
// Joins trades of one side that follow each other within gap milliseconds. Keeps those of at least `keep` lots.
export class BigTrades {
  constructor({ gap = 50, keep = 0 } = {}) { this.gap = gap; this.keep = keep; this.i = 0; this.list = []; this.cur = null; this.sizes = null; }
  update(tape) {
    let o = this.cur; const { gap, list } = this;
    for (const [f, a, z, g] of tape.segs(this.i)) for (let i = a, k = a * 4, R = f.rows; i < z; i++, k += 4) {
      const x = R[k + 1], side = x >= SELL ? -1 : 1, t = f.day + (x & TMASK), p = R[k + 2], q = R[k + 3];
      if (o && o.side === side && t - o.t1 <= gap) { o.size += q; o.value += q * p; o.last = p; o.t1 = t; o.n++; } else { if (o) this.done(o); o = { i: g + i - a, t, t1: t, side, size: q, value: q * p, first: p, last: p, n: 1 }; }
    }
    this.cur = o; this.i = tape.n; return this;
  }
  done(o) { this.sizes?.push(o.size); if (o.size >= this.keep) { o.price = o.value / o.size; this.list.push(o); } }
  // Nothing followed within the gap: the last one is complete too.
  settle(t) { if (this.cur && t - this.cur.t1 > this.gap) { this.done(this.cur); this.cur = null; } return this; }
}
export function percentile(values, q) { const s = Float64Array.from(values).sort(); return s[Math.min(s.length - 1, Math.floor(q * s.length))]; }
// Was the big trade rewarded? Only for a finished candle.
export function bubbleResult(x, open, close) { const beyond = (close - x.price) * x.side, body = (close - open) * x.side; return beyond > 0 && body > 0 ? 'rewarded' : beyond < 0 ? 'absorbed' : 'open'; }

export const IVB = { minutes: 30, hour: 9.5, protection: 0.63, ext: 1.59, share: 0.7 };
// The opening range of the New York day that contains t. `now` is the current moment: before the range is complete there is no result.
export function ivb(tape, t, now, set = {}) {
  const { minutes, hour, protection, ext, share } = { ...IVB, ...set }, from = nyTime(t, hour), to = from + minutes * 60000; if (now < to) return null; const a = tape.find(from), b = tape.find(to); if (a >= b) return null;
  const G = set.group === 'auto' ? autoGroup(tape.price(a)) : set.group || 1, rows = profileOf(tape, a, b).rows(G), va = valueArea(rows, share); let hi = -Infinity, lo = Infinity; for (const [f, i, j] of tape.segs(a, b)) for (let k = i * 4; k < j * 4; k += 4) { const p = f.rows[k + 2]; if (p > hi) hi = p; if (p < lo) lo = p; } const size = hi - lo;
  return { from, to, high: hi, low: lo, mid: (hi + lo) / 2, size, val: va.val, poc: va.poc, vah: va.vah + G - 1, group: G, up: [hi + protection * size, hi + ext * size], down: [lo - protection * size, lo - ext * size], first: b };
}
// First finished candle that started after the range and closed outside: { side, bar } or null.
export function ivbBreak(bars, closed, v) { for (let b = Math.max(0, bars.find(v.to - 1)); b < closed; b++) { if (bars.slot(b) < v.to) continue; if (bars.c[b] > v.high) return { side: 1, bar: b }; if (bars.c[b] < v.low) return { side: -1, bar: b }; } return null; }
export { thisStart };
