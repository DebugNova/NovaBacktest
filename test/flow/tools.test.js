import test from 'node:test';
import assert from 'node:assert/strict';
import { Tape } from '../../public/js/flow/calc/tape.js';
import { Bars } from '../../public/js/flow/calc/bars.js';
import { Framing, ivbStats, openings, bigFilter } from '../../public/js/flow/calc/tools.js';
import { Desk } from '../../public/js/flow/calc/desk.js';
const D = Date.parse('2026-07-14T00:00:00Z'), M = 60000, H = 36e5, tr = (t, price, size = 1, side = 1) => ({ t, price, size, side });
const candles = l => Tape.of(l.flatMap(([poc, close], i) => [tr(D + i * M, poc - 2, 3), tr(D + i * M + 1, poc, 50), tr(D + i * M + 2, poc + 2, 3), tr(D + i * M + 3, close, 1)]));
test('candle framing: the change of flow needs a turning POC and a close beyond the last value area', () => {
  const run = l => { const t = candles(l), B = new Bars('time', M).update(t); return new Framing(t, B, { group: 1 }).update(B.n).flow.map(x => [x.bar, x.side]); };
  assert.deepEqual(run([[120, 118], [115, 113], [110, 108], [112, 114]]), [[3, 1]]); assert.deepEqual(run([[120, 118], [115, 113], [110, 108], [112, 110]]), []); assert.deepEqual(run([[120, 118], [115, 113], [110, 108], [109, 114]]), []); assert.deepEqual(run([[100, 101], [105, 107], [110, 112], [108, 105]]), [[3, -1]]);
});
// Minute candles by hand: one day whose range is 100 to 110 between 9:30 and 10:00 New York (13:30 UTC in July)
const dig = (day, after) => { const m = new Float64Array(8640), put = (min, o, h, l, c) => m.set([o, h, l, c, 1, 1], min * 6); for (let i = 810; i < 840; i++) put(i, 105, i === 820 ? 110 : 106, i === 830 ? 100 : 104, 105); let last = 105; for (let i = 840; i < 1200; i++) { const x = after[i - 840] ?? [last, last, last, last]; put(i, ...x); last = x[3]; } return { day, min: m }; };
test('opening range statistics on days that can be checked by hand', () => {
  const up = dig(D, { 5: [105, 111, 105, 111], 6: [111, 116, 111, 115], 7: [115, 115, 109, 112] }), down = dig(D + 864e5, { 9: [105, 105, 98, 99], 10: [99, 99, 92, 105] }), none = dig(D + 2 * 864e5, {}), s = ivbStats([up, down, none], D + 9 * 864e5); assert.equal(s.days.length, 3); assert.equal(s.none, 1); assert.deepEqual(s.days.map(d => [d.side, +d.reach.toFixed(2), d.beyond, d.back]), [[1, 0.6, true, true], [-1, 0.8, false, true], [0, 0, false, false]]); assert.equal(s.all.beyond, 1); assert.equal(s.all.n, 2);
  assert.equal(ivbStats([up, down, none], D + 864e5).days.length, 1, 'days after the current moment do not count'); const sat = dig(Date.parse('2026-07-18T00:00:00Z'), {}); assert.equal(ivbStats([sat], D + 9 * 864e5).days.length, 0); assert.equal(ivbStats([sat], D + 9 * 864e5, { weekends: true }).days.length, 1);
});
test('opening range on the desk: forming, complete, targets only after a finished candle outside', () => {
  const T = [tr(D + 13 * H, 105), tr(D + 13.5 * H, 100), tr(D + 13.6 * H, 110), tr(D + 14 * H, 108), tr(D + 14 * H + M, 112), tr(D + 14 * H + 2 * M, 113)], t = Tape.of(T), f = t.parts[0].f, k = new Desk(); k.reset({}); const at = (n, now) => { const a = k.tape.n; k.trades(f, a, n); k.time(now); return openings(k, {})[0]; };
  assert.equal(at(3, D + 13.7 * H).forming, true); const v = at(4, D + 14 * H); assert.deepEqual([v.high, v.low, v.brk], [110, 100, undefined]); assert.equal(at(5, D + 14 * H + M + 30000).brk, undefined); assert.deepEqual(at(6, D + 14 * H + 2 * M).brk, { side: 1, t: D + 14 * H + 2 * M });
});
test('filter for big trades comes from the day before, never from later', () => { const k = new Desk(); k.reset({}); k.t = D + H; const q = v => ({ day: v[0], q: Array(10).fill(v[1]) }); k.profiles.dig.set(1, q([D - 864e5, 40])); k.profiles.dig.set(2, q([D, 99])); assert.deepEqual(bigFilter(k, 0.999), { size: 40, from: D - 864e5 }); });
