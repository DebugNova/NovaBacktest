import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
process.env.BT_USERDATA = fs.mkdtempSync(path.join(os.tmpdir(), 'flow-test-'));
const F = await import('../../public/js/flow/calc/format.js'), { BookSync } = await import('../../public/js/flow/calc/book.js'), BF = await import('../../public/js/flow/calc/bookformat.js');
const TL = await import('../../flow/tradelog.js'), BL = await import('../../flow/booklog.js'), H = await import('../../flow/history.js'), { Collector } = await import('../../flow/collector.js'), C = await import('../../flow/config.js');
test.after(() => fs.rmSync(process.env.BT_USERDATA, { recursive: true, force: true }));
const mk = { symbol: 'TESTUSDT', tick: 0.1, step: 0.001 }, D = F.dayMs('2026-12-28'), T = (id, dt = id * 10, side = 1, price = 500000, lots = 5) => ({ id, t: D + dt, side, price, lots });

test('tests never reach the real data folder or the internet', () => { assert.ok(C.DIR.startsWith(process.env.BT_USERDATA)); assert.equal(C.OFFLINE, true); });
test('buyer is maker means the seller attacked', () => { assert.equal(F.sideOf(true), -1); assert.equal(F.sideOf(false), 1); });
test('trades: written and read back without a difference', () => {
  const a = Array.from({ length: 500 }, (_, i) => T(9e9 + i, i * 172000, i % 3 ? 1 : -1, 486737 + i * 7 % 90, 1 + i * 991)), [h, rows] = TL.pack(a, D, mk), f = F.open(Buffer.concat([h, new Uint8Array(rows.buffer)]).buffer.slice(0));
  const g = F.open(new Uint8Array([...h, ...new Uint8Array(rows.buffer)]).buffer); assert.equal(g.n, 500); assert.deepEqual(a, a.map((_, i) => F.at(g, i))); assert.equal(g.tick, 0.1); assert.ok(f);
  assert.equal(F.find(g, D + 172000 * 10), 10); assert.equal(F.find(g, D + 172000 * 10 + 1), 11);
});
test('gaps are found by ID, also at the start of the day', () => {
  const [h, r] = TL.pack([T(10), T(11), T(15), T(16)], D, mk), f = F.open(new Uint8Array([...h, ...new Uint8Array(r.buffer)]).buffer); assert.deepEqual(F.gaps(f).map(g => [g.from, g.to]), [[12, 14]]); assert.deepEqual(F.gaps(f, 8).map(g => [g.from, g.to]), [[8, 9], [12, 14]]);
});
test('the log survives a torn last row, skips repeats and changes the day', () => {
  const l = new TL.TradeLog(mk); for (const x of [T(1), T(2), T(2), T(3)]) l.add(x); l.flush(); l.close(); const file = TL.tradeFile(mk.symbol, '2026-12-28'); fs.appendFileSync(file, Buffer.alloc(7));
  const m = new TL.TradeLog(mk); assert.equal(m.lastId, 3); m.add(T(3)); m.add(T(4, F.DAY - 5)); m.add(T(5, F.DAY + 20)); m.add(T(6, F.DAY - 1)); m.add(T(7, F.DAY + 30)); m.flush(); m.close();
  assert.deepEqual(TL.readDay(mk.symbol, '2026-12-28').n, 4); const next = TL.readDay(mk.symbol, '2026-12-29'); assert.equal(next.n, 3); assert.equal(F.at(next, 1).t, D + F.DAY); assert.equal(F.gaps(next).length, 0);
});
test('a day that is just being read is merged a moment later, and the log goes on', async () => {
  const s = { ...mk, symbol: 'HELDUSDT' }, l = new TL.TradeLog(s), file = TL.tradeFile('HELDUSDT', new Date(D).toISOString().slice(0, 10)); for (const x of [T(20), T(21)]) l.add(x); l.flush(); const fd = fs.openSync(file, 'r'), old = [18, 19].map(i => T(i));
  if (process.platform === 'win32') assert.throws(() => l.merge(D, old), { code: 'EPERM' }); l.add(T(22)); l.flush(); setTimeout(() => fs.closeSync(fd), 300); await TL.patient(() => l.merge(D, old)); l.add(T(23)); l.flush(); l.close(); const f = TL.readDay('HELDUSDT', new Date(D).toISOString().slice(0, 10)); assert.equal(f.n, 6); assert.equal(F.gaps(f).length, 0); assert.equal(F.at(f, 0).id, T(18).id); assert.equal(F.at(f, 5).id, T(23).id);
  await assert.rejects(TL.patient(() => { throw new Error('something else'); }), /something else/);
});
test('missing older trades are merged in by ID', () => {
  const s = { ...mk, symbol: 'MERGEUSDT' }, l = new TL.TradeLog(s); for (const x of [T(20), T(21), T(30)]) l.add(x); l.flush(); l.merge(D, [22, 23, 24, 25, 26, 27, 28, 29, 21, 18, 19].map(i => T(i))); l.add(T(31)); l.flush(); l.close();
  const f = TL.readDay(s.symbol, '2026-12-28'); assert.equal(f.n, 14); assert.equal(F.gaps(f).length, 0); assert.equal(F.at(f, 0).id, 18); assert.equal(F.at(f, 13).id, 31); assert.equal(TL.dayInfo(s.symbol, '2026-12-28').sum.buy, 14 * 5);
});
test('book rules: chain, size 0, missing change, new snapshot', () => {
  const lost = [], b = new BookSync(w => lost.push(w)), e = (U, u, pu, bids = [], asks = []) => ({ U, u, pu, t: D, bids, asks });
  b.event(e(1, 5, 0, [[90, 1]])); b.event(e(6, 12, 5, [[99, 7]], [[101, 3]])); assert.equal(b.state, 'wait');
  assert.equal(b.snapshot({ id: 10, bids: [[99, 5], [98, 4]], asks: [[101, 2], [102, 6]] }), true); assert.equal(b.book.bids.get(99), 7); assert.equal(b.book.bids.has(90), false); assert.deepEqual(b.book.best(), [99, 101]);
  assert.equal(b.event(e(13, 14, 12, [[99, 0]], [[100, 1]])), true); assert.deepEqual(b.book.best(), [98, 100]);
  assert.equal(b.event(e(20, 21, 19, [[97, 1]])), false); assert.equal(lost.length, 1); assert.equal(b.state, 'wait'); assert.equal(b.snapshot({ id: 20, bids: [[95, 1]], asks: [[96, 1]] }), true); assert.deepEqual(b.book.best(), [97, 96 + 0]);
});
test('book rules: a snapshot older than all changes is refused', () => { const lost = [], b = new BookSync(w => lost.push(w)); b.event({ U: 50, u: 55, pu: 49, t: 0, bids: [], asks: [] }); assert.equal(b.snapshot({ id: 40, bids: [], asks: [] }), false); assert.equal(lost.length, 1); });
test('book recording: replaying the file gives the same book', () => {
  const { book } = new BookSync(() => {}); book.load([[1000, 5], [999, 6]], [[1001, 7], [1002, 8], [2000, 9]]); const log = new BL.BookLog('BOOKUSDT'); log.picture(book, D + 60000);
  let r = 7; const rnd = n => (r = r * 48271 % 2147483647) % n; for (let i = 1; i < 900; i++) { const bid = rnd(2), p = bid ? 1000 - rnd(15) : 1001 + rnd(15), s = i % 9 ? 1 + rnd(5000) : 0, e = { t: D + 60000 + i * 100, bids: bid ? [[p, s]] : [], asks: bid ? [] : [[p, s]] }; for (const [q, z] of e.bids) book.update('bid', q, z); for (const [q, z] of e.asks) book.update('ask', q, z); log.change(book, e); }
  log.close(); fs.appendFileSync(BL.bookFile('BOOKUSDT', '2026-12-28'), Buffer.from('torn')); const raw = BL.readRange('BOOKUSDT', '2026-12-28', 0, 9e15), { book: b2 } = new BookSync(() => {}); let pics = 0;
  for (let i = 0, h; (h = BF.readBlockHead(raw, i)); i += BF.BHEAD + h.bytes) { const c = zlib.inflateRawSync(raw.subarray(i + BF.BHEAD, i + BF.BHEAD + h.bytes)); for (const m of BF.moments(c, h.t)) if (h.kind === 1) { b2.load(m.bids, m.asks); pics++; } else { for (const [q, z] of m.bids) b2.update('bid', q, z); for (const [q, z] of m.asks) b2.update('ask', q, z); } }
  assert.equal(pics, 2); const near = m => [...m].filter(x => x[0] < 1500).sort((a, b) => a[0] - b[0]); assert.deepEqual(near(b2.bids), near(book.bids)); assert.deepEqual(near(b2.asks), near(book.asks));
  const part = BL.readRange('BOOKUSDT', '2026-12-28', D + 125000, D + 130000); assert.ok(part.length < raw.length); assert.equal(BF.readBlockHead(part, 0).kind, 1);
});
function zip(name, text) { const n = Buffer.from(name), z = zlib.deflateRawSync(text), h = Buffer.alloc(30); h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(8, 8); h.writeUInt32LE(z.length, 18); h.writeUInt32LE(text.length, 22); h.writeUInt16LE(n.length, 26); return Buffer.concat([h, n, z, Buffer.from('PK\x01\x02 rest of the zip file')]); }
test('history file becomes a day: with and without a heading, count, volume, sides', async () => {
  const lines = Array.from({ length: 3000 }, (_, i) => `${700 + i},${(48000 + i / 10).toFixed(1)},${(0.001 * (1 + i % 50)).toFixed(3)},1,2,${D + i * 20},${i % 2 ? 'true' : 'false'}`);
  for (const [k, headLine] of [['A', 'agg_trade_id,price,quantity,first_trade_id,last_trade_id,transact_time,is_buyer_maker\n'], ['B', '']]) { const file = path.join(process.env.BT_USERDATA, k + '.zip'), s = k + 'USDT'; fs.writeFileSync(file, zip(k + '.csv', Buffer.from(headLine + lines.join('\n') + (k === 'A' ? '\n' : '')))); const i = await H.convert(file, { ...mk, symbol: s }, '2026-12-28'); assert.equal(i.sum.n, 3000); assert.equal(i.gaps, 0); assert.equal(i.sum.buy + i.sum.sell, lines.reduce((a, l) => a + Math.round(l.split(',')[2] * 1000), 0)); const f = TL.readDay(s, '2026-12-28'); assert.deepEqual(F.at(f, 1), { id: 701, t: D + 20, side: -1, price: 480001, lots: 2 }); }
});
class Sock { static all = []; constructor(url) { this.url = url; Sock.all.push(this); setTimeout(() => this.onopen?.(), 1); } say(x) { this.onmessage?.({ data: JSON.stringify(x) }); } close() { this.gone = true; } }
const sleep = ms => new Promise(r => setTimeout(r, ms));
test('collector: one question without an answer is no lost connection, two are', async () => {
  let clock = D + 1e6, dumb = 0; const ask = async p => { if (p.startsWith('time')) return { serverTime: clock }; if (/aggTrades/.test(p)) { if (dumb > 0) { dumb--; throw new Error('No answer'); } return [{ a: 7, p: '50000.0', q: '0.002', T: clock, m: true }]; } throw new Error('not asked here'); };
  const c = new Collector({ ...mk, symbol: 'STILLUSDT' }, { Socket: Sock, ask, now: () => clock, settle: 5, patience: 50 }); c.running = true; c.connect('trades'); await sleep(20); const s = c.socks.trades; assert.equal(c.state.trades, 'live');
  dumb = 1; clock += 21000; c.watch(); await sleep(20); assert.equal(c.reconnects, 0, 'one is forgiven'); c.watch(); await sleep(20); assert.equal(c.socks.trades, s); assert.equal(c.reconnects, 0, 'and forgotten after an answer');
  dumb = 1; clock += 61000; c.watch(); await sleep(20); assert.equal(c.reconnects, 0); dumb = 1; c.watch(); await sleep(20); assert.equal(c.reconnects, 1, 'the second in a row counts'); c.stop(); Sock.all.length = 0;
});
test('collector: missed trades are loaded by ID, a cut connection recovers, the book follows', async () => {
  let clock = D + 1e6; const asked = [], raw = i => ({ a: i, p: '50000.0', q: '0.002', T: D + i * 10, m: i % 2 === 0 });
  const ask = async p => { asked.push(p); if (p.startsWith('time')) return { serverTime: clock }; if (p.startsWith('depth')) return { lastUpdateId: 100, bids: [['49999.9', '1.000']], asks: [['50000.1', '2.000']] }; const id = +/fromId=(\d+)/.exec(p)?.[1]; return Array.from({ length: 1000 }, (_, k) => raw(id + k)); };
  process.env.X = ''; const c = new Collector({ ...mk, symbol: 'LIVEUSDT' }, { Socket: Sock, ask, now: () => clock, settle: 20 }); c.running = true; const got = []; c.on('trade', t => got.push(t.id)); c.connect('trades'); c.connect('book'); await sleep(5); const [tr, bk] = Sock.all;
  assert.match(tr.url, /market\/ws\/liveusdt@aggTrade$/); assert.match(bk.url, /public\/ws\/liveusdt@depth@100ms$/); tr.say(raw(1000)); tr.say(raw(1001)); tr.say(raw(2500)); tr.say(raw(2501)); await sleep(10);
  assert.equal(got.length, 1502); assert.ok(got.every((x, i) => x === 1000 + i)); assert.equal(c.log.buf[0].side, -1);
  bk.say({ e: 'depthUpdate', U: 95, u: 101, pu: 94, T: clock, b: [['49999.9', '0']], a: [] }); await sleep(120); assert.equal(c.state.book, 'live'); assert.deepEqual([...c.sync.book.bids], []); bk.say({ e: 'depthUpdate', U: 102, u: 103, pu: 101, T: clock, b: [['49999.8', '3']], a: [] }); assert.deepEqual(c.sync.book.best(), [499998, 500001]);
  tr.onclose(); assert.equal(c.status().light, 'reconnecting'); await sleep(450); const t2 = Sock.all.at(-1); assert.notEqual(t2, tr); t2.say(raw(2510)); await sleep(10); assert.equal(got.at(-1), 2510); assert.ok(got.every((x, i) => x === 1000 + i)); assert.equal(c.state.trades, 'live');
  clock += 7000; c.watch(); assert.equal(c.state.book, 'live'); await sleep(60); assert.equal(c.state.book, 'reconnecting'); // silent, and the exchange has other prices by now
  // The clock of the exchange runs a little ahead: the gap still belongs after the last change, or a replay shows the old book as if nothing had happened.
  let gap = 0; c.on('bookgap', t => { gap = t; }); c.bookT = clock + 130; c.hole(); assert.equal(gap, clock + 130); c.bookT = clock - 500; c.hole(); assert.equal(gap, clock);
  c.stop();
  const f = TL.readDay('LIVEUSDT', '2026-12-28'); assert.equal(f.n, got.length); assert.equal(F.gaps(f).length, 0);
});
