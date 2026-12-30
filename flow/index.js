// Server part of the order flow view. Everything under /api/flow/ ends up here.
import fs from 'node:fs';
import path from 'node:path';
import { DIR, OFFLINE } from './config.js';
import { market, listed } from './markets.js';
import { Collector } from './collector.js';
import { Downloads } from './history.js';
import { dayInfo, folder, patient, tradeFile, writeSafe } from './tradelog.js';
import { bookFile, bookInfo, readRange } from './booklog.js';
import { dayName } from '../public/js/flow/calc/format.js';
import { Worker } from 'node:worker_threads';

export const VERSION = 2;
const send = (res, code, body) => { res.writeHead(code, { 'content-type': 'application/json', 'cache-control': 'no-store' }); res.end(JSON.stringify(body)); };
// One day after the other, each in its own thread.
let line = Promise.resolve(); const running = new Map();
const makeDigest = (symbol, day, file) => { const k = symbol + day; if (!running.has(k)) { const p = line.then(() => new Promise((ok, bad) => { const w = new Worker(new URL('./digest-worker.js', import.meta.url), { workerData: { symbol, day } }); w.once('message', v => { patient(() => writeSafe(file, v)).then(ok, bad); }); w.once('error', bad); w.once('exit', c => c && bad(new Error('The day could not be summed up'))); })).finally(() => running.delete(k)); running.set(k, p); line = p.catch(() => {}); } return running.get(k); };
const okDay = d => /^\d{4}-\d\d-\d\d$/.test(d || '') && !isNaN(Date.parse(d)), PACKET = 70, MINFREE = 5e9;

