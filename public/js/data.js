import { bucket, tradeSec, fromTradeSec, parseTf, isDaily, dayStart, tradingDay, mod, CALS } from './time.js';

const cols = (buf, sec) => {
  const { n, offset } = sec, at = k => offset + k * n * 4;
  return { n, t: new Uint32Array(buf, at(0), n), o: new Int32Array(buf, at(1), n), h: new Int32Array(buf, at(2), n), l: new Int32Array(buf, at(3), n), c: new Int32Array(buf, at(4), n), v: new Float32Array(buf, at(5), n) };
};
// First index whose value is greater than x, searching the first n items.
export function upper(a, x, n = a.length, lo = 0) {
  let hi = n;
  while (lo < hi) { const m = (lo + hi) >>> 1; if (a[m] <= x) lo = m + 1; else hi = m; }
  return lo;
}

// One timeframe. Only bars [0, n) may be read: n is the replay-visible count and the last one is a partial candle
// rebuilt from the minutes seen so far, so nothing after the replay time can leak onto a chart.
export class Series {
  constructor(market, tf) {
    this.m = market; this.tf = tf; this.n = 0; this.patched = -1;
    const { m1, h1, d1 } = market;
    if (tf.sec === 60) { Object.assign(this, { t: m1.t, o: m1.o, h: m1.h, l: m1.l, c: m1.c, v: m1.v, total: m1.n, hist: 0, first: null }); return; }
    const src = [];
    if (isDaily(tf) && d1.n) src.push([d1, true]);
    if (tf.sec % 3600 === 0 || isDaily(tf)) { if (h1.n) src.push([h1, false]); }
    src.push([m1, false]);
    let cap = 16;
    for (const [s] of src) cap += tf.sec < 3600 && s === m1 ? Math.min(s.n, Math.ceil(s.n / (tf.sec / 60) * 1.6)) + 1000 : Math.ceil(s === m1 ? s.n / 40 : s.n) + 1000;
    const t = new Uint32Array(cap), o = new Int32Array(cap), h = new Int32Array(cap), l = new Int32Array(cap), c = new Int32Array(cap), v = new Float32Array(cap), first = new Int32Array(cap);
    let k = -1, end = -1; const b = [0, 0];
    this.hist = 0; this.seedK = -1; this.seed = null;
    for (const [s, dates] of src) {
      if (s === m1) {
        this.hist = k + 1;
        // A week or month that begins in the older history and continues in the 1-minute data: remember its older part.
        if (k >= 0 && m1.t[0] < end) { this.hist = k; this.seedK = k; this.seed = [o[k], h[k], l[k], v[k]]; first[k] = 0; }
      }
      for (let i = 0; i < s.n; i++) {
        let ti = s.t[i];
        if (dates) { let d = ti / 86400; const wd = mod(d + 4, 7); if (!tf.cal?.all) { if (wd === 0) d++; else if (wd === 6) d--; } ti = dayStart(d, tf.cal) + 60; }
        if (ti >= end || k < 0) {
          bucket(ti, tf, b); end = b[1];
          if (k < 0 || b[0] !== t[k]) {
            k++; t[k] = b[0]; o[k] = s.o[i]; h[k] = s.h[i]; l[k] = s.l[i]; c[k] = s.c[i]; v[k] = s.v[i]; first[k] = s === m1 ? i : -1;
            continue;
          }
        }
        if (s.h[i] > h[k]) h[k] = s.h[i];
        if (s.l[i] < l[k]) l[k] = s.l[i];
        c[k] = s.c[i]; v[k] += s.v[i];
      }
    }
    const e = k + 1;
    this.total = e;
    this.t = t.slice(0, e); this.o = o.slice(0, e); this.h = h.slice(0, e); this.l = l.slice(0, e); this.c = c.slice(0, e); this.v = v.slice(0, e); this.first = first.slice(0, e);
  }
  // Rebuild candle k from minutes [first[k], upto).
  build(k, upto) {
    const m = this.m.m1; let i = this.first[k];
    if (i < 0) return;
    let h = m.h[i], l = m.l[i], v = 0, o = m.o[i];
    if (k === this.seedK) { o = this.seed[0]; h = Math.max(h, this.seed[1]); l = Math.min(l, this.seed[2]); v = this.seed[3]; }
    for (let j = i; j < upto; j++) { if (m.h[j] > h) h = m.h[j]; if (m.l[j] < l) l = m.l[j]; v += m.v[j]; }
    this.o[k] = o; this.h[k] = h; this.l[k] = l; this.c[k] = m.c[upto - 1]; this.v[k] = v;
  }
  sync() {
    const cur = this.m.cur;
    if (!this.first) { this.n = cur; return; }
    if (this.patched >= 0) { this.build(this.patched, this.patched + 1 < this.total ? this.first[this.patched + 1] : this.m.m1.n); this.patched = -1; }
    if (cur === 0) { this.n = this.hist; return; }
    let lo = this.hist, hi = this.total;
    while (lo < hi) { const q = (lo + hi) >>> 1; if (this.first[q] < cur) lo = q + 1; else hi = q; }
    this.n = lo;
    if (lo > this.hist) { this.build(lo - 1, cur); this.patched = lo - 1; }
  }
  // Bar index for a time; keeps going past both ends so drawings can sit in empty space.
  idx(time) {
    const n = this.n;
    if (!n) return 0;
    const cal = this.tf.cal; if (time < this.t[0]) return Math.round((tradeSec(time, cal) - tradeSec(this.t[0], cal)) / this.tf.sec);
    const k = upper(this.t, time, n) - 1;
    if (k < n - 1) return k;
    const f = this.tf.kind === 'M' ? (time - this.t[k]) / (30.44 * 86400) : (tradeSec(time, cal) - tradeSec(this.t[k], cal)) / this.tf.sec;
    return k + Math.max(0, Math.floor(f + 1e-6));
  }
  time(i) {
    const n = this.n; i = Math.round(i);
    if (!n) return 0;
    if (i >= 0 && i < n) return this.t[i];
    const a = i < 0 ? 0 : n - 1, steps = i - a;
    if (this.tf.kind === 'M') { return bucket(this.t[a] + steps * 30.44 * 86400 + 10 * 86400, this.tf)[0]; }
    return fromTradeSec(tradeSec(this.t[a], this.tf.cal) + steps * this.tf.sec, this.tf.cal);
  }
}

