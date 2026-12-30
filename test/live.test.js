import test from 'node:test';
import assert from 'node:assert/strict';
import { LiveMarket, pack, empty, mergeBars, joinMinutes } from '../public/js/livedata.js';
import { NY, CALS, bucket, parseTf, tradingHours, fmtTime } from '../public/js/time.js';

const at = (d, h = 0, m = 0) => NY.toUtc(Date.parse(d + 'T00:00Z') / 1000 + h * 3600 + m * 60);
const rnd = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(42);
// Minutes from a to b while the market is open, with random moves, as integer points.
function minutes(a, b, cal, p = 100000) { const r = []; for (let t = a; t < b; t += 60) { if (!tradingHours(t, cal) || rnd() < 0.05) continue; const o = p, c = p + Math.round((rnd() - 0.5) * 20), h = Math.max(o, c) + Math.round(rnd() * 8), l = Math.min(o, c) - Math.round(rnd() * 8); r.push([t, o, h, l, c, 1 + Math.round(rnd() * 9)]); p = c; } return r; }
const cols = rows => { const x = empty(rows.length); rows.forEach((r, i) => 'tohlcv'.split('').forEach((c, j) => { x[c][i] = r[j]; })); return x; };
const market = (sets, cal) => { const p = pack(sets, CALS[cal]); return new LiveMarket({ symbol: 'X', digits: 2, pip: 0.1, cal, sections: p.sections, bytes: p.bytes }, p.buf); };
const num = r => [r[0], r[1] / 100, r[2] / 100, r[3] / 100, r[4] / 100, r[5]];
const dump = (m, id) => { const s = m.series(id), out = []; for (let i = 0; i < s.n; i++) out.push([s.t[i], s.o[i], s.h[i], s.l[i], s.c[i], s.v[i]].join()); return out; };
const TFS = ['1m', '3m', '5m', '15m', '1h', '4h', 'D', 'W', 'M'];

