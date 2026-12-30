// The automatic backtest: days whose result is known by hand, the same trades as in replay, locked days, uncertainty and the coin.
import test from 'node:test';
import assert from 'node:assert/strict';
import { walk, big, at, past, file, MK, M, D } from './invent.mjs';
import { runDay, account, splitDays, tradingDays, COST, FREE } from '../../public/js/flow/calc/backtest.js';
import { report, winRange, drawDays, againstCoin, verdict, grid, around, neighbours, groups } from '../../public/js/flow/calc/btreport.js';
import { Feed } from '../../public/js/flow/feed.js';
import { Assistant } from '../../public/js/flow/calc/assist.js';
import { Broker } from '../../public/js/flow/calc/broker.js';
import { head, DAY, dayMs, SELL, TMASK } from '../../public/js/flow/calc/format.js';
import { META } from '../../public/js/flow/calc/setups/index.js';

const SESS = [[99500, 100500], [99500, 100500], [99500, 100500]], fat = p => p >= 100230 && p <= 100270 ? 100 : p >= 100170 && p <= 100320 ? 55 : 12;
const morning = [...walk([[at(-4), 100200], [at(9, 30), 100200]]), ...walk([[at(9, 30), 100200], [at(9, 34), 100000], [at(9, 40), 100300], [at(9, 44), 100200], [at(9, 50), 100400], [at(9, 56), 100210], [at(10), 100290]], { vol: fat })];
// The opening range is 99,994 to 100,406 (a candle reaches 6 ticks beyond its body), so Protection is 100,406 + 0.63 x 412 = 100,666.
const up = [...morning, ...walk([[at(10), 100290], [at(10, 6), 100560], [at(10, 14), 100255], [at(10, 20), 100420], [at(10, 40), 100800], [at(16, 5), 100700]])];
const down = [...morning, ...walk([[at(10), 100290], [at(10, 6), 100560], [at(10, 14), 100255], [at(10, 17), 100300], [at(10, 40), 99800], [at(16, 5), 99900]])];
const side = [...morning, ...walk([[at(10), 100290], [at(10, 6), 100560], [at(10, 14), 100255], [at(10, 20), 100420], [at(11), 100500], [at(16, 5), 100500]])];
const go = (list, o = {}) => runDay({ market: MK, day: '2026-07-15', before: null, file: file(D, list, o.flip), digs: past(SESS, o.flip), only: o.only || ['F01'], cost: FREE, money: 1000, balance: 1e6, ...o });

test('a winner, a loser and a trade that is still open at the end of the session, checked by hand', async () => {
  const w = await go(up); assert.equal(w.trades.length, 1); let t = w.trades[0]; assert.equal(t.side, 1); assert.equal(t.targets[0].p, 100666); assert.equal(t.exit, 100666); assert.equal(t.reason, 'Target'); assert.equal(t.entry, t.signal); assert.equal(t.lots, Math.floor(1000 / (t.entry - t.stop))); assert.ok(Math.abs(t.r - (100666 - t.entry) / (t.entry - t.stop)) < 1e-9); assert.ok(t.openT >= at(10, 14) && t.closeT > at(10, 20) && t.closeT < at(10, 40));
  const l = await go(down); assert.equal(l.trades.length, 1); t = l.trades[0]; assert.equal(t.reason, 'Stop'); assert.ok(t.exit <= t.stop && t.stop - t.exit < 25, 'the next real price behind the stop'); assert.ok(t.r <= -1 && t.r > -1.4); assert.equal(t.plain, -1);
  const s = await go(side); t = s.trades[0]; assert.equal(t.reason, 'Session over'); assert.ok(Math.abs(t.exit - 100500) <= 6); assert.ok(t.closeT <= at(16, 0, 1) && t.closeT > at(15, 59));
  const m = await go(up, { flip: true }); assert.equal(m.trades.length, 1); assert.equal(m.trades[0].side, -1); assert.equal(m.trades[0].exit, 200000 - 100666); t = m.trades[0]; assert.ok(Math.abs(t.r - (t.entry - t.exit) / (t.stop - t.entry)) < 1e-9);
});
test('fees and slippage are taken off, and the result before costs stays the same', async () => {
  const a = (await go(up)).trades[0], b = (await go(up, { cost: { taker: 0.0001, maker: 0.00005, funding: 0, slip: 3 } })).trades[0]; assert.equal(b.entry, a.entry + 3); assert.equal(b.r0, a.r); assert.equal(b.exit, 100666); const fee = b.entry * b.lots * 0.0001 + 100666 * b.lots * 0.00005; assert.ok(Math.abs(b.fees - fee) < 1e-6); assert.ok(Math.abs(b.pnl - ((100666 - b.entry) * b.lots - fee)) < 1e-6); assert.ok(b.r < b.r0); assert.ok(COST.taker > COST.maker);
});
test('no future: a day that is cut off gives the same signals up to there', async () => {
  const all = await go(up, { only: null }), cut = await go(up.filter(x => x[0] < at(10, 30)), { only: null }), f = l => l.trades.filter(t => t.t <= at(10, 29)).map(t => [t.id, t.entry, t.stop, t.lots]); assert.ok(f(all).length); assert.deepEqual(f(cut), f(all));
  const late = new Map(past(SESS)); late.set(D + DAY, late.get(D - DAY)); late.set(D, late.get(D - DAY)); assert.deepEqual((await go(up, { digs: late })).trades, (await go(up)).trades); // short forms of this day and later ones are ignored
});

