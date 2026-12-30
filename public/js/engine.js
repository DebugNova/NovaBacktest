// Simulated broker. Works on 1-minute BID candles; ask = bid + spread. No DOM, so it can be tested in Node.
// Rules, chosen to never flatter results:
//  - stop loss and take profit inside the same minute: the stop loss counts
//  - a gap through a stop fills at the open, not at the stop price
//  - a take profit in the same minute as a limit entry counts only if the minute also closes beyond it
export const clone = o => JSON.parse(JSON.stringify(o));
const r2 = x => Math.round(x * 100) / 100;

export class Engine {
  constructor(cfg, state) {
    this.cfg = { spread: 0, commission: 0, leverage: 100, contract: 100000, digits: 5, ...cfg };
    this.balance = cfg.balance; this.positions = []; this.orders = []; this.closed = []; this.seq = 1; this.snaps = [];
    this.bid = 0; this.time = 0; this.events = [];
    if (state) Object.assign(this, clone(state));
  }
  // Dollars that a move of 1.0 is worth for one lot. cfg.rate turns the currency of the prices into dollars.
  worth(price) { return this.cfg.contract * (this.cfg.rate ? this.cfg.rate(this.time, price) : 1); }
  get ask() { return this.px(this.bid + this.cfg.spread); }
  px(p) { return +(+p).toFixed(this.cfg.digits); }
  toJSON() { const { balance, positions, orders, closed, seq } = this; return { balance, positions, orders, closed, seq }; }

  snap() {
    const s = { t: this.time, b: this.balance, p: clone(this.positions), o: clone(this.orders), n: this.closed.length };
    this.snaps.push(s);
  }
  init(time, bid) { this.time = time; this.bid = bid; if (!this.snaps.length) this.snap(); }

  pnlAt(pos, price, lots = pos.lots) { return (price - pos.entry) * (pos.side === 'buy' ? 1 : -1) * lots * this.worth(price); }
  exitPrice(pos) { return pos.side === 'buy' ? this.bid : this.ask; }
  floating(pos) { return this.pnlAt(pos, this.exitPrice(pos)); }
  get openPnl() { return this.positions.reduce((s, p) => s + this.floating(p), 0); }
  get equity() { return this.balance + this.openPnl; }
  margin(lots, price) { return lots * this.worth(price) * price / this.cfg.leverage; }
  get usedMargin() { return this.positions.reduce((s, p) => s + this.margin(p.lots, p.entry), 0); }

