// All trades seen so far, over several day files, with one running number. Tools read on from where they stopped, so nothing is calculated twice.
import { TMASK, SELL } from './format.js';
export class Tape {
  constructor() { this.parts = []; this.n = 0; }
  add(f, a, b) { let p = this.parts.at(-1); if (!p || p.f !== f) { p = { f, off: this.n, a, b }; this.parts.push(p); } p.b = b; this.n = p.off + b - p.a; }
  // Pieces of a..b as [file, first row, end row, number of the first].
  segs(a, b = this.n) { const out = []; b = Math.min(b, this.n); for (const p of this.parts) { const s = Math.max(a, p.off), e = Math.min(b, p.off + p.b - p.a); if (s < e) out.push([p.f, p.a + s - p.off, p.a + e - p.off, s]); } return out; }
  part(i) { for (let k = this.parts.length - 1; k >= 0; k--) if (i >= this.parts[k].off) return this.parts[k]; }
  time(i) { const p = this.part(i); return p.f.day + (p.f.rows[(p.a + i - p.off) * 4 + 1] & TMASK); }
  price(i) { const p = this.part(i); return p.f.rows[(p.a + i - p.off) * 4 + 2]; }
  at(i) { const p = this.part(i), k = (p.a + i - p.off) * 4, x = p.f.rows[k + 1]; return { t: p.f.day + (x & TMASK), price: p.f.rows[k + 2], size: p.f.rows[k + 3], side: x >= SELL ? -1 : 1 }; }
  // Number of the first trade at or after t.
  find(t) { let lo = 0, hi = this.n; while (lo < hi) { const m = (lo + hi) >> 1; if (this.time(m) < t) lo = m + 1; else hi = m; } return lo; }
  // For tests: a tape from plain trades { t, price, size, side }.
  static of(trades) { const t = new Tape(), day = trades.length ? Math.floor(trades[0].t / 864e5) * 864e5 : 0, rows = new Uint32Array(trades.length * 4); trades.forEach((x, i) => { rows[i * 4] = i; rows[i * 4 + 1] = (x.side < 0 ? SELL : 0) + x.t - day; rows[i * 4 + 2] = x.price; rows[i * 4 + 3] = x.size; }); if (trades.length) t.add({ day, base: 0, rows, n: trades.length }, 0, trades.length); return t; }
}
