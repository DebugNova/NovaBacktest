// Price data that grows. Used by the browser for live charts and by the server for its own copy. No DOM, no network.
// Candles come from the same Series code as the backtest: ticks extend the last minute, official bars from the source correct it.
import { Market, Series, upper } from './data.js';
import { bucket, tradingHours, tradingDay } from './time.js';

const COLS = ['t', 'o', 'h', 'l', 'c', 'v'], TYPE = { t: Uint32Array, o: Int32Array, h: Int32Array, l: Int32Array, c: Int32Array, v: Float32Array };
const ROOM = 2048;
export const empty = (n = 0) => { const x = { n }; for (const k of COLS) x[k] = new TYPE[k](n); return x; };
const slice = (x, a, b = x.n) => { const y = { n: Math.max(0, b - a) }; for (const k of COLS) y[k] = x[k].slice(a, a + y.n); return y; };
const roomy = (x, need) => { const size = Math.ceil(need * 1.1) + ROOM; for (const k of COLS) { const a = new TYPE[k](size); a.set(x[k].subarray(0, x.n)); x[k] = a; } };

// Joins two sets of bars by time. Where both have a bar, the newer set counts.
export function mergeBars(old, add) {
  if (!old?.n) return add; if (!add?.n) return old;
  const out = empty(old.n + add.n); let i = 0, j = 0, n = 0;
  while (i < old.n || j < add.n) {
    const useNew = i >= old.n || (j < add.n && add.t[j] <= old.t[i]), src = useNew ? add : old, k = useNew ? j : i;
    if (useNew && i < old.n && old.t[i] === add.t[j]) i++;
    for (const c of COLS) out[c][n] = src[c][k]; n++; useNew ? j++ : i++;
  }
  return slice(out, 0, n);
}
// New minutes that do not reach back to the stored ones would leave a hole, so the stored ones are dropped then.
export const joinMinutes = (old, add) => old?.n && add?.n && add.t[0] > old.t[old.n - 1] + 60 ? add : mergeBars(old, add);

// Minutes, hours and days as one block, the way Market reads it. The older parts stop where the finer one begins.
export function pack({ m1 = empty(), h1 = empty(), d1 = empty(), s1 = null }, cal) {
  // Start on a full hour and a full day, so the first candle of every timeframe is complete.
  let a = 0; if (h1.n && m1.n) while (a < m1.n && m1.t[a] % 3600) a++; m1 = slice(m1, a === m1.n ? 0 : a);
  let b = 0; if (d1.n && h1.n) { const d = tradingDay(h1.t[0], cal); while (b < h1.n && tradingDay(h1.t[b], cal) === d) b++; if (b === h1.n) b = 0; }
  h1 = slice(h1, b, m1.n ? upper(h1.t, m1.t[0] - 1, h1.n) : h1.n);
  const from = h1.n ? h1.t[0] : m1.n ? m1.t[0] : Infinity, day = from === Infinity ? Infinity : tradingDay(from, cal) * 86400;
  d1 = slice(d1, 0, day === Infinity ? d1.n : upper(d1.t, day - 1, d1.n));
  const S = { m1, h1, d1, ...(s1 ? { s1 } : {}) }, sections = {}; let bytes = 0;
  for (const [k, x] of Object.entries(S)) { sections[k] = { n: x.n, offset: bytes, from: x.n ? x.t[0] : null, to: x.n ? x.t[x.n - 1] : null }; bytes += x.n * 24; }
  const buf = new ArrayBuffer(bytes); for (const [k, x] of Object.entries(S)) COLS.forEach((c, i) => new TYPE[c](buf, sections[k].offset + i * x.n * 4, x.n).set(x[c]));
  return { sections, bytes, buf };
}