  // Lots that lose riskUsd if price travels from entry to sl, commission included. Rounded down to 0.01.
  lotsForRisk(riskUsd, entry, sl) {
    const perLot = Math.abs(entry - sl) * this.worth(sl) + this.cfg.commission;
    return perLot > 0 ? Math.floor(riskUsd / perLot * 100 + 1e-6) / 100 : 0;
  }
  checkLevels(side, entry, sl, tp) {
    const d = side === 'buy' ? 1 : -1;
    if (sl != null && (entry - sl) * d <= 0) return `Stop loss must be ${side === 'buy' ? 'below' : 'above'} the entry`;
    if (tp != null && (tp - entry) * d <= 0) return `Take profit must be ${side === 'buy' ? 'above' : 'below'} the entry`;
    return null;
  }
  place({ side, type, price, lots, sl = null, tp = null, tag = '' }) {
    lots = Math.round(lots * 100) / 100;
    if (!(lots >= 0.01)) return { error: 'Minimum size is 0.01 lots' };
    const mkt = side === 'buy' ? this.ask : this.bid;
    const entry = this.px(type === 'market' ? mkt : price);
    if (!(entry > 0)) return { error: 'Enter a valid price' };
    sl = sl == null ? null : this.px(sl); tp = tp == null ? null : this.px(tp);
    const bad = this.checkLevels(side, entry, sl, tp);
    if (bad) return { error: bad };
    if (type === 'limit' && (side === 'buy' ? entry >= mkt : entry <= mkt)) return { error: `A ${side} limit must be ${side === 'buy' ? 'below' : 'above'} the current price` };
    if (type === 'stop' && (side === 'buy' ? entry <= mkt : entry >= mkt)) return { error: `A ${side} stop must be ${side === 'buy' ? 'above' : 'below'} the current price` };
    if (type === 'market') {
      const live = side === 'buy' ? this.bid : this.ask; // price the exits trade at
      if (sl != null && (live - sl) * (side === 'buy' ? 1 : -1) <= 0) return { error: 'Stop loss is inside the spread' };
      if (this.margin(lots, entry) > this.equity - this.usedMargin) return { error: `Not enough margin for ${lots} lots at 1:${this.cfg.leverage}` };
      const p = this.open({ id: this.seq++, side, type, lots, sl, tp, tag }, entry);
      this.snap(); return { position: p };
    }
    const o = { id: this.seq++, side, type, price: entry, lots, sl, tp, tag, created: this.time };
    this.orders.push(o); this.snap(); return { order: o };
  }
  open(o, entry, t = this.time) {
    const p = {
      id: o.id, side: o.side, type: o.type, lots: o.lots, size: o.lots, entry: this.px(entry), openT: t, sl: o.sl, tp: o.tp, sl0: o.sl, tp0: o.tp, tag: o.tag || '',
      hi: entry, lo: entry, realized: 0, fees: r2(o.lots * this.cfg.commission), exits: [],
    };
    p.risk = p.sl0 != null ? r2(Math.abs(p.entry - p.sl0) * p.lots * this.worth(p.sl0) + p.fees) : null;
    this.balance = r2(this.balance - p.fees);
    this.positions.push(p); this.events.push({ kind: 'open', pos: p });
    return p;
  }
  // Closes all or part of a position at a price and files the trade once nothing is left.
  exit(p, price, lots, reason, t = this.time) {
    lots = Math.min(p.lots, Math.round(lots * 100) / 100); price = this.px(price);
    const pnl = r2(this.pnlAt(p, price, lots));
    p.lots = r2(p.lots - lots); p.realized = r2(p.realized + pnl); p.exits.push({ t, price, lots, reason, pnl });
    this.balance = r2(this.balance + pnl);
    if (p.lots < 0.005) {
      this.positions.splice(this.positions.indexOf(p), 1);
      const net = r2(p.realized - p.fees), d = p.side === 'buy' ? 1 : -1, c = this.worth(price);
      const tr = {
        id: p.id, side: p.side, type: p.type, lots: p.size, entry: p.entry, exit: this.px(p.exits.reduce((s, e) => s + e.price * e.lots, 0) / p.size), openT: p.openT, closeT: t, sl: p.sl0, tp: p.tp0, slEnd: p.sl, tpEnd: p.tp,
        pnl: net, fees: p.fees, risk: p.risk, r: p.risk ? +(net / p.risk).toFixed(2) : null, reason: p.exits.length > 1 ? 'Partials, ' + reason : reason, exits: p.exits, tag: p.tag, note: p.note || '', rating: p.rating || 0,
        mfe: r2(Math.max(0, d > 0 ? p.hi - p.entry : p.entry - p.lo) * p.size * c), mae: r2(Math.max(0, d > 0 ? p.entry - p.lo : p.hi - p.entry) * p.size * c), balance: this.balance,
      };
      this.closed.push(tr); this.events.push({ kind: 'close', trade: tr });
    } else this.events.push({ kind: 'partial', pos: p, pnl });
  }
  close(id, lots) { const p = this.positions.find(x => x.id === id); if (!p) return; this.exit(p, this.exitPrice(p), lots ?? p.lots, 'Manual'); this.snap(); }
  closeAll(reason = 'Manual') { for (const p of [...this.positions]) this.exit(p, this.exitPrice(p), p.lots, reason); this.snap(); }
  cancel(id) { this.orders = this.orders.filter(o => o.id !== id); this.snap(); }
  modify(id, ch) {
    const p = this.positions.find(x => x.id === id), o = this.orders.find(x => x.id === id), x = p || o;
    if (!x) return { error: 'Order no longer exists' };
    const n = { sl: x.sl, tp: x.tp, price: x.price, ...ch };
    for (const k of ['sl', 'tp', 'price']) if (n[k] != null) n[k] = this.px(n[k]);
    if (p) {
      const live = this.exitPrice(p), d = p.side === 'buy' ? 1 : -1;
      if ('sl' in ch && n.sl != null && (live - n.sl) * d <= 0) return { error: 'Stop loss is already past the current price' };
      if ('tp' in ch && n.tp != null && (n.tp - live) * d <= 0) return { error: 'Take profit is already past the current price' };
      p.sl = n.sl; p.tp = n.tp;
      if (p.sl0 == null && n.sl != null && (p.entry - n.sl) * d > 0) { p.sl0 = n.sl; p.risk = r2(Math.abs(p.entry - n.sl) * p.size * this.worth(n.sl) + p.fees); }
    } else {
      if (ch.price != null && ch.sl === undefined && ch.tp === undefined) { const s = n.price - o.price; if (n.sl != null) n.sl = this.px(n.sl + s); if (n.tp != null) n.tp = this.px(n.tp + s); }
      const bad = this.checkLevels(o.side, n.price, n.sl, n.tp);
      if (bad) return { error: bad };
      const mkt = o.side === 'buy' ? this.ask : this.bid;
      if (n.price === mkt) return { error: 'Price equals the market' };
      o.type = (n.price < mkt) === (o.side === 'buy') ? 'limit' : 'stop';
      o.price = n.price; o.sl = n.sl; o.tp = n.tp;
    }
    this.snap(); return { ok: true };
  }

