// Older hours and days for live charts, from the price files of the backtest. MetaTrader freezes all prices for up to 15 seconds when it has to
// fetch earlier years, so it is only asked for recent candles while the market is open.
import fs from 'node:fs';
import path from 'node:path';
import { readConfig } from '../scripts/build-data.js';
const YEARS = 3;
export function olderBars(csv) {
  if (!csv) return null; const dir = path.join(readConfig().dataDir, csv), out = { h1: [], d1: [] }; if (!fs.existsSync(dir)) return null; const now = new Date().getUTCFullYear();
  const read = (y, tf, to) => { const f = path.join(dir, String(y), `${csv}_${tf}_${y}.csv`); if (fs.existsSync(f)) for (const l of fs.readFileSync(f, 'latin1').split('\n')) { const p = l.split(','), t = Date.parse(tf === 'daily' ? p[0].slice(0, 10) + 'T00:00Z' : p[0]) / 1000, r = [t, +p[1], +p[2], +p[3], +p[4], +p[5] || 0]; if (t > (to.at(-1)?.[0] ?? 0) && r[3] > 0) to.push(r); } };
  for (const y of fs.readdirSync(dir).filter(y => /^\d{4}$/.test(y)).sort()) { read(y, 'daily', out.d1); if (+y >= now - YEARS) read(y, '1h', out.h1); } return out.h1.length ? out : null;
}
// Whether two sets of hours are the same market at the same price: the usual difference has to be small against the size of an hour.
export function sameMarket(a, b) {
  const at = new Map(); for (let i = Math.max(0, a.n - 3000); i < a.n; i++) at.set(a.t[i], a.c[i]); const d = [], r = []; for (let i = 0; i < b.n; i++) { const v = at.get(b.t[i]); if (v != null) { d.push(Math.abs(v - b.c[i])); r.push(b.h[i] - b.l[i]); } }
  if (d.length < 50) return null; const mid = x => x.sort((p, q) => p - q)[x.length >> 1]; return mid(d) < mid(r) * 0.15;
}
