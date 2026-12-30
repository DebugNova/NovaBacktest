// Paper trading on real trades and the real book. One position per market, like on a futures platform: orders the same way add, orders the other way reduce.
// Rules that never flatter the result:
//  - market orders take the waiting orders of the book; without a book they get the last price plus slippage
//  - limit orders fill only when price trades through them, and only as much as traded there
//  - stops fill at the next real price, so a jump over the stop costs what it costs
//  - on one trade the stop is checked before the target
import { TMASK, SELL } from './format.js';
import { sweep } from './bookwatch.js';
import { sessionAt } from './sessions.js';

export const CFG = { balance: 10000, taker: 0.0005, maker: 0.0002, funding: 0.0001, slip: 5, pv: 0.0001, notional: 0.0001, needStop: true, dayLimit: 1, limitUnit: 'pct', closeAtLimit: false };
const EIGHT = 8 * 36e5, clone = o => JSON.parse(JSON.stringify(o));
export class Broker {
  // pv: money per tick and lot. notional: money per lot is price * notional, for the fees.
  constructor(cfg = {}, state) { this.cfg = { ...CFG, ...cfg }; this.s = { balance: this.cfg.balance, pos: null, orders: [], closed: [], seq: 1, day: null, lastRisk: null, ...clone(state?.s || {}) }; this.t = state?.t || 0; this.id = state?.id ?? -1; this.last = state?.last ?? null; this.snaps = state?.snaps ? clone(state.snaps) : []; this.events = []; this.book = null; this.start = state?.start; }
  toJSON() { return { s: this.s, t: this.t, id: this.id, last: this.last, start: this.start, snaps: this.snaps.slice(-300) }; }
  snap() { this.snaps.push({ t: this.t, id: this.id, last: this.last, s: clone(this.s) }); this.changed = true; }
  // Back to the state at time t. What happened later is undone.
  rewind(t) { if (t >= this.t) return false; let k = this.snaps.length - 1; while (k >= 0 && this.snaps[k].t > t) k--; const undone = this.s.closed.length, base = k >= 0 ? this.snaps[k] : { t, id: -1, last: null, s: { balance: this.start ?? this.cfg.balance, pos: null, orders: [], closed: [], seq: 1, day: null, lastRisk: null } }; this.s = clone(base.s); this.t = Math.min(t, base.t); this.id = base.id; this.last = base.last; this.snaps.length = k + 1; this.changed = true; return undone - this.s.closed.length; }
  // A new exercise: closed trades have been filed, the balance goes on.
  fresh(t) { const b = this.s.balance; this.s = { ...this.s, balance: b, pos: null, orders: [], closed: [], day: null }; this.start = b; this.t = t; this.id = -1; this.last = null; this.snaps = []; this.snap(); }

  // ---- numbers
  money(from, to, lots, side) { return (to - from) * side * lots * this.cfg.pv + 0; }
  fee(price, lots, rate) { return price * lots * this.cfg.notional * rate; }
  get open() { const p = this.s.pos; return p && this.last !== null ? this.money(p.avg, this.last, p.lots, p.side) : 0; }
  get equity() { return this.s.balance + this.open; }
  atStop(p = this.s.pos) { return p && p.stop !== null ? this.money(p.avg, p.stop, p.lots, p.side) : null; }
  limit() { const d = this.s.day; return this.cfg.limitUnit === 'pct' ? (d?.start ?? this.s.balance) * this.cfg.dayLimit / 100 : this.cfg.dayLimit; }
  dayPnl() { return (this.s.day?.pnl || 0) + this.open; }
  best() { const b = this.book?.best(); return b && isFinite(b[0]) && isFinite(b[1]) ? b : this.last !== null ? [this.last, this.last] : [null, null]; }
  // Lots whose loss at the stop, fees for both ways included, is not larger than the money.
  lotsFor(risk, entry, stop, fees = true) { const per = Math.abs(entry - stop) * this.cfg.pv + (fees ? (entry + stop) * this.cfg.notional * this.cfg.taker : 0); return per > 0 ? Math.floor(risk / per + 1e-9) : 0; }

