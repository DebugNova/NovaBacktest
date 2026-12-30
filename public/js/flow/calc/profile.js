// Volume profile: how much traded at each price.
import { SELL } from './format.js';
export const NICE = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 5000, 10000];
// Row height that fits the market: about one ten-thousandth of the price.
export const autoGroup = price => NICE.reduce((a, b) => Math.abs(b - price * 1e-4) < Math.abs(a - price * 1e-4) ? b : a);
export class Profile {
  constructor() { this.lo = 0; this.buy = new Float64Array(0); this.sell = new Float64Array(0); this.n = 0; }
  room(p) { // make place for price p, with some spare on that side
    const len = this.buy.length; if (!len) { this.lo = p - 128; this.buy = new Float64Array(256); this.sell = new Float64Array(256); return; }
    if (p >= this.lo && p < this.lo + len) return; const add = Math.max(256, len >> 1), lo = p < this.lo ? Math.min(p, this.lo - add) : this.lo, hi = p >= this.lo + len ? Math.max(p + 1, this.lo + len + add) : this.lo + len;
    for (const k of ['buy', 'sell']) { const a = new Float64Array(hi - lo); a.set(this[k], this.lo - lo); this[k] = a; } this.lo = lo;
  }
  add(price, size, side) { if (price < this.lo || price >= this.lo + this.buy.length) this.room(price); (side > 0 ? this.buy : this.sell)[price - this.lo] += size; this.n++; }
  tape(tape, a, b) {
    for (const [f, i, j] of tape.segs(a, b)) { const R = f.rows; let lo = this.lo, B = this.buy, S = this.sell; for (let k = i * 4, e = j * 4; k < e; k += 4) { let r = R[k + 2] - lo; if (r < 0 || r >= B.length) { this.room(R[k + 2]); lo = this.lo; B = this.buy; S = this.sell; r = R[k + 2] - lo; } if (R[k + 1] >= SELL) S[r] += R[k + 3]; else B[r] += R[k + 3]; } this.n += j - i; } return this;
  }
  join(o) { for (let i = 0; i < o.buy.length; i++) if (o.buy[i] || o.sell[i]) { const p = o.lo + i; this.room(p); this.buy[p - this.lo] += o.buy[i]; this.sell[p - this.lo] += o.sell[i]; } this.n += o.n; return this; }
  // Traded prices only, joined to groups: p = lowest price of the row, v = volume, d = delta.
  rows(g = 1) {
    const p = [], v = [], d = []; let last = null; for (let i = 0; i < this.buy.length; i++) { const b = this.buy[i], s = this.sell[i]; if (!b && !s) continue; const q = Math.floor((this.lo + i) / g) * g; if (q !== last) { p.push(q); v.push(0); d.push(0); last = q; } v[v.length - 1] += b + s; d[d.length - 1] += b - s; } return { p, v, d, g };
  }
}
export const profileOf = (tape, a, b) => new Profile().tape(tape, a, b);
// Starts at the price with the most volume and always adds the larger neighbour.
export function valueArea({ p, v }, share = 0.7) {
  if (!p.length) return null; let poc = 0, total = 0; for (let i = 0; i < v.length; i++) { total += v[i]; if (v[i] > v[poc]) poc = i; }
  let lo = poc, hi = poc, inside = v[poc]; while (inside < share * total) { const below = lo > 0 ? v[lo - 1] : -1, above = hi < v.length - 1 ? v[hi + 1] : -1; if (below < 0 && above < 0) break; if (above >= below) inside += v[++hi]; else inside += v[--lo]; }
  return { val: p[lo], poc: p[poc], vah: p[hi], total };
}
// The row inside the value area that is lowest compared with the hills on both sides, or null.
export function lowVolumeNode(rows, share = 0.7, most = 0.35) {
  const va = valueArea(rows, share); if (!va) return null; const g = rows.g || 1, n = (va.vah - va.val) / g + 1; if (n < 3) return null; const v = new Float64Array(n); rows.p.forEach((q, i) => { if (q >= va.val && q <= va.vah) v[(q - va.val) / g] += rows.v[i]; });
  const right = new Float64Array(n); for (let i = n - 2; i >= 0; i--) right[i] = Math.max(right[i + 1], v[i + 1]); let left = v[0], best = Infinity, at = null; for (let i = 1; i < n - 1; i++) { const hill = Math.min(left, right[i]), r = hill ? v[i] / hill : 1; if (r < best) { best = r; at = i; } left = Math.max(left, v[i]); } return best <= most ? va.val + at * g : null;
}
// Price where buyers (+1) or sellers (-1) were most aggressive.
export function deltaPeak({ p, d }, side) { let b = 0; for (let i = 1; i < d.length; i++) if (d[i] * side > d[b] * side) b = i; return p.length ? p[b] : null; }
// The delta peak and the rows around it that hold at least `share` of its delta (F05).
export function deltaZone({ p, d, g = 1 }, side, share = 0.6) { if (!p.length) return null; let i = 0; for (let k = 1; k < d.length; k++) if (d[k] * side > d[i] * side) i = k; const need = d[i] * side * share; let a = i, b = i; while (a > 0 && d[a - 1] * side >= need && p[a] - p[a - 1] === g) a--; while (b < p.length - 1 && d[b + 1] * side >= need && p[b + 1] - p[b] === g) b++; return { lo: p[a], hi: p[b] + g - 1, peak: p[i] }; }
// Volume ledge (mine): within `near` rows volume falls from at least `high` to at most `low` of the largest row. side +1: thin above, -1: thin below.
export function ledges({ p, v }, { high = 0.6, low = 0.2, near = 3 } = {}) {
  const top = Math.max(0, ...v), out = []; for (let i = 0; i < p.length; i++) { if (v[i] < high * top) continue; for (const s of [1, -1]) { let thin = 0; for (let k = 1; k <= near; k++) { const x = v[i + s * k]; if (x === undefined || x >= high * top) { thin = 0; break; } if (x <= low * top) { thin = k; break; } } if (thin) out.push({ price: p[i], side: s }); } } return out;
}
// P: most volume in the upper part, b: in the lower part, D: in the middle.
export function shape(rows, share = 0.7) { const va = valueArea(rows, share); if (!va) return null; const lo = rows.p[0], hi = rows.p.at(-1); if (hi === lo) return 'D'; const w = (va.poc - lo) / (hi - lo); return w >= 0.6 ? 'P' : w <= 0.4 ? 'b' : 'D'; }
// prev and cur: { val, poc, vah } of two sessions, last: close of the current one.
export function compareDays(prev, cur, last, same = 0.7) {
  const over = Math.max(0, Math.min(prev.vah, cur.vah) - Math.max(prev.val, cur.val)) / Math.max(1, Math.min(prev.vah - prev.val, cur.vah - cur.val)); if (over >= same) return 'same';
  if (cur.poc > prev.poc && cur.vah > prev.vah && last >= cur.val) return 'long'; if (cur.poc < prev.poc && cur.val < prev.val && last <= cur.vah) return 'short'; return 'undecided';
}
// Traded beyond the old value by at least `ticks`, then a finished candle closed inside again: -1 at the top, +1 at the bottom, 0 none.
export function failedAuction(bars, from, to, prev, ticks = 4) { let up = false, down = false; for (let b = from; b < to; b++) { if (bars.h[b] >= prev.vah + ticks) up = true; if (bars.l[b] <= prev.val - ticks) down = true; if (up && bars.c[b] < prev.vah) return { side: -1, bar: b }; if (down && bars.c[b] > prev.val) return { side: 1, bar: b }; } return null; }
