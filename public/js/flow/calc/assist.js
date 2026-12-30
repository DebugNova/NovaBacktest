// The setup assistant. It walks through the trades in steps of one full second and never looks further, so live, replay and backtest give the same signals.
// A signal of second S uses only trades before S and finished candles.
import { Tape } from './tape.js';
import { Bars } from './bars.js';
import { BigTrades, ivb, bubbleResult } from './lines.js';
import { TMASK, SELL } from './format.js';
import { Profiles, hintOf } from './profiles.js';
import { profileOf, valueArea, deltaZone, autoGroup, NICE } from './profile.js';
import { Framing, Effort, lastBusy } from './tools.js';
import { sessionAt, nyTime, weekend, label } from './sessions.js';
import { crypto, kindOf, offDay } from './kinds.js';
import { QS } from './digest.js';
import { Heat } from './heat.js';
import { MODULES, CODES, fullSet } from './setups/index.js';
import { price, short } from '../fmt.js';

const DAY = 864e5, MIN = 60000, near = x => NICE.reduce((a, b) => Math.abs(b - x) < Math.abs(a - x) ? b : a);
// How far a cash session usually goes, as a share of the price. Only used until a day is stored.
const USUAL = { crypto: 0.015, stock: 0.01, commodity: 0.012, forex: 0.005, other: 0.02 };
// Follows the book without making pictures of it.
class Watch extends Heat { column(t) { const [bb, ba] = this.book.best(); if (!isFinite(bb) || !isFinite(ba)) return; if (Math.abs(Math.floor((bb + ba) / 2 / this.g) - this.ref) > 9000) this.load({ bids: [...this.book.bids], asks: [...this.book.asks] }); for (const m of this.watch.look(t, this.book)) this.marks.push(m); } }
export class Assistant {
  // digs: Map of the short forms of stored days. bias: { 'YYYY-MM-DD': 'long' } as chosen by the owner. zones: own zones of the page.
  constructor({ market, set, digs = new Map(), bias = {}, zones = [], live = false, only = null } = {}) { this.mk = market || { tick: 1, step: 1, symbol: '' }; this.symbol = this.mk.symbol; this.name = this.symbol; this.set = fullSet(set); this.live = live; this.only = only; this.own = bias; this.allZones = zones; this.profiles = new Profiles(this); this.profiles.dig = digs; this.names = new Map(); this.reset(); }
  reset() { this.tape = new Tape(); this.box = []; this.bq = []; this.t = 0; this.sess = null; this.events = []; this.tracks = []; this.m1 = new Bars('time', MIN); this.m5 = new Bars('time', 5 * MIN); this.closed = 0; this.big = new BigTrades({ gap: 50 }); this.bigs = []; this.machines = []; this.hw = null; this.last = null; this.sec = { n: 0, h: 0, l: 0 }; this.ctx = null; this.ivb = null; this.profiles.reset(); this.heard = 0; this.lastDay = 0; }
  trades(f, a, b) { const p = this.box.at(-1); if (p && p[0] === f && p[2] === a) p[2] = b; else if (b > a) this.box.push([f, a, b]); if (b > a) this.heard = f.day + (f.rows[(b - 1) * 4 + 1] & TMASK); }
  book(e) { if (this.set.on.F09) this.bq.push(e); }
  get behind() { return this.t ? this.goal - this.t : 0; }

