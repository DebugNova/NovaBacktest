// Invented days for the tests of the setups. Prices are ticks around 100,000, so one row of the profiles is 10 ticks. Mirrored days test the other direction.
import { SELL, DAY } from '../../public/js/flow/calc/format.js';
import { digest, readDigest } from '../../public/js/flow/calc/digest.js';
import { Assistant } from '../../public/js/flow/calc/assist.js';
export const M = 60000, H = 36e5, D = Date.parse('2026-07-15T00:00:00Z'), OPEN = D + 13.5 * H; // Wednesday, 9:30 New York in summer
export const at = (h, m = 0, s = 0) => D + h * H + m * M + s * 1000 + 4 * H; // New York clock of the day
const MID = 100000;
// Minutes from waypoints [New York time, price]. vol: size of the ordinary trades, or a function of the price.
// fine: many small steps without wicks, all by the stronger side, for range candles.
export function walk(points, { vol = 40, sell = 0.5, fine = false } = {}) {
  if (fine) { const out = []; for (let k = 0; k + 1 < points.length; k++) { const [t0, a] = points[k], [t1, b] = points[k + 1]; for (let t = t0; t < t1; t += 1000) out.push([t + 300, Math.round(a + (b - a) * (t - t0) / (t1 - t0)), vol, sell < 0.5 ? 1 : -1]); } return out; }
  const out = []; for (let k = 0; k + 1 < points.length; k++) { const [t0, a] = points[k], [t1, b] = points[k + 1], n = Math.round((t1 - t0) / M); for (let i = 0; i < n; i++) { const o = a + (b - a) * i / n, c = a + (b - a) * (i + 1) / n, up = c >= o, hi = Math.max(o, c) + 6, lo = Math.min(o, c) - 6, path = up ? [o, lo, hi, c] : [o, hi, lo, c]; path.forEach((p, j) => { const v = typeof vol === 'function' ? vol(p, t0 + i * M) : vol, s = typeof sell === 'function' ? sell(t0 + i * M) : sell, b1 = Math.max(1, Math.round(v * (1 - s))), s1 = Math.max(1, Math.round(v * s)); out.push([t0 + i * M + j * 14000 + 500, Math.round(p), b1, 1], [t0 + i * M + j * 14000 + 700, Math.round(p), s1, -1]); }); } } return out;
}
export const big = (t, p, side, size = 900) => [t, p, size, side];
export function file(day, list, flip, base = 0) { const L = [...list].filter(x => x[0] >= day && x[0] < day + DAY).sort((a, b) => a[0] - b[0]), rows = new Uint32Array(L.length * 4); L.forEach(([t, p, s, side], i) => { if (flip) { p = 2 * MID - p; side = -side; } rows[i * 4] = i; rows[i * 4 + 1] = (side < 0 ? SELL : 0) + t - day; rows[i * 4 + 2] = p; rows[i * 4 + 3] = s; }); return { day, base, tick: 1, step: 1, rows, n: L.length }; }
// Quiet days before: cash sessions between lo and hi, most volume in the middle. A few larger trades set the filter for big trades near 300.
export function past(sessions, flip) {
  const digs = new Map(); sessions.forEach(([lo, hi], i) => { const day = D - (sessions.length - i) * DAY, o = day + 13.5 * H, mid = (lo + hi) / 2, w = (hi - lo) / 2, pts = [[day, mid]]; for (let k = 0; k <= 26; k++) pts.push([o + k * 15 * M, Math.round(mid + w * Math.sin(k * 1.9) * (k % 13 === 6 ? 1 : 0.75))]); pts.push([day + DAY - M, mid]); const L = walk(pts); for (let k = 0; k < 60; k++) L.push([o + k * 6 * M + 13000, Math.round(mid), 300, k % 2 ? 1 : -1]); L.push([o + 95 * M, hi, 5, 1], [o + 200 * M, lo, 5, -1]); const f = file(day, L, flip); digs.set(day, readDigest(digest(f).buffer)); }); return digs;
}
export const MK = { symbol: 'TESTUSDT', tick: 1, step: 1 };
// Runs the assistant over one invented day and returns it with everything it said. chunk: how far the clock jumps at once.
export function play(list, { sessions = [[99500, 100500], [99500, 100500], [99500, 100500]], flip = false, bias = 'undecided', only, set = {}, until = at(16, 5), chunk = 1000 * M, book } = {}) {
  const f = file(D, list, flip), side = flip ? { long: 'short', short: 'long' } : {}, A = new Assistant({ market: MK, digs: past(sessions, flip), only, set: { on: Object.fromEntries(['F01', 'F02', 'F03', 'F04', 'F05', 'F06', 'F07', 'F08', 'F09'].map(c => [c, !only || only.includes(c)])), ...set }, bias: { '2026-07-15': side[bias] || bias } }); const T = until; let i = 0; for (const e of book || []) A.book(flip ? mirror(e) : e);
  for (let t = at(0, 0) + chunk; ; t += chunk) { t = Math.min(t, T); let j = i; while (j < f.n && f.day + (f.rows[j * 4 + 1] & 0x7fffffff) <= t) j++; if (j > i) A.trades(f, i, j); i = j; A.time(t); if (t >= T) break; } const E = A.take(); return { A, E, sig: E.filter(e => e.kind === 'signal').map(e => e.sig), of: k => E.filter(e => e.kind === k), after: E.filter(e => e.kind === 'after').map(e => e.after) };
}
const mirror = e => e.bids ? { ...e, bids: e.asks.map(([p, s]) => [2 * MID - p, s]), asks: e.bids.map(([p, s]) => [2 * MID - p, s]) } : e;