  // ---- orders
  check(o) {
    const s = o.side, live = s > 0 ? this.best()[1] : this.best()[0], ref = o.type === 'market' ? live : o.type === 'stoplimit' ? o.limit : o.price, p = this.s.pos, adds = !p || p.side === s || o.lots > p.lots; if (live === null) return 'No price yet'; if (!Number.isInteger(o.lots) || o.lots < 1) return 'The quantity is too small'; if (o.type !== 'market' && !(o.price > 0)) return 'Enter a price';
    if (o.type === 'stop' || o.type === 'stoplimit') { if ((o.price - live) * s <= 0) return `A ${s > 0 ? 'buy' : 'sell'} stop must be ${s > 0 ? 'above' : 'below'} the price`; } if (o.type === 'stoplimit' && !(o.limit > 0)) return 'Enter the limit price'; if (!adds) return null;
    if (this.locked()) return 'The loss limit of the day is reached. New orders are possible again in the next session'; if (this.cfg.needStop && o.stop == null && !(p && p.side === s && p.stop !== null)) return 'Every order needs a stop'; if (o.stop != null && (ref - o.stop) * s <= 0) return `The stop must be ${s > 0 ? 'below' : 'above'} the entry`; for (const x of o.targets || []) if ((x.price - ref) * s <= 0) return `A target must be ${s > 0 ? 'above' : 'below'} the entry`; return null;
  }
  place(o) {
    o = { stop: null, targets: [], info: {}, limit: null, ...clone(o) }; const bad = this.check(o); if (bad) return { error: bad }; this.today(this.t); const id = this.s.seq++, x = { ...o, id, t: this.t, rest: o.lots }; if (x.type === 'market') { this.take(x, x.rest, null); this.snap(); return { id, filled: true }; }
    // A limit order beyond the market is filled at once as far as the limit allows.
    if (x.type === 'limit') { const [b, a] = this.best(); if (this.book && (x.side > 0 ? x.price >= a : x.price <= b)) this.take(x, x.rest, x.price); else if (!this.book && (x.price - this.last) * x.side > 0) this.take(x, x.rest, x.price); } if (x.rest > 0) this.s.orders.push(x); this.snap(); return { id, filled: x.rest === 0 };
  }
  // Takes liquidity now. limit: worst price that is accepted.
  take(x, lots, limit, at = this.last) {
    const s = x.side; if (this.book) { const { fills, left } = sweep(this.book, s, lots, limit); for (const [p, q] of fills) this.fill(x, p, q, this.cfg.taker); if (left > 0 && limit === null) { const far = (fills.at(-1)?.[0] ?? at) + s * this.cfg.slip; this.fill(x, far, left, this.cfg.taker); } return; } let p = at + s * this.cfg.slip; if (limit !== null && (p - limit) * s > 0) p = limit; this.fill(x, p, lots, this.cfg.taker);
  }
  fill(x, price, lots, rate) {
    const S = this.s; let p = S.pos, left = lots; x.rest -= lots; const fee = this.fee(price, lots, rate); S.balance -= fee; this.book1(-fee);
    if (p && p.side !== x.side) { const n = Math.min(p.lots, left); p.fees += fee * n / lots; this.leave(price, n, x.reason || 'Order'); left -= n; if (!left) return; p = null; }
    const part = fee * left / lots; if (!p) { p = S.pos = { id: x.id, side: x.side, lots: 0, size: 0, avg: 0, openT: this.t, stop: x.stop, targets: [], entries: [], exits: [], stops: [], fees: 0, funding: 0, real: 0, risk: 0, hi: 0, lo: 0, info: x.info || {}, first: x.id, type: x.type }; this.events.push({ kind: 'open', id: p.id, t: this.t }); }
    else if (p.first !== x.id && !p.adds?.includes(x.id)) (p.adds ??= []).push(x.id); p.avg = (p.avg * p.lots + price * left) / (p.lots + left); p.lots += left; p.size += left; p.fees += part; p.entries.push({ t: this.t, price, lots: left, id: x.id });
    if (x.stop !== null && x.stop !== p.stop) p.stop = x.stop; if (p.first === x.id && p.stop !== null) p.risk += Math.abs(price - p.stop) * left * this.cfg.pv; for (const q of x.targets || []) { let g = p.targets.find(y => y.price === q.price && y.of === x.id); if (!g) p.targets.push(g = { id: S.seq++, price: q.price, share: q.share, of: x.id, base: 0, done: 0 }); g.base += left; g.lots = Math.max(0, Math.round(g.base * g.share) - g.done); } this.trimTargets(); this.noteStop('Entry'); this.events.push({ kind: 'fill', side: x.side, price, lots: left, t: this.t });
  }
  noteStop(why) { const p = this.s.pos; if (p && p.stop !== null) { const l = p.stops.at(-1); if (l && l.t === this.t && l.why === why) p.stops.pop(); p.stops.push({ t: this.t, price: p.stop, lots: p.lots, locked: this.atStop(p), why }); } }
  trimTargets() { const p = this.s.pos; if (!p) return; let sum = 0; for (const g of [...p.targets].sort((a, b) => (a.price - b.price) * p.side)) { g.lots = Math.max(0, Math.min(g.lots, p.lots - sum)); sum += g.lots; } p.targets = p.targets.filter(g => g.lots > 0); }
  book1(v) { if (this.s.day) this.s.day.pnl += v; }
  // Closes part or all of the position. The fee has been booked by the caller.
  leave(price, lots, reason) {
    const S = this.s, p = S.pos, v = this.money(p.avg, price, lots, p.side); S.balance += v; this.book1(v); p.real += v; p.lots -= lots; p.exits.push({ t: this.t, price, lots, reason, pnl: v }); if (p.lots > 0) { this.trimTargets(); this.events.push({ kind: 'part', pnl: v, t: this.t, reason }); return; }
    const n = p.exits.reduce((a, e) => a + e.lots, 0), en = p.entries.reduce((a, e) => a + e.lots, 0), net = p.real - p.fees - p.funding, up = Math.max(0, p.side > 0 ? p.hi : -p.lo), dn = Math.max(0, p.side > 0 ? -p.lo : p.hi); void up; void dn;
    const tr = { id: p.id, side: p.side, lots: p.size, entry: p.entries.reduce((a, e) => a + e.price * e.lots, 0) / en, exit: p.exits.reduce((a, e) => a + e.price * e.lots, 0) / n, openT: p.openT, closeT: this.t, entries: p.entries, exits: p.exits, stops: p.stops, stop0: p.stops[0]?.price ?? null, fees: p.fees, funding: p.funding, gross: p.real, pnl: net, risk: p.risk || null, r: p.risk ? net / p.risk : null, best: p.hi, worst: p.lo, reason, info: p.info, type: p.type, adds: p.adds?.length || 0 };
    S.closed.push(tr); S.pos = null; S.lastRisk = tr.risk; S.lastPnl = net; this.events.push({ kind: 'close', trade: tr, t: this.t });
  }
  // Closing orders of the panel: a share of the position at the market.
  close(share = 1, reason = 'Closed by hand') { const p = this.s.pos; if (!p) return { error: 'No open position' }; const lots = share >= 1 ? p.lots : Math.max(1, Math.round(p.lots * share)); this.take({ side: -p.side, rest: lots, reason, stop: null }, lots, null); this.snap(); return { ok: true }; }
  cancel(id) { const S = this.s, n = S.orders.length; S.orders = id == null ? [] : S.orders.filter(o => o.id !== id); const p = S.pos; if (p && id != null) p.targets = p.targets.filter(g => g.id !== id); if (n !== S.orders.length || p) this.snap(); return { ok: true }; }
  flat() { this.s.orders = []; if (this.s.pos) return this.close(1); this.snap(); return { ok: true }; }
  setStop(price, why = 'Moved') { const p = this.s.pos; if (!p) return { error: 'No open position' }; if (price === null) { if (this.cfg.needStop) return { error: 'A position needs a stop' }; } else if ((this.last - price) * p.side <= 0) return { error: 'The stop is already behind the price' }; if (price === p.stop) return { ok: true }; p.stop = price; if (!p.risk && price !== null && (p.avg - price) * p.side > 0) p.risk = Math.abs(p.avg - price) * p.lots * this.cfg.pv; this.noteStop(why); this.snap(); return { ok: true }; }
  breakEven() { const p = this.s.pos; if (!p) return { error: 'No open position' }; const at = p.side > 0 ? Math.ceil(p.avg - 1e-9) : Math.floor(p.avg + 1e-9); return this.setStop(at, 'Break even'); }
  setTarget(id, price, share) { const p = this.s.pos; if (!p) return { error: 'No open position' }; if (price != null && (price - this.last) * p.side <= 0) return { error: 'The target is already behind the price' }; if (id == null) p.targets.push({ id: this.s.seq++, price, share: share ?? 1, base: p.lots, done: 0, lots: Math.round(p.lots * (share ?? 1)) }); else { const g = p.targets.find(x => x.id === id); if (!g) return { error: 'This target no longer exists' }; if (price != null) g.price = price; } this.trimTargets(); this.snap(); return { ok: true }; }
  move(id, ch) { const o = this.s.orders.find(x => x.id === id); if (!o) return { error: 'This order no longer exists' }; const n = { ...clone(o), ...ch, lots: o.rest }; if (ch.price != null && ch.stop === undefined && ch.targets === undefined) { const d = ch.price - o.price; if (n.stop !== null) n.stop += d; if (n.limit !== null) n.limit += d; n.targets = n.targets.map(x => ({ ...x, price: x.price + d })); } const bad = this.check(n) || (n.type === 'limit' && (n.price - (n.side > 0 ? this.best()[1] : this.best()[0])) * n.side >= 0 ? 'This price would be filled at once' : null); if (bad) return { error: bad }; Object.assign(o, n, { lots: o.lots, rest: o.rest }); this.snap(); return { ok: true }; }

