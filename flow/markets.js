// Tick size and size step come from the exchange. The last answer is kept, so stored days open without internet.
import fs from 'node:fs';
import path from 'node:path';
import { DIR } from './config.js';
import { rest } from './rest.js';
import { kindFrom, kindOf } from '../public/js/flow/calc/kinds.js';
import { readHead, HEAD } from '../public/js/flow/calc/format.js';
// v: raised when the list holds more than before. An older list is still good enough without internet.
const V = 2, file = path.join(DIR, 'markets.json'); let known = null, asked = null;
const read = () => { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return null; } }, keep = () => { fs.mkdirSync(DIR, { recursive: true }); fs.writeFileSync(file + '.tmp', JSON.stringify(known)); fs.renameSync(file + '.tmp', file); };
// Crypto that is paid in USDT, and the contracts on funds, shares, metals and currencies (TRADIFI_PERPETUAL). Those on currencies are paid in USDC.
export function pick(x) {
  const list = {}; for (const s of x.symbols) {
    if (s.status !== 'TRADING' || !['PERPETUAL', 'TRADIFI_PERPETUAL'].includes(s.contractType) || !/^[A-Z0-9]{5,20}$/.test(s.symbol)) continue; const real = kindFrom(s.underlyingType) !== 'crypto', kind = s.contractType === 'TRADIFI_PERPETUAL' && !real ? 'other' : kindFrom(s.underlyingType); if (s.quoteAsset !== 'USDT' && !(s.quoteAsset === 'USDC' && kind !== 'crypto')) continue;
    const f = k => s.filters?.find(q => q.filterType === k), tick = +f('PRICE_FILTER')?.tickSize, step = +f('LOT_SIZE')?.stepSize; if (tick > 0 && step > 0) list[s.symbol] = { symbol: s.symbol, base: s.baseAsset, quote: s.quoteAsset, kind: kindOf({ symbol: s.symbol, kind }), tick, step };
  } return list;
}
export async function markets() {
  known ??= read(); if (known?.v === V && Date.now() - known.at < 864e5) return known.list;
  asked ??= rest('exchangeInfo', 1).then(x => { known = { v: V, at: Date.now(), list: pick(x), used: known?.used || {} }; keep(); return known.list; }).finally(() => { asked = null; });
  try { return await asked; } catch (e) { if (known) return known.list; throw e; }
}
// The exchange makes the price step of a market finer from time to time. Stored days, drawings and trades count in the step they were made with,
// so a market keeps the step it had when it was first used here. Finer prices are joined to it (toTicks below, Fold in calc/book.js).
function stored(symbol) { try { const d = path.join(DIR, symbol, 'trades'), n = fs.readdirSync(d).filter(x => /^\d{4}-\d\d-\d\d\.bin$/.test(x)).sort().at(-1); if (!n) return null; const b = Buffer.alloc(HEAD), fd = fs.openSync(path.join(d, n), 'r'); try { fs.readSync(fd, b, 0, HEAD, 0); } finally { fs.closeSync(fd); } const { tick, step } = readHead(b); return tick > 0 && step > 0 ? { tick, step } : null; } catch { return null; } }
export async function market(symbol) {
  if (!/^[A-Z0-9]{5,20}$/.test(symbol || '')) throw new Error('Unknown market'); const m = (await markets())[symbol]; if (!m) throw new Error('Unknown market');
  known.used ??= {}; if (!known.used[symbol]) { known.used[symbol] = stored(symbol) || { tick: m.tick, step: m.step }; keep(); } return { ...m, ...known.used[symbol] };
}
// For the page: every market with the step it really counts in here.
export async function listed() { const l = await markets(), u = known.used || {}; return Object.values(l).map(m => u[m.symbol] ? { ...m, ...u[m.symbol] } : m); }
export const toLots = (text, m) => Math.round(+text / m.step);
// A price in ticks. side: which way a price between two ticks goes: down for a seller who attacks and for a bid, up for a buyer who attacks and for an ask.
export function toTicks(text, m, side = 0) { const x = +text / m.tick, r = Math.round(x); return !side || Math.abs(x - r) < 1e-3 ? r : side < 0 ? Math.floor(x) : Math.ceil(x); }
