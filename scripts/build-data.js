// Converts the CSV history into one compact binary file the browser can load in a moment.
// Layout: for each section (m1, h1, d1) six columns of 4-byte values: time u32, o h l c i32 (points), volume f32.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MARKETS, marketById } from '../public/js/markets.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// dataDir may be relative to the project folder.
// EURUSD keeps its place in the project. The other markets are about 65 MB each, so they stay out of the synced folder.
const BIG = process.env.BT_CACHE || path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local'), 'BacktestReplay', 'cache');
export const cacheDir = symbol => symbol === 'EURUSD' ? path.join(ROOT, 'cache') : BIG;
export const readConfig = () => { const c = JSON.parse(fs.readFileSync(path.join(ROOT, 'config.json'), 'utf8')); return { ...c, dataDir: path.resolve(ROOT, c.dataDir) }; };

function parseCsv(file, scale, out) {
  const text = fs.readFileSync(file, 'latin1');
  let pos = text.indexOf('\n') + 1, dayKey = '', dayBase = 0;
  while (pos > 0 && pos < text.length) {
    let end = text.indexOf('\n', pos);
    if (end < 0) end = text.length;
    if (end - pos > 25) {
      const day = text.slice(pos, pos + 10);
      if (day !== dayKey) { dayKey = day; dayBase = Date.parse(day + 'T00:00:00Z') / 1000; }
      const t = dayBase + +text.slice(pos + 11, pos + 13) * 3600 + +text.slice(pos + 14, pos + 16) * 60 + +text.slice(pos + 17, pos + 19);
      const p = text.slice(pos + 21, end).split(',');
      const o = Math.round(p[0] * scale), h = Math.round(p[1] * scale), l = Math.round(p[2] * scale), c = Math.round(p[3] * scale);
      if (o > 0 && h > 0 && l > 0 && c > 0 && t > out.last) {
        out.t.push(t); out.o.push(o); out.h.push(Math.max(o, h, l, c)); out.l.push(Math.min(o, h, l, c)); out.c.push(c); out.v.push(+p[4] || 0);
        out.last = t;
      } else out.skipped++;
    }
    pos = end + 1;
  }
}

const section = () => ({ t: [], o: [], h: [], l: [], c: [], v: [], last: 0, skipped: 0 });

// What the pages need to know about a market besides its candles.
const about = m => ({ group: m.group, word: m.word, quote: m.quote, cal: m.cal, fut: m.fut, logo: m.logo });
const ofYear = (dir, name, tf, y) => { const all = fs.readdirSync(path.join(dir, y)), one = `${name}_${tf}_${y}.csv`; return (all.includes(one) ? [one] : tf === '1m' ? all.filter(f => new RegExp(`^${name}_1m_${y}_[HQ]?\\d+\\.csv$`).test(f)).sort() : []).map(f => path.join(dir, y, f)); };
const yearsOf = src => fs.existsSync(src) ? fs.readdirSync(src).filter(y => /^\d{4}$/.test(y)).sort() : [];
const stampAt = line => Date.parse(line.slice(0, 20)) / 1000 || null;
// Markets with price files and the time they cover, without reading them completely.
export function listSymbols() {
  const cfg = readConfig(), out = [];
  for (const m of MARKETS) {
    if (!m.csv) continue; const src = path.join(cfg.dataDir, m.csv), base = { symbol: m.id, digits: m.digits, pip: m.pip, contract: m.lot, description: m.description, ...about(m) }, files = yearsOf(src).flatMap(y => ofYear(src, m.csv, '1m', y));
    if (!files.length) { const f = path.join(cacheDir(m.id), m.id + '.json'); if (fs.existsSync(f)) { const { sections: { m1 } } = JSON.parse(fs.readFileSync(f, 'utf8')); out.push({ ...base, from: m1.from, to: m1.to }); } continue; }
    const read = (f, end) => { const fd = fs.openSync(f, 'r'), n = Math.min(400, fs.fstatSync(fd).size), b = Buffer.alloc(n); fs.readSync(fd, b, 0, n, end ? fs.fstatSync(fd).size - n : 0); fs.closeSync(fd); return b.toString('latin1').split('\n').filter(l => /^\d{4}-/.test(l) && l.split(',').length > 4); };
    out.push({ ...base, from: stampAt(read(files[0])[0] || ''), to: stampAt(read(files.at(-1), true).at(-1) || '') });
  }
  return out;
}
// Daily closes of a currency in dollars, to turn profit into dollars. [day as UTC seconds, dollars for one unit].
export function dollarRates(cur) {
  const cfg = readConfig(), m = MARKETS.find(x => x.id === cur + 'USD' || x.id === 'USD' + cur); if (!m) return []; const src = path.join(cfg.dataDir, m.csv), out = [];
  for (const y of yearsOf(src)) for (const f of ofYear(src, m.csv, 'daily', y)) for (const l of fs.readFileSync(f, 'latin1').split('\n').slice(1)) { const p = l.split(','), t = Date.parse(p[0].slice(0, 10) + 'T00:00Z') / 1000, c = +p[4]; if (t && c > 0) out.push([t, m.id.startsWith('USD') ? 1 / c : c]); }
  return out.sort((a, b) => a[0] - b[0]);
}

