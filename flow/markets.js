// Tick size and size step come from the exchange. The last answer is kept, so stored days open without internet.
import fs from 'node:fs';
import path from 'node:path';
import { DIR } from './config.js';
import { rest } from './rest.js';
const file = path.join(DIR, 'markets.json'); let known = null, asked = null;
const read = () => { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return null; } };
export async function markets() {
  known ??= read(); if (known && Date.now() - known.at < 864e5) return known.list;
  asked ??= rest('exchangeInfo', 1).then(x => {
    const list = {}; for (const s of x.symbols) if (s.contractType === 'PERPETUAL' && s.quoteAsset === 'USDT' && s.status === 'TRADING') { const f = k => s.filters.find(q => q.filterType === k); list[s.symbol] = { symbol: s.symbol, base: s.baseAsset, tick: +f('PRICE_FILTER').tickSize, step: +f('LOT_SIZE').stepSize }; }
    known = { at: Date.now(), list }; fs.mkdirSync(DIR, { recursive: true }); fs.writeFileSync(file + '.tmp', JSON.stringify(known)); fs.renameSync(file + '.tmp', file); return list;
  }).finally(() => { asked = null; });
  try { return await asked; } catch (e) { if (known) return known.list; throw e; }
}
export async function market(symbol) { if (!/^[A-Z0-9]{5,20}$/.test(symbol || '')) throw new Error('Unknown market'); const m = (await markets())[symbol]; if (!m) throw new Error('Unknown market'); return m; }
export const toTicks = (text, m) => Math.round(+text / m.tick), toLots = (text, m) => Math.round(+text / m.step);