  // Advance through one closed 1-minute candle that opened at t.
  bar(t, o, h, l, c) {
    const s = this.cfg.spread, end = t + 60;
    let changed = false;
    this.time = end;
    if (this.positions.length) for (const p of [...this.positions]) {
      const long = p.side === 'buy', a = long ? 0 : s, O = o + a, H = h + a, L = l + a;
      const hitSl = p.sl != null && (long ? L <= p.sl : H >= p.sl), hitTp = p.tp != null && (long ? H >= p.tp : L <= p.tp);
      if (hitSl) {
        const px = long ? Math.min(p.sl, O) : Math.max(p.sl, O);
        if (long) p.lo = Math.min(p.lo, px); else p.hi = Math.max(p.hi, px);
        const be = Math.abs(p.sl - p.entry) < 1.5 * 10 ** -this.cfg.digits, win = (p.sl - p.entry) * (long ? 1 : -1) > 0;
        this.exit(p, px, p.lots, be ? 'Breakeven' : win ? 'Trailing stop' : 'Stop loss', end); changed = true;
      } else if (hitTp) {
        const px = long ? Math.max(p.tp, O) : Math.min(p.tp, O);
        if (long) { p.hi = Math.max(p.hi, px); p.lo = Math.min(p.lo, L); } else { p.lo = Math.min(p.lo, px); p.hi = Math.max(p.hi, H); }
        this.exit(p, px, p.lots, 'Take profit', end); changed = true;
      } else { if (H > p.hi) p.hi = H; if (L < p.lo) p.lo = L; }
    }
    this.bid = c;
    if (this.orders.length) for (const q of [...this.orders]) {
      const buy = q.side === 'buy', a = buy ? s : 0, O = o + a, H = h + a, L = l + a;
      const down = (q.type === 'limit') === buy; // price must fall to reach it
      if (down ? L > q.price : H < q.price) continue;
      const px = down ? Math.min(q.price, O) : Math.max(q.price, O);
      this.orders.splice(this.orders.indexOf(q), 1); changed = true;
      if (this.margin(q.lots, px) > this.equity - this.usedMargin) { this.events.push({ kind: 'reject', order: q }); continue; }
      const p = this.open(q, px, end), x = buy ? 0 : s, xH = h + x, xL = l + x, xC = c + x;
      if (p.sl != null && (buy ? xL <= p.sl : xH >= p.sl)) { if (buy) p.lo = p.sl; else p.hi = p.sl; this.exit(p, p.sl, p.lots, 'Stop loss', end); }
      else if (p.tp != null && (buy ? (down ? xC : xH) >= p.tp : (down ? xL : xC) <= p.tp)) { if (buy) p.hi = p.tp; else p.lo = p.tp; this.exit(p, p.tp, p.lots, 'Take profit', end); }
      else { p.hi = Math.max(p.hi, xC); p.lo = Math.min(p.lo, xC); }
    }
    if (this.positions.length && this.equity <= 0) { for (const p of [...this.positions]) this.exit(p, this.exitPrice(p), p.lots, 'Margin call', end); changed = true; }
    if (changed) this.snap();
    return changed;
  }

  // What would be undone by going back to T.
  lostBy(T) { return { trades: this.closed.filter(x => x.closeT > T).length + this.positions.filter(x => x.openT > T).length, changes: this.snaps.filter(s => s.t > T).length }; }
  // Restore the account exactly as it stood at T. The caller then replays the bars from the returned time to T.
  rewind(T) {
    let k = this.snaps.length - 1;
    while (k > 0 && this.snaps[k].t > T) k--;
    const s = this.snaps[k];
    this.snaps.length = k + 1;
    this.balance = s.b; this.positions = clone(s.p); this.orders = clone(s.o); this.closed.length = Math.min(this.closed.length, s.n);
    this.time = Math.min(s.t, T); this.events = [];
    return this.time;
  }
}
