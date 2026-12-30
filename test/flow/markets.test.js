// The small markets of Binance: Nasdaq and S&P funds, gold, currencies. Real server, real worker, pretend exchange.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { fakeExchange } from '../../tools/flow/fake-exchange.mjs';
import { INFO, OTHERS } from '../../tools/flow/fake-thin.mjs';
import { nodeWorker } from '../../tools/flow/node-worker.mjs';
import { SETDEF } from '../../public/js/flow/calc/setups/index.js';
import { Fold, BookSync } from '../../public/js/flow/calc/book.js';
import { closedDay, findMarkets, holiday, kindOf, note, offDay, title } from '../../public/js/flow/calc/kinds.js';
import { Profiles } from '../../public/js/flow/calc/profiles.js';
import { tradingDays } from '../../public/js/flow/calc/backtest.js';
import { Assistant } from '../../public/js/flow/calc/assist.js';
import { price } from '../../public/js/flow/fmt.js';
import { open, gaps, at, dayName, dayMs, DAY } from '../../public/js/flow/calc/format.js';
const root = fileURLToPath(new URL('../..', import.meta.url)), PORT = 21000 + process.pid % 20000, ud = fs.mkdtempSync(path.join(os.tmpdir(), 'flow-markets-')), data = path.join(ud, 'flowdata'), X = await fakeExchange({ every: 1000, pause: 500 }), wait = ms => new Promise(r => setTimeout(r, ms));
// The list of the version before, not a day old: the new markets must show up all the same.
fs.mkdirSync(data, { recursive: true }); fs.writeFileSync(path.join(data, 'markets.json'), JSON.stringify({ at: Date.now(), list: { BTCUSDT: { symbol: 'BTCUSDT', base: 'BTC', tick: 0.1, step: 0.001 } } }));
const srv = spawn(process.execPath, ['server.js'], { cwd: root, env: { ...process.env, PORT: String(PORT), BT_USERDATA: ud, BT_FLOWDATA: '', BT_FLOW_EXCHANGE: X.url, BT_FLOW_HASTE: '4' } }); srv.stderr.on('data', d => console.error(String(d))); await new Promise(r => srv.stdout.on('data', d => /app running/.test(d) && r()));
const w = await nodeWorker('http://localhost:' + PORT), get = async (u, o) => (await fetch('/api/flow/' + u, o)).json(), post = (u, b, method = 'POST') => get(u, { method, body: JSON.stringify(b) }), until = async (f, ms = 25000) => { const t0 = Date.now(); while (!await f()) { if (Date.now() - t0 > ms) throw new Error('Waited too long: ' + f); await wait(20); } };
test.after(() => { w.close(); srv.kill(); X.close(); fs.rmSync(ud, { recursive: true, force: true }); setTimeout(() => process.exit(), 200).unref(); });
const stored = async (sym, day) => open(await (await fetch(`/api/flow/trades/${sym}/${day}`)).arrayBuffer()), light = async sym => (await get('status')).live.find(x => x.symbol === sym), today = () => dayName(Date.now());
const S = { now: null, bars: null, account: null, status: null, setups: null, prof: null }; w.on('now', d => { S.now = d; }); w.on('account', d => { S.account = d; }); w.on('status', d => { S.status = d; }); w.on('setups', d => { if (d.v) S.setups = d.v; }); w.on('profs', d => { S.prof = d.list.map(x => x.f); }); w.on('market', d => { S.market = d.market; }); w.on('dom', d => { S.dom = d.l; });

