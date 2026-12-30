// The tools of one chart that look at finished candles: imbalance zones, candle framing, pattern hints, effort zones. Plus opening range, volatility and the filter for big trades.
import { footprint, imbalances, stacked, minRow } from './bars.js';
import { Patterns } from './patterns.js';
import { ivb, ivbBreak, IVB } from './lines.js';
import { valueArea } from './profile.js';
import { nyTime, lastSession } from './sessions.js';
import { closedDay, offDay } from './kinds.js';
import { QS } from './digest.js';
import { autoGroup } from './profiles.js';

const NICE = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 5000], near = x => NICE.reduce((a, b) => Math.abs(Math.log(b / x)) < Math.abs(Math.log(a / x)) ? b : a);
export const DEF = { imb: { ratio: 3, min: 0, count: 3, group: 0 }, framing: { share: 0.7, group: 0, back: 2 }, effort: { n: 50, run: 3, on: false }, patterns: { absorption: { dominant: true } }, ivb: { ...IVB }, pct: 0.999 };
// Rows of a candle's own profile, and the change of flow (F08): POC turns and the close is accepted beyond the last value area.
export class Framing {
  constructor(tape, bars, { group = 1, share = 0.7, back = 2 } = {}) { Object.assign(this, { tape, bars, group, share, back }); this.at = 0; this.poc = []; this.val = []; this.vah = []; this.flow = []; }
  update(closed) {
    for (; this.at < closed; this.at++) { const b = this.at, f = footprint(this.tape, this.bars, b, this.group), p = [], v = []; for (let r = 0; r < f.n; r++) { const s = f.buy[r] + f.sell[r]; if (s) { p.push((f.lo + r) * this.group); v.push(s); } } const a = valueArea({ p, v }, this.share); this.poc.push(a.poc); this.val.push(a.val); this.vah.push(a.vah + this.group - 1); const s = this.change(b); if (s) this.flow.push({ bar: b, side: s, t: this.bars.t1[b] }); } return this;
  }
  // The POCs moved one way for `back` candles, now the first one turns and the candle closes beyond the value area before it.
  change(b) { const { poc, val, vah, back } = this; if (b < back + 1) return 0; for (const s of [1, -1]) { let ok = (poc[b] - poc[b - 1]) * s > 0 && (s > 0 ? this.bars.c[b] > vah[b - 1] : this.bars.c[b] < val[b - 1]); for (let i = 1; i <= back && ok; i++) ok = (poc[b - i] - poc[b - i - 1]) * s <= 0; if (ok && poc[b - 1] !== poc[b - 1 - back]) return s; } return 0; }
}
// Substitute for a secret model, only an experiment: candles that move easily with their own side behind them.
export class Effort {
  constructor(bars, framing, { n = 50, run = 3 } = {}) { Object.assign(this, { bars, framing, n, run }); this.at = 0; this.zones = []; }
  update(closed) {
    const B = this.bars, F = this.framing; for (; this.at < closed; this.at++) { const b = this.at; for (const z of this.zones) if (z.end === null) { if (z.side > 0 ? B.c[b] < z.lo : B.c[b] > z.hi) { z.end = b; z.used = true; } else if (z.left && B.l[b] <= z.hi && B.h[b] >= z.lo) z.end = b; else if (!z.left && (B.l[b] > z.hi || B.h[b] < z.lo)) z.left = true; } if (b < this.n) continue; const ease = i => (B.h[i] - B.l[i] + 1) / B.volume(i), e = []; for (let i = b - this.n; i < b; i++) e.push(ease(i)); e.sort((x, y) => x - y); const med = e[this.n >> 1];
      for (const s of [1, -1]) { let ok = true; for (let i = b - this.run + 1; i <= b && ok; i++) ok = (B.c[i] - B.o[i]) * s > 0 && B.delta(i) * s > 0 && ease(i) > med && (i === b - this.run + 1 || (F.poc[i] - F.poc[i - 1]) * s > 0); if (!ok) continue; const p = F.poc.slice(b - this.run + 1, b + 1); this.zones.push({ side: s, lo: Math.min(...p), hi: Math.max(...p) + F.group - 1, bar: b, end: null, left: false }); } } return this;
  }
}
export class ChartTools {
  constructor(desk, chart, set) { this.desk = desk; this.chart = chart; this.set = set; this.bars = chart.bars; this.cvd = chart.cvd; this.made = false; this.sent = -1; }
  make() {
    const T = this.desk.tape, S = this.set, B = this.bars, price = T.price(0), g = autoGroup(price), rows = B.kind === 'range' ? near(Math.max(1, B.size / 16)) : g; this.gI = S.imb.group || g; this.imb = []; this.iAt = 0; this.framing = new Framing(T, B, { ...S.framing, group: S.framing.group || rows }); this.patterns = new Patterns(T, B, this.cvd, { group: g, set: S.patterns }); this.effort = new Effort(B, this.framing, S.effort); this.made = true;
  }
  update() {
    if (!this.desk.tape.n) return null; if (!this.made) this.make(); const c = this.bars.closed(this.desk.t); if (c === this.sent) return null; const { ratio, min, count } = this.set.imb;
    for (; this.iAt < c; this.iAt++) { const f = footprint(this.desk.tape, this.bars, this.iAt, this.gI), m = imbalances(f, { ratio, min: minRow(f, min) }); for (const [a, b, s] of stacked(m, count)) this.imb.push({ bar: this.iAt, lo: (f.lo + a) * this.gI, hi: (f.lo + b + 1) * this.gI - 1, side: s, n: b - a + 1 }); }
    this.framing.update(c); this.patterns.update(c); this.effort.update(c); this.sent = c; const F = this.framing;
    return { closed: c, imb: this.imb.slice(-1500), poc: Int32Array.from(F.poc), val: Int32Array.from(F.val), vah: Int32Array.from(F.vah), flow: F.flow.slice(-600), hints: this.patterns.list.slice(-2500), effort: this.effort.zones.slice(-200), groups: { imb: this.gI, framing: F.group } };
  }
}
// The last stored day before `day` that can say what is large: not a weekend of a market that is closed then, and not a day with hardly any trades.
export function lastBusy(digs, day, m) { let d = null; for (const x of digs) if (x && x.day < day && !(x.merged < 500) && !closedDay(x.day / 864e5, m) && (!d || x.day > d.day)) d = x; return d; }
// Smallest size that counts as big: the chosen share of all joined trades of the last stored day before `t`, else of what was seen so far.
export function bigFilter(desk, pct) {
  const day = Math.floor(desk.t / 864e5) * 864e5, d = lastBusy(desk.profiles.dig.values(), day, desk.market); if (d) { let i = QS.indexOf(pct); if (i < 0) i = QS.findIndex(q => q >= pct); return { size: d.q[i < 0 ? QS.length - 1 : i], from: d.day }; }
  const s = desk.big.sizes || []; const half = Math.floor(s.length / 500) * 500; if (half < 500) return { size: Infinity, from: null }; if (desk.filterN !== half) { desk.filterN = half; const a = Float64Array.from(s.slice(0, half)).sort(); desk.filterV = a; } return { size: desk.filterV[Math.min(half - 1, Math.floor(pct * half))], from: 'today' };
}
// Opening ranges of all New York days on the tape, with the break by a finished one-minute candle.
export function openings(desk, set) {
  const out = [], T = desk.tape, B = desk.m1; if (!T.n) return out; const s = { group: 'auto', ...IVB, ...set }, closed = B.closed(desk.t), store = desk.ivbs; const key = JSON.stringify(s); if (store.key !== key) { store.key = key; store.map = new Map(); }
  for (let t = nyTime(T.time(0), s.hour); t <= desk.t; t = nyTime(t + 26 * 36e5, s.hour)) { if (t < T.time(0) - 60000) continue; let v = store.map.get(t); if (!v) { v = ivb(T, t, desk.t, s); if (!v) { const a = T.find(t); if (a < T.n) { let hi = -Infinity, lo = Infinity; for (let b = Math.max(0, B.find(t)); b < B.n; b++) if (B.slot(b) >= t) { hi = Math.max(hi, B.h[b]); lo = Math.min(lo, B.l[b]); } if (isFinite(hi)) out.push({ from: t, to: t + s.minutes * 60000, high: hi, low: lo, forming: true }); } continue; } store.map.set(t, v); } if (!v.brk) { const next = nyTime(t + 26 * 36e5, s.hour); let c = closed; while (c > 0 && B.slot(c - 1) >= next) c--; const k = ivbBreak(B, c, v); if (k) v.brk = { side: k.side, t: B.slot(k.bar) + 60000 }; } out.push(v); }
  return out;
}
// Honest and simple: how far does this market move on a normal day, and how much of it is used?
export function volatility(desk, kind = 'cash') {
  const now = desk.t, P = desk.profiles, digs = [...P.dig.values()].filter(Boolean).sort((a, b) => a.day - b.day), M = desk.m1, span = (a, b) => { let h = -Infinity, l = Infinity; for (const d of digs) if (d.day < P.tapeFrom() && d.day + 864e5 > a && d.day < b) for (let i = Math.max(0, Math.ceil((a - d.day) / 60000)); i < Math.min(1440, (b - d.day) / 60000); i++) { const k = i * 6; if (d.min[k]) { h = Math.max(h, d.min[k + 1]); l = Math.min(l, d.min[k + 2]); } } for (let i = Math.max(0, M.find(a)); i < M.n && M.slot(i) < b; i++) if (M.slot(i) >= a) { h = Math.max(h, M.h[i]); l = Math.min(l, M.l[i]); } return h > l ? h - l : 0; }, avg = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;
  const s = P.list(kind, 22), done = s.filter(x => x.to <= now), cur = s.find(x => x.to > now && x.from <= now), days = done.slice(-10).map(x => span(x.from, x.to)).filter(Boolean), mean = avg(days), used = cur ? span(cur.from, now + 1) : null; const or = done.slice(-20).map(x => span(x.from, x.from + 18e5)).filter(Boolean), orNow = cur && now >= cur.from + 18e5 ? span(cur.from, cur.from + 18e5) : null, hour = span(now - 36e5, now + 1), usual = []; for (let k = 1; k <= 10; k++) { if (P.closed(Math.floor(now / 864e5) - k)) continue; const v = now - k * 864e5 - 36e5 >= P.oldest() ? span(now - k * 864e5 - 36e5, now - k * 864e5) : 0; if (v) usual.push(v); }
  const ratio = usual.length >= 2 ? hour / avg(usual) : null; return { mean, days: days.length, used, open: orNow, openMean: avg(or), hour, ratio, usual: usual.length, word: ratio === null ? null : ratio >= 1.4 ? 'High' : ratio <= 0.7 ? 'Low' : 'Mid', tight: ratio !== null && ratio < 0.6 };
}
export { lastSession };
// What the opening range did on every stored day before `now`. Works on the minute candles of the short form.
export function ivbStats(digs, now, { minutes = 30, hour = 9.5, close = 16, weekends = false, market = null } = {}) {
  const D = digs.filter(Boolean).sort((a, b) => a.day - b.day), by = new Map(D.map(d => [d.day, d])), out = [], bar = t => { const d = by.get(Math.floor(t / 864e5) * 864e5), k = d && Math.round((t - d.day) / 60000) * 6; return d && d.min[k] ? [d.min[k], d.min[k + 1], d.min[k + 2], d.min[k + 3]] : null; };
  for (const d of D) { const a = nyTime(d.day + 15 * 36e5, hour), z = close > hour ? nyTime(d.day + 15 * 36e5, close) : a + 6.5 * 36e5, ny = Math.floor((a - 5 * 36e5) / 864e5); if (z > now || offDay(ny, market, weekends)) continue; let hi = -Infinity, lo = Infinity, n = 0; for (let t = a; t < a + minutes * 60000; t += 60000) { const b = bar(t); if (b) { hi = Math.max(hi, b[1]); lo = Math.min(lo, b[2]); n++; } } if (n < minutes * 0.8 || hi <= lo) continue; const size = hi - lo; let side = 0, far = 0, at = null, last = null, back = 0, both = false;
    for (let t = a + minutes * 60000; t < z; t += 60000) { const b = bar(t); if (!b) continue; last = b[3]; if (!side) { if (b[3] > hi) side = 1; else if (b[3] < lo) side = -1; if (side) { at = t; far = Math.max(0, side > 0 ? b[1] - hi : lo - b[2]); } continue; } far = Math.max(far, side > 0 ? b[1] - hi : lo - b[2]); if (side > 0 ? b[3] < lo : b[3] > hi) both = true; if (side > 0 ? b[2] < hi : b[1] > lo) back = 1; } if (last === null) continue;
    out.push({ day: new Date(a).toISOString().slice(0, 10), high: hi, low: lo, size, side, at, reach: far / size, beyond: side ? (side > 0 ? last > hi : last < lo) : false, back: !!back, both }); }
  const br = out.filter(x => x.side), pick = (list, q) => { if (!list.length) return null; const r = list.map(x => x.reach).sort((a, b) => b - a); return r[Math.min(r.length - 1, Math.ceil(q * r.length) - 1)]; }, sum = l => ({ n: l.length, beyond: l.filter(x => x.beyond).length, back: l.filter(x => x.back).length, both: l.filter(x => x.both).length, protection: pick(l, 0.67), mean: l.length ? l.reduce((a, x) => a + x.reach, 0) / l.length : null });
  return { days: out, all: sum(br), up: sum(br.filter(x => x.side > 0)), down: sum(br.filter(x => x.side < 0)), none: out.length - br.length };
}
