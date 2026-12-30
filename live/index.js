// Server part of Live: starts the MT5 reader and the Binance feed, keeps the candles of every market and hands everything to the browser.
// Nothing here can place an order. Everything under /api/live ends up in handle().
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import { NY, CALS, zone } from '../public/js/time.js';
import { LiveMarket, KEEP_SECONDS, empty, joinMinutes, mergeBars, pack } from '../public/js/livedata.js';
import { DIR, PYDIR, FAKE, OFFLINE, settings } from './config.js';
import { klines, serverTime, stream } from './binance.js';
import { olderBars, sameMarket } from './older.js';
import { fakeReader } from './fake.js';

const HERE = path.dirname(fileURLToPath(import.meta.url)), COLS = ['t', 'o', 'h', 'l', 'c', 'v'], TYPE = { t: Uint32Array, v: Float32Array };
// Measured on MetaQuotes-Demo: candles of the current year come at once, but every request that reaches into an earlier year stops ALL prices
// of the terminal for 3 to 15 seconds. So requests stay inside this year, and longer ones wait until the market is quiet.
const thisYear = (tf, n) => Math.max({ M1: 2000, H1: 300, D1: 3 }[tf], Math.min(n, Math.floor((Date.now() - Date.UTC(new Date().getUTCFullYear(), 0, 2)) / { M1: 60e3, H1: 3600e3, D1: 864e5 }[tf] * 0.68)));
const QUICK = [['M1', 2000], ['H1', 1000], ['M1', 10000], ['D1', 3]];
// The long history in growing steps: a step that is too big for the terminal costs only itself.
const near = q => { const n = thisYear('M1', 60000); return (q.m1?.n || 0) < n * 0.9 ? [['M1', n]] : []; };
const deep = q => [...((q.m1?.n || 0) > 50000 ? [] : [['M1', 40000], ['M1', 60000]]), ...((q.h1?.n || 0) > 15000 ? [] : [['H1', 5000], ['H1', 10000], ['H1', 20000]]), ...((q.d1?.n || 0) > 1500 ? [] : [['D1', 300], ['D1', 1000], ['D1', 2000]])];
const KEEP = 120000; // minutes kept per market
const json = (res, code, body) => { res.writeHead(code, { 'content-type': 'application/json', 'cache-control': 'no-store' }); res.end(JSON.stringify(body)); };
const sleep = ms => new Promise(r => setTimeout(r, ms).unref?.());

// ---- the broker's clock
// Two kinds are common and read the same for most of the year: New York time + 7 h, and Athens time (MetaQuotes-Demo). They differ in the
// weeks between the American and the European clock change. A wrong choice would move every killzone by an hour in those weeks.
export const clockOffset = (mode, t) => mode === 'ny+7' ? NY.off(t) + 25200 : typeof mode === 'number' ? mode * 3600 : zone(mode).off(t);
export const fromBroker = (t, mode) => mode === 'ny+7' ? NY.toUtc(t - 25200) : typeof mode === 'number' ? t - mode * 3600 : zone(mode).toUtc(t);
// A price that has just arrived shows what the broker's clock reads now. Null when that cannot be a full hour.
export function guessClock(raw, now, current) {
  const h = (raw - now) / 3600, off = Math.round(h); if (Math.abs(h - off) > 0.1 || Math.abs(off) > 14) return null;
  for (const m of [current, 'ny+7', 'Europe/Athens']) if (m != null && clockOffset(m, now) === off * 3600) return m; return off;
}
// Index futures and gold pause from 17:00 to 18:00 New York time. With the right clock no candle falls into that hour.
export function pickClock(raw, modes = ['ny+7', 'Europe/Athens']) {
  const bad = modes.map(m => { let n = 0; for (const t of raw) if (Math.floor(NY.local(fromBroker(t, m)) / 3600) % 24 === 17) n++; return n; }); return modes[bad.indexOf(Math.min(...bad))];
}
const decode = (b64, n) => { const b = Buffer.from(b64, 'base64'), a = b.buffer.slice(b.byteOffset, b.byteOffset + b.length), x = { n }; COLS.forEach((c, i) => { x[c] = new (TYPE[c] || Int32Array)(a, i * n * 4, n); }); return x; };
const rows = (list, digits) => { const x = empty(list.length), k = 10 ** digits; list.forEach((r, i) => { x.t[i] = r[0]; for (let c = 1; c < 5; c++) x[COLS[c]][i] = Math.round(r[c] * k); x.v[i] = r[5]; }); return x; };
const last = (x, n) => { if (x.n <= n) return x; const y = { n }; for (const c of COLS) y[c] = x[c].slice(x.n - n, x.n); return y; };

