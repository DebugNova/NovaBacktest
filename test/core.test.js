import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Engine } from '../public/js/engine.js';
import { Market } from '../public/js/data.js';
import { parseTf, bucket, NY, nextNyTime, tradeSec, fromTradeSec, zone } from '../public/js/time.js';
import { compute, sessionOf, entryTime } from '../public/js/stats.js';
import { buildSymbol, readConfig } from '../scripts/build-data.js';

const U = s => Date.parse(s + 'Z') / 1000;
const eng = (c = {}) => { const e = new Engine({ balance: 10000, ...c }); e.init(1000, 1.1); return e; };

test('market buy pays the spread and earns $10 per pip per lot', () => {
  const e = eng({ spread: 0.0001 });
  const { position } = e.place({ side: 'buy', type: 'market', lots: 1, sl: 1.099, tp: 1.102 });
  assert.equal(position.entry, 1.1001);
  e.bar(1000, 1.1, 1.1021, 1.0995, 1.102);
  assert.equal(e.closed[0].reason, 'Take profit');
  assert.equal(e.closed[0].pnl, 190);
  assert.equal(e.balance, 10190);
});
test('stop and target in one minute counts the stop', () => {
  const e = eng(); e.place({ side: 'sell', type: 'market', lots: 1, sl: 1.101, tp: 1.099 });
  e.bar(1000, 1.1, 1.102, 1.098, 1.1);
  assert.equal(e.closed[0].pnl, -100); assert.equal(e.closed[0].r, -1);
});
test('gap through a stop fills at the open', () => {
  const e = eng(); e.place({ side: 'buy', type: 'market', lots: 1, sl: 1.099 });
  e.bar(5000, 1.097, 1.0975, 1.0965, 1.097);
  assert.equal(e.closed[0].exit, 1.097);
});
test('shorts exit on the ask', () => {
  const e = eng({ spread: 0.0002 }); e.place({ side: 'sell', type: 'market', lots: 1, sl: 1.101 });
  e.bar(1000, 1.1, 1.1007, 1.1, 1.1); assert.equal(e.closed.length, 0);
  e.bar(1060, 1.1, 1.1008, 1.1, 1.1); assert.equal(e.closed.length, 1);
});
test('pending orders: validation, fills and same-minute exits', () => {
  const e = eng();
  assert.ok(e.place({ side: 'buy', type: 'limit', price: 1.101, lots: 1 }).error);
  assert.ok(e.place({ side: 'sell', type: 'stop', price: 1.101, lots: 1 }).error);
  assert.ok(e.place({ side: 'buy', type: 'limit', price: 1.099, lots: 1, sl: 1.0995 }).error);
  e.place({ side: 'buy', type: 'limit', price: 1.099, lots: 1, sl: 1.098, tp: 1.1005 });
  e.bar(1000, 1.1, 1.1006, 1.0989, 1.0992); // target traded before the fill: must not count
  assert.equal(e.positions.length, 1); assert.equal(e.positions[0].entry, 1.099);
  e.bar(1060, 1.0992, 1.1006, 1.0991, 1.1005);
  assert.equal(e.closed[0].pnl, 150);
  e.place({ side: 'sell', type: 'stop', price: 1.1, lots: 1, sl: 1.101 });
  e.bar(1120, 1.0995, 1.0996, 1.099, 1.0992); assert.equal(e.positions[0].entry, 1.0995);
});
test('partials make one trade; commission is included', () => {
  const e = eng({ commission: 7 }); const { position: p } = e.place({ side: 'buy', type: 'market', lots: 1, sl: 1.099 });
  e.bar(1000, 1.1, 1.101, 1.1, 1.101); e.close(p.id, 0.5); assert.equal(e.positions[0].lots, 0.5);
  e.modify(p.id, { sl: 1.1 }); e.bar(1060, 1.101, 1.101, 1.0999, 1.1);
  assert.equal(e.closed.length, 1); assert.equal(e.closed[0].pnl, 43); assert.equal(e.balance, 10043); assert.equal(e.closed[0].lots, 1);
});
test('risk sizing loses what was asked', () => {
  const e = eng({ commission: 5 }), lots = e.lotsForRisk(100, 1.1, 1.0985); assert.equal(lots, 0.64);
  assert.ok(e.place({ side: 'buy', type: 'market', lots: 50 }).error);
});
test('rewind restores the account', () => {
  const e = eng(); e.place({ side: 'buy', type: 'market', lots: 1, sl: 1.099, tp: 1.101 });
  const bars = [[1.1, 1.1005, 1.0995, 1.1002], [1.1002, 1.1012, 1.1, 1.101]];
  bars.forEach((b, i) => e.bar(1020 + i * 60, ...b)); assert.equal(e.balance, 10100);
  assert.equal(e.lostBy(1080).trades, 1);
  const from = e.rewind(1080); assert.equal(from, 1000);
  assert.equal(e.balance, 10000); assert.equal(e.positions.length, 1); assert.equal(e.closed.length, 0);
  bars.forEach((b, i) => e.bar(1020 + i * 60, ...b)); assert.equal(e.balance, 10100);
});
test('FX candle alignment follows New York, across DST', () => {
  const D = parseTf('D'), H4 = parseTf('4h'), W = parseTf('W');
  assert.equal(bucket(U('2025-01-02T03:00:00'), D)[0], U('2025-01-01T22:00:00'));
  assert.equal(bucket(U('2025-07-02T03:00:00'), D)[0], U('2025-07-01T21:00:00'));
  assert.equal(bucket(U('2025-07-02T14:30:00'), H4)[0], U('2025-07-02T13:00:00')); // 09:00 NY
  assert.equal(bucket(U('2025-07-04T14:30:00'), W)[0], U('2025-06-29T21:00:00'));
  assert.equal(bucket(U('2025-06-01T21:30:00'), parseTf('M'))[0], U('2025-06-01T21:00:00'));
  assert.equal(NY.off(U('2025-03-09T06:59:00')), -18000); assert.equal(NY.off(U('2025-03-09T07:00:00')), -14400);
  assert.equal(zone('Asia/Kolkata').off(U('2025-03-09T07:00:00')), 19800);
  assert.equal(parseTf('90m').id, '90m'); assert.equal(parseTf('60m').id, '1h'); assert.equal(parseTf('0m'), null);
});
test('session jumps', () => {
  assert.equal(nextNyTime(U('2025-07-04T20:00:00'), '02:00'), U('2025-07-07T06:00:00')); // Friday to Monday
  assert.equal(nextNyTime(U('2025-07-07T06:00:00'), '02:00', -1), U('2025-07-04T06:00:00'));
  assert.equal(nextNyTime(U('2025-07-04T20:00:00'), '20:00'), U('2025-07-07T00:00:00')); // Asia opens Sunday evening
  const S = [{ name: 'Asia', from: '20:00', to: '00:00' }, { name: 'London', from: '02:00', to: '05:00' }];
  assert.equal(sessionOf(U('2025-07-07T07:00:00'), S), 'London'); assert.equal(sessionOf(U('2025-07-07T02:00:00'), S), 'Asia'); assert.equal(sessionOf(U('2025-07-07T15:00:00'), S), 'Other');
  const t = U('2025-07-03T10:00:00'); assert.equal(fromTradeSec(tradeSec(t)), t);
});
test('a trade at the exact session open belongs to that session', () => {
  const S = [{ name: 'New York', from: '07:00', to: '10:00' }], T = U('2025-07-07T11:00:00');
  assert.equal(sessionOf(entryTime({ type: 'market', openT: T }), S), 'New York');
  assert.equal(sessionOf(entryTime({ type: 'limit', openT: T }), S), 'Other');
  assert.equal(sessionOf(entryTime({ type: 'limit', openT: T + 60 }), S), 'New York');
});
test('stats', () => {
  const s = compute([100, 100, -50, 100, -100].map((pnl, i) => ({ pnl, openT: 1.7e9 + i * 86400, closeT: 1.7e9 + i * 86400 + 60, r: pnl / 50 })), 1000);
  assert.equal(s.net, 150); assert.equal(s.winRate, 60); assert.equal(s.pf, 2); assert.equal(s.dd, 100); assert.equal(s.winStreak, 2); assert.equal(s.rr.toFixed(3), '1.333');
});