// Opens a market live and waits until everything of today is there.
const cfg = () => { S.now = S.setups = S.dom = null; w.send('setups', { cfg: { set: SETDEF, bias: {}, zones: [] } }); w.send('dom', { set: { g: 1, n: 40, secs: 10, press: 10 } }); };
async function live(sym, back = 0) {
  cfg(); w.send('live', { symbol: sym, back }); const E = X.market(sym); await until(async () => (await light(sym))?.light === 'live'); await until(() => S.now?.price && S.dom && S.status?.light === 'live' && S.market.symbol === sym);
  const first = E.live.find(x => x.T >= dayMs(today())); await until(async () => { const l = await light(sym), g = await stored(sym, today()); return !l.filling && !l.gap && at(g, 0).id === first.a && !gaps(g).length; }); await wait(700); return E;
}
test('the list holds the new markets, and nothing it should not', async () => {
  const L = (await get('markets')).list, by = Object.fromEntries(L.map(m => [m.symbol, m])); for (const x of INFO) assert.ok(by[x.symbol], x.symbol); assert.ok(by.TSLAUSDT); for (const s of ['BTCUSDC', 'BTCUSDT_270326', 'OLDUSDT']) assert.equal(by[s], undefined, s); assert.equal(OTHERS.length, 4);
  assert.deepEqual(by.EURUSDUSDC, { symbol: 'EURUSDUSDC', base: 'EURUSD', quote: 'USDC', kind: 'forex', tick: 0.00001, step: 0.01 }); assert.equal(by.QQQUSDT.kind, 'stock'); assert.equal(by.XAUUSDT.kind, 'commodity'); assert.equal(by.BTCUSDT.kind, 'crypto');
});
test('names, search and the honest note', () => {
  const L = [...INFO, ...OTHERS.filter(x => x.quoteAsset === 'USDT')].map(x => ({ symbol: x.symbol, base: x.baseAsset })).concat({ symbol: 'BTCUSDT' }), f = q => findMarkets(L, q)[0]?.symbol; assert.deepEqual(['nasdaq', 'NQ', 'mnq', 'es', 's&p', 'gold', 'euro', 'eur/usd', 'yen', 'cable', 'btc', 'tsla'].map(f), ['QQQUSDT', 'QQQUSDT', 'QQQUSDT', 'SPYUSDT', 'SPYUSDT', 'XAUUSDT', 'EURUSDUSDC', 'EURUSDUSDC', 'USDJPYUSDC', 'GBPUSDUSDC', 'BTCUSDT', 'TSLAUSDT']);
  assert.equal(title('QQQUSDT'), 'Nasdaq 100, QQQUSDT'); assert.match(note({ symbol: 'QQQUSDT' }), /not the CME.*not points of the NQ/); assert.equal(note({ symbol: 'BTCUSDT' }), ''); assert.equal(kindOf({ symbol: 'TSLAUSDT', kind: 'stock' }), 'stock');
  assert.equal(price(117512, { tick: 0.00001 }), '1.17512'); assert.equal(price(156234, { tick: 0.001 }), '156.234'); assert.equal(price(69614, { tick: 0.01 }), '696.14');
});
test('weekends and holidays: closed for funds, gold and currencies, never for crypto', () => {
  const d = s => dayMs(s) / DAY, q = { symbol: 'QQQUSDT' }, g = { symbol: 'XAUUSDT' }, b = { symbol: 'BTCUSDT' };
  // The days the New York stock exchange was or will be closed in 2026 and 2027.
  const off = ['2026-01-01', '2026-01-19', '2026-02-16', '2026-04-03', '2026-05-25', '2026-06-19', '2026-07-03', '2026-09-07', '2026-11-26', '2026-12-25', '2027-01-01', '2027-01-18', '2027-02-15', '2027-03-26', '2027-05-31', '2027-06-18', '2027-07-05', '2027-09-06', '2027-11-25', '2027-12-24'], got = []; for (let x = d('2026-01-01'); x < d('2028-01-01'); x++) if (holiday(x, q) && new Date(x * DAY).getUTCDay() % 6) got.push(dayName(x * DAY)); assert.deepEqual(got, off);
  assert.ok(holiday(d('2027-01-01'), g)); assert.ok(!holiday(d('2026-11-26'), g)); assert.ok(closedDay(d('2026-12-27'), g)); assert.ok(!closedDay(d('2026-12-27'), b)); assert.ok(offDay(d('2026-12-27'), b)); assert.ok(!offDay(d('2026-12-27'), b, true)); assert.ok(offDay(d('2026-12-27'), q, true));
  const list = ['2026-12-23', '2026-12-24', '2026-12-25', '2026-12-26', '2026-12-28'].map(day => ({ day, trades: { sum: {} } })), t = m => tradingDays(list, { market: m, today: '2026-12-30' }).map(x => x.slice(8)); assert.deepEqual(t(q), ['23', '24', '28']); assert.deepEqual(t(b), ['23', '24', '25', '28']);
});
test('Monday is compared with Friday, not with a quiet Sunday', () => {
  const now = Date.parse('2026-12-14T16:00:00Z'), P = m => { const p = new Profiles({ market: m, t: now, tape: { n: 1, parts: [{ f: { day: 0 } }] } }); return p.list('cash', 3).map(s => dayName(s.day * DAY).slice(8)); }; assert.deepEqual(P({ symbol: 'QQQUSDT' }), ['10', '11', '14']); assert.deepEqual(P({ symbol: 'BTCUSDT' }), ['12', '13', '14']);
  const A = new Assistant({ market: { symbol: 'QQQUSDT', tick: 0.01, step: 0.01 }, set: { weekends: true } }), at0 = iso => { A.reset(); A.last = 70000; A.begin(Date.parse(iso)); return [A.weekend, A.offWhy]; }; assert.equal(at0('2026-12-14T16:00:00Z')[0], false); assert.match(at0('2026-12-13T16:00:00Z')[1], /Weekend/); assert.match(at0('2026-12-25T16:00:00Z')[1], /Holiday/);
});
test('finer prices of the exchange are joined to the step in use, sizes stay whole', () => {
  const s = new BookSync(() => {}), R = (...a) => a; s.snapshot({ id: 1, bids: [R(100, 5), R(99, 2, 99.5), R(99, 3, 99.2)], asks: [R(101, 4), R(102, 1, 101.4)] }); assert.deepEqual([...s.book.bids], [[100, 5], [99, 5]]); assert.equal(s.book.asks.get(102), 1);
  const e = { U: 2, u: 2, pu: 1, bids: [R(99, 0, 99.5), R(100, 7, 100.3)], asks: [R(102, 6)] }; s.event(e); assert.deepEqual(e.bids, [[99, 3], [100, 12]]); assert.equal(s.book.bids.get(100), 12); assert.equal(s.book.asks.get(102), 7); s.event({ U: 3, u: 3, pu: 2, bids: [R(100, 0), R(100, 0, 100.3)], asks: [] }); assert.equal(s.book.bids.has(100), false); assert.deepEqual(s.book.best(), [99, 101]);
  const f = new Fold(), rows = [[1, 2]]; assert.equal(f.rows(true, rows, s.book), rows); // nothing to join: nothing is done
});

