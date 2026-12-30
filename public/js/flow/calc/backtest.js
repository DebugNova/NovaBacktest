// The automatic backtest of one day: the same Assistant and the same Broker as live and replay, nothing of its own except the clock.
// Every signal is traded alone, so the result of a setup never depends on the others. account() then picks what one account could have taken.
import { Assistant } from './assist.js';
import { Broker } from './broker.js';
import { Book } from './book.js';
import { sessionAt } from './sessions.js';
import { offDay, feesOf } from './kinds.js';
import { TMASK, DAY, dayName, dayMs, find } from './format.js';
export const COST = { taker: 0.0005, maker: 0.0002, funding: 0.0001, slip: 5 }, FREE = { taker: 0, maker: 0, funding: 0, slip: 0 }, QUARTER = 9e5, costOf = market => ({ ...COST, ...feesOf(market) });

// One signal on its own paper account: entry at the market in the second after the signal, then stop, targets and the rules of the setup.
export class AutoTrade {
  constructor(sig, market, { cost = COST, money = 25, balance = 10000 } = {}) { const v = market.tick * market.step; this.sig = sig; this.money = money; this.b = new Broker({ ...cost, balance, dayLimit: 0, pv: v, notional: v, needStop: true }); this.b.snap = () => {}; }
  // last and id: the newest trade that is known at the time of the signal.
  start(t, last, id, book) { const b = this.b, g = this.sig; b.t = t; b.last = last; b.id = id; b.book = book; const r = b.place({ side: g.side, type: 'market', lots: Math.max(1, b.lotsFor(this.money, g.entry, g.stop)), stop: g.stop, targets: g.targets.map(x => ({ price: x.p, share: x.share })), info: { setup: g.code } }); if (r.error) this.error = r.error; return this; }
  get open() { return !!this.b.s.pos; }
  run(f, a, b, book) { this.b.book = book; this.b.run(f, a, b); }
  manage(e) { if (!this.open) return; if (e.do === 'exit') this.b.close(1, 'Exit by rule ' + e.rule); else if (e.do === 'breakeven') this.b.breakEven(); else if (e.do === 'stop') this.b.setStop(e.price, 'Rule ' + e.rule); }
  end(why) { if (this.open) this.b.close(1, why); }
  get trade() { return this.b.s.closed[0] || null; }
}
// Trades of the files in the order of time, handed over up to a moment. at: number of the next trade.
class Stream {
  constructor(files) { this.files = files; this.k = 0; this.i = 0; this.last = null; this.id = -1; }
  to(t, fn) { while (this.k < this.files.length) { const f = this.files[this.k], j = t >= f.day + DAY ? f.n : t <= f.day ? this.i : Math.max(this.i, find(f, t)); if (j > this.i) { fn?.(f, this.i, j); this.last = f.rows[(j - 1) * 4 + 2]; this.id = f.base + f.rows[(j - 1) * 4]; } this.i = j; if (j < f.n || t < f.day + DAY) return; this.k++; this.i = 0; } }
}
// market: { symbol, tick, step }. day: 'YYYY-MM-DD'. before: file of the day before, or null. file: this day. digs: short forms of stored days, only older ones are used.
// book(from, to): what the recorder wrote in this stretch, or nothing. Returns every signal of the day with what became of it.
export async function runDay({ market, day, before = null, file, digs = new Map(), set, only = null, bias = {}, zones = [], cost = costOf(market), money = 25, balance = 10000, book = null }) {
  const D = dayMs(day), s = sessionAt('futures', D + DAY / 2), out = { day, trades: [], ready: 0, failed: 0, part: !before?.n, bias: null, book: false }; if (offDay(s.day, market, set?.weekends) || !file?.n) return { ...out, skipped: true };
  const older = new Map([...digs].filter(([k]) => k < D && k >= D - 34 * DAY)), A = new Assistant({ market, set, digs: older, bias, zones, only }), files = before?.n ? [before, file] : [file], S = new Stream(files), done = new Map(); let live = [];
  for (const f of files) A.trades(f, 0, f.n); A.time(s.from + 1000); if (!A.t || !isFinite(A.hours[0])) return { ...out, skipped: true };
  const first = Math.max(A.t, A.hours[0] - 1000 - (book ? QUARTER : 0)), stop = Math.min(A.flat + 1000, Math.floor((file.day + (file.rows[(file.n - 1) * 4 + 1] & TMASK)) / 1000) * 1000); if (first > A.t) A.time(first); out.bias = A.bias; let B = null, Q = [], q = 0, heard = -1, next = first;
  const run = (f, a, b) => { for (const x of live) for (const k of x) if (k.open) k.run(f, a, b, B); };
  for (let t = first + 1000; t <= stop; t += 1000) {
    if (book && t > next) { const ev = (await book(next, next + 3e5) || []).filter(e => e.t > heard); next += 3e5; Q = Q.slice(q).concat(ev); q = 0; if (ev.length) { heard = ev.at(-1).t; out.book = true; } for (const e of ev) A.book(e); }
    // First everything before this second: trades and book in the order they happened. Then what the assistant says about it.
    while (q < Q.length && Q[q].t < t) { const e = Q[q++]; S.to(e.t + 1, live.length ? run : null); if (e.gap || e.none) B = null; else if (e.full) B = new Book(e.bids, e.asks); else if (B) { for (const [p, v] of e.bids) B.update(1, p, v); for (const [p, v] of e.asks) B.update(-1, p, v); } } S.to(t, live.length ? run : null); A.time(t);
    if (A.events.length) for (const e of A.take()) {
      if (e.kind === 'ready') out.ready += e.quiet ? 0 : 1; else if (e.kind === 'signal') { const x = [cost, FREE].map(c => new AutoTrade(e.sig, market, { cost: c, money, balance }).start(t, S.last, S.id, B)); live.push(x); done.set(e.sig.id, { g: e.sig, x }); } else if (e.kind === 'manage') { for (const k of done.get(e.sig.id)?.x || []) k.manage(e); } else if (e.kind === 'after') { const d = done.get(e.id); if (d) d.after = e.after; }
    }
    if (t >= A.flat) for (const x of live) for (const k of x) k.end('Session over'); if (live.length) live = live.filter(x => x.some(k => k.open));
  }
  // The stored trades can end before the session does.
  for (const x of live) for (const k of x) k.end('Session over'); for (const k of [...A.tracks]) A.end(k, 'Session over'); for (const e of A.take()) if (e.kind === 'after' && done.has(e.id)) done.get(e.id).after ??= e.after;
  for (const { g, x: [a, b], after } of done.values()) { const n = a.trade, z = b.trade; if (!n || !z) { out.failed++; continue; } out.trades.push({ id: g.id, day, market: market.symbol, code: g.code, side: g.side, t: g.t, openT: n.openT, closeT: n.closeT, entry: n.entry, exit: n.exit, stop: g.stop, targets: g.targets, signal: g.entry, lots: n.lots, risk: n.risk, pnl: n.pnl, fees: n.fees, funding: n.funding, r: n.r, r0: z.r, reason: n.reason, best: n.best, worst: n.worst, rr: g.rr, rule: g.rule, text: g.text, against: g.against, exp: !!g.exp, bias: g.bias, regime: g.regime, plain: after?.plain ?? null, flip: after?.flip ?? null }); }
  out.trades.sort((x, y) => x.t - y.t); return out;
}
// What one account could have traded: one position at a time, nothing against the bias, no new trade after the loss limit of the day.
export function account(trades, { limit = 0, against = false } = {}) { let until = 0, day = null, sum = 0; const skipped = { busy: 0, limit: 0, against: 0 }, list = []; for (const x of [...trades].sort((a, b) => a.t - b.t)) { if (x.day !== day) { day = x.day; sum = 0; } if (x.against && !against) { skipped.against++; continue; } if (x.openT < until) { skipped.busy++; continue; } if (limit > 0 && sum <= -limit) { skipped.limit++; continue; } list.push(x); until = x.closeT; sum += x.pnl; } return { list, skipped }; }

// ---- which days may be used
// The newest 20% of the days stay locked. Days that were tested before can never be locked again, so newer ones take their place.
export function splitDays(days, seenTo = null, share = 0.2) { const D = [...days].sort(), n = Math.max(1, Math.round(D.length * share)), fresh = D.filter(d => !seenTo || d > seenTo), lock = D.length < 5 ? [] : fresh.slice(-Math.min(n, fresh.length)); return { open: D.filter(d => !lock.includes(d)), locked: lock }; }
export const tradingDays = (list, { weekends = false, market = null, today = dayName(Date.now()) } = {}) => list.filter(d => d.trades?.sum && d.day < today && !offDay(dayMs(d.day) / DAY, market, weekends)).map(d => d.day).sort();
