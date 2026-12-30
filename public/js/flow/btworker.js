// Runs the backtest away from the page. One message per day, one answer per day, so it can be stopped at any time.
import { open, DAY, dayMs, dayName } from './calc/format.js';
import { readDigest } from './calc/digest.js';
import { readBook } from './feed.js';
import { runDay } from './calc/backtest.js';
let P = null, digs = new Map(), kept = null; const get = async u => { const r = await fetch('/api/flow/' + u); if (r.status === 404) return null; if (!r.ok) throw new Error('A stored day could not be read'); return r.arrayBuffer(); };
const load = async day => { if (kept?.day === day) return kept.f; const b = await get(`trades/${P.symbol}/${day}`), f = b && open(b); kept = { day, f }; return f; };
const DO = {
  async start(d) { P = d; digs = new Map(); for (const day of d.digs) { const b = await get(`digest/${P.symbol}/${day}`); if (b) digs.set(dayMs(day), readDigest(b)); postMessage({ k: 'digest' }); } postMessage({ k: 'free' }); },
  // jobs: [{ key, set, only }]. All variants of a search share the trades that were read once.
  async day({ day, before, book }) {
    const t0 = performance.now(), old = before ? await load(dayName(dayMs(day) - DAY)) : null, f = await load(day), out = []; if (f) for (const j of P.jobs) out.push({ key: j.key, res: await runDay({ market: P.market, day, before: old, file: f, digs, set: j.set, only: j.only, bias: P.bias, zones: P.zones, cost: P.cost, money: P.money, balance: P.balance, book: book && j.set.on.F09 && (!j.only || j.only.includes('F09')) ? async (a, z) => { const b = await get(`book/${P.symbol}/${day}?from=${a}&to=${z}`); return b ? readBook(new Uint8Array(b)) : []; } : null }) }); postMessage({ k: 'day', day, out, n: f?.n || 0, ms: performance.now() - t0 }); postMessage({ k: 'free' });
  },
};
onmessage = async ({ data }) => { try { await DO[data.k](data); } catch (e) { postMessage({ k: 'error', error: e.message, day: data.day }); } };
