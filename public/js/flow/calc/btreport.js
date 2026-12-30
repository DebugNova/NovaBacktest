// What a backtest is worth: the numbers, how sure they are, and whether a coin would have done as well. No page needed.
import { stats, groupBy } from './report.js';
const sum = a => a.reduce((x, y) => x + y, 0), mean = a => a.length ? sum(a) / a.length : null, at = (s, q) => s[Math.max(0, Math.min(s.length - 1, Math.round(q * (s.length - 1))))];
// The same numbers on every run, so a report does not change when it is opened again.
export const dice = (seed = 7) => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
// Range that holds the true win rate in 95 of 100 cases (Wilson).
export function winRange(k, n) { if (!n) return null; const z = 1.96, p = k / n, d = 1 + z * z / n, m = (p + z * z / (2 * n)) / d, w = z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / d; return [Math.max(0, m - w), Math.min(1, m + w)]; }
// Whole days are drawn again and again, because trades of one day hang together. The middle 95% is the range.
export function drawDays(list, { runs = 2000, seed = 7 } = {}) {
  const by = new Map(); for (const t of list) { if (!by.has(t.day)) by.set(t.day, { n: 0, r: 0, up: 0, dn: 0 }); const d = by.get(t.day); d.n++; d.r += t.r || 0; if (t.pnl > 0) d.up += t.pnl; else d.dn -= t.pnl; } const D = [...by.values()], rnd = dice(seed), r = [], pf = []; if (D.length < 5) return null;
  for (let k = 0; k < runs; k++) { let n = 0, s = 0, up = 0, dn = 0; for (let i = 0; i < D.length; i++) { const d = D[Math.floor(rnd() * D.length)]; n += d.n; s += d.r; up += d.up; dn += d.dn; } r.push(s / n); pf.push(dn > 0 ? up / dn : up > 0 ? Infinity : 0); } r.sort((a, b) => a - b); pf.sort((a, b) => a - b); return { r: [at(r, 0.025), at(r, 0.975)], pf: [at(pf, 0.025), at(pf, 0.975)], days: D.length };
}
// The same moments, the same distance of stop and target, but a coin decides between long and short. Fixed stop and target, before costs, for both.
export function againstCoin(list, { runs = 5000, seed = 11 } = {}) {
  const L = list.filter(t => t.plain != null && t.flip != null); if (L.length < 5) return null; const own = mean(L.map(t => t.plain)), rnd = dice(seed), all = []; let better = 0; for (let k = 0; k < runs; k++) { let s = 0; for (const t of L) s += rnd() < 0.5 ? t.plain : t.flip; s /= L.length; all.push(s); if (s >= own - 1e-12) better++; } all.sort((a, b) => a - b);
  return { n: L.length, own, coin: mean(L.map(t => (t.plain + t.flip) / 2)), range: [at(all, 0.025), at(all, 0.975)], chance: (better + 1) / (runs + 1) };
}
// Trades of a backtest in the shape of the journal, so both use the same statistics.
export const asTrade = t => ({ ...t, mode: 'backtest', info: { setup: t.code, bias: t.bias, regime: t.regime } });
const free = t => ({ ...t, r: t.r0, pnl: (t.r0 || 0) * (t.risk || 0), fees: 0, funding: 0 });
export const BY = [['setup', 'Setup'], ['month', 'Month'], ['hour', 'Hour, New York'], ['bias', 'Bias'], ['regime', 'Volatility'], ['side', 'Direction'], ['day', 'Weekday']];
export function report(list) { const T = list.map(asTrade), s = stats(T); return { n: T.length, after: s, before: stats(T.map(free)), win: winRange(s.wins, s.n), sure: drawDays(T), coin: againstCoin(T), cost: T.length ? mean(T.map(t => (t.r0 || 0) - (t.r || 0))) : null }; }
export const groups = (list, by) => groupBy(list.map(asTrade), by);
// One plain sentence. tried: how many variants of this setup were looked at before.
export function verdict(p, tried = 1) {
  if (!p.n) return ['No trades on these days.', '']; const e = p.after.expR, lo = p.sure?.r[0], hi = p.sure?.r[1], luck = p.coin?.chance; if (p.n < 30) return [`Only ${p.n} trade${p.n === 1 ? '' : 's'}. Too few to judge, whatever the numbers say.`, 'wait']; if (hi != null && hi < 0) return [`Lost money, and not by bad luck: even the good end of the range is below zero.${p.before.expR > 0 ? ' Before costs it was above zero, so the costs eat it.' : ''}`, 'bad'];
  if (lo > 0 && luck != null && luck < 0.05 / Math.max(1, tried)) return ['Above zero after costs, and better than a coin. Check it on the locked days before you believe it.', 'good']; if (lo > 0) return ['Above zero after costs, but a coin would do as well too often. The market may simply have moved well for these stops and targets.', 'wait']; return [`${e > 0 ? 'Slightly above' : 'Below'} zero, but zero lies inside the range. This can be luck. More days are needed.`, 'wait'];
}

// ---- search over settings
// axes: [{ k: 'rr', values: [1, 1.5, 2] }], one or two of them. Returns the values of every variant.
export function grid(axes) { let out = [{}]; for (const a of axes) out = out.flatMap(v => a.values.map(x => ({ ...v, [a.k]: x }))); return out; }
// Values around the one in use: from the limits and the step of the setting.
export function around(meta, v, n = 5) { if (meta.opts) return meta.opts.map(o => o[0]); if (meta.yes) return [false, true]; const step = meta.step * Math.max(1, Math.round((Math.abs(v) * 0.2) / meta.step)), dp = Math.max(0, -Math.floor(Math.log10(meta.step) + 1e-9)) + 1, out = []; for (let i = -Math.floor(n / 2); i <= Math.floor(n / 2); i++) { const x = +(v + i * step).toFixed(dp); if (x >= meta.min && x <= meta.max) out.push(x); } return out; }
// A good value whose neighbours are bad is luck. Returns the mean of the direct neighbours of variant i.
export function neighbours(axes, list, i) { const v = list[i].v, near = list.filter((q, j) => j !== i && axes.filter(a => q.v[a.k] !== v[a.k]).length === 1 && axes.every(a => Math.abs(a.values.indexOf(q.v[a.k]) - a.values.indexOf(v[a.k])) <= 1)); const R = near.filter(q => q.n > 0).map(q => q.r); return { n: near.length, r: mean(R), above: R.filter(x => x > 0).length }; }