// Trading days with far fewer minutes than usual (Christmas Day): the market is shut and the few quotes left are not real trading.
export function holidays(m1) {
  const days = []; let end = -1; const b = [0, 0], D = parseTf('D');
  for (let i = 0; i < m1.n; i++) { if (m1.t[i] >= end) { bucket(m1.t[i], D, b); end = b[1]; if (!days.length || days[days.length - 1].t !== b[0]) days.push({ t: b[0], i, n: 0 }); } days[days.length - 1].n++; }
  const mid = days.map(d => d.n).sort((x, y) => x - y)[days.length >> 1];
  return days.slice(0, -1).filter(d => d.n < mid * 0.6); // the last day may simply be unfinished
}
export class Market {
  // hideHolidays drops those days before any candle is built, so no timeframe, indicator or fill sees them.
  constructor(meta, buf, hideHolidays = false) {
    this.meta = meta; this.tick = 10 ** -meta.digits; this.cal = CALS[meta.cal]; this.rates = meta.rates || null;
    this.m1 = cols(buf, meta.sections.m1); this.h1 = cols(buf, meta.sections.h1); this.d1 = cols(buf, meta.sections.d1);
    this.closed = [];
    // Forex only: short days of index futures and metals are real, for example the trading halts of March 2020.
    if (hideHolidays && !this.cal) {
      const H = holidays(this.m1), m = this.m1; this.closed = H.map(d => d.t); let to = H.length ? H[0].i : m.n;
      H.forEach((d, k) => { const a = d.i + d.n, b = k + 1 < H.length ? H[k + 1].i : m.n; for (const c of 'tohlcv') m[c].copyWithin(to, a, b); to += b - a; });
      for (const c of 'tohlcv') m[c] = m[c].subarray(0, to); m.n = to;
    }
    this.map = new Map(); this.cur = 0; this.now = 0;
    this.start = this.m1.t[0]; this.end = this.m1.t[this.m1.n - 1] + 60;
  }
  static async load(meta, onProgress, hideHolidays) {
    const r = await fetch('/api/data/' + meta.symbol);
    if (!r.ok) throw new Error('Could not load price data');
    const buf = new Uint8Array(meta.bytes), rd = r.body.getReader();
    let got = 0;
    for (;;) { const { done, value } = await rd.read(); if (done) break; buf.set(value, got); got += value.length; onProgress?.(got / meta.bytes); }
    if (got !== meta.bytes) throw new Error('Price data arrived incomplete, reload the page');
    return new Market(meta, buf.buffer, hideHolidays);
  }
  series(tfId) {
    const tf = typeof tfId === 'string' ? this.tf(tfId) : tfId;
    let s = this.map.get(tf.id);
    if (!s) { s = this.make(tf); this.map.set(tf.id, s); s.sync(); }
    return s;
  }
  tf(id) { const t = parseTf(id); return t && this.cal ? { ...t, cal: this.cal, sec: t.kind === 'W' && this.cal.all ? 604800 : t.sec } : t; }
  make(tf) { return new Series(this, tf); }
  // Changes whenever something calculated from candles may have changed.
  get rev() { return this.cur; }
  // Number of minutes fully closed at time T.
  countAt(T) { return upper(this.m1.t, T - 60, this.m1.n); }
  setNow(T) { this.now = T; this.cur = this.countAt(T); for (const s of this.map.values()) s.sync(); }
  // Whether trading is going on right after t (false at weekends and holidays).
  open(t) { const i = upper(this.m1.t, t - 1, this.m1.n); return i < this.m1.n && this.m1.t[i] - t < 1800; }
  nextOpen(t) { const i = upper(this.m1.t, t - 1, this.m1.n); return i < this.m1.n ? this.m1.t[i] : null; }
  // Dollars for one unit of the currency the prices are in. Other markets use the last daily close before t, so nothing from the future is used.
  rate(t, price) {
    const q = this.meta.quote; if (!q || q === 'USD') return 1; if (this.meta.symbol.startsWith('USD')) return 1 / price;
    const R = this.rates; if (!R?.length) return 1; const day = tradingDay(t) * 86400; let lo = 0, hi = R.length; while (lo < hi) { const m = (lo + hi) >>> 1; if (R[m][0] < day) lo = m + 1; else hi = m; } return R[Math.max(0, lo - 1)][1];
  }
  price() { return this.cur ? this.m1.c[this.cur - 1] * this.tick : 0; }
  // Time at which the next / previous candle of tf completes.
  next(tf, T = this.now) { const i = this.countAt(T); return i >= this.m1.n ? null : Math.max(bucket(this.m1.t[i], tf)[1], T + 60); }
  prev(tf, T = this.now) { const i = this.countAt(T); return i < 1 ? null : bucket(this.m1.t[i - 1], tf)[0]; }
}
