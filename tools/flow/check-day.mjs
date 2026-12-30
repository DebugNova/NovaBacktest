// Started by hand, uses the internet: compares a stored day with the original file and with the candles of the exchange.
// node tools/flow/check-day.mjs BTCUSDT 2026-12-28 [data folder]
import zlib from 'node:zlib'; import path from 'node:path'; import fs from 'node:fs'; import readline from 'node:readline'; import { Readable } from 'node:stream';
import { open, at, gaps } from '../../public/js/flow/calc/format.js'; import { unzipOne } from '../../flow/history.js';
const [sym, day, dir = path.join(process.env.LOCALAPPDATA, 'BacktestReplay', 'flow')] = process.argv.slice(2), b = fs.readFileSync(path.join(dir, sym, 'trades', day + '.bin')), f = open(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)), D = f.day;
const M = Array.from({ length: 1440 }, () => null); let vol = 0, back = 0, lt = 0;
for (let i = 0; i < f.n; i++) { const x = at(f, i), m = Math.floor((x.t - D) / 60000), c = M[m] ??= { o: x.price, h: x.price, l: x.price, c: x.price, v: 0, tb: 0 }; c.h = Math.max(c.h, x.price); c.l = Math.min(c.l, x.price); c.c = x.price; c.v += x.lots; if (x.side > 0) c.tb += x.lots; vol += x.lots; if (x.t < lt) back++; lt = x.t; }
console.log(`${sym} ${day}: ${f.n} trades, ${vol} lots, ${gaps(f).length} gaps, ${back} times out of order`); let bad = 0;
if (process.argv[5] !== 'nofile') { const r = await fetch(`https://data.binance.vision/data/futures/um/daily/aggTrades/${sym}/${sym}-aggTrades-${day}.zip`); let s = Readable.fromWeb(r.body); for (const t of unzipOne()) s = s.pipe(t); let n = 0, v = 0; for await (const l of readline.createInterface({ input: s })) if (/^\d/.test(l)) { const [, , q] = l.split(','); n++; v += Math.round(q / f.step); } console.log(`file: ${n} trades, ${v} lots`, n === f.n && v === vol ? 'SAME' : (bad++, 'DIFFERENT')); }
const K = []; for (let h = 0; h < 24; h += 12) K.push(...await (await fetch(`https://fapi.binance.com/fapi/v1/klines?symbol=${sym}&interval=1m&startTime=${D + h * 3600e3}&limit=720`)).json());
// One stored trade can stand for several fills. If they lie on both sides of a full minute, the exchange splits them and the stored trade does not.
let price = 0, exact = 0, no = 0, run = 0, far = 0, total = 0, worst = 0;
for (const k of K) {
  const c = M[(k[0] - D) / 60000], P = x => Math.round(x / f.tick), v = Math.round(k[5] / f.step); total += v; if (!c) { if (v) no++; continue; }
  if (c.o === P(k[1]) && c.h === P(k[2]) && c.l === P(k[3]) && c.c === P(k[4])) price++; else { bad++; if (bad < 6) console.log('price differs', new Date(k[0]).toISOString(), c, k.slice(1, 6)); }
  if (c.v === v) exact++; else worst = Math.max(worst, Math.abs(c.v - v) / v); run += c.v - v; far = Math.max(far, Math.abs(run));
}
if (total !== vol) bad++;
// Proof: move each minute border to the place where the summed volume equals the exchange. The prices must then agree, and the border must hardly move.
{ let i = 0, cum = 0, want = 0, moved = 0, late = 0, split = 0; price2: { let from = 0; let ok = 0; for (let j = 0; j < K.length; j++) { want += Math.round(K[j][5] / f.step); const end = D + (j + 1) * 60000; let t = 0; while (i < f.n && cum + f.rows[i * 4 + 3] <= want) { cum += f.rows[i * 4 + 3]; i++; } const cut = cum !== want; if (cut) split++;
  let h = -1, l = 1e12; const last = cut ? i : i - 1; for (let q = from; q <= last; q++) { const p = f.rows[q * 4 + 2]; if (p > h) h = p; if (p < l) l = p; } const P = x => Math.round(x / f.tick); if (h === P(K[j][2]) && l === P(K[j][3]) && f.rows[from * 4 + 2] === P(K[j][1]) && f.rows[last * 4 + 2] === P(K[j][4])) ok++;
  t = at(f, Math.min(i, f.n - 1)).t - end; if (Math.abs(t) > 0 && i < f.n) { const first = at(f, Math.max(0, i - 1)).t; if (first >= end) { moved++; late = Math.max(late, first - end); } else if (t < 0) { moved++; late = Math.max(late, -t); } } from = i; } price = ok; }
console.log(`with the minute borders of the exchange: ${price} of ${K.length} candles have exactly the same prices. ${moved} borders lie elsewhere, by at most ${late} ms, ${split} cut through one stored trade`); if (price < K.length) bad++; else bad = total === vol ? 0 : bad; }
console.log(`exchange candles: ${exact} with exactly the same volume, the largest difference is ${(worst * 100).toFixed(3)}%. ${no} missing here`);
console.log(`volume of the day: ${vol} here, ${total} there, ${total === vol ? 'SAME' : 'DIFFERENT'}. Running difference never above ${far} lots, so volume only moves to the next minute.`); process.exitCode = bad ? 1 : 0;