export class LiveSeries extends Series {
  constructor(market, tf) { super(market, tf); this.end = this.total ? bucket(this.t[this.total - 1], tf)[1] : -1; }
  sync() { if (!this.first) { const m = this.m.m1; for (const k of COLS) this[k] = m[k]; this.total = m.n; } this.n = this.m.bare ? 0 : this.total; }
  // Take in minute i. It either opens a new candle or belongs to the last one.
  add(i) {
    const m = this.m.m1, t = m.t[i]; let k = this.total - 1;
    if (t >= this.end) {
      const b = bucket(t, this.tf); this.end = b[1];
      if (k < 0 || b[0] !== this.t[k]) {
        k = this.total++; if (k >= this.t.length) { const x = { n: k }; for (const c of COLS) x[c] = this[c]; roomy(x, k); for (const c of COLS) this[c] = x[c]; const f = new Int32Array(this.t.length); f.set(this.first); this.first = f; }
        this.t[k] = b[0]; this.o[k] = m.o[i]; this.h[k] = m.h[i]; this.l[k] = m.l[i]; this.c[k] = m.c[i]; this.v[k] = m.v[i]; this.first[k] = i; return;
      }
    }
    if (m.h[i] > this.h[k]) this.h[k] = m.h[i]; if (m.l[i] < this.l[k]) this.l[k] = m.l[i]; this.c[k] = m.c[i]; this.v[k] += m.v[i];
  }
  // Minutes from i on have changed: build the candle that holds it, and everything after it, again.
  redo(i) {
    if (!this.first) return; let k = this.hist; for (let hi = this.total; k < hi;) { const q = (k + hi) >>> 1; if (this.first[q] <= i) k = q + 1; else hi = q; }
    k = Math.max(this.hist, k - 1); const from = k < this.total ? this.first[k] : 0, m = this.m.m1; this.total = k; this.end = -1; if (from >= m.n) return;
    // The part of a week or month that is older than the minutes.
    if (k === this.seedK) { const [o, h, l, v] = this.seed; this.add(from); this.o[k] = o; this.h[k] = Math.max(h, this.h[k]); this.l[k] = Math.min(l, this.l[k]); this.v[k] += v; for (let j = from + 1; j < m.n; j++) this.add(j); } else for (let j = from; j < m.n; j++) this.add(j);
  }
}

const cols = (buf, { n, offset }) => { const x = { n }; COLS.forEach((c, i) => { x[c] = new TYPE[c](buf, offset + i * n * 4, n); }); return x; };
export const KEEP_SECONDS = 60000;
export class LiveMarket extends Market {
  // skew: seconds this computer's clock is behind the real time (negative when it runs ahead).
  constructor(meta, buf) {
    super(meta, buf); const s = meta.sections.s1; this.s1 = s ? cols(buf, s) : null; if (this.s1) roomy(this.s1, this.s1.n);
    // Charts below one minute read from here: the same builder with seconds in place of minutes.
    const me = this; this.sec = { get m1() { return me.s1; }, get bare() { return !!me.bare; }, h1: empty(), d1: empty() }; this.count = 0; this.skew = 0; this.quote = null; this.cur = this.m1.n; roomy(this.m1, this.m1.n);
  }
  // Clock of this computer, never behind the newest price.
  get now() { return Math.floor(Date.now() / 1000 + (this.skew || 0)); }
  set now(v) { /* time runs by itself */ }
  get rev() { return this.count; }
  make(tf) { return new LiveSeries(tf.sec < 60 ? this.sec : this, tf); }
  series(id) { const s = typeof id === 'string' && this.map.get(id); if (s) return s; if (this.tf(id).sec < 60 && !this.s1) { this.s1 = empty(); roomy(this.s1, 0); this.bare = true; } return super.series(id); }
  // True when seconds were loaded, not only collected since the page was opened.
  get hasSeconds() { return !!this.s1 && !this.bare; }
  setNow() { for (const s of this.map.values()) s.sync(); }
  open(t) { return tradingHours(t, this.cal); }
  get ready() { return this.m1.n > 0; }
  int(p) { return Math.round(p / this.tick); }
  done() { this.cur = this.m1.n; for (const s of this.map.values()) s.sync(); }

