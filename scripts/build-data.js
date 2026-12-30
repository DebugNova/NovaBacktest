// Converts the CSV history into one compact binary file the browser can load in a moment.
// Layout: for each section (m1, h1, d1) six columns of 4-byte values: time u32, o h l c i32 (points), volume f32.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// dataDir may be relative to the project folder.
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

export function buildSymbol(symbol, { force = false, log = console.log } = {}) {
  const cfg = readConfig(), info = cfg.symbols[symbol];
  if (!info) throw new Error(`${symbol} is not listed in config.json`);
  const src = path.join(cfg.dataDir, symbol);
  const bin = path.join(ROOT, 'cache', `${symbol}.bin`), metaFile = path.join(ROOT, 'cache', `${symbol}.json`);
  if (!fs.existsSync(src)) {
    if (fs.existsSync(bin) && fs.existsSync(metaFile)) return JSON.parse(fs.readFileSync(metaFile, 'utf8'));
    throw new Error(`Data folder not found: ${src}. Set "dataDir" in config.json.`);
  }
  const years = fs.readdirSync(src).filter(y => /^\d{4}$/.test(y)).sort();
  const file = (y, tf) => path.join(src, y, `${symbol}_${tf}_${y}.csv`);
  const files = { m1: [], h1: [], d1: [] };
  for (const y of years) {
    if (fs.existsSync(file(y, '1m'))) files.m1.push(file(y, '1m'));
    else if (fs.existsSync(file(y, '1h'))) files.h1.push(file(y, '1h'));
    if (!fs.existsSync(file(y, '1m')) && fs.existsSync(file(y, 'daily'))) files.d1.push(file(y, 'daily'));
  }
  const stamp = JSON.stringify([info, ...Object.values(files).flat().map(f => { const s = fs.statSync(f); return [path.basename(f), s.size, Math.round(s.mtimeMs)]; })]);
  if (!force && fs.existsSync(bin) && fs.existsSync(metaFile)) {
    const m = JSON.parse(fs.readFileSync(metaFile, 'utf8'));
    if (m.stamp === stamp) return m;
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
  fs.mkdirSync(path.join(ROOT, 'cache'), { recursive: true });
  fs.writeFileSync(bin, Buffer.concat(parts));
  fs.writeFileSync(metaFile, JSON.stringify(meta));
  log(`${symbol}: ${s.m1.t.length.toLocaleString()} one-minute bars ready in ${((Date.now() - started) / 1000).toFixed(1)}s`);
  return meta;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const force = process.argv.includes('--force');
  for (const sym of Object.keys(readConfig().symbols)) buildSymbol(sym, { force });
}
