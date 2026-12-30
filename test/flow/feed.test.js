import test from 'node:test';
import assert from 'node:assert/strict';
import zlib from 'node:zlib';
import { Feed } from '../../public/js/flow/feed.js';
import { head, put, DAY, SELL, TMASK, dayMs } from '../../public/js/flow/calc/format.js';
import { Pack, blockHead } from '../../public/js/flow/calc/bookformat.js';

const D = dayMs('2026-12-28'), mk = { tick: 0.1, step: 0.001 };
function file(day, n, base) { const rows = new Uint32Array(n * 4); let r = 11; for (let i = 0; i < n; i++) { r = r * 48271 % 2147483647; put(rows, i, base + i, day + Math.floor(i * (DAY - 1) / (n - 1)), r % 2 ? 1 : -1, 480000 + r % 500, 1 + r % 90, base, day); } return new Uint8Array([...head({ day, base, ...mk }), ...new Uint8Array(rows.buffer)]).buffer; }
const files = { '2026-12-27': file(D - DAY, 5000, 1000), '2026-12-28': file(D, 20000, 6000), '2026-12-29': file(D + DAY, 4000, 26000) };
const days = Object.keys(files).map(day => ({ day, trades: { sum: {}, source: 'history' }, book: day === '2026-12-28' ? { from: D + 36e5, to: D + 36e5 + 9e5 } : null }));
const block = (kind, t, list) => { const p = new Pack(); let l = t; for (const [x, b, a] of list) { p.moment(x - l, b, a); l = x; } const z = zlib.deflateRawSync(p.done()); return Buffer.concat([blockHead(kind, z.length, list.length, t), z]); };
const B0 = D + 36e5, bookEvents = [block(1, B0, [[B0, [[100, 5]], [[101, 6]]]]), block(2, B0 + 100, Array.from({ length: 8000 }, (_, i) => [B0 + 100 + i * 100, [[100, i + 1]], []]))];
const get = async u => { const p = u.replace('/api/flow/', ''); if (p.startsWith('days')) return Response.json(days); const t = /^trades\/\w+\/(.+)$/.exec(p); if (t) return files[t[1]] ? new Response(files[t[1]].slice(0)) : new Response('{}', { status: 404 }); return new Response(Buffer.concat(bookEvents)); };
function sink() { const s = { n: 0, buy: 0, sell: 0, ids: 0, maxT: 0, evs: [], order: [], past: 0, resets: 0, reset() { Object.assign(s, { n: 0, buy: 0, sell: 0, ids: 0, maxT: 0, past: 0, last: null }); s.resets++; }, trades(f, a, b, past) { for (let i = a; i < b; i++) { const k = i * 4, x = f.rows[k + 1], id = f.base + f.rows[k]; if (s.last != null) assert.equal(id, s.last + 1); s.last = id; if (x >= SELL) s.sell += f.rows[k + 3]; else s.buy += f.rows[k + 3]; s.maxT = f.day + (x & TMASK); s.n++; } if (past) s.past += b - a; s.order.push('t' + s.maxT); }, book(e) { s.evs.push(e); if (!e.none) s.order.push('b' + e.t); }, time(t) { s.t = t; assert.ok(s.maxT <= t, 'a trade from the future'); }, status(x) { s.st = x; } }; return s; }

