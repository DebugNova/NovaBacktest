// The desk behind the charts: takes the event stream, keeps every tool up to date, and hands out only what has changed.
import { Tape } from './tape.js';
import { Bars, footprint } from './bars.js';
import { Cvd, Vwap, BigTrades } from './lines.js';
import { Book } from './book.js';
import { TMASK } from './format.js';
import { ZoneWatch } from './zonewatch.js';
import { Profiles } from './profiles.js';
import { weekSums } from './digest.js';

export const COLS = ['t', 't1', 'o', 'h', 'l', 'c', 'buy', 'sell', 'nb', 'ns', 'dmin', 'dmax'];
export class ChartCalc {
  constructor(tape, cfg, before) { this.tape = tape; this.before = before; this.set(cfg); }
  set(cfg) {
    const old = this.cfg; this.cfg = cfg; const same = old && old.kind === cfg.kind && old.size === cfg.size, eq = k => same && JSON.stringify(old[k]) === JSON.stringify(cfg[k]);
    if (!same) this.bars = new Bars(cfg.kind, cfg.size); if (!eq('cvd')) this.cvd = new Cvd({ ...cfg.cvd, max: cfg.cvd?.max || Infinity }); if (!eq('vwap')) this.vwaps = (cfg.vwap || []).map(v => new Vwap(v, this.before)); this.sent = null;
  }
  // Older days have arrived: a VWAP of the week can now start where the week starts.
  older() { if (this.vwaps.some(v => v.blind)) { this.vwaps = this.vwaps.map(v => v.blind ? new Vwap(v, this.before) : v); this.sent = null; } }
  update() { this.bars.update(this.tape); this.cvd.update(this.tape, this.bars); for (const v of this.vwaps) v.update(this.tape, this.bars); }
  // Everything from the first changed candle on.
  packet(now, all) {
    this.update(); const B = this.bars, from = all || this.sent === null ? 0 : Math.max(0, Math.min(this.sent, B.n) - 1), n = B.n, p = { from, n, closed: B.closed(now), kind: B.kind, size: B.size, first: from === 0 };
    for (const c of COLS) { if (c === 't') { const a = p.t = new Float64Array(n - from); for (let i = from; i < n; i++) a[i - from] = B.slot(i); } else p[c] = B[c].slice(from, n); } p.cvd = ['o', 'h', 'l', 'c'].map(k => this.cvd[k].slice(from, n)); p.vwap = this.vwaps.map(v => [v.m.slice(from, n), v.s.slice(from, n)]); this.sent = n; return p;
  }
  // Cells of the candles a..b as one long list: candle a+i has rows off[i]..off[i+1], the first at price lo[i] * g.
  cells(a, b, g) {
    this.update(); b = Math.min(b, this.bars.n); a = Math.max(0, a); const fp = []; let n = 0; for (let i = a; i < b; i++) { const f = footprint(this.tape, this.bars, i, g); fp.push(f); n += f.n; } const out = { a, b: Math.max(a, b), g, lo: new Int32Array(fp.length), off: new Int32Array(fp.length + 1), buy: new Float64Array(n), sell: new Float64Array(n) }; let o = 0;
    fp.forEach((f, i) => { out.lo[i] = f.lo; out.off[i] = o; out.buy.set(f.buy, o); out.sell.set(f.sell, o); o += f.n; }); out.off[fp.length] = o; return out;
  }
}
export class Desk {
  constructor() { this.charts = new Map(); this.big = null; this.watch = new ZoneWatch(); this.profiles = new Profiles(this); this.reset({}); }
  reset(info) { const keep = info.mode === 'live' && this.info?.mode === 'live' && this.info.symbol === info.symbol && this.hasBook ? this.book : null; this.info = info; this.tape = new Tape(); this.t = 0; this.book = keep || new Book(); this.hasBook = !!keep; this.gaps = []; this.watch.reset(); this.profiles.reset(); this.lastId = null; this.lastT = 0; this.day = null; this.bigSet = { gap: 50, keep: 0, ...this.bigSet }; this.big = new BigTrades(this.bigSet); this.big.sizes = []; this.bigOld = false; this.m1 = new Bars('time', 60000); this.ivbs = {}; for (const c of this.charts.values()) { c.tape = this.tape; const cfg = c.cfg; c.cfg = null; c.set(cfg); } }
  // Trade IDs have no holes. A jump means that trades are missing, so CVD and profiles are not reliable from there on.
  trades(f, a, b, past) {
    const R = f.rows; let id = this.lastId; for (let i = a, k = a * 4; i < b; i++, k += 4) { const x = f.base + R[k]; if (id !== null && x !== id + 1) this.gaps.push({ t0: i > a ? f.day + (R[k - 3] & TMASK) : this.lastT, t1: f.day + (R[k + 1] & TMASK), n: x - id - 1 }); id = x; }
    if (b > a) { this.lastId = id; this.lastT = f.day + (R[(b - 1) * 4 + 1] & TMASK); } this.tape.add(f, a, b); this.watch.trades(f, a, b, past);
  }
  onBook(e) { if (e.none || e.gap) { this.hasBook = false; if (e.gap) this.book.load([], []); this.bookT = e.t; return; } this.bookT = e.t; if (e.full) { this.book.load(e.bids, e.asks); this.hasBook = true; } else { for (const [p, s] of e.bids) this.book.update(1, p, s); for (const [p, s] of e.asks) this.book.update(-1, p, s); } }
  // big.list holds only joined trades that nobody has fetched yet. A busy day has more than a million, as objects that would be 250 MB.
  // A large piece, like a day that is being loaded, is not listed at all: bigOld is set, and bigAll() reads the tape again.
  time(t) { this.t = t; const B = this.big, lot = this.tape.n - B.i > 20000; if (lot) { B.keep = Infinity; this.bigOld = true; } B.update(this.tape); if (lot) { B.keep = 0; B.list.length = 0; } B.settle(t); if (B.list.length > 20000) { B.list.length = 0; this.bigOld = true; } this.m1.update(this.tape); }
  // All joined trades so far of at least `min` lots. The one that may still grow is left for later.
  bigAll(min) { this.big.update(this.tape); const B = new BigTrades({ gap: this.big.gap, keep: min }); B.update(this.tape); if (!this.big.cur) B.settle(Infinity); this.bigOld = false; this.big.list.length = 0; return B.list; }
  chart(id, cfg) { const c = this.charts.get(id); if (c) c.set(cfg); else this.charts.set(id, new ChartCalc(this.tape, cfg, (a, b, p) => weekSums(this.profiles.dig, a, b, p))); return this.charts.get(id); }
}
