// The short form of a stored day: volume per price for every half hour, minute candles, sizes of big trades. About 1 MB instead of 30.
import { TMASK, SELL, DAY } from './format.js';
import { Profile } from './profile.js';
import { Tape } from './tape.js';
import { BigTrades } from './lines.js';
export const HALF = 1800000, QS = [0.5, 0.9, 0.95, 0.98, 0.99, 0.995, 0.998, 0.999, 0.9995, 0.9999], VERSION = 1;
export function digest(f) {
  const R = f.rows, prof = Array.from({ length: 48 }, () => null), m = new Float64Array(1440 * 6); let n = 0;
  for (let i = 0, k = 0; i < f.n; i++, k += 4) { const x = R[k + 1], t = x & TMASK, sell = x >= SELL, p = R[k + 2], q = R[k + 3]; (prof[Math.floor(t / HALF)] ??= new Profile()).add(p, q, sell ? -1 : 1); const c = Math.floor(t / 60000) * 6; if (!m[c]) { m[c] = m[c + 1] = m[c + 2] = p; } if (p > m[c + 1]) m[c + 1] = p; if (p < m[c + 2]) m[c + 2] = p; m[c + 3] = p; m[c + (sell ? 5 : 4)] += q; }
  const lists = prof.map(p => { const a = []; if (p) for (let i = 0; i < p.buy.length; i++) if (p.buy[i] || p.sell[i]) a.push(p.lo + i, p.buy[i], p.sell[i]); n += a.length; return a; }), tape = new Tape(); tape.add(f, 0, f.n); const big = new BigTrades({ keep: Infinity }); big.sizes = []; big.update(tape).settle(Infinity); const s = Float64Array.from(big.sizes).sort(), q = QS.map(v => s[Math.min(s.length - 1, Math.floor(v * s.length))] ?? 0);
  const head = new Float64Array(8 + 48 + QS.length); head.set([VERSION, f.day, f.tick, f.step, f.n, s.length, 0, 0]); lists.forEach((a, i) => { head[8 + i] = a.length; }); head.set(q, 56); const out = new Float64Array(head.length + m.length + n); out.set(head); out.set(m, head.length); let o = head.length + m.length; for (const a of lists) { out.set(a, o); o += a.length; } return out;
}
export function readDigest(buffer) { const a = new Float64Array(buffer), H = 8 + 48 + QS.length; if (a[0] !== VERSION) throw new Error('Old digest'); const parts = []; let o = H + 8640; for (let i = 0; i < 48; i++) { parts.push(a.subarray(o, o + a[8 + i])); o += a[8 + i]; } return { day: a[1], tick: a[2], step: a[3], n: a[4], merged: a[5], q: a.subarray(56, H), min: a.subarray(H, H + 8640), parts }; }
// Adds the half hours that lie completely in from..to.
export function addDigest(prof, d, from, to) { for (let i = 0; i < 48; i++) { const t = d.day + i * HALF; if (t < from || t + HALF > to) continue; const a = d.parts[i]; for (let k = 0; k < a.length; k += 3) { prof.room(a[k]); prof.buy[a[k] - prof.lo] += a[k + 1]; prof.sell[a[k] - prof.lo] += a[k + 2]; prof.n++; } } return prof; }
// High, low, close and volume from the minute candles.
export function digestRange(d, from, to) { const r = { o: 0, h: -Infinity, l: Infinity, c: 0, buy: 0, sell: 0 }; for (let i = Math.max(0, Math.ceil((from - d.day) / 60000)); i < Math.min(1440, (to - d.day) / 60000); i++) { const k = i * 6, m = d.min; if (!m[k]) continue; r.o ||= m[k]; r.h = Math.max(r.h, m[k + 1]); r.l = Math.min(r.l, m[k + 2]); r.c = m[k + 3]; r.buy += m[k + 4]; r.sell += m[k + 5]; } return r; }
// Sums for a VWAP over from..to, both at half hours, with p0 as the zero point. null when a day in between is not stored.
export function weekSums(digs, from, to, p0) {
  let w = 0, a = 0, q = 0; for (let day = Math.floor(from / DAY) * DAY; day < to; day += DAY) { const d = digs.get(day); if (!d) return null; for (let i = 0; i < 48; i++) { const t = day + i * HALF; if (t < from || t + HALF > to) continue; const r = d.parts[i]; for (let k = 0; k < r.length; k += 3) { const v = r[k + 1] + r[k + 2], e = r[k] - p0; w += v; a += e * v; q += e * e * v; } } } return { w, a, q };
}
export const DAYLEN = DAY;
