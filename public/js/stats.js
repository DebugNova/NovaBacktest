// Performance statistics from a list of closed trades. No DOM.
import { NY, hm, mod } from './time.js';
const sum = a => a.reduce((s, x) => s + x, 0);
const avg = a => a.length ? sum(a) / a.length : 0;

export function sessionOf(t, sessions) {
  const s = mod(NY.local(t), 86400);
  for (const k of sessions) { const a = hm(k.from), b = hm(k.to); if (a < b ? s >= a && s < b : s >= a || s < b) return k.name; }
  return 'Other';
}
// Market orders fill at the replay time itself. Limit and stop orders fill during the minute that just ended.
export const entryTime = t => t.type === 'market' ? t.openT : t.openT - 60;
export function compute(trades, startBalance) {
  const T = [...trades].sort((a, b) => a.closeT - b.closeT);
  const wins = T.filter(x => x.pnl > 0), losses = T.filter(x => x.pnl < 0), n = T.length;
  const gw = sum(wins.map(x => x.pnl)), gl = -sum(losses.map(x => x.pnl)), net = gw - gl;
  let bal = startBalance, peak = bal, dd = 0, ddPct = 0, w = 0, l = 0, mw = 0, ml = 0;
  const equity = [{ t: null, v: bal, dd: 0 }];
  for (const x of T) {
    bal += x.pnl; peak = Math.max(peak, bal);
    const d = peak - bal, dp = peak > 0 ? d / peak * 100 : 0;
    dd = Math.max(dd, d); ddPct = Math.max(ddPct, dp);
    equity.push({ t: x.closeT, v: bal, dd: -dp, trade: x });
    if (x.pnl > 0) { w++; l = 0; } else if (x.pnl < 0) { l++; w = 0; } else { w = 0; l = 0; }
    mw = Math.max(mw, w); ml = Math.max(ml, l);
  }
  const days = new Map();
  for (const x of T) { const k = dayKey(x.closeT), d = days.get(k) || { pnl: 0, n: 0, w: 0 }; d.pnl += x.pnl; d.n++; if (x.pnl > 0) d.w++; days.set(k, d); }
  const dp = [...days.values()].map(d => d.pnl), rs = T.filter(x => x.r != null).map(x => x.r);
  const sd = a => { const m = avg(a); return a.length > 1 ? Math.sqrt(sum(a.map(x => (x - m) ** 2)) / (a.length - 1)) : 0; };
  const period = f => { const m = new Map(); for (const x of T) { const k = f(x.closeT); m.set(k, (m.get(k) || 0) + x.pnl); } return avg([...m.values()]); };
  return {
    n, wins: wins.length, losses: losses.length, be: n - wins.length - losses.length, net, netPct: startBalance ? net / startBalance * 100 : 0, balance: startBalance + net,
    winRate: n ? wins.length / n * 100 : 0, grossWin: gw, grossLoss: gl, pf: gl ? gw / gl : gw ? Infinity : 0,
    avgWin: avg(wins.map(x => x.pnl)), avgLoss: avg(losses.map(x => x.pnl)), rr: losses.length && wins.length ? avg(wins.map(x => x.pnl)) / -avg(losses.map(x => x.pnl)) : 0,
    expectancy: avg(T.map(x => x.pnl)), avgR: avg(rs), totalR: sum(rs), nR: rs.length, best: n ? Math.max(...T.map(x => x.pnl)) : 0, worst: n ? Math.min(...T.map(x => x.pnl)) : 0,
    dd, ddPct, winStreak: mw, lossStreak: ml, avgHold: avg(T.map(x => x.closeT - x.openT)), holdWin: avg(wins.map(x => x.closeT - x.openT)), holdLoss: avg(losses.map(x => x.closeT - x.openT)), fees: sum(T.map(x => x.fees || 0)),
    sharpe: sd(dp) ? avg(dp) / sd(dp) * Math.sqrt(252) : 0, recovery: dd ? net / dd : 0, days, daysGreen: dp.filter(x => x > 0).length, daysRed: dp.filter(x => x < 0).length,
    perDay: avg(dp), perWeek: period(t => Math.floor((Math.floor((NY.local(t) + 25200) / 86400) + 3) / 7)), perMonth: period(t => dayKey(t).slice(0, 7)), equity, trades: T,
  };
}
// Trading date (17:00 New York roll) a trade belongs to.
export const dayKey = t => new Date((NY.local(t) + 7 * 3600) * 1000).toISOString().slice(0, 10);
export function groupBy(trades, keyFn, order) {
  const m = new Map((order || []).map(k => [k, []]));
  for (const t of trades) { const k = keyFn(t); if (!m.has(k)) m.set(k, []); m.get(k).push(t); }
  return [...m].map(([key, a]) => { const w = a.filter(x => x.pnl > 0), rs = a.filter(x => x.r != null); return { key, n: a.length, pnl: sum(a.map(x => x.pnl)), winRate: a.length ? w.length / a.length * 100 : 0, avgR: avg(rs.map(x => x.r)) }; });
}
export function rBins(trades) {
  const e = [-Infinity, -1.5, -1, -0.5, 0, 0.5, 1, 1.5, 2, 3, Infinity], lab = ['< -1.5', '-1.5', '-1', '-0.5', '0', '0.5', '1', '1.5', '2', '3+'];
  return lab.map((key, i) => ({ key, neg: i < 4, n: trades.filter(x => x.r != null && (i === 2 ? x.r >= -1.05 : x.r >= e[i]) && (i === 1 ? x.r < -1.05 : x.r < e[i + 1])).length }));
}