export function liveApi({ user, saveAtomic, loadJson, readBody }) {
  const cfg = settings(), file = path.join(user, 'live.json'), clients = new Set(), M = new Map(); let seq = 0, on = false, idle, saver, round = 0;
  const S = { phase: 'off', note: '', account: null, binance: null, ahead: 0 }; let clock = 'ny+7', proc = null, fake = null, guess = null, probe = null, dayT = null;
  for (const m of cfg.markets) M.set(m.id, { cfg: m, id: m.id, key: '', src: '', name: '', digits: m.digits, unit: m.lot, step: 0.01, min: 0.01, m1: null, h1: null, d1: null, s1: null, secs: 0, want: false, tries: 0, again: 0, market: null, quote: null, day: null });
  const all = () => [...M.values()], mt5 = q => q.key && q.src !== 'Binance';

  // ---- what is remembered between two starts
  const clocks = path.join(DIR, 'clocks.json'), readClocks = () => { try { return JSON.parse(fs.readFileSync(clocks, 'utf8')); } catch { return {}; } };
  const lastFile = path.join(DIR, 'last.json');
  // What each market was last time, so stored charts are there before MetaTrader answers.
  const remember = () => { try { fs.mkdirSync(DIR, { recursive: true }); fs.writeFileSync(lastFile, JSON.stringify({ clock, markets: Object.fromEntries(all().filter(q => q.key).map(({ id, key, src, name, digits, unit, step, min }) => [id, { key, src, name, digits, unit, step, min }])) })); } catch { /* only a convenience */ } };
  const recall = () => { try { const x = JSON.parse(fs.readFileSync(lastFile, 'utf8')); clock = x.clock; for (const [id, o] of Object.entries(x.markets)) { const q = M.get(id); if (q && !q.key) use(q, o.key, o.src, o.name, o); } } catch { /* first start */ } };

  // ---- to the browser
  const say = m => { m.i = ++seq; const text = `data: ${JSON.stringify(m)}\n\n`; for (const c of clients) c.write(text); };
  const state = () => ({ k: 's', ...S }), sources = () => ({ k: 'm', x: Object.fromEntries(all().map(q => [q.id, { src: q.src, name: q.name, digits: q.digits, contract: q.unit, step: q.step, min: q.min }])) });
  const days = () => ({ k: 'd', x: Object.fromEntries(all().filter(q => q.quote || q.day).map(q => [q.id, [q.quote?.p ?? q.day.c, q.quote?.b, q.quote?.a, q.quote?.t, q.day?.prev, q.day?.hi, q.day?.lo]])) });
  const tell = () => say(state()), tellSources = () => say(sources());
  const phase = (p, note = '') => { if (S.phase === p && S.note === note) return; S.phase = p; S.note = note; tell(); };
  const meta = q => { const { id, names, mt5, csv, binance, digits, lot, major, words, ...rest } = q.cfg; return { ...rest, symbol: id, digits: q.digits, contract: q.unit, step: q.step, min: q.min, src: q.src, name: q.name }; };

  // ---- candles of one market
  const copy = (x, from = 0) => { let a = 0; if (from) { a = x.n; while (a && x.t[a - 1] >= from) a--; } const y = { n: x.n - a }; for (const c of COLS) y[c] = x[c].slice(a, x.n); return y; };
  // Loaded candles count, except for what has arrived live after them.
  const fresh = (stored, live) => !live?.n ? stored : !stored?.n ? copy(live) : mergeBars(stored, copy(live, stored.t[stored.n - 1]));
  const now1 = q => q.m1 = fresh(q.m1, q.market?.m1);
  function rebuild(q) {
    if (!q.m1?.n) return; now1(q); if (q.secs === 2) q.s1 = last(fresh(q.s1, q.market?.s1) || empty(), KEEP_SECONDS);
    const cal = CALS[q.cfg.cal], own = { h1: q.h1 || empty(), d1: cal?.all && q.src !== 'Binance' ? empty() : q.d1 || empty() };
    if (mt5(q) && q.old === undefined) { try { const o = olderBars(q.cfg.csv); q.old = o && { h1: rows(o.h1, q.digits), d1: rows(o.d1, q.digits) }; } catch (e) { q.old = null; console.error('Older prices of', q.id, e.message); } }
    if (q.old && own.h1.n) { q.fits = sameMarket(q.old.h1, own.h1) ?? q.fits; if (q.fits) { own.h1 = mergeBars(q.old.h1, own.h1); if (!cal?.all) own.d1 = mergeBars(q.old.d1, own.d1); } }
    const p = pack({ m1: q.m1, ...own, s1: q.secs === 2 ? q.s1 || empty() : null }, cal);
    const was = q.market; q.market = new LiveMarket({ ...meta(q), sections: p.sections, bytes: p.bytes }, p.buf); q.market.quote = q.quote; q.market.newest = q.quote?.t; if (q.secs === 1 && was?.s1) { q.market.s1 = was.s1; q.market.bare = true; } say({ k: 'h', s: q.id });
  }
  function take(q, tf, x) {
    if (tf === 'M1') { const live = q.market && copy(q.market.m1); q.m1 = last(joinMinutes(q.m1?.n ? fresh(q.m1, live) : live, x), KEEP); } else if (tf === 'S1') { q.s1 = q.s1 ? mergeBars(q.s1, x) : x; q.secs = 2; } else { const k = tf.toLowerCase(); q[k] = mergeBars(q[k], x); }
    clearTimeout(q.wait); q.wait = setTimeout(() => rebuild(q), q.market ? 300 : 20);
  }
  const base = q => path.join(DIR, q.key.replace(/[^A-Za-z0-9.+-]+/g, '_'));
  function save(q) {
    if (!q.m1?.n || !q.key) return; try {
      now1(q); q.m1 = last(q.m1, KEEP); fs.mkdirSync(DIR, { recursive: true }); const parts = [], n = {}; for (const k of ['m1', 'h1', 'd1']) { const x = q[k] || empty(); n[k] = x.n; for (const c of COLS) parts.push(Buffer.from(x[c].buffer, x[c].byteOffset, x.n * 4)); }
      const f = base(q); fs.writeFileSync(f + '.tmp', Buffer.concat([Buffer.from(JSON.stringify({ v: 1, key: q.key, clock, digits: q.digits, n }).padEnd(512)), ...parts])); fs.renameSync(f + '.tmp', f + '.bin');
    } catch (e) { console.error('Live prices not stored:', q.id, e.message); }
  }
  function load(q) {
    try {
      const b = fs.readFileSync(base(q) + '.bin'), a = b.buffer.slice(b.byteOffset, b.byteOffset + b.length), i = JSON.parse(b.subarray(0, 512).toString()); if (i.v !== 1 || i.key !== q.key || i.digits !== q.digits || (q.src !== 'Binance' && i.clock !== clock)) return; let at = 512;
      for (const k of ['m1', 'h1', 'd1']) { const x = { n: i.n[k] }; for (const c of COLS) { x[c] = new (TYPE[c] || Int32Array)(a, at, x.n); at += x.n * 4; } q[k] = x; } rebuild(q);
    } catch { /* not stored yet */ }
  }
  const forget = q => { clearTimeout(q.wait); Object.assign(q, { old: undefined, fits: false, m1: null, h1: null, d1: null, s1: null, secs: 0, tries: 0, again: 0, market: null }); };
  // Another source or account means other prices: never mix them.
  function use(q, key, src, name, o = {}) { if (q.key === key) return false; if (q.key) save(q); forget(q); Object.assign(q, { key, src, name, quote: null, day: null }, o); if (q.want && key) load(q); return true; }
  const ticks = (q, x) => { for (const r of x) { const t = { t: r[0], p: r[1], b: r[2], a: r[3], h: r[4], l: r[5], v: r[6], o: r[7] }; q.quote = t; q.market?.take(t); if (q.day) { q.day.hi = Math.max(q.day.hi, t.h ?? t.p); q.day.lo = Math.min(q.day.lo, t.l ?? t.p); } } say({ k: 't', s: q.id, x }); };
  const bars = (q, x) => { if (!q.market) return; const m = q.market.m1, late = m.n > 3 && x.length > 3 && m.t[m.n - 3], before = late ? sum(m, x[0][0], late) : 0; if (!q.market.bars(x)) return; say({ k: 'b', s: q.id, x }); if (late && q.secs === 2 && sum(q.market.m1, x[0][0], late) !== before) { q.secs = 0; seconds(q); } };
  const sum = (m, a, b) => { let v = 0; for (let i = m.n - 1; i >= 0 && m.t[i] >= a; i--) if (m.t[i] < b) v += m.h[i] + m.l[i] + m.c[i]; return v; };

  // ---- a chart asks for a market
  function want(q) {
    if (!q.want) { q.want = true; hot(); if (q.key && !q.market) load(q); quick([q]); }
  }
  const hot = () => { if (proc?.stdin.writable) proc.stdin.write(JSON.stringify({ hot: all().filter(q => q.want && mt5(q)).map(q => q.id) }) + '\n'); };
  const job = (q, get) => ({ id: q.id, name: q.name, digits: q.digits, get });
  // Enough to draw. After a break only what is new.
  async function quick(list) {
    const mine = list.filter(q => mt5(q)); for (const q of list) if (q.src === 'Binance') coins(q); if (!mine.length || !(S.account || fake)) return;
    const need = q => { const n = now1(q)?.n; if (!n) return QUICK; const gap = Math.ceil((Date.now() / 1000 - q.m1.t[n - 1]) / 60) + 30; return [['M1', Math.max(300, Math.min(10000, gap))], ['H1', 300], ['D1', 3], ...(q.old === null || !q.cfg.csv ? [['H1', thisYear('H1', 5000)]] : [])]; };
    await Promise.all(mine.map(q => history([job(q, need(q))], 60000, 'chart')));
  }
  // Two months of minutes right after a chart is open. Longer history only while nothing moves in MetaTrader, for example at the weekend.
  const quiet = () => all().every(q => !mt5(q) || !q.quote || Date.now() - q.quote.t > 90e3);
  async function deepWork(r) {
    while (on && r === round) { const calm = quiet(), todo = calm ? deep : near, q = all().find(x => x.want && mt5(x) && x.m1?.n && x.tries < 4 && Date.now() > x.again && todo(x).length); if (!q) { await sleep(500); continue; } q.tries++; q.again = Date.now() + 180e3; for (const step of todo(q)) if (r === round && on && (!calm || quiet())) await history([job(q, [step])], 100000, 'back'); await sleep(400); if (r === round) save(q); }
  }
  async function seconds(q) {
    if (q.secs || !q.market) return; q.secs = 1; q.market.series('1s'); // live seconds are collected from here on, so nothing is lost while the older ones load
    if (q.src === 'Binance') { try { for (const n of [2000, 21600]) { const r = await klines(q.name, 'S1', n); if (q.src === 'Binance') take(q, 'S1', rows(r, q.digits)); } } catch (e) { console.error('Binance seconds:', e.message); if (q.secs === 1) q.secs = 0; } return; }
    await history([job(q, [['S1', 1]])], 40000, 'ticks'); await sleep(350); if (q.secs === 2) { history([job(q, [['S1', 6]])], 60000, 'ticks'); return; } if (q.secs === 1 && q.market) { q.secs = 2; q.s1 = null; rebuild(q); setTimeout(() => { if (on && q.want && q.market) { history([job(q, [['S1', 6]])], 90000, 'ticks'); } }, 60e3).unref(); } // none stored in the terminal yet: start with what comes in
  }

  // ---- MetaTrader 5
  function message(m) {
    const q = M.get(m.s), T = t => fromBroker(t, clock);
    if (m.k === 'phase') { if (m.phase !== 'starting') { S.account = null; crypto(); } phase(m.phase, m.error || ''); }
    else if (m.k === 'hello') hello(m).catch(e => console.error('Live:', e));
    else if (m.k === 'account') { const a = m.account; a.positions = a.positions.map(p => ({ ...p, t: T(p.t), s: idOf(p.name) })); a.orders = a.orders.map(o => ({ ...o, s: idOf(o.name) })); S.account = a; S.phase = a.connected ? 'live' : 'offline'; S.note = ''; tell(); }
    else if (!q || !mt5(q)) { if (probe && m.k === 'hist') probe(decode(m.d, m.n).t); }
    else if (m.k === 'tick' || m.k === 'first') {
      const raw = m.k === 'tick' ? m.x : [m.x]; if (m.k === 'tick') watchClock(raw.at(-1)[0] / 1000);
      ticks(q, raw.map(r => [T(Math.floor(r[0] / 1000)) * 1000 + r[0] % 1000, r[3], r[1], r[2]]));
    }
    else if (m.k === 'bars') bars(q, m.x.map(b => [T(b[0]), ...b.slice(1)]));
    else if (m.k === 'day') { const [a, b] = m.x.length > 1 ? m.x : [null, m.x[0]]; q.day = { prev: a?.[3] ?? null, hi: b[1], lo: b[2], c: b[3] }; clearTimeout(dayT); dayT = setTimeout(() => say(days()), 200); }
    else if (m.k === 'hist') {
      const x = decode(m.d, m.n); if (probe) { probe(x.t); return; } if (m.tf !== 'D1') { let n = 0; for (let i = 0; i < x.n; i++) { const t = T(x.t[i]); if (n && t <= x.t[n - 1]) continue; for (const c of COLS) x[c][n] = x[c][i]; x.t[n++] = t; } x.n = n; for (const c of COLS) x[c] = x[c].slice(0, n); } take(q, m.tf, x);
    }
  }
  const idOf = name => all().find(q => q.name === name && mt5(q))?.id || null;
  function watchClock(raw) {
    const g = guessClock(raw, Date.now() / 1000, clock); if (g == null || g === clock) { guess = null; return; } if (guess?.g !== g) { guess = { g, n: 1 }; return; } if (++guess.n < 4) return;
    guess = null; setClock(g, S.account?.server); begin();
  }
  // Everything loaded with another clock is at the wrong time and has to go.
  function setClock(mode, server) {
    if (server) { const x = readClocks(); x[server] = mode; try { fs.mkdirSync(DIR, { recursive: true }); fs.writeFileSync(clocks, JSON.stringify(x)); } catch { /* measured again next time */ } }
    if (mode === clock) return; clock = mode; for (const q of all()) if (mt5(q)) forget(q);
  }
  function begin() { const r = ++round; hot(); quick(all().filter(q => q.want)); deepWork(r); dayWork(r); }
  // Close of yesterday, high and low of today for the lists.
  async function dayWork(r) { while (on && r === round) { const l = all().filter(mt5); while (l.length && on && r === round) { await history(l.splice(0, 1).map(q => job(q, [['DAY', 2]])), 60000, 'back'); await sleep(30); } if (fake) return; await sleep(600e3); } }
  async function hello(m) {
    const a = m.account, saved = readClocks()[a.server], r = ++round; S.account = null;
    if (saved != null) setClock(saved);
    else { // a broker seen for the first time
      const id = Object.keys(m.symbols).find(k => k === 'XAUUSD' || k === 'NAS100') || Object.keys(m.symbols).find(k => M.get(k)?.cfg.cal === 'cme'); let mode = 'ny+7';
      if (id) { const s = m.symbols[id]; phase('clock'); probe = t => { mode = pickClock(t); }; try { await history([{ id, name: s.name, digits: s.digits, get: [['H1', 5000]] }], 45000, 'chart'); } finally { probe = null; } } if (r !== round || !on) return; setClock(mode, a.server);
    }
    S.account = a; crypto();
    for (const q of all()) { const s = m.symbols[q.id]; if (s) { const set = { digits: s.digits, step: s.step, min: s.min, ...(s.unit ? { unit: +s.unit.toPrecision(10) } : {}) }; Object.assign(q, set); use(q, `${a.server}_${s.name}`, a.server, s.name); } else if (q.src !== 'Binance') use(q, '', '', ''); }
    remember(); tellSources(); message({ k: 'account', account: a }); begin();
  }
  // Three workers, so nothing waits for something less important: the chart being opened, seconds, and everything in the background.
  // The background starts a step only while no chart is waiting. A worker that hangs is replaced, that costs one step.
  const lanes = Object.fromEntries(['chart', 'ticks', 'back'].map(n => [n, { n, p: null, list: [], cur: null }])); let chartAt = 0;
  const history = (jobs, limit, lane) => { if (!jobs.length) return; if (fake) return fake.history(jobs); return new Promise(done => { lanes[lane].list.push({ jobs, limit, done }); pump(lanes[lane]); }); };
  function pump(L) {
    if (L.cur || !L.list.length || !on) return; if (L.n === 'chart') chartAt = Date.now(); else if (L.n === 'back' && (lanes.chart.cur || lanes.chart.list.length || Date.now() - chartAt < 500)) { clearTimeout(L.t); L.t = setTimeout(() => pump(L), 200); return; }
    const c = L.cur = L.list.shift(), end = () => { if (L.cur !== c) return; clearTimeout(c.t); L.cur = null; if (L.n === 'chart') chartAt = Date.now(); c.done(); pump(L); };
    if (!L.p) { const p = L.p = run('history', { path: cfg.mt5 }, 0, m => { if (m.k === 'done') L.end?.(); else message(m); }), gone = () => { if (L.p === p) { L.p = null; L.end?.(); } }; p.on('close', gone); p.on('error', gone); }
    L.end = end; c.t = setTimeout(() => L.p?.kill(), c.limit); L.p.stdin.write(JSON.stringify(c.jobs) + '\n');
  }
  const python = () => cfg.python || path.join(PYDIR, 'Scripts', 'python.exe');
  function run(mode, arg, limit, take = message) {
    const p = spawn(python(), ['-X', 'utf8', path.join(HERE, 'reader.py'), mode, JSON.stringify(arg)], { windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] }); let parts = [], err = ''; const t = limit && setTimeout(() => p.kill(), limit);
    p.stdout.on('data', d => { let a = 0, i; while ((i = d.indexOf(10, a)) >= 0) { parts.push(d.subarray(a, i)); const text = Buffer.concat(parts).toString(); parts = []; a = i + 1; try { take(JSON.parse(text)); } catch (e) { console.error('Live reader:', e.message); } } if (a < d.length) parts.push(d.subarray(a)); });
    p.stderr.on('data', d => { err = (err + d).slice(-2000); }); p.stdin.on('error', () => {}); p.on('close', c => { clearTimeout(t); if (c && err) console.error('Live reader stopped:', err.trim().split('\n').at(-1)); }); return p;
  }
  // The Python part is set up by itself the first time.
  async function prepare() {
    if (fs.existsSync(python())) return true; if (cfg.python) { phase('nopython', cfg.python); return false; } phase('setup');
    const go = (cmd, args) => new Promise(done => { const p = spawn(cmd, args, { windowsHide: true, stdio: 'ignore' }); p.on('error', () => done(false)); p.on('close', c => done(c === 0)); });
    const ok = (await go('py', ['-3', '-m', 'venv', PYDIR]) || await go('python', ['-m', 'venv', PYDIR])) && await go(path.join(PYDIR, 'Scripts', 'python.exe'), ['-m', 'pip', 'install', '--disable-pip-version-check', '-q', 'MetaTrader5']);
    if (!ok) { fs.rmSync(PYDIR, { recursive: true, force: true }); phase('nopython'); } return ok;
  }
  async function reader() {
    if (!await prepare()) return crypto(); let wait = 1000;
    while (on) { const t0 = Date.now(); proc = run('live', { path: cfg.mt5, symbols: cfg.markets.map(m => ({ id: m.id, names: m.names })) }); hot(); await new Promise(done => { proc.on('close', done); proc.on('error', done); }); proc = null; if (!on) return; round++; S.account = null; phase('starting'); wait = Date.now() - t0 > 60000 ? 1000 : Math.min(30000, wait * 2); await sleep(wait); }
  }

  // ---- crypto from Binance, when the account in MT5 does not offer it
  function crypto() {
    if (!on || FAKE) return; const up = () => { const l = all().filter(q => q.stop); const v = l.length ? l.every(q => q.up) : null; if (S.binance !== v) { S.binance = v; tell(); } };
    for (const q of all()) { if (!q.cfg.binance) continue; const own = S.account && mt5(q); if (own) { q.stop?.(); q.stop = null; continue; } if (q.stop) continue;
      const sym = q.cfg.binance, mine = () => q.src === 'Binance' && on; use(q, 'Binance_' + sym, 'Binance', sym, { digits: 2, unit: 1, step: 0.01, min: 0.01 }); tellSources();
      q.stop = stream(sym, { ticks: x => mine() && ticks(q, x), quote: (b, a) => { if (mine()) { if (q.quote) { q.quote.b = b; q.quote.a = a; } say({ k: 'q', s: q.id, b, a }); } }, bars: x => mine() && bars(q, x), up: v => { q.up = v; up(); if (v && mine() && q.secs === 2) { q.secs = 0; seconds(q); } } });
      klines(sym, 'D1', 2).then(d => { if (mine() && d.length > 1) { q.day = { prev: d[0][4], hi: d[1][2], lo: d[1][3], c: d[1][4] }; say(days()); } }).catch(() => {}); if (q.want) coins(q); }
    up();
  }
  async function coins(q) {
    if (q.coins) return; q.coins = true; const sym = q.cfg.binance, mine = () => q.src === 'Binance' && on, get = async (tf, n) => { const r = await klines(sym, tf, n); if (mine()) take(q, tf, rows(r, q.digits)); };
    try { for (let k = 0; k < 6 && mine(); k++) try { const have = now1(q)?.n || 0, gap = have ? Math.ceil((Date.now() / 1000 - q.m1.t[have - 1]) / 60) + 5 : 1e9; if (!have) await get('M1', 1000); await get('M1', Math.min(5000, gap)); await get('H1', have ? 1000 : 5000); await get('D1', have ? 100 : 2000); if (have < 50000 || gap > 5000) { await get('H1', 20000); await get('M1', 60000); } await sleep(200); save(q); return; } catch (e) { console.error('Binance history:', e.message); await sleep(5000 * (k + 1)); } } finally { q.coins = false; }
  }

  // ---- start with the first page, stop a minute after the last one has gone
  // How far this computer's clock runs ahead, for the countdown and the age of prices.
  async function clockError() { let best = 1e9; for (let k = 0; k < 5; k++) try { const a = Date.now(), t = await serverTime(), b = Date.now(); if (b - a < best) { best = b - a; S.ahead = Math.round((a + b) / 2 - t); } } catch { return; } tell(); }
  function start() {
    clearTimeout(idle); if (on) return; on = true; if (OFFLINE) return phase('offline', 'test'); if (!FAKE) clockError(); phase('starting'); recall(); tellSources(); saver = setInterval(() => { for (const q of all()) if (q.want) save(q); say(days()); }, 600e3);
    if (FAKE) { fake = fakeReader(cfg.markets, message); fake.start(); } else reader().catch(e => { console.error(e); phase('nopython', e.message); });
  }
  function stop() { if (!on) return; on = false; round++; clearTimeout(idle); clearInterval(saver); fake?.stop(); fake = null; const work = Object.values(lanes).map(L => { const p = L.p; L.p = null; L.list.splice(0).forEach(j => j.done()); L.end?.(); return p; }); for (const p of [proc, ...work]) if (p) { p.stdin.end(); setTimeout(() => p.kill(), 1500).unref(); } for (const q of all()) { q.stop?.(); q.stop = null; if (q.want) save(q); q.want = false; } S.phase = 'off'; S.account = null; }

  async function handle(req, res, url, p) {
    const name = p.slice('/api/live'.length).replace(/^\//, '');
    if (!name) {
      if (req.method === 'PUT') { const text = await readBody(req), v = JSON.parse(text); if (!Number.isInteger(v?.v)) return json(res, 400, { error: 'Workspace without a version' }); saveAtomic(file, text); return json(res, 200, { ok: true }); }
      return json(res, 200, { saved: fs.existsSync(file) ? loadJson(file) : null, markets: all().map(meta) });
    }
    if (name === 'stream') {
      res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store', connection: 'keep-alive' }); clients.add(res); const beat = setInterval(() => res.write(': \n\n'), 15000); start(); for (const m of [state(), sources(), days()]) res.write(`data: ${JSON.stringify({ ...m, i: seq })}\n\n`);
      req.on('close', () => { clearInterval(beat); clients.delete(res); if (!clients.size) { clearTimeout(idle); idle = setTimeout(stop, 60000); idle.unref(); } }); return;
    }
    if (name.startsWith('data/')) {
      const q = M.get(name.slice(5)), secs = url.searchParams.get('secs') === '1'; if (!q) return json(res, 404, { error: 'Unknown market' }); if (on) want(q); if (!q.market) { res.writeHead(204, { 'cache-control': 'no-store' }); return res.end(); } // the message 'h' says when it is there
      if (secs && on) seconds(q);
      const s = q.market.snapshot(secs && q.secs === 2), b = Buffer.from(s.buf); res.writeHead(200, { 'content-type': 'application/octet-stream', 'content-length': b.length, 'cache-control': 'no-store', 'x-live': JSON.stringify({ i: seq, quote: q.quote, meta: { ...meta(q), sections: s.sections, bytes: s.bytes } }) }); return res.end(b);
    }
    if (name === 'fake' && fake) { fake.act(Object.fromEntries(url.searchParams)); return json(res, 200, { ok: true }); }
    return json(res, 404, { error: 'Not found' });
  }
  handle.stop = stop; return handle;
}