for (const [sym, dec] of [['QQQUSDT', 2], ['EURUSDUSDC', 5], ['USDJPYUSDC', 3], ['XAUUSDT', 2]]) test(`${sym}: live from the first second to a paper trade`, async () => {
  const E = await live(sym, 1), m = S.market; assert.equal(m.symbol, sym); assert.equal(price(S.now.price, m).split('.')[1].length, dec);
  // Same newest trade as on the exchange, no gap from the first trade of the day on.
  const f = await stored(sym, today()), a = at(f, 0), byId = new Map(E.live.map(x => [x.a, x])); for (let i = 0; i < f.n; i++) { const x = at(f, i), y = byId.get(x.id); assert.deepEqual([x.t, x.side, x.price, x.lots], [y.T, y.m ? -1 : 1, Math.round(y.p / m.tick), Math.round(y.q / m.step)]); }
  assert.ok(S.dom.bb < S.dom.ba); const B = E.levels; assert.ok(Math.abs(S.dom.bb * m.tick - +B.bids[0][0]) < 100 * m.tick);
  // Paper trade: profit and fee by hand.
  const v = m.tick * m.step; w.send('account', { cfg: { balance: 10000, taker: 0.0005, maker: 0.0002, funding: 0, slip: 5, pv: v, notional: v, dayLimit: 0 }, state: null, fresh: true }); const p = S.now.price, lots = Math.round(1000 / (p * m.tick) / m.step), r = await w.ask('trade', { do: 'place', args: [{ side: 1, type: 'market', lots, stop: Math.round(p * 0.98), targets: [] }] }); assert.ok(!r.error, r.error); await wait(200); assert.ok(!(await w.ask('trade', { do: 'close', args: [1] })).error); await until(() => S.account?.state?.s.closed.length); const t = S.account.state.s.closed[0], hand = (t.exit - t.entry) * m.tick * lots * m.step - (t.exit + t.entry) * m.tick * lots * m.step * 0.0005; assert.ok(Math.abs(t.pnl - hand) < 1e-6, `${t.pnl} and ${hand}`); assert.ok(Math.abs(t.entry * m.tick * lots * m.step - 1000) < 20);
});
test('silence is no lost connection, and the clock goes on', async () => {
  const sym = 'QQQUSDT', E = await live(sym), before = await light(sym), n = S.now.n, t = S.now.t; E.quiet = Date.now() + 8500; const seen = new Set(), t0 = Date.now(); while (Date.now() - t0 < 7000) { seen.add((await light(sym)).light); await wait(150); }
  assert.deepEqual([...seen], ['live']); assert.equal((await light(sym)).reconnects, before.reconnects); assert.ok(S.now.n - n <= 3); assert.ok(S.now.t - t > 5000, 'the clock stood still'); await until(() => S.now.n > n + 3);
});
test('a line that died without a word is noticed, and nothing is missing afterwards', async () => {
  const sym = 'QQQUSDT', E = await live(sym), before = await light(sym); E.dead = true; await until(async () => (await light(sym)).reconnects > before.reconnects, 15000); await wait(400); E.dead = false; await until(async () => { const l = await light(sym); return l.light === 'live' && !l.gap && !l.filling; }); await wait(800); assert.equal(gaps(await stored(sym, today())).length, 0); assert.ok((await light(sym)).lastId >= E.live.at(-1).a - 3);
});
test('the exchange makes the price step finer: prices, book and stored days stay in one scale', async () => {
  const sym = 'EURUSDUSDC', E = await live(sym), p = S.now.price; E.fine = true; const id = E.live.at(-1).a; await until(async () => (await light(sym)).lastId > id + 8, 15000); await wait(300); assert.ok(Math.abs(S.now.price - p) < 300); assert.equal((await light(sym)).book, 'live'); assert.ok(S.dom.bb < S.dom.ba); const f = await stored(sym, today()); assert.equal(f.tick, 0.00001); const by = new Map(E.live.map(x => [x.a, x])); for (let i = f.n - 6; i < f.n; i++) { const x = at(f, i), y = by.get(x.id), q = +y.p / 0.00001; assert.equal(x.price, Math.abs(q - Math.round(q)) < 1e-3 ? Math.round(q) : y.m ? Math.floor(q) : Math.ceil(q)); }
  const file = path.join(data, 'markets.json'), J = JSON.parse(fs.readFileSync(file, 'utf8')); assert.equal(J.v, 2); assert.deepEqual(J.used[sym], { tick: 0.00001, step: 0.01 });
});
test('past days: download, replay, profile, setups and backtest', async () => {
  const sym = 'QQQUSDT', days = Array.from({ length: 11 }, (_, i) => dayName(X.day0 + i * DAY)); await post('downloads', { do: 'add', symbol: sym, days: [...days, '2025-06-02'] }); let l; await until(async () => (l = await get('downloads')).jobs.every(j => ['done', 'failed', 'missing'].includes(j.state))); assert.deepEqual(l.jobs.filter(j => j.state !== 'done').map(j => [j.day, j.state, j.note]), [['2025-06-02', 'missing', 'The exchange has no file for this day']]);
  const f = await stored(sym, days[4]), csv = X.market(sym).past[4].rows; assert.equal(f.n, csv.length); assert.equal(f.n, 9000); assert.equal(at(f, 77).price, Math.round(csv[77].p * 100)); assert.equal(at(f, 77).lots, Math.round(csv[77].q * 100));
  // Monday the 12th at noon in New York: yesterday is Friday the 9th.
  cfg(); w.send('profs', { list: [{ id: 'previous', kind: 'previous', session: 'cash' }, { id: 'session', kind: 'session', session: 'cash' }], set: { group: 0, share: 0.7 } }); const T = Date.parse('2026-01-12T17:00:00Z'); await w.ask('replay', { symbol: sym, day: '2026-01-12', t: T, back: 1 }); await until(() => S.setups && !S.setups.busy && S.setups.t >= T - 1000 && S.prof?.[0] && S.prof[1]); assert.equal(S.market.kind, 'stock'); assert.equal(S.prof[0].name, '2026-01-09'); assert.equal(S.prof[1].name, '2026-01-12'); assert.equal(S.setups.weekend, false); assert.ok(S.setups.days >= 5); assert.ok(S.setups.big > 100);
  const fri = X.market(sym).past[4].rows.filter(x => { const h = (x.T % DAY) / 36e5; return h >= 14.5 && h < 21; }); assert.equal(S.prof[0].high >= Math.round(Math.max(...fri.map(x => +x.p)) * 100), true); assert.ok(Math.abs(S.prof[0].total - fri.reduce((s, x) => s + Math.round(x.q * 100), 0)) < 1);
  // Sunday: no setups, and it says why.
  S.setups = null; const U = Date.parse('2026-01-11T17:00:00Z'); await w.ask('replay', { symbol: sym, day: '2026-01-11', t: U, back: 1 }); await until(() => S.setups && !S.setups.busy && S.setups.t >= U - 1000); assert.equal(S.setups.weekend, true); assert.match(S.setups.offWhy, /real market is closed/);
  const out = await new Promise((ok, bad) => { const p = spawn(process.execPath, ['tools/flow/backtest.mjs', sym], { cwd: root, env: { ...process.env, BT_FLOWDATA: data } }); let o = ''; p.stdout.on('data', d => { o += d; }); p.stderr.on('data', d => { o += d; }); p.on('close', c => c ? bad(new Error(o)) : ok(o)); }); assert.match(out, /QQQUSDT, 7 days from 2026-01-05 to 2026-01-13/); assert.match(out, /\| F01 /);
});