const cfg = readConfig(), meta = buildSymbol('EURUSD', { log() {} });
const b = fs.readFileSync(new URL('../cache/EURUSD.bin', import.meta.url));
const mk = new Market(meta, b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));

test('candles match the supplied CSV files on every shared timeframe', () => {
  for (const [id, name] of [['5m', '5m'], ['15m', '15m'], ['30m', '30m'], ['1h', '1h']]) {
    const s = mk.series(id); let same = 0, diff = 0, missing = 0;
    const at = new Map(); for (let i = 0; i < s.total; i++) at.set(s.t[i], i);
    for (const line of fs.readFileSync(`${cfg.dataDir}/EURUSD/2024/EURUSD_${name}_2024.csv`, 'utf8').split('\n').slice(1)) {
      if (!line) continue; const p = line.trim().split(','), i = at.get(Date.parse(p[0]) / 1000);
      if (i === undefined) { missing++; continue; }
      [s.o, s.h, s.l, s.c].every((a, k) => a[i] === Math.round(p[k + 1] * 1e5)) ? same++ : diff++;
    }
    console.log(`  ${id}: same ${same}, different ${diff}, missing ${missing}`);
    // About 0.5% of the supplied 1h candles disagree with the supplied 1m candles; the app trusts the 1m data.
    assert.equal(missing, 0); assert.ok(diff / (same + diff) <= (id === '1h' ? 0.01 : 0), id);
  }
});
test('replay never shows the future, on every timeframe', () => {
  for (const T of [U('2024-03-12T13:37:00'), U('2025-04-22T14:29:00'), U('2019-01-01T22:30:00'), U('2024-03-10T12:00:00')]) {
    mk.setNow(T); const m = mk.m1;
    assert.ok(m.t[mk.cur - 1] + 60 <= T && m.t[mk.cur] + 60 > T);
    for (const id of ['1m', '3m', '5m', '15m', '1h', '90m', '4h', 'D', 'W', 'M']) {
      const s = mk.series(id), k = s.n - 1; let i0 = mk.cur - 1; const st = bucket(m.t[i0], s.tf)[0];
      assert.equal(s.t[k], st, id); assert.equal(s.c[k], m.c[mk.cur - 1], id);
      while (i0 > 0 && m.t[i0 - 1] >= st) i0--;
      if (k === s.seedK) { assert.ok(s.h[k] === Math.max(s.seed[1], ...m.h.slice(i0, mk.cur))); continue; }
      assert.equal(s.h[k], Math.max(...m.h.slice(i0, mk.cur)), id); assert.equal(s.l[k], Math.min(...m.l.slice(i0, mk.cur)), id);
      for (let i = 1; i < s.n; i++) if (s.t[i] <= s.t[i - 1]) assert.fail(id + ' times out of order');
    }
  }
  // Going forward again restores the full candle.
  const d = mk.series('D'); mk.setNow(U('2024-03-13T21:00:00')); const k = d.n - 1, H = d.h[k]; mk.setNow(U('2024-03-13T05:00:00')); mk.setNow(U('2024-05-13T05:00:00')); assert.equal(d.h[k], H);
});
test('stepping', () => {
  mk.setNow(U('2025-07-04T20:58:00')); const M5 = parseTf('5m'), n1 = mk.next(M5); assert.equal(n1, U('2025-07-04T21:00:00'));
  mk.setNow(n1); assert.equal(mk.next(M5), U('2025-07-06T21:05:00')); // over the weekend
  assert.equal(mk.prev(M5), U('2025-07-04T20:55:00'));
  const s = mk.series('1h'); assert.equal(s.idx(s.time(s.n + 50)), s.n + 50); assert.equal(s.idx(s.t[s.n - 3]), s.n - 3);
});
import { swings, liquidity, structure, orderBlocks, gaps, closedCount, DEFS } from '../public/js/indicators.js';
import { smartFit, PRESETS, TOOLS, DrawingStore, defaults } from '../public/js/drawings.js';

