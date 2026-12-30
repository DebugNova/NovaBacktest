// What kind of market this is, its plain name, and on which days the real market behind it is closed. Used by page, worker, server and tests.
// Binance trades its own small contracts on funds, metals and currencies around the clock. They are not the futures of the CME.
import { weekend } from './sessions.js';
const M = (name, kind, about, words) => ({ name, kind, about, words });
export const KNOWN = {
  QQQUSDT: M('Nasdaq 100', 'stock', 'QQQ, the fund that follows the Nasdaq 100', 'nq mnq nasdaq ndx us100 nas100 qqq e-mini micro'), SPYUSDT: M('S&P 500', 'stock', 'SPY, the fund that follows the S&P 500', 'es mes sp500 spx us500 spy s&p e-mini micro'),
  XAUUSDT: M('Gold', 'commodity', 'gold, one ounce', 'gc mgc xauusd xau metal'), XAGUSDT: M('Silver', 'commodity', 'silver, one ounce', 'si sil xagusd xag metal'), CLUSDT: M('Crude oil WTI', 'commodity', 'crude oil, one barrel', 'cl mcl usoil wti energy'), BZUSDT: M('Crude oil Brent', 'commodity', 'crude oil, one barrel', 'bz ukoil brent energy'),
  EURUSDUSDC: M('Euro / Dollar', 'forex', 'EUR/USD', 'eurusd eur/usd 6e m6e forex fx'), GBPUSDUSDC: M('Pound / Dollar', 'forex', 'GBP/USD', 'gbpusd gbp/usd 6b m6b cable forex fx'), USDJPYUSDC: M('Dollar / Yen', 'forex', 'USD/JPY', 'usdjpy usd/jpy 6j yen forex fx'),
  BTCUSDT: M('Bitcoin', 'crypto', 'Bitcoin', 'btc'), ETHUSDT: M('Ethereum', 'crypto', 'Ethereum', 'eth ether'),
};
// Offered with one click, in this order.
export const FIRST = ['QQQUSDT', 'SPYUSDT', 'XAUUSDT', 'EURUSDUSDC', 'GBPUSDUSDC', 'USDJPYUSDC', 'XAGUSDT', 'CLUSDT'];
// The word of the exchange for what lies behind a contract. A plain crypto contract says COIN, INDEX or nothing.
export const kindFrom = type => ({ EQUITY: 'stock', COMMODITY: 'commodity', FX: 'forex' })[type] || (/EQUITY|PREMARKET/.test(type || '') ? 'other' : 'crypto');
export const kindOf = m => m?.kind || KNOWN[m?.symbol]?.kind || 'crypto';
export const crypto = m => kindOf(m) === 'crypto';
export const nameOf = symbol => KNOWN[symbol]?.name || '';
export const title = symbol => nameOf(symbol) ? `${nameOf(symbol)}, ${symbol}` : symbol;
// Binance asks other fees for the contracts on funds, metals and currencies: 0.04% and 0% for a normal account, read from its fee page on 30 December 2026.
export const FEES = { crypto: { taker: 0.0005, maker: 0.0002 }, other: { taker: 0.0004, maker: 0 } }, feesOf = m => crypto(m) ? FEES.crypto : FEES.other;
// The settings keep both: taker and maker for crypto, taker2 and maker2 for the others.
export const feeKey = (k, m) => crypto(m) ? k : k + '2';
export const unit = m => crypto(m) ? 'coins' : 'units';
// Said wherever such a market is open, so nobody takes it for the futures.
export function note(m) {
  const k = kindOf(m); if (k === 'crypto') return ''; const w = { stock: 'Prices are those of the fund or share, not points of the NQ or ES future.', commodity: 'Prices are close to the real market, but not the same.', forex: 'Prices are close to the real rate, but not the same.' }[k] || '';
  return `This is Binance's own small market, not the CME. ${w} Volume and order book show only what is traded on Binance.`.replace('  ', ' ');
}
export function findMarkets(list, q) {
  q = q.trim().toLowerCase(); const w = q.split(/\s+/).filter(Boolean), at = s => { const i = FIRST.indexOf(s); return i < 0 ? 99 : i; }, score = m => { const s = m.symbol.toLowerCase(), k = KNOWN[m.symbol], all = `${s} ${(m.base || '').toLowerCase()} ${k ? `${k.name} ${k.about} ${k.words}`.toLowerCase() : ''} ${kindOf(m)}`, W = all.split(/[\s/,]+/); if (!w.every(x => all.includes(x))) return -1; return w.reduce((a, x) => a + (W.includes(x) ? 4 : s.startsWith(x) ? 3 : W.some(y => y.startsWith(x)) ? 2 : 1), 0); };
  return list.map(m => [score(m), m]).filter(x => x[0] >= 0).sort((a, b) => b[0] - a[0] || at(a[1].symbol) - at(b[1].symbol) || (a[1].symbol < b[1].symbol ? -1 : 1)).map(x => x[1]);
}

// ---- days on which the real market is closed. day: days since 1970.
const cal = d => { const x = new Date(d * 864e5); return [x.getUTCFullYear(), x.getUTCMonth() + 1, x.getUTCDate(), x.getUTCDay()]; };
function easter(y) { const a = y % 19, b = Math.floor(y / 100), c = y % 100, h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30, l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - c % 4) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), n = h + l - 7 * m + 114; return Date.UTC(y, Math.floor(n / 31) - 1, n % 31 + 1) / 864e5; }
// Whole days off at the New York stock exchange. Short days, like the one after Thanksgiving, count as normal days.
export function stockHoliday(d) {
  const [y, m, t, w] = cal(d), nth = Math.ceil(t / 7), seen = (M, D) => m === M && (t === D || t === D - 1 && w === 5 || t === D + 1 && w === 1);
  return m === 1 && (t === 1 || t === 2 && w === 1) || w === 1 && (m === 1 && nth === 3 || m === 2 && nth === 3 || m === 5 && t > 24 || m === 9 && nth === 1) || m === 11 && w === 4 && nth === 4 || y >= 2022 && seen(6, 19) || seen(7, 4) || seen(12, 25) || d === easter(y) - 2;
}
export function holiday(d, m) { const k = kindOf(m); if (k === 'crypto') return false; if (k === 'stock') return stockHoliday(d); const [, mo, t] = cal(d); return mo === 1 && t === 1 || mo === 12 && t === 25; }
// Crypto never closes. For the others weekends and holidays are not a "yesterday" to compare with.
export const closedDay = (d, m) => !crypto(m) && (weekend(d) || holiday(d, m));
// No setups and no backtest on this day. The switch for weekends is for crypto only: nothing real is open behind the others.
export const offDay = (d, m, weekends = false) => crypto(m) ? weekend(d) && !weekends : closedDay(d, m);