// user: folder of the owner's settings. The other helpers belong to server.js, so files are written the same safe way.
export function flowApi({ user, saveAtomic, loadJson, readBody }) {
  const dir = path.join(user, 'flow'), settings = path.join(dir, 'settings.json'), recFile = path.join(DIR, 'recorder.json'), live = new Map(), downloads = new Downloads(); let lowDisk = false; downloads.ondone = (s, d) => makeDigest(s, d, path.join(folder(s, 'digest'), d + '.bin')).catch(() => {});
  let rec = { v: 1, markets: ['BTCUSDT', 'ETHUSDT'], record: [], bookDays: 0 }; try { rec = { ...rec, ...JSON.parse(fs.readFileSync(recFile, 'utf8')) }; } catch { /* first start */ }
  const saveRec = () => writeSafe(recFile, JSON.stringify(rec));
  const collector = async symbol => { let c = live.get(symbol); if (!c) { const mk = await market(symbol); c = live.get(symbol); if (!c) { c = new Collector(mk, { record: () => !lowDisk && rec.record.includes(symbol) }); live.set(symbol, c); c.once('ready', () => setTimeout(() => c.fillToday(), 1500)); c.start(); c.on('day', () => c.fillToday()); } } return c; };
  const names = (symbol, kind) => { const d = folder(symbol, kind); return fs.existsSync(d) ? fs.readdirSync(d).filter(x => /^\d{4}-\d\d-\d\d\.bin$/.test(x)).map(x => x.slice(0, 10)) : []; };
  const days = symbol => [...new Set([...names(symbol, 'trades'), ...names(symbol, 'book')])].sort().reverse().map(day => { let info = null; try { live.get(symbol)?.log.flush(); if (fs.existsSync(tradeFile(symbol, day))) info = dayInfo(symbol, day); } catch (e) { info = { broken: e.message }; } return { day, trades: info, book: bookInfo(symbol, day) }; });
  // Old book recordings are removed only when the owner has set a limit.
  function tidy() { try { const s = fs.statfsSync(fs.existsSync(DIR) ? DIR : path.parse(DIR).root); lowDisk = s.bavail * s.bsize < MINFREE; } catch { /* unknown */ } if (rec.bookDays > 0) { const old = dayName(Date.now() - rec.bookDays * 864e5); for (const m of rec.markets) for (const d of names(m, 'book')) if (d < old) fs.unlinkSync(bookFile(m, d)); } }
  const space = () => { let trades = 0, book = 0; const free = (() => { try { const s = fs.statfsSync(DIR); return s.bavail * s.bsize; } catch { return null; } })(); if (fs.existsSync(DIR)) for (const m of fs.readdirSync(DIR)) for (const [k, add] of [['trades', n => { trades += n; }], ['book', n => { book += n; }]]) { const d = path.join(DIR, m, k); if (fs.existsSync(d)) for (const f of fs.readdirSync(d)) add(fs.statSync(path.join(d, f)).size); } return { trades, book, free, lowDisk, dir: DIR }; };
  // What is stored, market by market, and how much a clean-up would free.
  const stock = () => !fs.existsSync(DIR) ? [] : fs.readdirSync(DIR).filter(m => /^[A-Z0-9]{5,20}$/.test(m)).map(m => { const o = { symbol: m }; for (const k of ['trades', 'book']) o[k] = names(m, k).sort().map(d => [d, fs.statSync(k === 'trades' ? tradeFile(m, d) : bookFile(m, d)).size]); return o; }).filter(o => o.trades.length || o.book.length);
  const drop = (symbol, day, what) => { for (const f of what === 'book' ? [bookFile(symbol, day)] : [tradeFile(symbol, day), tradeFile(symbol, day).replace(/bin$/, 'json'), path.join(folder(symbol, 'digest'), day + '.bin')]) if (fs.existsSync(f)) fs.unlinkSync(f); };

  // Everything the owner made in this view, as one object. Market data is not in it.
  const NAME = /^[A-Za-z0-9-]{3,60}$/, keep = path.join(dir, 'backups'), own = () => Object.fromEntries((fs.existsSync(dir) ? fs.readdirSync(dir) : []).filter(f => f.endsWith('.json') && NAME.test(f.slice(0, -5))).map(f => [f.slice(0, -5), loadJson(path.join(dir, f))])), pack = shots => { const o = { app: 'orderflow-backup', v: 1, t: Date.now(), files: own() }, d = path.join(dir, 'shots'); if (shots && fs.existsSync(d)) o.shots = Object.fromEntries(fs.readdirSync(d).filter(f => f.endsWith('.jpg')).map(f => [f.slice(0, -4), fs.readFileSync(path.join(d, f)).toString('base64')])); return o; };
  // The present state is written away first. Only then files are replaced, and files the backup does not know are taken out.
  function restore(d) {
    if (d?.app !== 'orderflow-backup' || d.v !== 1 || !d.files || typeof d.files !== 'object') throw new Error('This is not a backup of the order flow view'); const E = Object.entries(d.files); if (!E.length) throw new Error('The backup is empty'); for (const [k, v] of E) if (!NAME.test(k) || !v || typeof v !== 'object' || !Number.isInteger(v.v)) throw new Error(`The part "${String(k).slice(0, 40)}" is damaged`);
    fs.mkdirSync(keep, { recursive: true }); const name = new Date().toISOString().slice(0, 19).replace(/:/g, '-'); saveAtomic(path.join(keep, name + '.json'), JSON.stringify(pack(false))); for (const [k, v] of E) saveAtomic(path.join(dir, k + '.json'), JSON.stringify(v)); for (const k of Object.keys(own())) if (!(k in d.files)) fs.unlinkSync(path.join(dir, k + '.json')); for (const old of fs.readdirSync(keep).filter(f => f.endsWith('.json')).sort().slice(0, -10)) fs.unlinkSync(path.join(keep, old)); return { ok: true, kept: name, files: E.length };
  }

  // A slow browser gets the book changes of a while as one change. A gap stays a gap.
  const join = ev => { const out = []; let b = new Map(), a = new Map(), t = 0; const put = () => { if (t) out.push([t, [...b].flat(), [...a].flat()]); b = new Map(); a = new Map(); t = 0; }; for (const e of ev) { if (e[1] === null) { put(); out.push(e); continue; } t = e[0]; for (let i = 0; i < e[1].length; i += 2) b.set(e[1][i], e[1][i + 1]); for (let i = 0; i < e[2].length; i += 2) a.set(e[2][i], e[2][i + 1]); } put(); return out; };
  // Live events. Packets go out every 70 ms; if the browser is slow they grow, and no trade is ever left out.
  async function stream(req, res, symbol) {
    if (!OFFLINE && !rec.record.includes(symbol)) { if (!rec.markets.includes(symbol)) rec.markets.push(symbol); if (rec.off?.includes(symbol) !== true) rec.record.push(symbol); saveRec(); }
    let c; try { c = await collector(symbol); } catch (e) { res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store' }); res.write(`event: status\ndata: ${JSON.stringify({ light: OFFLINE ? 'offline' : 'reconnecting', note: e.message })}\n\nretry: 3000\n\n`); return res.end(); }
    res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store', connection: 'keep-alive' }); let t = [], ev = [], slow = false; const out = [];
    const say = (name, d) => { out.push(`event: ${name}\ndata: ${JSON.stringify(d)}\n\n`); }, full = () => { ev = []; if (c.sync.state === 'live') say('book', { full: true, t: c.pictureT(), b: [...c.sync.book.bids].flat(), a: [...c.sync.book.asks].flat() }); };
    const on = { trade: x => t.push(x.id, x.t, x.price, x.side * x.lots), book: e => { ev.push([e.t, e.bids.flat(), e.asks.flat()]); if (ev.length > 600) ev = join(ev); }, bookgap: g => { ev.push([g, null]); }, bookreset: full, status: s => say('status', s), filled: s => say('filled', s) };
    say('hello', { symbol, market: c.mk, now: c.now() + c.skew }); say('status', c.status()); full(); for (const [k, f] of Object.entries(on)) c.on(k, f); let beat = 0;
    const timer = setInterval(() => {
      if (slow) return; if (t.length) { say('trades', t); t = []; } if (ev.length) { say('book', { ev }); ev = []; } if (++beat % 70 === 0) say('status', c.status());
      if (out.length) { slow = !res.write(out.join('')); out.length = 0; }
    }, PACKET); res.on('drain', () => { slow = false; });
    res.on('close', () => { clearInterval(timer); for (const [k, f] of Object.entries(on)) c.off(k, f); });
  }
  async function handle(req, res, url, p) {
    const [name, a, b] = p.slice('/api/flow/'.length).split('/'), q = url.searchParams, body = async () => JSON.parse(await readBody(req) || '{}');
    if (name === 'status') return send(res, 200, { ok: true, version: VERSION, offline: OFFLINE, live: [...live].map(([k, c]) => ({ symbol: k, ...c.status() })) });
    if (name === 'settings') {
      if (req.method === 'PUT') { const text = await readBody(req), v = JSON.parse(text); if (!v || typeof v !== 'object' || !Number.isInteger(v.v)) return send(res, 400, { error: 'Settings without a version' }); fs.mkdirSync(dir, { recursive: true }); saveAtomic(settings, text); return send(res, 200, { ok: true }); }
      return send(res, 200, fs.existsSync(settings) ? loadJson(settings) : {});
    }
    if (name === 'store') { // small files of the view: drawings, journal, signals
      if (!/^[A-Za-z0-9-]{3,60}$/.test(a || '')) return send(res, 400, { error: 'Bad name' }); const file = path.join(dir, a + '.json');
      if (req.method === 'PUT') { const text = await readBody(req), v = JSON.parse(text); if (!v || typeof v !== 'object' || !Number.isInteger(v.v)) return send(res, 400, { error: 'File without a version' }); fs.mkdirSync(dir, { recursive: true }); saveAtomic(file, text); return send(res, 200, { ok: true }); } return send(res, 200, fs.existsSync(file) ? loadJson(file) : {});
    }
    if (name === 'shot') { // pictures of paper trades
      if (!/^[a-z0-9-]{3,60}$/i.test(a || '')) return send(res, 400, { error: 'Bad name' }); const file = path.join(dir, 'shots', a + '.jpg');
      if (req.method === 'PUT') { const m = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(await readBody(req)); if (!m) return send(res, 400, { error: 'Not a picture' }); fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, Buffer.from(m[1], 'base64')); return send(res, 200, { ok: true }); }
      if (!fs.existsSync(file)) return send(res, 404, { error: 'No picture' }); res.writeHead(200, { 'content-type': 'image/jpeg', 'cache-control': 'no-store' }); return fs.createReadStream(file).pipe(res);
    }
    if (name === 'markets') { let list = [], note = null; try { list = await listed(); } catch (e) { note = e.message; } return send(res, 200, { list, chosen: rec.markets, note }); }
    if (name === 'market') { try { return send(res, 200, await market(a)); } catch (e) { return send(res, 404, { error: e.message }); } }
    if (name === 'recorder') {
      if (req.method === 'PUT') {
        const v = await body(); if (Array.isArray(v.markets)) { for (const m of v.markets) await market(m); rec.markets = v.markets; } if (Array.isArray(v.record)) { rec.off = rec.markets.filter(m => !v.record.includes(m)); rec.record = v.record.filter(m => rec.markets.includes(m)); } if (Number.isInteger(v.bookDays) && v.bookDays >= 0) rec.bookDays = v.bookDays; saveRec(); tidy();
        for (const m of rec.record) collector(m).catch(() => {}); return send(res, 200, rec);
      } return send(res, 200, rec);
    }
    if (name === 'days') { await market(a).catch(e => { if (!/^[A-Z0-9]{5,20}$/.test(a || '')) throw e; }); return send(res, 200, days(a)); }
    if (name === 'space') return send(res, 200, space());
    if (name === 'stock') return send(res, 200, { list: stock(), today: dayName(Date.now()) });
    if (name === 'clean' && req.method === 'POST') { const v = await body(), o = stock().find(x => x.symbol === v.symbol), today = dayName(Date.now()); if (!o || !['trades', 'book'].includes(v.what) || !okDay(v.before)) return send(res, 400, { error: 'What should be deleted?' }); const list = o[v.what].filter(([d]) => d < v.before && d < today); for (const [d] of list) drop(v.symbol, d, v.what); return send(res, 200, { days: list.length, bytes: list.reduce((n, x) => n + x[1], 0) }); }
    if (name === 'backup') return send(res, 200, pack(q.get('shots') === '1'));
    if (name === 'restore' && req.method === 'POST') { let d; try { d = await body(); } catch { return send(res, 400, { error: 'This file cannot be read' }); } try { return send(res, 200, restore(d)); } catch (e) { return send(res, 400, { error: e.message }); } }
    if (name === 'backups') { const n = q.get('name'); if (n) { const f = path.join(keep, n + '.json'); return /^[\dT-]{10,30}$/.test(n) && fs.existsSync(f) ? send(res, 200, loadJson(f)) : send(res, 404, { error: 'Not found' }); } return send(res, 200, { list: fs.existsSync(keep) ? fs.readdirSync(keep).filter(f => f.endsWith('.json')).sort().reverse().map(f => ({ name: f.slice(0, -5), size: fs.statSync(path.join(keep, f)).size })) : [] }); }
    if (name === 'downloads') { if (req.method === 'POST') { const v = await body(); if (v.do === 'add') { await market(v.symbol); if (!v.days?.length || !v.days.every(okDay)) return send(res, 400, { error: 'Choose a day' }); downloads.add(v.symbol, v.days.slice(0, 400)); } else if (v.do === 'pause' || v.do === 'resume') downloads.pause(v.do === 'pause'); else if (v.do === 'cancel') downloads.cancel(); else if (v.do === 'clear') downloads.clear(); } return send(res, 200, downloads.list()); }
    if ((name === 'trades' || name === 'book' || name === 'forget' || name === 'digest') && !(/^[A-Z0-9]{5,20}$/.test(a || '') && okDay(b))) return send(res, 400, { error: 'Bad market or day' });
    if (name === 'trades') { live.get(a)?.log.flush(); const f = tradeFile(a, b); if (!fs.existsSync(f)) return send(res, 404, { error: 'This day is not stored' }); const size = fs.statSync(f).size; res.writeHead(200, { 'content-type': 'application/octet-stream', 'content-length': size, 'cache-control': 'no-store' }); return fs.createReadStream(f, { end: size - 1, highWaterMark: 1 << 20 }).pipe(res); }
    if (name === 'digest') { // kept next to the day and made again when the day has changed
      const f = tradeFile(a, b), d = path.join(folder(a, 'digest'), b + '.bin'); if (!fs.existsSync(f)) return send(res, 404, { error: 'This day is not stored' }); if (!fs.existsSync(d) || fs.statSync(d).mtimeMs < fs.statSync(f).mtimeMs) await makeDigest(a, b, d);
      const size = fs.statSync(d).size; res.writeHead(200, { 'content-type': 'application/octet-stream', 'content-length': size, 'cache-control': 'no-store' }); return fs.createReadStream(d).pipe(res);
    }
    if (name === 'book') { live.get(a)?.books.flush(); const out = readRange(a, b, +q.get('from') || 0, +q.get('to') || 9e15); res.writeHead(200, { 'content-type': 'application/octet-stream', 'content-length': out.length, 'cache-control': 'no-store' }); return res.end(out); }
    if (name === 'forget' && req.method === 'POST') { const what = q.get('what'), today = b >= dayName(Date.now()); if (today && live.has(a)) return send(res, 409, { error: 'Today is still being recorded' }); if (what === 'trades' || what === 'book') drop(a, b, what); else return send(res, 400, { error: 'What should be deleted?' }); return send(res, 200, { ok: true }); }
    if (name === 'cut' && process.env.BT_USERDATA) { const c = live.get(a); for (const k of ['trades', 'book']) c?.lost(k, c.socks[k]); return send(res, 200, { ok: !!c }); } // only for tests
    if (name === 'live') return stream(req, res, a);
    return send(res, 404, { error: 'Not found' });
  }
  // Called once the server really runs, so a second window never records twice.
  handle.start = () => { tidy(); setInterval(tidy, 600e3).unref(); if (!OFFLINE) for (const m of rec.record) collector(m).catch(e => console.error('Order flow recording of', m, 'could not start:', e.message)); };
  handle.stop = () => { for (const c of live.values()) c.stop(); live.clear(); };
  handle.downloads = downloads; handle.collector = collector; return handle;
}
