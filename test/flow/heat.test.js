import test from 'node:test';
import assert from 'node:assert/strict';
import { Heat, HeatStore, ladder, ROWS } from '../../public/js/flow/calc/heat.js';
import { Book } from '../../public/js/flow/calc/book.js';

const T = 1767800000000, full = (t, b = [[1000, 5], [995, 7]], a = [[1001, 6], [1010, 9]]) => ({ t, full: true, bids: b, asks: a }), ch = (t, bids = [], asks = []) => ({ t, bids, asks });
const at = (c, g, price) => c.rows[Math.floor(price / g) - c.lo];

test('a column shows the book after all changes up to its time', () => {
  const h = new Heat({ group: 1 }); h.event(full(T + 10)); h.event(ch(T + 250, [[1000, 50]])); h.event(ch(T + 251, [[1000, 80]])); h.event(ch(T + 600)); const [c] = h.take(); assert.deepEqual(c.map(x => x.t - T), [250, 500]); assert.equal(at(c[0], 1, 1000), 50); assert.equal(at(c[1], 1, 1000), 80); assert.equal(at(c[0], 1, 1010), -9); assert.deepEqual([c[0].bb, c[0].ba], [1000, 1001]);
});
test('the same events in one piece or in many give the same columns', () => {
  let r = 9; const rnd = n => (r = r * 48271 % 2147483647) % n, ev = [full(T)]; for (let i = 1; i < 400; i++) { const bid = rnd(2), p = bid ? 1000 - rnd(20) : 1001 + rnd(20); ev.push(ch(T + i * 100, bid ? [[p, rnd(50)]] : [], bid ? [] : [[p, rnd(50)]])); }
  const a = new Heat({ group: 2 }), b = new Heat({ group: 2 }), out = []; for (const e of ev) a.event(e); for (const e of ev) { b.event(e); out.push(...b.take()[0]); } assert.deepEqual(out, a.take()[0]); assert.ok(out.length > 150);
});
test('a gap is grey and nothing is invented', () => {
  const h = new Heat(), s = new HeatStore(); h.event(full(T)); h.event({ t: T + 1000, gap: true }); h.event(ch(T + 1500, [[1000, 1]])); h.event(full(T + 3000)); h.event(ch(T + 4000)); for (const c of h.take()[0]) s.put(c); const n = (T + 250) / 250, st = i => s.state(0, n + i); assert.equal(st(0), 1); assert.equal(st(5), 2); assert.equal(st(12), 1); const o = new Float32Array(4); s.sum(0, n + 5, 0, 4, 1, o, 0); assert.ok(o.every(v => v > 1e29)); s.sum(0, n + 500, 0, 4, 1, o, 0); assert.ok(o.every(v => v < -1e29));
});
test('store: groups of rows, levels of detail, ring', () => {
  const h = new Heat({ group: 1 }), s = new HeatStore(); h.event(full(T)); for (let i = 1; i <= 50; i++) h.event(ch(T + i * 1000)); for (const c of h.take()[0]) s.put(c); const o = new Float32Array(3), n = (T + 4000) / 4000; assert.equal((T + 4000) % 4000, 0); assert.equal(s.state(2, n), 1); s.sum(2, n, 99, 3, 10, o, 0); assert.deepEqual([...o], [7, -6, -9]); s.sum(1, (T + 2000) / 1000, 199, 3, 5, o, 0); assert.deepEqual([...o], [7, -6, 0]); assert.equal(s.L[0].rows.length, 4096 * ROWS);
});
test('ladder, last column and book show the same sizes', () => {
  const b = new Book([[1000, 5], [999, 4], [990, 3]], [[1001, 6], [1002, 1], [1012, 2]]), l = ladder(b, 1, 20), h = new Heat({ group: 1 }); h.event({ t: T + 1, full: true, bids: [...b.bids], asks: [...b.asks] }); h.event(ch(T + 300)); const c = h.take()[0][0]; for (const [p, s] of b.bids) { assert.equal(l.bid[p - l.lo], s); assert.equal(at(c, 1, p), s); } for (const [p, s] of b.asks) { assert.equal(l.ask[p - l.lo], s); assert.equal(at(c, 1, p), -s); }
});
test('a gap that live hears of late looks like the same gap in replay', () => {
  const run = late => { const h = new Heat(), s = new HeatStore(); h.event(full(T)); h.event(ch(T + 900)); if (late) h.event(ch(T + 1700)); h.event({ t: T + 1000, gap: true }); h.event(full(T + 3000)); h.event(ch(T + 4000)); for (const c of h.take()[0]) s.put(c); return Array.from({ length: 14 }, (_, i) => s.state(0, (T + 250) / 250 + i)); };
  assert.deepEqual(run(true), run(false)); assert.equal(run(true).filter(x => x === 2).length, 8);
});