  // ---- the clock. Works until t, or until the time budget in milliseconds is used up. Returns true when there is more to do.
  time(t, budget = Infinity) {
    this.goal = t; if (!this.t) { if (!this.box.length) return false; const f = this.box[0], first = f[0].day + (f[0].rows[f[1] * 4 + 1] & TMASK), s = sessionAt('futures', t); this.start(Math.max(s.from, Math.floor(first / 1000) * 1000)); } const t0 = performance.now(); let k = 0;
    while (this.t + 1000 <= t) { const S = this.t + 1000; if (this.live && this.heard < S && t < S + 1500) return false; this.step(S); if ((++k & 63) === 0 && performance.now() - t0 > budget) return true; } return false;
  }
  start(S) { this.grab(S); this.m1.update(this.tape); this.m5.update(this.tape); this.big.i = this.tape.n; this.t = S; if (this.tape.n) this.last = this.tape.price(this.tape.n - 1); else if (this.box.length) this.last = this.box[0][0].rows[this.box[0][1] * 4 + 2]; this.begin(S); }
  // Hands over everything before S, book changes and trades in the order they happened.
  grab(S) {
    const q = this.sec = { n: 0, h: -Infinity, l: Infinity }, B = this.box; const go = end => { while (B.length) { const p = B[0], [f, a, b] = p, R = f.rows, x = end - f.day; let i = a, k = a * 4; const W = this.hw?.on ? this.hw : null; for (; i < b; i++, k += 4) { const m = R[k + 1] & TMASK; if (m >= x) break; const v = R[k + 2]; if (v > q.h) q.h = v; if (v < q.l) q.l = v; if (W) W.trade(f.day + m, v, R[k + 3], R[k + 1] >= SELL ? -1 : 1); } if (i > a) { q.n += i - a; this.tape.add(f, a, i); this.last = R[(i - 1) * 4 + 2]; } if (i < b) { p[1] = i; return; } B.shift(); } };
    const Q = this.bq; let i = 0; for (; i < Q.length && Q[i].t < S; i++) { const e = Q[i]; if (this.hw) { go(e.t + 1); this.hw.event(e); } else if (e.full && this.sess) { go(e.t + 1); this.makeWatch(); this.hw.event(e); } } if (i) Q.splice(0, i); go(S); return q;
  }
  makeWatch() { const s = this.set.F09, g = this.g; this.hw = new Watch({ group: Math.max(1, Math.round(g / 5)), watch: { group: g, wall: s.wall, hold: s.hold, eaten: s.eaten, within: s.within, stay: s.stay, big: isFinite(this.min0) ? this.min0 : 0 } }); }
  step(S) {
    this.grab(S); this.t = S; if (S >= this.sess.to) { this.m1.update(this.tape); this.m5.update(this.tape); this.begin(S); } this.min = S % MIN === 0; const T = this.tape; if (S % 36e5 === 0) this.filter(S); this.big.update(T).settle(S); const L = this.big.list; if (L.length) { this.bigs.push(...L); L.length = 0; }
    if (this.min) { this.m1.update(T); this.m5.update(T); this.closed = this.m1.closed(S); if (S % (5 * MIN) === 0) this.closed5 = this.m5.closed(S); this.zig(); for (const r of this.ranges.values()) this.grow(r); } else if (this.ranges.size && this.sec.n) for (const r of this.ranges.values()) this.grow(r);
    this.open = S >= this.hours[0] && S <= this.hours[1]; this.opening(S); if (this.tracks.length) this.follows(S); for (const m of this.machines) m.run();
  }
  // A new day begins at 18:00 New York. Everything about the days before is fixed here.
  begin(S) {
    for (const k of this.tracks) this.end(k, 'Day over'); this.tracks = []; const s = this.sess = sessionAt('futures', S), set = this.set, noon = s.to - 6 * 36e5; this.day = label(s); this.dayFrom = s.from; this.part = this.tape.n ? S - s.from > MIN : S > s.from; this.g = autoGroup(this.last ?? 1); this.pad = Math.max(1, Math.round(this.g * set.pad)); this.legs = []; this.z = null; this.ranges = new Map(); this.lost = { F06: 0 }; this.ivb = null; this.reg = null;
    const off = offDay(s.day, this.mk, set.weekends); this.weekend = off; this.offWhy = !weekend(s.day) ? 'Holiday. The real market is closed today' : crypto(this.mk) ? 'Weekend. The setups follow the New York session. You can switch that in the settings' : 'Weekend. The real market is closed, so the setups wait'; this.hours = off ? [Infinity, -Infinity] : [nyTime(noon, set.from), nyTime(noon, set.to)]; this.flat = nyTime(noon, set.flat); this.orFrom = nyTime(noon, set.ivb.hour); this.orTo = this.orFrom + set.ivb.minutes * MIN; this.i0 = this.tape.find(s.from); this.at1 = Math.max(0, this.m1.find(s.from)); while (this.at1 < this.m1.n && this.m1.slot(this.at1) < s.from) this.at1++; this.closed = this.m1.closed(S); this.closed5 = this.m5.closed(S); this.zi = this.at1;
    this.profiles.reset(); let days = []; try { days = this.profiles.days({ session: 'cash', n: 12 }, { group: this.g, share: set.share }).filter(d => !d.live); } catch { /* no days before */ } const R = days.length ? days.reduce((a, d) => a + d.high - d.low, 0) / days.length : this.last ? this.last * USUAL[kindOf(this.mk)] : 1, h = hintOf(days); this.ctx = { last: days.at(-1) || null, n: days.length, R, hint: h?.bias || null }; this.filter(S);
    if (this.bigs.length) this.bigs = this.bigs.filter(b => b.t > S - 36e5); this.machines = CODES.filter(c => set.on[c] && (!this.only || this.only.includes(c))).flatMap(c => [1, -1].map(q => new MODULES[c](this, q))); this.news = true;
  }
  get bias() { return this.own[this.day] || this.ctx?.hint || 'undecided'; }
  get zones() { return this.allZones; }
  // Smallest big trade: a share of the last stored day before, else of this day so far. Never of later trades.
  filter(S) {
    const day = Math.floor(S / DAY) * DAY, d = lastBusy(this.profiles.dig.values(), day, this.mk); if (d) { let i = QS.findIndex(q => q >= this.set.pct); if (i < 0) i = QS.length - 1; this.big.keep = this.min0 = Math.max(1, d.q[i]); this.big.sizes = null; } else { const a = this.big.sizes ??= []; this.big.keep = this.min0 = a.length < 500 ? Infinity : Math.max(1, Float64Array.from(a).sort()[Math.min(a.length - 1, Math.floor(this.set.pct * a.length))]); } if (this.hw) this.hw.watch.set.big = isFinite(this.min0) ? this.min0 : 0;
  }
  // Opening range and its break by a finished candle.
  opening(S) {
    const set = this.set.ivb; this.ivbNote = this.weekend ? this.offWhy : S < this.orFrom ? 'The opening range starts at 9:30 New York' : S < this.orTo ? 'The opening range is still forming' : 'No opening range in the stored trades'; if (S < this.orTo || this.weekend) return;
    if (!this.ivb && S === this.orTo || !this.ivb && this.ivbTry !== this.day) { this.ivbTry = this.day; const v = this.tape.n && this.tape.time(0) <= this.orFrom + MIN ? ivb(this.tape, this.orFrom + 1000, S, { ...set, group: 'auto', share: this.set.share }) : null; if (v) { v.brk = null; this.ivb = v; } } const v = this.ivb, c = v && !v.brk && this.bar(set.tf); if (c && c.t >= v.to) { if (c.c > v.high) v.brk = { side: 1, t: S }; else if (c.c < v.low) v.brk = { side: -1, t: S }; }
  }