  // ---- the day
  today(t) { const k = sessionAt('futures', t).day, d = this.s.day; if (d && d.key === k) return d; return this.s.day = { key: k, start: this.s.balance, pnl: 0, locked: false }; }
  locked() { return !!this.s.day?.locked && sessionAt('futures', this.t).day === this.s.day.key; }
  guard() { const d = this.s.day; if (!d || d.locked || !(this.cfg.dayLimit > 0) || this.dayPnl() > -this.limit()) return; d.locked = true; const p = this.s.pos; this.s.orders = this.s.orders.filter(o => p && o.side !== p.side && o.rest <= p.lots); this.events.push({ kind: 'locked', t: this.t }); if (this.cfg.closeAtLimit && p) this.close(1, 'Loss limit'); else this.snap(); }

  // ---- the market. Every trade after the last known one is worked through in order. Trades are told apart by their ID.
  run(f, a, b) {
    const R = f.rows; if (b <= a) return; const endId = f.base + R[(b - 1) * 4]; if (endId <= this.id) return; const end = () => { this.last = R[(b - 1) * 4 + 2]; this.t = Math.max(this.t, f.day + (R[(b - 1) * 4 + 1] & TMASK)); this.id = endId; }; if (!this.s.pos && !this.s.orders.length) return end();
    if (this.id >= 0 && f.base + R[a * 4] > this.id + 1 && !(this.hole >= this.id)) { this.hole = this.id; this.events.push({ kind: 'hole', t: f.day + (R[a * 4 + 1] & TMASK), n: f.base + R[a * 4] - this.id - 1 }); }
    for (let i = a, k = a * 4; i < b; i++, k += 4) { const id = f.base + R[k]; if (id <= this.id) continue; if (!this.s.pos && !this.s.orders.length) return end(); this.id = id; this.trade(f.day + (R[k + 1] & TMASK), R[k + 2], R[k + 3], R[k + 1] >= SELL ? -1 : 1); }
  }
  trade(t, price, lots, side) {
    const S = this.s; let p = S.pos; if (p) { const n = Math.floor(t / EIGHT) - Math.floor(this.t / EIGHT); if (n > 0 && this.t && this.cfg.funding) { const c = this.fee(price, p.lots, this.cfg.funding) * n * p.side; p.funding += c; S.balance -= c; this.book1(-c); } } if (S.day && p && sessionAt('futures', t).day !== S.day.key) this.today(t);
    this.t = Math.max(this.t, t); this.last = price; let hit = false; void side;
    if (p) { if (p.stop !== null && (price - p.stop) * p.side <= 0) { this.take({ side: -p.side, rest: p.lots, reason: (p.stop - p.avg) * p.side >= 0 ? 'Stop in profit' : 'Stop', stop: null }, p.lots, null, price); hit = true; } else { let q = lots; for (const g of [...p.targets].sort((x, y) => (x.price - y.price) * p.side)) { if (!S.pos || q <= 0 || (price - g.price) * p.side <= 0) break; const n = Math.min(g.lots, q, S.pos.lots); q -= n; g.lots -= n; g.done += n; const fee = this.fee(g.price, n, this.cfg.maker); S.balance -= fee; this.book1(-fee); p.fees += fee; this.leave(g.price, n, 'Target'); hit = true; } } p = S.pos; if (p) { const v = this.money(p.avg, price, p.lots, p.side) + p.real; if (v > p.hi) p.hi = v; if (v < p.lo) p.lo = v; } }
    if (S.orders.length) for (const o of [...S.orders]) {
      if (o.type === 'limit') { if ((o.price - price) * o.side > 0) { const n = Math.min(o.rest, lots); this.fill(o, o.price, n, this.cfg.maker); hit = true; } } else if ((price - o.price) * o.side >= 0) { hit = true; if (o.type === 'stop') this.take(o, o.rest, null, price); else { o.type = 'limit'; o.price = o.limit; o.was = 'stoplimit'; if ((o.price - price) * o.side >= 0) this.take(o, o.rest, o.price, price); } } if (o.rest <= 0) S.orders = S.orders.filter(x => x !== o); }
    if (hit) this.snap(); if (S.pos || hit) this.guard();
  }
  view() { const S = this.s, [b, a] = this.best(); return { balance: S.balance, equity: this.equity, open: this.open, pos: S.pos && { ...S.pos, atStop: this.atStop(), entries: S.pos.entries.length, exits: S.pos.exits.length, stops: S.pos.stops.length }, orders: S.orders, day: { pnl: this.dayPnl(), limit: this.limit(), locked: this.locked() }, bid: b, ask: a, last: this.last, trades: S.closed.length, lastRisk: S.lastRisk, lastPnl: S.lastPnl ?? null, hasBook: !!this.book, t: this.t }; }
}