export function buildSymbol(symbol, { force = false, log = console.log } = {}) {
  const cfg = readConfig(), known = marketById(symbol);
  if (!known?.csv) throw new Error(`No price files are known for ${symbol}`);
  const info = { digits: known.digits, pip: known.pip, contract: known.lot, description: known.description }, extra = about(known), name = known.csv;
  const src = path.join(cfg.dataDir, name), dir = cacheDir(symbol);
  const bin = path.join(dir, `${symbol}.bin`), metaFile = path.join(dir, `${symbol}.json`);
  if (!fs.existsSync(src)) {
    if (fs.existsSync(bin) && fs.existsSync(metaFile)) return { ...JSON.parse(fs.readFileSync(metaFile, 'utf8')), ...extra };
    throw new Error(`Data folder not found: ${src}. Set "dataDir" in config.json.`);
  }
  const years = yearsOf(src);
  const files = { m1: [], h1: [], d1: [] };
  for (const y of years) {
    const m1 = ofYear(src, name, '1m', y); if (m1.length) { files.m1.push(...m1); continue; }
    files.h1.push(...ofYear(src, name, '1h', y)); files.d1.push(...ofYear(src, name, 'daily', y));
  }
  const stamp = JSON.stringify([info, ...Object.values(files).flat().map(f => { const s = fs.statSync(f); return [path.basename(f), s.size, Math.round(s.mtimeMs)]; })]);
  if (!force && fs.existsSync(bin) && fs.existsSync(metaFile)) {
    const m = JSON.parse(fs.readFileSync(metaFile, 'utf8'));
    if (m.stamp === stamp) return { ...m, ...extra };
  }
  const started = Date.now();
  log(`Preparing ${symbol} history...`);
  const scale = 10 ** info.digits;
  const s = { m1: section(), h1: section(), d1: section() };
  for (const k of ['m1', 'h1', 'd1']) for (const f of files[k]) parseCsv(f, scale, s[k]);
  if (!s.m1.t.length) throw new Error(`No 1-minute data found for ${symbol}`);
  // Older sections only cover the time before the finer one begins.
  const cut = (sec, before) => { let n = sec.t.length; while (n && sec.t[n - 1] >= before) n--; for (const k of 'tohlcv') sec[k].length = n; };
  cut(s.h1, s.m1.t[0]);
  cut(s.d1, Math.floor((s.h1.t[0] ?? s.m1.t[0]) / 86400) * 86400);
  const parts = [], sections = {};
  let offset = 0;
  for (const k of ['m1', 'h1', 'd1']) {
    const n = s[k].t.length;
    sections[k] = { n, offset, from: s[k].t[0] ?? null, to: s[k].t[n - 1] ?? null };
    for (const col of 'tohlcv') {
      const arr = col === 't' ? Uint32Array.from(s[k][col]) : col === 'v' ? Float32Array.from(s[k][col]) : Int32Array.from(s[k][col]);
      parts.push(Buffer.from(arr.buffer)); offset += arr.byteLength;
    }
  }
  const meta = { symbol, ...info, sections, bytes: offset, version: Date.now().toString(36), stamp };
  // The description goes last: without it the prices are not used, so an interrupted run does no harm.
  fs.mkdirSync(dir, { recursive: true }); fs.rmSync(metaFile, { force: true });
  fs.writeFileSync(bin + '.tmp', Buffer.concat(parts)); fs.renameSync(bin + '.tmp', bin);
  fs.writeFileSync(metaFile, JSON.stringify(meta));
  log(`${symbol}: ${s.m1.t.length.toLocaleString()} one-minute bars ready in ${((Date.now() - started) / 1000).toFixed(1)}s`);
  return { ...meta, ...extra };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const names = process.argv.slice(2).filter(x => !x.startsWith('--')), force = process.argv.includes('--force');
  for (const sym of names.length ? names : ['EURUSD']) buildSymbol(sym, { force });
}
