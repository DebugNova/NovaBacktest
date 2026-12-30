// Downloads past days from the public files of the exchange, checks them and turns them into the app's own format.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import { Transform, Writable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { DIR, FILES, OFFLINE } from './config.js';
import { market } from './markets.js';
import { tradeFile, patient, writeSafe, writeMeta, dayInfo, readMeta } from './tradelog.js';
import { head, dayName, SELL, DAY } from '../public/js/flow/calc/format.js';

// Reads the text of the file number by number. Columns: id, price, quantity, first, last, time, buyer is maker. Older files have no heading.
export class CsvTrades {
  constructor(mk, day, size = 1 << 21) { this.kp = 1 / mk.tick; this.kq = 1 / mk.step; this.day = day; this.rows = new Uint32Array(size * 4); this.n = 0; this.base = null; this.last = -1; this.col = 0; this.v = 0; this.dec = -1; this.f = new Float64Array(7); this.skip = false; this.start = true; this.maker = 0; this.odd = 0; this.jumps = 0; this.back = 0; this.lt = 0; }
  push(b) {
    for (let i = 0; i < b.length; i++) {
      const c = b[i]; if (this.start) { this.start = false; this.skip = c < 48 || c > 57; }
      if (c === 10) { if (!this.skip && this.col === 6) this.row(); this.col = 0; this.v = 0; this.dec = -1; this.maker = 0; this.start = true; continue; } if (this.skip) continue;
      if (c === 44) { this.end(); this.col++; continue; } if (c >= 48 && c <= 57) { this.v = this.v * 10 + c - 48; if (this.dec >= 0) this.dec++; } else if (c === 46) this.dec = 0; else if (this.col === 6 && (c === 116 || c === 84)) this.maker = 1;
    }
  }
  end() { this.f[this.col] = this.dec > 0 ? this.v / 10 ** this.dec : this.v; this.v = 0; this.dec = -1; }
  row() {
    const f = this.f, id = f[0], t = f[5] > 1e14 ? Math.floor(f[5] / 1000) : f[5], x = f[1] * this.kp, q = Math.round(f[2] * this.kq); let p = Math.round(x); this.base ??= id; if (Math.abs(x - p) > 0.01) { this.odd++; p = this.maker ? Math.floor(x) : Math.ceil(x); } if (this.last >= 0 && id !== this.last + 1) this.jumps++; if (t < this.lt) this.back++; this.lt = t;
    if (id <= this.last || t < this.day || t >= this.day + DAY) { this.jumps++; return; } this.last = id;
    if (this.n * 4 === this.rows.length) { const r = new Uint32Array(this.rows.length * 2); r.set(this.rows); this.rows = r; }
    const k = this.n++ * 4, R = this.rows; R[k] = id - this.base; R[k + 1] = (this.maker ? SELL : 0) + (t - this.day); R[k + 2] = p; R[k + 3] = q;
  }
  finish() { if (!this.start) this.push(Buffer.from('\n')); return this.rows.subarray(0, this.n * 4); }
}
// A zip file with one entry: jump over its head, then unpack.
export function unzipOne() {
  let head = Buffer.alloc(0), on = false; const inf = zlib.createInflateRaw();
  const cut = new Transform({ transform(c, _, cb) { if (on) return cb(null, c); head = Buffer.concat([head, c]); if (head.length < 30) return cb(); if (head.readUInt32LE(0) !== 0x04034b50) return cb(new Error('Not a zip file')); if (head.readUInt16LE(8) !== 8) return cb(new Error('Unknown kind of zip file')); const at = 30 + head.readUInt16LE(26) + head.readUInt16LE(28); if (head.length <= at) return cb(); on = true; cb(null, head.subarray(at)); } });
  return [cut, inf];
}
export async function convert(zip, mk, name) {
  const day = Date.parse(name + 'T00:00:00Z'), p = new CsvTrades(mk, day); await pipeline(fs.createReadStream(zip, { highWaterMark: 1 << 16 }), ...unzipOne(), new Writable({ write(c, _, cb) { p.push(c); setImmediate(cb); } })); const rows = p.finish(); if (!p.n) throw new Error('The file holds no trades');
  await patient(() => writeSafe(tradeFile(mk.symbol, name), [head({ day, base: p.base, tick: mk.tick, step: mk.step }), rows])); writeMeta(mk.symbol, name, { source: 'history', firstId: p.base, odd: p.odd, back: p.back, checked: Date.now() }); return dayInfo(mk.symbol, name);
}