// The replay as in the app: the same feed, the assistant and the paper account fed by it.
const bytes = f => { const b = new Uint8Array(f.rows.buffer.slice(0, f.n * 16)); return new Uint8Array([...head({ day: f.day, base: f.base, tick: MK.tick, step: MK.step }), ...b]).buffer; };
async function replay(f, digs, only, cfg) {
  const A = new Assistant({ market: MK, digs, only }), trades = [], open = []; let last = null, id = -1; const sink = { reset() {}, market() {}, status() {}, book() {}, play() {}, trades(q, a, b, old) { A.trades(q, a, b); if (!old) for (const x of open) x.b.run(q, a, b); last = q.rows[(b - 1) * 4 + 2]; id = q.base + q.rows[(b - 1) * 4]; }, time(t) { A.time(t); for (const e of A.take()) { if (e.kind === 'signal') { const g = e.sig, b = new Broker({ ...cfg, balance: 1e6, dayLimit: 0, pv: 1, notional: 1 }); b.t = t; b.last = last; b.id = id; b.place({ side: g.side, type: 'market', lots: b.lotsFor(1000, g.entry, g.stop), stop: g.stop, targets: g.targets.map(x => ({ price: x.p, share: x.share })) }); open.push({ b, g }); } else if (e.kind === 'manage') { const x = open.find(y => y.g.id === e.sig.id); if (x?.b.s.pos) { if (e.do === 'exit') x.b.close(1, 'Exit by rule ' + e.rule); else if (e.do === 'breakeven') x.b.breakEven(); else if (e.do === 'stop') x.b.setStop(e.price); } } } if (t >= at(16)) for (const x of open) if (x.b.s.pos) x.b.close(1, 'Session over'); } };
  const F = new Feed(sink, { get: async u => { const name = u.split('/').at(-1); return u.includes('days/') ? { ok: true, json: async () => [{ day: '2026-07-15', trades: { sum: {} }, book: null }] } : { ok: true, status: 200, arrayBuffer: async () => bytes(f) , name }; } }); await F.replay('TESTUSDT', '2026-07-15', at(9), 0); clearInterval(F.timer); for (let t = at(9) + 1000; t <= at(16, 0, 1); t += 1000) F.advance(t); F.close(); for (const { b, g } of open) for (const c of b.s.closed) trades.push([g.id, c.entry, c.exit, c.openT, c.closeT, c.lots, +c.pnl.toFixed(6), c.reason]); return trades;
}
test('the same day gives the same trades in backtest and in replay', async () => {
  const cost = { taker: 0.0001, maker: 0.00005, funding: 0, slip: 3 }, extra = [big(at(10, 13, 40), 100274, -1), big(at(10, 15, 20), 100262, -1), big(at(10, 21, 20), 100450, 1), big(at(10, 30, 20), 100600, 1)]; let n = 0;
  for (const list of [up, down, side, [...up, ...extra], [...down, ...extra]]) for (const flip of [false, true]) { const f = file(D, list, flip), digs = past(SESS, flip), a = (await runDay({ market: MK, day: '2026-07-15', file: f, digs, cost, money: 1000, balance: 1e6 })).trades.map(t => [t.id, t.entry, t.exit, t.openT, t.closeT, t.lots, +t.pnl.toFixed(6), t.reason]), b = await replay(f, digs, null, cost); assert.deepEqual(a, b.sort((x, y) => x[3] - y[3])); n += a.length; } assert.ok(n >= 12, 'enough trades compared: ' + n); void dayMs; void SELL; void TMASK; void M;
});