test('ICT detection never changes its mind: what shows at time T uses only candles closed by T', () => {
  const T0 = U('2025-04-22T14:00:00'); mk.setNow(T0); const s = mk.series('5m');
  const snap = () => { const now = mk.now, n = closedCount(s, now); return { n, sw: swings(s, 5, n).map(q => [s.t[q.i], q.hi]), st: structure(s, 5, now).map(q => [s.t[q.i], s.t[q.j], q.up, q.mss]), ob: orderBlocks(s, 5, now).map(q => [s.t[q.i], s.t[q.from], q.up]) }; };
  const a = snap(); mk.setNow(T0 + 3 * 3600); const b = snap(), lo = a.sw[200][0];
  const keep = (x, y, k) => { const set = new Set(y.map(v => JSON.stringify(v))); for (const v of x) if (v[0] > lo) assert.ok(set.has(JSON.stringify(v)), k + ' vanished ' + v); };
  keep(a.sw, b.sw, 'swing'); keep(a.st, b.st, 'structure'); keep(a.ob, b.ob, 'block');
  // and nothing new is back-dated to before T
  const old = new Set(a.st.map(v => JSON.stringify(v))); for (const v of b.st) if (v[0] > lo && v[1] < T0 - 300) assert.ok(old.has(JSON.stringify(v)), 'back-dated structure');
});
test('liquidity levels are real untouched swings', () => {
  mk.setNow(U('2025-04-22T14:00:00')); const s = mk.series('15m'), L = liquidity(s, 5, 5, mk.now); assert.ok(L.some(q => q.end < 0 && q.hi) && L.some(q => q.end < 0 && !q.hi));
  for (const q of L) { const end = q.end < 0 ? s.n : q.end; for (let j = q.i + 1; j < end; j++) assert.ok(q.hi ? s.h[j] <= q.v : s.l[j] >= q.v); if (q.end >= 0) assert.ok(q.hi ? s.h[q.end] > q.v : s.l[q.end] < q.v); }
});
test('one-click presets fit the candle and the gap', () => {
  mk.setNow(U('2025-04-22T14:00:00')); const s = mk.series('5m'); s.lastClosed = true; const g = gaps(s, 1e-5, { min: 1 }, 1e-4, s.n - 400); assert.ok(g.length > 3);
  for (const q of g.slice(0, 40)) { const f = smartFit(q.bull ? 'fvg+' : 'fvg-', s, 1e-5, q.i, (q.top + q.bot) / 2); assert.equal(f[0].p, +q.top.toFixed(5)); assert.equal(f[1].p, +q.bot.toFixed(5)); assert.equal(f[0].t, s.t[q.i]); }
  const f = smartFit('bar', s, 1e-5, s.n - 20, 1); assert.equal(Math.round(f[0].p * 1e5), s.h[s.n - 20]); assert.equal(smartFit('bar', s, 1e-5, s.n + 5, 1), null);
  const ids = PRESETS.flatMap(x => x[1]); assert.equal(new Set(ids.map(p => p.id)).size, ids.length); for (const p of ids) assert.ok(TOOLS[p.type] && p.name);
  assert.equal(new DrawingStore([{ id: 1, type: 'text', pts: [], text: 'x', style: { color: '#ff0000', size: 14 } }], () => {}).list[0].style.text, '#ff0000');
  for (const d of Object.values(DEFS)) assert.ok(d.name && d.group); assert.ok(defaults('rect').h);
});
import { holidays } from '../public/js/data.js';
import { autoTf, groupTfs, HTF_PARAMS } from '../public/js/htf.js';