  // ---- what the setups ask for
  P(v) { v = Math.round(v); let s = this.names.get(v); if (s === undefined) { if (this.names.size > 4000) this.names.clear(); this.names.set(v, s = price(v, this.mk)); } return s; }
  size(l) { return short(l * this.mk.step); }
  // The candle of tf minutes that has just closed in this second, or null.
  bar(tf) { const len = tf * MIN; if (this.t % len) return null; const B = tf === 1 ? this.m1 : tf === 5 ? this.m5 : (this.mx ??= new Bars('time', len)); if (tf !== 1 && tf !== 5) B.update(this.tape); const b = B.closed(this.t) - 1; return b >= 0 && B.slot(b) === this.t - len ? { t: B.slot(b), o: B.o[b], h: B.h[b], l: B.l[b], c: B.c[b] } : null; }
  result(x) { if (x.res) return x.res; x.b ??= this.m1.find(x.t); const b = x.b < 0 || this.m1.slot(x.b) !== Math.floor(x.t / MIN) * MIN ? x.b = this.m1.find(x.t) : x.b; if (b < 0 || b >= this.closed || this.m1.slot(b) !== Math.floor(x.t / MIN) * MIN) return null; return x.res = bubbleResult(x, this.m1.o[b], this.m1.c[b]); }
  closesBeyond(p, side, from, to) { const B = this.m5; let n = 0; for (let b = Math.max(0, B.find(from)); b < this.closed5 && B.slot(b) < to; b++) if ((B.c[b] - p) * side > 0) n++; return n; }
  // Swings by finished minute candles: a turn counts once price came back by a share of the usual day.
  zig() {
    const B = this.m1, r = this.ctx.R * this.set.swing.rev, least = this.ctx.R * this.set.swing.leg; for (; this.zi < this.closed; this.zi++) { const b = this.zi, hp = { t: B.slot(b), p: B.h[b] }, lp = { t: B.slot(b), p: B.l[b] }, Z = this.z; if (!Z) { this.z = { d: 0, hi: hp, lo: lp }; continue; }
      if (Z.d === 0) { if (hp.p > Z.hi.p) Z.hi = hp; if (lp.p < Z.lo.p) Z.lo = lp; if (Z.hi.p - Z.lo.p >= r) { Z.d = Z.hi.t > Z.lo.t ? 1 : -1; Z.a = Z.d > 0 ? Z.lo : Z.hi; Z.e = Z.d > 0 ? Z.hi : Z.lo; } continue; }
      const q = Z.d > 0 ? hp : lp, o = Z.d > 0 ? lp : hp; if ((q.p - Z.e.p) * Z.d > 0) Z.e = q; else if ((Z.e.p - o.p) * Z.d >= r) { if ((Z.e.p - Z.a.p) * Z.d >= least) this.legs.push({ side: Z.d, a: Z.a, b: Z.e, done: this.t }); Z.a = Z.e; Z.e = o; Z.d = -Z.d; } }
  }
  // F05 uses lo to hi: the delta peak, but never thinner than a share of a usual day, or price jumps over it. F08 goes from the peak to the value edge and has its own limit.
  legZone(g) { if (g.zone) return g.zone; const T = this.tape, G = this.g * this.set.F05.rows, rows = profileOf(T, T.find(g.a.t), T.find(g.b.t + MIN)).rows(G), va = valueArea(rows, this.set.share), z = deltaZone(rows, g.side) || { lo: g.a.p, hi: g.a.p, peak: g.a.p }, edge = g.side > 0 ? va.val : va.vah + G - 1, thin = Math.round(this.ctx.R * this.set.F05.thin) - (z.hi - z.lo + 1); if (thin > 0) { z.lo -= thin >> 1; z.hi += thin - (thin >> 1); } return g.zone = { ...z, g: G, edge, edge2: edge, big: this.bigs.filter(b => b.side === g.side && b.t >= g.a.t && b.t <= g.b.t + MIN && b.price >= z.lo && b.price <= z.hi).length }; }
  // Range candles of this day, with a profile for each and the experimental zones. div: how many of them fit into the usual cash session.
  range(size, div) { const n = size || Math.max(2, near(this.ctx.R / div)); let r = this.ranges.get(n); if (!r) { const B = new Bars('range', n); B.i = this.i0; const F = new Framing(this.tape, B, { group: Math.max(1, near(n / 16)), share: this.set.share }); r = { size: n, B, F, E: new Effort(B, F, {}) }; this.ranges.set(n, r); this.grow(r); } return r; }
  grow(r) { r.B.update(this.tape); const c = r.B.closed(this.t); if (c > r.F.at) { r.F.update(c); r.E.update(c); } }
  // High minus low between two moments, from candles or from the short form of older days.
  span(a, b) { const first = this.profiles.tapeFrom(); let h = -Infinity, l = Infinity; if (a < first) for (const d of this.profiles.dig.values()) if (d && d.day < first && d.day + DAY > a && d.day < b) for (let i = Math.max(0, Math.ceil((a - d.day) / MIN)); i < Math.min(1440, (b - d.day) / MIN); i++) { const k = i * 6; if (d.min[k]) { h = Math.max(h, d.min[k + 1]); l = Math.min(l, d.min[k + 2]); } } const M = this.m1; if (b > first) for (let i = Math.max(0, M.find(a)); i < M.n && M.slot(i) < b; i++) if (M.slot(i) >= a) { h = Math.max(h, M.h[i]); l = Math.min(l, M.l[i]); } return h > l ? h - l : 0; }
  usualSpan(from, len) { const out = [], old = this.profiles.oldest(); for (let k = 1; k <= 10; k++) { if (this.profiles.closed(Math.floor(from / DAY) - k)) continue; const v = from - k * DAY >= old ? this.span(from - k * DAY, from - k * DAY + len) : 0; if (v) out.push(v); } return out.length >= 2 ? out.reduce((a, b) => a + b, 0) / out.length : null; }
  pocOf(a, b) { const T = this.tape, r = profileOf(T, T.find(a), T.find(b)).rows(this.g); return valueArea(r, this.set.share)?.poc ?? NaN; }
  // High, mid or low: the last hour against the same hour of the days before.
  regime() { const m = Math.floor(this.t / MIN) * MIN; if (this.reg?.m !== m) { const u = this.usualSpan(m - 36e5, 36e5), k = u ? this.span(m - 36e5, m) / u : null; this.reg = { m, w: k === null ? '' : k >= 1.4 ? 'High' : k <= 0.7 ? 'Low' : 'Mid' }; } return this.reg.w; }

