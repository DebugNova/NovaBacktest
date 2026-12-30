// Reading the order book: pressure, walls, reloads, possible spoofs, iceberg guesses. All thresholds are start values to test.
export function pressure(book, ticks) { const [b, a] = book.best(); let below = 0, above = 0; for (const [p, s] of book.bids) if (p > b - ticks) below += s; for (const [p, s] of book.asks) if (p < a + ticks) above += s; return [below, above]; }
const median = a => { if (!a.length) return 0; const s = a.sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
export function walls(book, factor = 5) { const out = []; for (const [name, rows] of [['bid', book.bids], ['ask', book.asks]]) { const m = median([...rows.values()]); for (const [p, s] of rows) if (s >= factor * m) out.push([name, p, s]); } return out; }
// What a market order would get. Nothing is changed. `limit` stops at a worst price.
export function sweep(book, side, size, limit = null) {
  const rows = side > 0 ? book.asks : book.bids, fills = []; let p = side > 0 ? book.best()[1] : book.best()[0], left = size; if (!isFinite(p)) return { fills, left }; const ps = [];
  if (rows.get(p) >= size) ps.push(p); else ps.push(...[...rows.keys()].sort((a, b) => (a - b) * side)); for (p of ps) { if (left <= 0 || limit !== null && (p - limit) * side > 0) break; const q = Math.min(left, rows.get(p)); fills.push([p, q]); left -= q; } return { fills, left };
}
export const WATCH = { group: 10, window: 40, wall: 5, hold: 30, within: 5, stay: 3, reach: 12, near: 5, eaten: 0.5, ice: 3, iceQuiet: 10, big: 0 };
// Follows the book over time. book() after every change, trade() for every trade, look() about four times a second. New marks are in `marks`.
export class BookWatch {
  constructor(set = {}) { this.set = { ...WATCH, ...set }; this.reset(); }
  reset() { this.wall = new Map(); this.marks = []; this.hits = new Map(); this.push = { 1: -1e15, '-1': -1e15 }; this.gone = []; this.ice = new Map(); this.med = 0; this.at = 0; this.bins = null; }
  mark(kind, side, price, t, size, x) { const m = { kind, side, price, t, size, ...x }; this.marks.push(m); if (this.marks.length > 5000) this.marks.splice(0, 1000); return m; }
  trade(t, price, size, side, book) {
    const g = this.set.group, k = Math.floor(price / g); let h = this.hits.get(k); if (!h) this.hits.set(k, h = []); h.push(t, side, size); if (size >= this.set.big && this.set.big > 0) this.push[side] = t;
    let c = this.ice.get(price); if (!c || t - c.t > this.set.iceQuiet * 1000 || c.side !== side) this.ice.set(price, c = { side, sum: 0, seen: 0, t0: t, told: false }); c.t = t; c.sum += size; const seen = (side > 0 ? book.asks : book.bids).get(price) || 0; if (seen > c.seen) c.seen = seen;
  }
  // Traded against waiting orders of `side` in this row since `from`.
  taken(k, side, from) { const h = this.hits.get(k); let s = 0; if (h) for (let i = h.length - 3; i >= 0 && h[i] >= from; i -= 3) if (h[i + 1] === -side) s += h[i + 2]; return s; }
  group(book) {
    const g = this.set.group, W = this.set.window, [bb, ba] = book.best(), b = new Map(), a = new Map(), lo = Math.floor(bb / g) - W, hi = Math.floor(ba / g) + W; for (const [p, s] of book.bids) { const k = Math.floor(p / g); if (k >= lo) b.set(k, (b.get(k) || 0) + s); } for (const [p, s] of book.asks) { const k = Math.floor(p / g); if (k <= hi) a.set(k, (a.get(k) || 0) + s); } return { b, a, bb, ba };
  }
  look(t, book) {
    const S = this.set, G = this.bins = this.group(book); if (!isFinite(G.bb) || !isFinite(G.ba) || !G.b.size || !G.a.size) return []; const before = this.marks.at(-1), med = this.med = median([...G.b.values(), ...G.a.values()]), mid = (G.bb + G.ba) / 2 / S.group, need = S.wall * med;
    for (const [side, rows] of [[1, G.b], [-1, G.a]]) for (const [k, s] of rows) {
      if (s < need) continue; const id = side + ':' + k; let w = this.wall.get(id); if (!w) { this.wall.set(id, w = { side, k, since: t, max: s, size: s, told: false, fresh: t - this.push[side] <= S.within * 1000 }); w.flip = this.gone.find(x => x.k === k && x.side === -side && t - x.t <= S.within * 1000); }
      w.size = s; w.seen = t; if (s > w.max) w.max = s; const age = t - w.since, price = k * S.group;
      if (w.flip && !w.flipped && age >= S.stay * 1000) { w.flipped = true; w.reload = true; this.mark('flip', side, price, t, s, { since: w.since }); } else if (w.fresh && !w.reload && age >= S.stay * 1000 && age <= (S.within + S.stay) * 1000 && Math.abs(k - mid) <= S.reach) { w.reload = true; this.mark('reload', side, price, t, s, { since: w.since }); }
      if (!w.told && age >= S.hold * 1000) { w.told = true; this.mark('wall', side, price, t, s, { since: w.since }); }
    }
    for (const [id, w] of this.wall) { const rows = w.side > 0 ? G.b : G.a, s = rows.get(w.k) || 0; if (s >= need * 0.5 && w.seen >= t - 1000) continue; if (s >= need * 0.5) { w.seen = t; continue; } this.wall.delete(id); const dist = Math.abs(w.k - mid), price = w.k * S.group; if (dist > S.window - 1) continue;
      const got = this.taken(w.k, w.side, Math.max(w.since, t - S.within * 1000)); if (got >= S.eaten * (w.size - s)) { if (w.told || w.reload) this.mark('eaten', w.side, price, t, w.size, { since: w.since }); this.gone.push({ k: w.k, side: w.side, t }); } else if (dist <= S.near && (w.reload || w.told)) this.mark('spoof', w.side, price, t, w.size, { since: w.since }); }
    for (const [p, c] of this.ice) { if (t - c.t > S.iceQuiet * 1000) { this.ice.delete(p); continue; } const holds = c.side > 0 ? G.ba <= p : G.bb >= p; if (!holds) { this.ice.delete(p); continue; } if (!c.told && c.sum >= S.ice * Math.max(1, c.seen) && c.sum >= need && t - c.t0 >= 1000) { c.told = true; this.mark('iceberg', -c.side, p, t, c.sum, { since: c.t0, seen: c.seen }); } }
    this.gone = this.gone.filter(x => t - x.t <= S.within * 1000); if (t - this.at > 20000) { this.at = t; for (const [k, h] of this.hits) if (h.at(-3) < t - 20000) this.hits.delete(k); else if (h.length > 900) h.splice(0, h.length - 600); }
    if (!before) return this.marks.slice(); const i = this.marks.lastIndexOf(before); return this.marks.slice(i + 1);
  }
}