test('holiday sessions are left out, and only those', () => {
  const days = holidays(mk.m1).map(d => new Date((NY.local(d.t) + 7 * 3600) * 1000).toISOString().slice(0, 10));
  assert.deepEqual(days, ['2019-12-25', '2020-12-25', '2023-12-25', '2024-12-25', '2025-12-25']);
  const q = new Market(meta, b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), true), lost = holidays(mk.m1).reduce((a, d) => a + d.n, 0);
  assert.equal(q.m1.n, mk.m1.n - lost); assert.equal(q.closed.length, 5);
  for (let i = 1; i < q.m1.n; i++) if (q.m1.t[i] <= q.m1.t[i - 1]) assert.fail('order');
  // every other minute is untouched
  const at = new Map(); for (let i = 0; i < mk.m1.n; i += 997) at.set(mk.m1.t[i], i);
  for (let i = 0; i < q.m1.n; i++) { const k = at.get(q.m1.t[i]); if (k !== undefined) for (const c of 'ohlcv') assert.equal(q.m1[c][i], mk.m1[c][k]); }
  q.setNow(U('2025-12-26T14:00:00')); const d = q.series('D'); assert.equal(d.t[d.n - 2], U('2025-12-23T22:00:00')); // 24 Dec, then straight to 26 Dec
  assert.equal(q.open(U('2025-12-25T07:00:00')), false); assert.equal(q.open(U('2025-12-26T07:00:00')), true); assert.equal(q.open(U('2025-12-27T07:00:00')), false);
});
test('higher timeframe groups pick sensible timeframes', () => {
  assert.deepEqual([autoTf(60, 0), autoTf(60, 1), autoTf(300, 0), autoTf(300, 1), autoTf(900, 0), autoTf(3600, 0)], ['15m', '1h', '1h', '4h', '4h', 'D']);
  const p = Object.fromEntries(HTF_PARAMS.map(q => [q.k, structuredClone(q.def)])); assert.deepEqual(groupTfs({ p }, 60), ['15m', '1h']);
  p.groups[0].tf = '45m'; assert.deepEqual(groupTfs({ p }, 60), ['45m', '15m']);
});
