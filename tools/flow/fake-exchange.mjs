// A pretend exchange for tests: invented prices, the same addresses and messages as the real one. Never used by the app itself.
import http from 'node:http'; import crypto from 'node:crypto'; import zlib from 'node:zlib';
const DAY = 864e5, day0 = Date.parse('2026-01-05T00:00:00Z');
// Repeatable random walk. id 0 is at day0, one trade every `every` ms.
export function fakeExchange({ every = 200, seed = 7, port = 0, days = 5 } = {}) {
  const cache = []; let r = seed, p = 500000; const rnd = () => (r = r * 48271 % 2147483647) / 2147483647, boot = Date.now(), live = 1e6, socks = new Set(); let book = 0, cut = 0;
  const upTo = id => { while (cache.length <= id) { const i = cache.length, wave = Math.sin(i / 9000) * 0.12 + Math.sin(i / 1700) * 0.1, m = rnd() < 0.5 - wave * 0.6; if (rnd() < 0.55) p += m ? -Math.ceil(rnd() * 4) : Math.ceil(rnd() * 4); const big = rnd() < 0.002; cache.push([p, Math.ceil((big ? 20000 : 300) * rnd() * rnd()) + 1, m]); } return cache[id]; };
  const T = id => day0 + id * every, liveT = id => boot + (id - live) * every, row = id => { const [q, s, m] = upTo(id % 1728000); return { a: id, p: (q / 10).toFixed(1), q: (s / 1000).toFixed(3), f: id, l: id, T: id >= live - 300000 ? liveT(id) : T(id), m }; }, nowId = () => live + Math.floor((Date.now() - boot) / every);
  const levels = () => { const [q] = upTo(nowId() % 1728000), side = d => Array.from({ length: 200 }, (_, i) => [((q + d * (i + 1)) / 10).toFixed(1), ((1 + (i * 7919 + q) % 40 + (i % 37 === 5 ? 300 : 0)) / 10).toFixed(3)]); return { bids: side(-1), asks: side(1) }; };
  const csv = d => { const a = (d - day0) / every, n = DAY / every, out = ['agg_trade_id,price,quantity,first_trade_id,last_trade_id,transact_time,is_buyer_maker']; for (let i = a; i < a + n; i++) { const x = row(i); out.push(`${i},${x.p},${x.q},${i},${i},${T(i)},${x.m}`); } return out.join('\n') + '\n'; };
  const zips = new Map(), zip = name => { if (!zips.has(name)) { const text = Buffer.from(csv(Date.parse(name.slice(-14, -4) + 'T00:00:00Z'))), n = Buffer.from(name.replace('zip', 'csv')), z = zlib.deflateRawSync(text, { level: 1 }), h = Buffer.alloc(30); h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(8, 8); h.writeUInt32LE(z.length, 18); h.writeUInt16LE(n.length, 26); zips.set(name, Buffer.concat([h, n, z])); } return zips.get(name); };
  const srv = http.createServer((q, s) => {
    const u = new URL(q.url, 'http://x'), g = k => u.searchParams.get(k), js = o => { s.writeHead(200, { 'content-type': 'application/json' }); s.end(JSON.stringify(o)); };
    if (u.pathname.endsWith('/time')) return js({ serverTime: Date.now() });
    if (u.pathname.endsWith('/exchangeInfo')) return js({ symbols: ['BTCUSDT', 'ETHUSDT', 'SOLUSDT'].map(x => ({ symbol: x, baseAsset: x.slice(0, 3), quoteAsset: 'USDT', contractType: 'PERPETUAL', status: 'TRADING', filters: [{ filterType: 'PRICE_FILTER', tickSize: '0.10' }, { filterType: 'LOT_SIZE', stepSize: '0.001' }] })) });
    if (u.pathname.endsWith('/depth')) { const l = levels(); return js({ lastUpdateId: book, ...l }); }
    if (u.pathname.endsWith('/aggTrades')) { let id = g('fromId') != null ? +g('fromId') : live + Math.max(-300000, Math.ceil((+g('startTime') - boot) / every)); const n = Math.min(+g('limit') || 500, 1000), out = []; for (; out.length < n && id <= nowId(); id++) out.push(row(id)); return js(out); }
    const f = /files\/\w+\/(\w+-aggTrades-(\d{4}-\d\d-\d\d)\.zip)(\.CHECKSUM)?$/.exec(u.pathname); if (f) { const d = Date.parse(f[2] + 'T00:00:00Z'); if (d < day0 || d >= day0 + days * DAY) { s.writeHead(404); return s.end(); } const z = zip(f[1]); if (f[3]) return s.end(crypto.createHash('sha256').update(z).digest('hex') + '  ' + f[1]); s.writeHead(200, { 'content-length': z.length }); return s.end(z); }
    s.writeHead(404); s.end('{}');
  });
  srv.on('upgrade', (q, sock) => {
    sock.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' + crypto.createHash('sha1').update(q.headers['sec-websocket-key'] + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64') + '\r\n\r\n'); socks.add(sock); sock.on('error', () => {}); sock.on('close', () => { socks.delete(sock); clearInterval(t); });
    const say = o => { const b = Buffer.from(JSON.stringify(o)), h = b.length < 126 ? Buffer.from([129, b.length]) : b.length < 65536 ? Buffer.from([129, 126, b.length >> 8, b.length & 255]) : (() => { const x = Buffer.alloc(10); x[0] = 129; x[1] = 127; x.writeBigUInt64BE(BigInt(b.length), 2); return x; })(); if (!sock.destroyed) sock.write(Buffer.concat([h, b])); };
    let id = nowId(), pu = book; const isTrade = q.url.includes('aggTrade'); let old = levels();
    const t = setInterval(() => { if (Date.now() < cut) return; if (isTrade) { while (id < nowId()) say({ e: 'aggTrade', s: 'BTCUSDT', ...row(++id) }); return; } const l = levels(), diff = k => { const m = new Map(l[k]), o = old[k].filter(x => !m.has(x[0])).map(x => [x[0], '0']); return [...o, ...l[k]]; }; const U = book + 1; book += 3; say({ e: 'depthUpdate', T: Date.now(), U, u: book, pu, b: diff('bids'), a: diff('asks') }); pu = book; old = l; }, 100);
  });
  return new Promise(ok => srv.listen(port, '127.0.0.1', () => ok({ url: `http://127.0.0.1:${srv.address().port}`, day0, cut: ms => { cut = Date.now() + ms; for (const s of socks) s.destroy(); }, close: () => { for (const s of socks) s.destroy(); srv.close(); } })));
}