export class Downloads {
  constructor() { this.jobs = []; this.paused = false; this.busy = false; }
  list() { return { paused: this.paused, jobs: this.jobs }; }
  add(symbol, days) { for (const day of days) { if (this.jobs.some(j => j.symbol === symbol && j.day === day && !['done', 'failed', 'missing'].includes(j.state)) || readMeta(symbol, day)?.source === 'history') continue; this.jobs = this.jobs.filter(j => j.symbol !== symbol || j.day !== day); this.jobs.push({ symbol, day, state: 'waiting', got: 0, size: 0 }); } this.run(); }
  pause(v) { this.paused = v; if (v) this.stop?.abort(); else this.run(); }
  cancel() { this.jobs = this.jobs.filter(j => j.state === 'done'); this.stop?.abort(); }
  clear() { this.jobs = this.jobs.filter(j => !['done', 'failed', 'missing'].includes(j.state)); }
  async run() {
    if (this.busy) return; this.busy = true;
    try { for (let j; !this.paused && (j = this.jobs.find(x => x.state === 'waiting'));) await this.one(j); } finally { this.busy = false; }
    if (!this.paused && this.jobs.some(x => x.state === 'waiting')) this.run();
  }
  async one(j) {
    const file = `${j.symbol}-aggTrades-${j.day}.zip`, url = `${FILES}${j.symbol}/${file}`, tmp = path.join(DIR, 'download', file); this.stop = new AbortController(); const { signal } = this.stop;
    try {
      if (OFFLINE) throw new Error('No connection in this mode'); const mk = await market(j.symbol); fs.mkdirSync(path.dirname(tmp), { recursive: true }); j.state = 'loading'; let have = fs.existsSync(tmp) ? fs.statSync(tmp).size : 0;
      const sum = await fetch(url + '.CHECKSUM', { signal }); if (sum.status === 404) { j.state = 'missing'; j.note = j.day >= dayName(Date.now() - 2 * DAY) ? 'Not published yet' : 'The exchange has no file for this day'; return; } if (!sum.ok) throw new Error(`The file server answered ${sum.status}`); const want = (await sum.text()).trim().split(/\s+/)[0].toLowerCase();
      const r = await fetch(url, { signal, headers: have ? { range: `bytes=${have}-` } : {} }); if (r.status === 200) have = 0; else if (r.status !== 206 && r.status !== 416) throw new Error(`The file server answered ${r.status}`);
      if (r.status !== 416) { j.got = have; j.size = have + +r.headers.get('content-length'); const out = fs.createWriteStream(tmp, { flags: have ? 'a' : 'w' }); await pipeline(r.body, new Transform({ transform(c, _, cb) { j.got += c.length; cb(null, c); } }), out, { signal }); }
      j.state = 'checking'; const h = crypto.createHash('sha256'); await pipeline(fs.createReadStream(tmp), h); if (h.digest('hex') !== want) { fs.unlinkSync(tmp); if (j.again) throw new Error('The file is damaged'); j.again = true; j.state = 'waiting'; j.got = 0; return; }
      j.state = 'converting'; const i = await convert(tmp, mk, j.day); fs.unlinkSync(tmp); j.state = 'done'; j.n = i.sum.n; this.ondone?.(j.symbol, j.day);
    } catch (e) { if (signal.aborted) j.state = 'waiting'; else { j.state = 'failed'; j.note = e.message; } }
  }
}