test('one account: one trade at a time, nothing against the bias, and a stop for the day', () => {
  const t = (id, day, a, z, pnl, against) => ({ id, day, t: a, openT: a, closeT: z, pnl, against }), L = [t(1, 'a', 0, 10, -60), t(2, 'a', 5, 8, 50), t(3, 'a', 11, 12, -50), t(4, 'a', 13, 14, 500), t(5, 'b', 20, 21, 5, true), t(6, 'b', 22, 23, 7)];
  const r = account(L, { limit: 100 }); assert.deepEqual(r.list.map(x => x.id), [1, 3, 6]); assert.deepEqual(r.skipped, { busy: 1, limit: 1, against: 1 }); assert.deepEqual(account(L, { against: true }).list.map(x => x.id), [1, 3, 4, 5, 6]);
});
test('the newest fifth of the days is locked, and days that were seen are never locked again', () => {
  const days = Array.from({ length: 30 }, (_, i) => new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10)), a = splitDays(days); assert.equal(a.locked.length, 6); assert.equal(a.locked[0], '2026-01-25'); assert.equal(a.open.length, 24); const b = splitDays(days, '2026-01-30'); assert.equal(b.locked.length, 0); assert.equal(b.open.length, 30); const c = splitDays([...days, '2026-01-31', '2026-02-01'], '2026-01-30'); assert.deepEqual(c.locked, ['2026-01-31', '2026-02-01']); assert.equal(splitDays(days.slice(0, 4)).locked.length, 0);
  assert.deepEqual(tradingDays([{ day: '2026-01-03', trades: { sum: 1 } }, { day: '2026-01-02', trades: { sum: 1 } }, { day: '2026-01-05', trades: null }, { day: '2026-01-06', trades: { sum: 1 } }], { today: '2026-01-06' }), ['2026-01-02']);
});
test('uncertainty: known ranges, and the same answer every time', () => {
  const [a, b] = winRange(50, 100); assert.ok(Math.abs(a - 0.404) < 0.002 && Math.abs(b - 0.596) < 0.002); const T = (n, f) => Array.from({ length: n }, (_, i) => ({ day: 'd' + (i % 40), ...f(i) })); const even = T(200, i => ({ r: i % 2 ? 1 : -1, pnl: i % 2 ? 1 : -1 })), s = drawDays(even); assert.deepEqual(s, drawDays(even)); assert.ok(s.r[0] < 0.01 && s.r[1] > -0.01); const good = drawDays(T(200, i => ({ r: (i * 7) % 5 < 3 ? 1 : -0.5, pnl: (i * 7) % 5 < 3 ? 1 : -0.5 }))); assert.ok(good.r[0] > 0 && good.r[0] <= 0.4 + 1e-9 && good.r[1] >= 0.4 - 1e-9);
  const skill = againstCoin(T(100, i => ({ plain: i % 4 ? 1 : -1, flip: i % 4 ? -1 : 1 }))), luck = againstCoin(T(100, i => ({ plain: i % 2 ? 1 : -1, flip: i % 2 ? -1 : 1 }))); assert.equal(skill.own, 0.5); assert.equal(skill.coin, 0); assert.ok(skill.chance < 0.001); assert.ok(luck.chance > 0.3); assert.ok(Math.abs(skill.range[0] + 0.196) < 0.05 && Math.abs(skill.range[1] - 0.196) < 0.05);
});
test('report, groups and the verdict in words', () => {
  const T = Array.from({ length: 60 }, (_, i) => ({ day: `2026-0${1 + i % 3}-${10 + i % 18}`, code: 'F01', side: i % 2 ? 1 : -1, openT: Date.UTC(2026, i % 3, 10 + i % 18, 15 + i % 3), closeT: Date.UTC(2026, i % 3, 10 + i % 18, 19) + i, pnl: i % 3 ? -10 : 5, r: i % 3 ? -1 : 0.5, r0: i % 3 ? -0.9 : 0.8, risk: 10, fees: 1, funding: 0, bias: 'long', regime: 'High', plain: 0, flip: 0 })), p = report(T); assert.equal(p.n, 60); assert.equal(p.after.wins, 20); assert.ok(p.before.expR > p.after.expR); assert.equal(verdict(p)[1], 'bad'); assert.deepEqual(groups(T, 'month').map(g => [g.name, g.n]), [['2026-01', 20], ['2026-02', 20], ['2026-03', 20]]); assert.equal(verdict(report(T.slice(0, 9)))[1], 'wait'); assert.match(verdict(report([]))[0], /No trades/);
});
test('search: variants, sensible steps and the neighbours of a value', () => {
  assert.equal(grid([{ k: 'a', values: [1, 2, 3] }, { k: 'b', values: [1, 2] }]).length, 6); assert.deepEqual(around(META.F01.rr, 1.5), [1, 1.25, 1.5, 1.75, 2]); assert.deepEqual(around(META.F02.count, 2), [1, 2, 3, 4]); assert.deepEqual(around(META.F01.second, false), [false, true]);
  const axes = [{ k: 'rr', values: [1, 2, 3] }], L = [{ v: { rr: 1 }, r: -0.4, n: 30 }, { v: { rr: 2 }, r: 0.6, n: 30 }, { v: { rr: 3 }, r: -0.2, n: 30 }], q = neighbours(axes, L, 1); assert.equal(q.n, 2); assert.ok(Math.abs(q.r + 0.3) < 1e-9); assert.equal(q.above, 0);
});
test('funds, metals and currencies have their own fees', async () => {
  const { costOf } = await import('../../public/js/flow/calc/backtest.js'), f = m => { const c = costOf(m); return [c.taker, c.maker, c.slip]; }; assert.deepEqual(f({ symbol: 'BTCUSDT' }), [0.0005, 0.0002, 5]); assert.deepEqual(f({ symbol: 'QQQUSDT' }), [0.0004, 0, 5]); assert.deepEqual(f({ symbol: 'EURUSDUSDC' }), [0.0004, 0, 5]); assert.deepEqual(f({ symbol: 'TSLAUSDT', kind: 'stock' }), [0.0004, 0, 5]);
});
