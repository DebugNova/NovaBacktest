// Morning and evening: the steps, and what was repeated over the days. No page needed.
export const CHECKS = [['calm', 'I am calm and rested'], ['loss', 'I accept that today may be a loss'], ['wait', 'From 9:30 to 10:00 New York I only watch'], ['fit', 'I trade only setups that fit the bias'], ['stop', 'I stop at the loss limit, whatever comes next']];
export const GOOD = [['plan', 'Traded only the plan'], ['patience', 'Waited for the zone'], ['size', 'Kept the risk the same'], ['stopheld', 'Left the stop where it was'], ['quit', 'Stopped in time']];
export const BAD = [['nosignal', 'Entered without a signal'], ['against', 'Traded against the bias'], ['chase', 'Ran after the price'], ['stopmoved', 'Moved the stop away'], ['early', 'Took profit out of fear'], ['revenge', 'Traded to win a loss back'], ['many', 'Too many trades']];
export const NAMES = Object.fromEntries([...CHECKS, ...GOOD, ...BAD]);
// What the trades of the day show by themselves. Only offered, never ticked.
export function seen(trades, { limit = 3 } = {}) {
  const T = [...trades].sort((a, b) => a.openT - b.openT), out = []; if (T.some(t => !t.info?.setup)) out.push('nosignal'); if (T.some(t => (t.info?.bias === 'long' && t.side < 0) || (t.info?.bias === 'short' && t.side > 0))) out.push('against'); if (T.some(t => (t.stops || []).some((s, i, a) => i && (s.price - a[i - 1].price) * t.side < 0))) out.push('stopmoved'); if (T.some((t, i) => i && T[i - 1].pnl < 0 && t.openT - T[i - 1].closeT < 3e5 && t.openT >= T[i - 1].closeT)) out.push('revenge'); if (T.length > limit) out.push('many'); return out;
}
// Over the last n written days: how often each point was ticked, and on how many days in a row up to now.
export function repeated(days, n = 20) { const D = Object.entries(days).filter(([, d]) => d.evening?.t).sort(([a], [b]) => a < b ? 1 : -1).slice(0, n), count = new Map(); for (const [, d] of D) for (const k of [...(d.evening.good || []), ...(d.evening.bad || [])]) count.set(k, (count.get(k) || 0) + 1); return { days: D.length, list: [...count].map(([k, c]) => ({ k, bad: BAD.some(b => b[0] === k), n: c, row: (() => { let r = 0; for (const [, d] of D) { if ([...(d.evening.good || []), ...(d.evening.bad || [])].includes(k)) r++; else break; } return r; })() })).sort((a, b) => b.n - a.n) }; }
// Trades that belong to a New York day: those opened inside its futures session.
export const ofDay = (trades, from, to) => trades.filter(t => t.openT >= from && t.openT < to);
