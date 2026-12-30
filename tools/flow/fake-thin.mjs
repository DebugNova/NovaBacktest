// The small invented markets of the pretend exchange: Nasdaq fund, gold, currencies. Few trades, hours without any, silence, numbers of the book that jump, a dead line, a finer price step.
// Prices, times and sizes are invented. The form is that of Binance USD-M futures.
const DAY = 864e5, HOUR = 36e5;
export const THIN = {
  QQQUSDT: { base: 'QQQ', quote: 'USDT', type: 'EQUITY', start: 700, tick: 0.01, step: 0.01, n: 9000, move: 6, size: 400, first: 0 },
  SPYUSDT: { base: 'SPY', quote: 'USDT', type: 'EQUITY', start: 690, tick: 0.01, step: 0.01, n: 5000, move: 5, size: 300, first: 2 },
  XAUUSDT: { base: 'XAU', quote: 'USDT', type: 'COMMODITY', start: 4350, tick: 0.01, step: 0.001, n: 20000, move: 25, size: 900, first: 0 },
  EURUSDUSDC: { base: 'EURUSD', quote: 'USDC', type: 'FX', start: 1.17512, tick: 0.00001, step: 0.01, n: 2500, move: 2, size: 90000, first: 3 },
  GBPUSDUSDC: { base: 'GBPUSD', quote: 'USDC', type: 'FX', start: 1.3421, tick: 0.00001, step: 0.01, n: 1200, move: 3, size: 60000, first: 5 },
  USDJPYUSDC: { base: 'USDJPY', quote: 'USDC', type: 'FX', start: 156.234, tick: 0.001, step: 0.001, n: 1500, move: 3, size: 40000, first: 4 },
};
export const INFO = Object.entries(THIN).map(([symbol, s]) => ({ symbol, baseAsset: s.base, quoteAsset: s.quote, marginAsset: s.quote, contractType: 'TRADIFI_PERPETUAL', underlyingType: s.type, underlyingSubType: ['TradFi'], status: 'TRADING', filters: [{ filterType: 'PRICE_FILTER', tickSize: String(s.tick === 1e-5 ? '0.00001' : s.tick) }, { filterType: 'LOT_SIZE', stepSize: String(s.step) }] }));
// Contracts the app must leave out: crypto paid in USDC, a dated future, one that has ended.
export const OTHERS = [['BTCUSDC', 'BTC', 'USDC', 'PERPETUAL', 'COIN', 'TRADING'], ['BTCUSDT_270326', 'BTC', 'USDT', 'CURRENT_QUARTER', 'COIN', 'TRADING'], ['OLDUSDT', 'OLD', 'USDT', 'PERPETUAL', 'COIN', 'SETTLING'], ['TSLAUSDT', 'TSLA', 'USDT', 'TRADIFI_PERPETUAL', 'EQUITY', 'TRADING']].map(([symbol, baseAsset, quoteAsset, contractType, underlyingType, status]) => ({ symbol, baseAsset, quoteAsset, contractType, underlyingType, status, filters: [{ filterType: 'PRICE_FILTER', tickSize: '0.01' }, { filterType: 'LOT_SIZE', stepSize: '0.01' }] }));
const dec = x => Math.round(-Math.log10(x));
export class Thin {
  // every: pause between live trades in milliseconds, on average.
  constructor(symbol, { day0, days, seed = 11, every = 700, ids }) {
    Object.assign(this, { symbol, day0, every, ids, ...THIN[symbol] }); this.rnd = (r => () => (r = r * 48271 % 2147483647) / 2147483647)(seed + this.n); this.p = Math.round(this.start / this.tick); this.past = []; this.quiet = 0; this.dead = false; this.fine = false;
    for (let d = 0; d < days; d++) this.past.push(this.makeDay(day0 + d * DAY, d * this.n + 100)); this.live = []; const now = Date.now(); this.id = days * this.n + 5000; this.firstLive = this.id; for (let t = now - 6 * HOUR; t < now - 1000; t += this.rnd() * 40000) this.live.push(this.trade(t)); this.next = now + 300; this.bookId = this.pu = ids.n; this.levels = this.makeBook(); this.v = 0;
  }
  // Nearly all trades fall into the hours of New York, and nothing happens before the hour `first`.
  makeDay(day, id0) { const w = new Date(day).getUTCDay(), n = w % 6 ? this.n : Math.ceil(this.n / 20), T = Array.from({ length: n }, () => { const h = this.rnd() < 0.7 ? 14 + this.rnd() * 7 : this.first + this.rnd() * (24 - this.first); return Math.floor(day + Math.min(23.999, h) * HOUR); }).sort((a, b) => a - b); this.id = id0; return { day, id0, rows: T.map(t => this.trade(t, true)) }; }
  trade(t, past) { const m = this.rnd() < 0.5; if (this.rnd() < 0.5) this.p += (m ? -1 : 1) * Math.ceil(this.rnd() * this.move); const big = this.rnd() < 0.01, q = Math.ceil((big ? 30 : 1) * this.size * this.rnd() * this.rnd()) + 1, f = this.fine && !past ? Math.floor(this.rnd() * 10) : 0, id = this.id++; return { a: id, p: ((this.p + f / 10) * this.tick).toFixed(dec(this.tick) + (this.fine ? 1 : 0)), q: (q * this.step).toFixed(dec(this.step)), f: id, l: id, T: Math.floor(t), m }; }
  makeBook() { const D = dec(this.tick) + (this.fine ? 1 : 0), u = this.fine ? this.tick / 10 : this.tick, side = d => Array.from({ length: 60 }, (_, i) => [(this.p * this.tick + d * u * (i + 1)).toFixed(D), ((1 + Math.floor(this.rnd() * this.size)) * this.step).toFixed(dec(this.step))]); return { bids: side(-1), asks: side(1) }; }
  // Called about every 100 ms. Returns what the two lines say.
  beat(now) {
    if (now < this.quiet) return null; const out = { trades: [], book: null }; while (now >= this.next) { const x = this.trade(this.next); this.live.push(x); out.trades.push(x); this.next += this.every * 2 * this.rnd() + 20; } if (this.next < now - 5000) this.next = now;
    if (++this.v % 3 === 0) { const old = this.levels, l = this.levels = this.makeBook(), diff = k => { const m = new Map(l[k]); return [...old[k].filter(x => !m.has(x[0])).map(x => [x[0], '0']), ...l[k]]; }; this.ids.n += 40; const U = this.ids.n - 3, u = this.ids.n; out.book = { e: 'depthUpdate', s: this.symbol, T: now, U, u, pu: this.pu, b: diff('bids'), a: diff('asks') }; this.pu = u; } if (this.dead) return null; return out;
  }
  // The number of the picture runs over all markets, so on a quiet one it lies behind its last change.
  depth(limit) { this.ids.n += 7; return { lastUpdateId: this.ids.n, bids: this.levels.bids.slice(0, limit), asks: this.levels.asks.slice(0, limit) }; }
  trades({ fromId, startTime, endTime, limit }) { const all = this.live, now = Date.now(); if (fromId != null) return all.filter(x => x.a >= fromId).slice(0, limit); if (startTime != null) { if (endTime != null && endTime - startTime >= HOUR) return null; return all.filter(x => x.T >= startTime && x.T <= (endTime ?? now)).slice(0, limit); } return all.slice(-limit); }
  csv(day) { const d = this.past.find(x => x.day === day); return d && 'agg_trade_id,price,quantity,first_trade_id,last_trade_id,transact_time,is_buyer_maker\n' + d.rows.map(x => `${x.a},${x.p},${x.q},${x.f},${x.l},${x.T},${x.m}`).join('\n') + '\n'; }
}