  // ---- signals and what became of them
  emit(m, kind, d) { this.news = true; this.events.push({ kind, code: m.code, side: m.side, t: this.t, against: m.against, exp: !!m.constructor.exp, ...d }); if (kind === 'manage') { const k = this.tracks.find(x => x.sig === d.sig && !x.r); if (!k) return; if (d.do === 'exit') this.close(k, this.last, 'Exit by rule ' + d.rule); else if (d.do === 'breakeven') k.stop = k.sig.entry; else if (d.do === 'stop' && (d.price - k.stop) * k.sig.side > 0 && (this.last - d.price) * k.sig.side > 0) k.stop = d.price; } }
  follow(sig, m) { const mk = (side, targets) => ({ side, stop: sig.entry - side * sig.risk, T: targets.map(x => ({ ...x })), left: 1, r: 0, done: false }); this.tracks.push({ sig, m, stop: sig.stop, T: sig.targets.map(x => ({ ...x })), left: 1, sum: 0, r: null, hi: 0, lo: 0, plain: mk(sig.side, sig.targets), flip: mk(-sig.side, sig.targets.map(x => ({ ...x, p: 2 * sig.entry - x.p }))), after: {} }); }
  // Fixed stop and target, without any rule for managing. On one second the stop counts first.
  hold(v, e, risk, q, S) { if (v.done || !q.n) return; if (v.side > 0 ? q.l <= v.stop : q.h >= v.stop) { v.r -= v.left; v.done = true; v.why = 'Stop'; v.t = S; return; } for (const x of v.T) if (!x.done && (v.side > 0 ? q.h > x.p : q.l < x.p)) { x.done = true; v.r += x.share * Math.abs(x.p - e) / risk; v.left -= x.share; } if (v.left <= 1e-9) { v.done = true; v.why = 'Target'; v.t = S; } }
  follows(S) {
    const q = this.sec; for (const k of this.tracks) {
      const g = k.sig, s = g.side, R = p => (p - g.entry) * s / g.risk; if (S - g.t === 9e5) k.after.p15 = +R(this.last).toFixed(3); if (S - g.t === 36e5) k.after.p60 = +R(this.last).toFixed(3); if (q.n && !k.plain.done) { k.hi = Math.max(k.hi, R(s > 0 ? q.h : q.l)); k.lo = Math.min(k.lo, R(s > 0 ? q.l : q.h)); } this.hold(k.plain, g.entry, g.risk, q, S); this.hold(k.flip, g.entry, g.risk, q, S);
      if (k.r === null && q.n) { if (s > 0 ? q.l <= k.stop : q.h >= k.stop) this.close(k, k.stop, k.stop === g.stop ? 'Stop' : k.stop === g.entry ? 'Break even' : 'Stop in profit'); else { for (const x of k.T) if (!x.done && (s > 0 ? q.h > x.p : q.l < x.p)) { x.done = true; k.sum += x.share * R(x.p); k.left -= x.share; } if (k.left <= 1e-9) this.close(k, null, 'Target'); } }
      if (S >= this.flat) { if (k.r === null) this.close(k, this.last, 'Session over'); for (const v of [k.plain, k.flip]) if (!v.done) { v.done = true; v.r += v.left * (this.last - g.entry) * v.side / g.risk; v.why = 'Session over'; v.t = S; } }
      if (k.r !== null && k.plain.done && k.flip.done && (k.after.p60 !== undefined || S >= this.flat)) this.end(k); } if (this.tracks.some(k => k.out)) this.tracks = this.tracks.filter(k => !k.out);
  }
  close(k, p, why) { k.r = k.sum + (p === null ? 0 : k.left * (p - k.sig.entry) * k.sig.side / k.sig.risk); k.why = why; k.t = this.t; k.m.over(why, k.r); }
  end(k, why) { if (k.r === null) this.close(k, this.last, why || 'Session over'); for (const v of [k.plain, k.flip]) if (!v.done) { v.done = true; v.why = why || 'Session over'; v.r += v.left * (this.last - k.sig.entry) * v.side / k.sig.risk; v.t = this.t; } k.out = true; const f = v => +v.toFixed(3); this.events.push({ kind: 'after', code: k.sig.code, side: k.sig.side, t: this.t, id: k.sig.id, after: { ...k.after, r: f(k.r), why: k.why, t: k.t, plain: f(k.plain.r), plainWhy: k.plain.why, plainT: k.plain.t, flip: f(k.flip.r), best: f(k.hi), worst: f(k.lo) } }); }
  take() { const e = this.events; this.events = []; return e; }
  view() { return { t: this.t, day: this.day, bias: this.bias, hint: this.ctx?.hint || null, own: this.own[this.day] || null, open: !!this.open, weekend: !!this.weekend, offWhy: this.weekend ? this.offWhy : '', part: !!this.part, days: this.ctx?.n || 0, book: !!this.hw?.on, big: isFinite(this.min0) ? this.min0 : null, list: this.machines.map(m => m.view()) }; }
}