for (const cal of [undefined, 'cme', 'all']) test(`growing live gives the same candles as loading everything at once (${cal || 'forex'})`, () => {
  const all = minutes(at('2026-02-26', 3), at('2026-03-10', 12), CALS[cal]), half = Math.floor(all.length * 0.4), whole = market({ m1: cols(all) }, cal), live = market({ m1: cols(all.slice(0, half)) }, cal);
  for (const id of TFS) live.series(id);
  for (const r of all.slice(half)) { const [t, o, h, l, c, v] = r; const seq = [o, h, l, c]; seq.forEach((p, k) => live.take({ t: (t + 10 + k * 10) * 1000, p: p / 100, v: k ? 0 : v })); }
  for (const id of TFS) assert.deepEqual(dump(live, id), dump(whole, id), id);
});
test('official bars fill a hole and correct a wrong minute', () => {
  const all = minutes(at('2026-03-02', 1), at('2026-03-05', 12)), n = all.length, hole = [...all.slice(0, n - 300), ...all.slice(n - 200)], bad = hole.map(r => [...r]); bad[bad.length - 50][2] += 500;
  const live = market({ m1: cols(bad) }), whole = market({ m1: cols(all) }); for (const id of TFS) live.series(id);
  assert.equal(live.bars(all.slice(n - 320).map(num)), true); for (const id of TFS) assert.deepEqual(dump(live, id), dump(whole, id), id);
  assert.equal(live.bars(all.slice(n - 3).map(num)), false, 'nothing changes the second time');
  // A hole in front of the first bar that is sent
  const two = market({ m1: cols([...all.slice(0, n - 100), all[n - 1]]) }); two.series('5m'); two.bars(all.slice(n - 100, n - 1).map(num)); assert.deepEqual(dump(two, '5m'), dump(whole, '5m'));
});
test('older hours and days join the minutes without a double or missing candle', () => {
  const all = minutes(at('2026-01-05', 0), at('2026-03-20', 12)), group = id => { const m = market({ m1: cols(all) }), s = m.series(id); return Array.from({ length: s.n }, (_, i) => [id === 'D' ? Math.floor((NY.local(s.t[i]) + 7 * 3600) / 86400) * 86400 : s.t[i], s.o[i], s.h[i], s.l[i], s.c[i], s.v[i]]); };
  const late = all.findIndex(r => r[0] >= at('2026-03-10', 9, 17)), h = group('1h').filter(r => r[0] >= at('2026-02-11', 4)), m = market({ m1: cols(all.slice(late)), h1: cols(h), d1: cols(group('D')) }), whole = market({ m1: cols(all) });
  for (const id of ['1h', '4h', 'D', 'W', 'M']) { const a = dump(m, id).map(x => x.split(',').slice(0, 5).join()), b = dump(whole, id).map(x => x.split(',').slice(0, 5).join()); assert.deepEqual(a.slice(-a.length + 1), b.slice(-a.length + 1), id); }
  // Weeks and months that reach back into the older part stay right when live prices arrive.
  const last = all[all.length - 1]; for (const x of [m, whole]) x.take({ t: (last[0] + 60) * 1000, p: 2000 }); for (const id of ['D', 'W', 'M']) assert.equal(dump(m, id).at(-1).split(',').slice(0, 5).join(), dump(whole, id).at(-1).split(',').slice(0, 5).join(), id);
});
test('4h candles of index futures start at 18:00, crypto days at midnight UTC', () => {
  const tf = (id, cal) => ({ ...parseTf(id), cal: CALS[cal] }), ny = t => fmtTime(NY.date(t));
  assert.deepEqual([2, 6, 10, 14, 18, 22].map(h => ny(bucket(at('2026-07-14', h, 30), tf('4h', 'cme'))[0])), ['02:00', '06:00', '10:00', '14:00', '18:00', '22:00']);
  assert.equal(ny(bucket(at('2026-07-14', 10, 30), tf('4h'))[0]), '09:00');
  assert.equal(bucket(Date.parse('2026-07-18T13:00Z') / 1000, tf('D', 'all'))[0], Date.parse('2026-07-18T00:00Z') / 1000);
  assert.equal(bucket(Date.parse('2026-07-18T13:00Z') / 1000, tf('W', 'all'))[0], Date.parse('2026-07-13T00:00Z') / 1000);
  assert.equal(tradingHours(at('2026-07-14', 17, 30), CALS.cme), false); assert.equal(tradingHours(at('2026-07-14', 17, 30)), true); assert.equal(tradingHours(at('2026-07-18', 12), CALS.all), true); assert.equal(tradingHours(at('2026-07-18', 12)), false);
});
test('stored minutes are dropped when new ones do not reach back to them', () => {
  const a = cols([[0, 1, 1, 1, 1, 1], [60, 1, 1, 1, 1, 1]]), b = cols([[60, 2, 2, 2, 2, 2], [120, 2, 2, 2, 2, 2]]), c = cols([[600, 3, 3, 3, 3, 3]]);
  assert.deepEqual([...joinMinutes(a, b).o], [1, 2, 2]); assert.deepEqual([...joinMinutes(a, c).t], [600]); assert.deepEqual([...mergeBars(a, c).t], [0, 60, 600]);
});
test('late ticks and ticks without history change nothing', () => {
  const m = market({ m1: cols([[6000, 100, 110, 90, 105, 1]]) }); assert.equal(m.take({ t: 5000 * 1000, p: 9 }), false); assert.equal(m.series('1m').n, 1); assert.equal(market({}).take({ t: 1, p: 1 }), false);
});
test('the clock of a broker is found from the daily break', async () => {
  const { pickClock, fromBroker, clockOffset, guessClock } = await import('../live/index.js'); const { zone } = await import('../public/js/time.js'); const ath = zone('Europe/Athens');
  const hours = []; for (let t = at('2026-02-20'); t < at('2026-12-20'); t += 3600) if (tradingHours(t, CALS.cme)) hours.push(t);
  assert.equal(pickClock(hours.map(t => ath.local(t))), 'Europe/Athens'); assert.equal(pickClock(hours.map(t => NY.local(t) + 25200)), 'ny+7');
  for (const t of hours.filter((_, i) => i % 97 === 0)) { assert.equal(fromBroker(ath.local(t), 'Europe/Athens'), t); assert.equal(fromBroker(NY.local(t) + 25200, 'ny+7'), t); }
  const march = at('2026-03-11', 12), july = at('2026-07-14', 12); assert.equal(clockOffset('ny+7', march) - clockOffset('Europe/Athens', march), 3600); assert.equal(clockOffset('ny+7', july), clockOffset('Europe/Athens', july));
  assert.equal(guessClock(march + 7200, march, 'ny+7'), 'Europe/Athens'); assert.equal(guessClock(july + 10800, july, 'Europe/Athens'), 'Europe/Athens'); assert.equal(guessClock(july + 3600, july, 'ny+7'), 1); assert.equal(guessClock(july + 1900, july, 'ny+7'), null, 'an old price says nothing');
});
test('seconds charts: loaded and live seconds give the same candles, minutes stay right', () => {
  const t0 = at('2026-03-04', 9, 30), all = []; let p = 100000; for (let t = t0; t < t0 + 3600; t++) { if (rnd() < 0.3) continue; const o = p, c = p + Math.round((rnd() - 0.5) * 6); all.push([t, o, Math.max(o, c) + 1, Math.min(o, c) - 1, c, 2]); p = c; }
  const m1 = cols([[t0 - 60, 100000, 100000, 100000, 100000, 1]]), one = market({ m1, s1: cols(all) }), half = 900, two = market({ m1, s1: cols(all.slice(0, half)) }), ids = ['1s', '5s', '15s', '30s']; for (const id of [...ids, '1m', '5m']) two.series(id);
  for (const [t, o, h, l, c, v] of all.slice(half)) two.take({ t: t * 1000 + 500, p: c / 100, o: o / 100, h: h / 100, l: l / 100, v });
  for (const id of ids) assert.deepEqual(dump(two, id), dump(one, id), id); assert.equal(two.hasSeconds, true);
  assert.equal(two.series('1m').n, 1 + new Set(all.slice(half).map(r => Math.floor(r[0] / 60))).size);
  const bare = market({ m1 }); bare.series('5s'); assert.equal(bare.hasSeconds, false); bare.take({ t: t0 * 1000, p: 1000 }); assert.equal(bare.series('5s').n, 0, 'nothing is drawn until the seconds are loaded');
  assert.equal(parseTf('45s'), null); assert.equal(parseTf('30s').id, '30s'); assert.equal(parseTf('90s'), null); assert.equal(parseTf('120s').id, '2m');
});
test('old seconds are dropped without changing the newest candles', () => {
  const m = market({ m1: cols([[0, 100, 100, 100, 100, 1]]), s1: cols([[60, 100, 100, 100, 100, 1]]) }); m.series('5s'); for (let i = 0; i < 72100; i++) m.take({ t: (61 + i) * 1000, p: 1 + (i % 50) / 100 });
  assert.ok(m.s1.n <= 72000 && m.s1.n >= 60000); const s = m.series('5s'); assert.equal(s.c[s.n - 1], m.s1.c[m.s1.n - 1]); assert.equal(s.t[s.n - 1], Math.floor(m.s1.t[m.s1.n - 1] / 5) * 5);
});
test('market search finds futures names and nicknames', async () => {
  const { searchMarkets, MARKETS } = await import('../public/js/markets.js'), first = q => searchMarkets(q)[0]?.id;
  for (const [q, id] of [['nq', 'NAS100'], ['es', 'SPX500'], ['NQ1!', 'NAS100'], ['e-mini', 'NAS100'], ['gold', 'XAUUSD'], ['eur/usd', 'EURUSD'], ['cable', 'GBPUSD'], ['dax', 'GER40'], ['cl', 'WTI'], ['btc', 'BTCUSD'], ['yen', 'USDJPY'], ['gbp', 'GBPUSD']]) assert.equal(first(q), id, q);
  assert.equal(searchMarkets('zzz').length, 0); assert.equal(new Set(MARKETS.map(m => m.id)).size, MARKETS.length);
});
test('older candles from the files join only when the prices agree', async () => {
  const { sameMarket } = await import('../live/older.js'), a = [], b = [], c = []; let p = 100000; for (let i = 0; i < 400; i++) { p += Math.round((rnd() - 0.5) * 80); a.push([i * 3600, p, p + 60, p - 60, p, 1]); b.push([i * 3600, p + 5, p + 66, p - 54, p + 5, 1]); c.push([i * 3600, p + 140, p + 200, p + 80, p + 140, 1]); }
  assert.equal(sameMarket(cols(a), cols(b.slice(200))), true); assert.equal(sameMarket(cols(a), cols(c.slice(200))), false); assert.equal(sameMarket(cols(a), cols(b.slice(390))), null, 'too few hours to tell');
});
test('a tick that arrives late widens its own candle and nothing else', () => {
  const t0 = at('2026-03-04', 10), m = market({ m1: cols([[t0 - 60, 1000, 1000, 1000, 1000, 1]]), s1: cols([[t0, 1000, 1000, 1000, 1000, 1]]) }); for (const id of ['1s', '5s', '1m']) m.series(id);
  for (let i = 1; i < 12; i++) m.take({ t: (t0 + i) * 1000, p: 10 }); assert.equal(m.take({ t: (t0 + 3) * 1000 + 5, p: 10.4 }), true);
  const s = m.series('1s'), f = m.series('5s'); assert.equal(s.h[3], 1040); assert.equal(s.c[3], 1000); assert.equal(f.h[0], 1040); assert.equal(f.h[1], 1000); assert.equal(m.price(), 10); assert.equal(m.series('1m').h[1], 1040); assert.equal(s.n, 12);
  m.take({ t: (t0 + 12) * 1000 + 500, p: 10 }); m.take({ t: (t0 + 12) * 1000 + 100, p: 9.9 }); assert.equal(s.o[12], 990, 'the earliest price is the open'); assert.equal(s.c[12], 1000); m.take({ t: (t0 + 12) * 1000 + 300, p: 9.8 }); assert.equal(s.o[12], 990); assert.equal(s.l[12], 980);
});
