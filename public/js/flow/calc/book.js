// The order book, and the rules that keep it correct. Prices in ticks, sizes in lots.
export class Book {
  constructor(bids = [], asks = []) { this.load(bids, asks); }
  load(bids, asks) { this.bids = new Map(bids); this.asks = new Map(asks); this.bb = this.ba = null; }
  // The new size replaces the old one, size 0 deletes the price.
  update(side, price, size) {
    const bid = side === 'bid' || side > 0, rows = bid ? this.bids : this.asks; if (size === 0) rows.delete(price); else rows.set(price, size);
    if (bid) { if (this.bb !== null) { if (size > 0) { if (price > this.bb) this.bb = price; } else if (price === this.bb) this.bb = null; } }
    else if (this.ba !== null) { if (size > 0) { if (price < this.ba) this.ba = price; } else if (price === this.ba) this.ba = null; }
  }
  best() {
    if (this.bb === null) { let m = -Infinity; for (const p of this.bids.keys()) if (p > m) m = p; this.bb = m; }
    if (this.ba === null) { let m = Infinity; for (const p of this.asks.keys()) if (p < m) m = p; this.ba = m; } return [this.bb, this.ba];
  }
}

// Follows the official steps: collect changes, load a snapshot, drop what is older, then demand an unbroken chain.
export class BookSync {
  constructor(need) { this.book = new Book(); this.need = need; this.reset(); } // need(): a new snapshot is wanted
  reset() { this.state = 'wait'; this.buf = []; this.last = null; this.first = true; }
  lost(why) { this.why = why; this.reset(); this.need(why); }
  snapshot(s) {
    this.book.load(s.bids, s.asks); this.last = s.id; this.first = true; this.state = 'live'; const b = this.buf; this.buf = [];
    for (let i = 0; i < b.length; i++) if (!this.apply(b[i])) { if (this.state === 'wait') this.buf = b.slice(i); return false; } return true;
  }
  // e: { U, u, pu, t, bids: [[price, size]], asks }. Returns true if it was used.
  event(e) { if (this.state !== 'live') { this.buf.push(e); if (this.buf.length > 5000) this.buf.shift(); return false; } return this.apply(e, true); }
  apply(e, keep) {
    if (this.first) { if (e.u < this.last) return true; if (e.U > this.last) { this.lost('The snapshot is older than the changes'); if (keep) this.buf.push(e); return false; } this.first = false; }
    else if (e.pu !== this.last) { this.lost('A change is missing'); if (keep) this.buf.push(e); return false; }
    this.last = e.u; for (const [p, s] of e.bids) this.book.update('bid', p, s); for (const [p, s] of e.asks) this.book.update('ask', p, s); return true;
  }
}