  // q: {t: milliseconds UTC, p: chart price, b: bid, a: ask, h, l: range since the last message, v: volume}
  take(q) {
    const late = q.t < (this.newest ?? 0); if (!late) { this.quote = q; this.newest = q.t; } const ahead = q.t / 1000 - Date.now() / 1000; if (ahead > this.skew && ahead < 120) this.skew = ahead;
    if (!this.m1.n) return false; const c = this.int(q.p), h = Math.max(c, this.int(q.h ?? q.p)), l = Math.min(c, this.int(q.l ?? q.p)), v = q.v ?? 1, o = q.o != null ? this.int(q.o) : c;
    if (this.s1) { this.put(this.sec, this.s1, Math.floor(q.t / 1000), o, h, l, c, v, late, q.t); if (this.s1.n > KEEP_SECONDS * 1.2) this.trim(); }
    return this.put(this, this.m1, Math.floor(q.t / 60000) * 60, o, h, l, c, v, late, q.t);
  }
  // Old seconds go, their charts are built again.
  trim() { const s = this.s1, a = s.n - KEEP_SECONDS; for (const c of COLS) s[c].copyWithin(0, a, s.n); s.n = KEEP_SECONDS; for (const x of this.map.values()) if (x.m === this.sec) { x.total = 0; x.end = -1; for (let i = 0; i < s.n; i++) x.add(i); x.sync(); } this.count++; }
  // One price into the bar that starts at T, in the minutes or in the seconds.
  put(base, m, T, o, h, l, c, v, late, ms) {
    const first = base.first ??= new Map(); // when the newest bars got their first price
    const i = m.n - 1; if (i >= 0 && (late || T < m.t[i])) { // a late tick: it can widen a bar that is there, or be its true open
      const k = upper(m.t, T, m.n) - 1; const opens = k >= 0 && first.has(T) && ms < first.get(T); if (k < 0 || m.t[k] !== T || (h <= m.h[k] && l >= m.l[k] && !opens)) return false; if (opens) { first.set(T, ms); m.o[k] = o; }
      m.h[k] = Math.max(h, m.h[k]); m.l[k] = Math.min(l, m.l[k]); for (const s of this.map.values()) if (s.first && s.m === base) s.redo(k); this.count++; this.done(); return true;
    }
    if (i >= 0 && T === m.t[i]) {
      if (h > m.h[i] || l < m.l[i]) this.count++;
      m.c[i] = c; m.v[i] += v; if (h > m.h[i]) m.h[i] = h; if (l < m.l[i]) m.l[i] = l;
      for (const s of this.map.values()) if (s.first && s.m === base) { const k = s.total - 1; s.c[k] = c; s.v[k] += v; if (h > s.h[k]) s.h[k] = h; if (l < s.l[k]) s.l[k] = l; }
      return true;
    }
    if (m.n >= m.t.length) roomy(m, m.n); first.set(T, ms); if (first.size > 12) first.delete(first.keys().next().value); const k = m.n++; m.t[k] = T; m.o[k] = o; m.h[k] = Math.max(h, o); m.l[k] = Math.min(l, o); m.c[k] = c; m.v[k] = v;
    for (const s of this.map.values()) if (s.first && s.m === base) s.add(k); this.count++; this.done(); return true;
  }
  // Official one-minute bars [t, o, h, l, c, v], oldest first, prices as numbers. Fills holes and corrects what the ticks built.
  bars(list) {
    const m = this.m1; if (!m.n) return false; const rows = list.map(b => [b[0], this.int(b[1]), this.int(b[2]), this.int(b[3]), this.int(b[4]), b[5]]).filter(b => b[0] >= m.t[0]); if (!rows.length) return false;
    let i0 = -1; for (const r of rows) { const i = upper(m.t, r[0] - 1, m.n); if (i < m.n && m.t[i] === r[0] && m.o[i] === r[1] && m.h[i] === r[2] && m.l[i] === r[3] && m.c[i] === r[4]) m.v[i] = r[5]; else { i0 = i; break; } } if (i0 < 0) return false;
    const tail = slice(m, i0), add = rows.filter(r => i0 >= m.n || r[0] >= Math.min(m.t[i0], rows[0][0])), fresh = empty(add.length); add.forEach((r, k) => COLS.forEach((c, j) => { fresh[c][k] = r[j]; }));
    const all = mergeBars(tail, fresh), from = Math.min(i0, upper(m.t, all.t[0] - 1, i0)); if (from < i0) { const head = slice(m, from, i0); return this.write(from, mergeBars(head, all)); }
    return this.write(i0, all);
  }
  write(at, x) { const m = this.m1; m.n = at; if (at + x.n > m.t.length) roomy(m, at + x.n); for (const c of COLS) m[c].set(x[c], at); m.n = at + x.n; for (const s of this.map.values()) if (s.m === this) s.redo(at); this.count++; this.done(); return true; }
  // Change since the close of the day before, in percent.
  change() { const D = this.series('D'); return D.n > 1 && D.c[D.n - 2] ? (D.c[D.n - 1] / D.c[D.n - 2] - 1) * 100 : 0; }
  snapshot(seconds) { const { m1, h1, d1, s1 } = this; return pack({ m1: slice(m1, 0), h1, d1, s1: seconds && s1 ? slice(s1, 0) : null }, this.cal); }
}