test('replay at x400 gives the same trades as at x1, and never one from the future', async () => {
  const out = []; for (const step of [25, 25 * 400]) { const s = sink(), f = new Feed(s, { get }); await f.replay('BTCUSDT', '2026-12-28', D + 10 * 36e5, 1); clearInterval(f.timer); assert.equal(s.past, s.n); for (let t = f.t; t < D + 10.3 * 36e5;) f.advance(t += step); f.advance(D + 10.3 * 36e5); out.push([s.n, s.buy, s.sell, s.last]); f.close(); }
  assert.deepEqual(out[0], out[1]); assert.ok(out[0][0] > 5000 + 8000);
});
test('jumping back gives exactly the state of going there directly', async () => {
  const a = sink(), f = new Feed(a, { get }); await f.replay('BTCUSDT', '2026-12-28', D + 5 * 36e5, 1); clearInterval(f.timer); f.advance(D + 9 * 36e5); await f.jump(D + 6 * 36e5); const b = sink(), g = new Feed(b, { get }); await g.replay('BTCUSDT', '2026-12-28', D + 6 * 36e5, 1); clearInterval(g.timer); assert.deepEqual([a.n, a.buy, a.sell, a.last], [b.n, b.buy, b.sell, b.last]); f.close(); g.close();
});
test('replay goes on into the next stored day and stops at the end', async () => {
  const s = sink(), f = new Feed(s, { get }); await f.replay('BTCUSDT', '2026-12-28', D + DAY - 5000, 0); clearInterval(f.timer); f.advance(D + DAY); await new Promise(r => setTimeout(r, 60)); assert.equal(f.names.at(-1), '2026-12-29'); f.advance(D + DAY + 36e5); assert.equal(s.n, 20000 + 167); f.advance(D + 2 * DAY); await new Promise(r => setTimeout(r, 30)); assert.equal(s.st.end, true); assert.equal(s.n, 24000); f.close();
});
test('recorded book and trades arrive in the order of time', async () => {
  const s = sink(), f = new Feed(s, { get }); await f.replay('BTCUSDT', '2026-12-28', B0 + 5000, 0); clearInterval(f.timer); s.order.length = 0; f.advance(B0 + 60000); const t = s.order.map(x => +x.slice(1)); assert.ok(t.every((x, i) => !i || x >= t[i - 1])); assert.ok(s.order.some(x => x[0] === 'b') && s.order.some(x => x[0] === 't')); assert.equal(s.evs.at(-1).bids[0][1], 600); f.close();
});
test('live: trades that arrive while the day loads are neither lost nor doubled', async () => {
  const now = D + 2 * DAY - 1000 * 3600, H = {}; class Src { constructor() { H.es = this; this.f = {}; } addEventListener(k, f) { this.f[k] = f; } say(k, d) { this.f[k]({ data: JSON.stringify(d) }); } close() {} }
  const s = sink(), f = new Feed(s, { get, Source: Src, now: () => now }); await f.live('BTCUSDT', 1); H.es.say('hello', { now, market: { ...mk } }); const last = 26000 + 3999; H.es.say('trades', [last - 1, now, 480000, 5, last, now, 480000, 5, last + 1, now, 480001, -7]); await new Promise(r => setTimeout(r, 80)); H.es.say('trades', [last + 1, now, 480001, -7, last + 2, now, 480002, 3]);
  assert.equal(s.last, last + 2); assert.equal(s.n, 20000 + 4000 + 2); clearInterval(f.timer);
  // The day before is kept in memory. That must not get in the way of the recorded book, which the heatmap asks for.
  assert.ok((await f.past(B0, B0 + 60000)).length > 500, 'the recorded book, with a day before'); H.es.say('filled', { done: true }); assert.ok((await f.past(B0, B0 + 60000)).length > 500, 'and after today is complete'); f.close();
});
// The whole book comes only once. When it came before the stored trades were read, live stayed without a book after a replay.
test('live: an order book that arrives while the day loads is not lost', async () => {
  const now = D + 2 * DAY - 1000 * 3600, H = {}; class Src { constructor() { H.es = this; this.f = {}; } addEventListener(k, f) { this.f[k] = f; } say(k, d) { this.f[k]({ data: JSON.stringify(d) }); } close() {} }
  const s = sink(), seen = [], reset = s.reset; s.reset = i => { seen.push('reset'); reset.call(s, i); }; s.book = e => seen.push(e.full ? 'full' : e.gap ? 'gap' : 'change'); const f = new Feed(s, { get, Source: Src, now: () => now });
  await f.live('BTCUSDT', 1); H.es.say('hello', { now, market: { ...mk } }); H.es.say('book', { full: true, t: now, b: [480000, 5], a: [480001, 6] }); H.es.say('book', { ev: [[now + 100, [480000, 4], []]] }); await new Promise(r => setTimeout(r, 200));
  assert.deepEqual(seen, ['reset', 'full', 'change']); H.es.say('book', { ev: [[now + 200, null]] }); assert.equal(seen.at(-1), 'gap'); f.close();
});
