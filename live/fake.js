// Pretend prices for the tests, in exactly the messages reader.py sends. Broker clock is New York + 7 h.
import { NY, CALS, tradingHours } from '../public/js/time.js';
const START = { EURUSD: 1.06, GBPUSD: 1.27, XAUUSD: 3550, NAS100: 27800, SPX500: 7400, BTCUSD: 48600, US30: 47000, XAGUSD: 60 };
const NONE = ['WTI', 'BRENT', 'NATGAS']; // like MetaQuotes-Demo
const broker = t => NY.local(t) + 7 * 3600;
export function fakeReader(markets, say) {
  const st = {}; let timer, n = 0, acc = { login: true, server: 'Test-Demo', company: 'Test', currency: 'USD', balance: 100000, equity: 100000, profit: 0, connected: true, ping: 12, positions: [], orders: [] };
  const seed = s => () => (s = (s * 16807) % 2147483647) / 2147483647, round = (v, d) => +v.toFixed(d);
  for (const m of markets) if (!NONE.includes(m.id)) { const p = START[m.id] || (m.id.endsWith('JPY') ? 150 : m.digits === 5 ? 1.2 : 9000); st[m.id] = { p, digits: m.digits, step: p * 0.00004, lot: m.lot, cal: CALS[m.cal], rnd: seed(m.id.length * 7919 + m.id.charCodeAt(0) * 31 + m.id.charCodeAt(3)), bars: null, secs: [] }; }
  // Minutes are made backwards from the price of now, only for markets somebody looks at.
  function minutes(s) {
    if (s.bars) return s.bars; const now = Math.floor(Date.now() / 60000) * 60, out = []; let p = s.p;
    for (let t = now; t > now - 30 * 86400; t -= 60) { if (!tradingHours(t, s.cal) && t < now) continue; const c = p, o = p + (s.rnd() - 0.5) * s.step * 4, h = Math.max(o, c) + s.rnd() * s.step * 2, l = Math.min(o, c) - s.rnd() * s.step * 2; out.push([t, round(o, s.digits), round(h, s.digits), round(l, s.digits), round(c, s.digits), 20]); p = o; } return s.bars = out.reverse();
  }
  function past(s, tf, count) {
    const B = minutes(s); if (tf === 'M1') return B.slice(-count); const sec = tf === 'H1' ? 3600 : 86400, out = [];
    for (const b of B) { const k = Math.floor(broker(b[0]) / sec) * sec, q = out.at(-1); if (q && q.k === k) { q.r[2] = Math.max(q.r[2], b[2]); q.r[3] = Math.min(q.r[3], b[3]); q.r[4] = b[4]; q.r[5] += b[5]; } else out.push({ k, r: [tf === 'H1' ? Math.floor(b[0] / 3600) * 3600 : k, ...b.slice(1)] }); } return out.map(q => q.r).slice(-count);
  }
  const pack = (rows, day, digits) => { const a = rows.length, buf = Buffer.alloc(a * 24), k = 10 ** digits; rows.forEach((r, i) => { buf.writeUInt32LE(day ? r[0] : broker(r[0]), i * 4); for (let c = 1; c < 5; c++) buf.writeInt32LE(Math.round(r[c] * k), (c * a + i) * 4); buf.writeFloatLE(r[5], (5 * a + i) * 4); }); return buf.toString('base64'); };
  const into = (list, T, b) => { const q = list.at(-1); if (q && q[0] === T) { q[2] = Math.max(q[2], b); q[3] = Math.min(q[3], b); q[4] = b; q[5]++; } else list.push([T, b, b, b, b, 1]); };
  const tick = (id, p) => { const s = st[id], now = Date.now(); s.p = p; const b = round(p, s.digits); if (s.bars) into(s.bars, Math.floor(now / 60000) * 60, b); into(s.secs, Math.floor(now / 1000), b); say({ k: 'tick', s: id, x: [[broker(now / 1000) * 1000, b, round(b + s.step, s.digits), b]] }); };
  const start = () => { say({ k: 'phase', phase: 'starting' }); const symbols = {}; for (const [id, s] of Object.entries(st)) symbols[id] = { name: id, digits: s.digits, unit: s.lot, step: 0.01, min: 0.01, text: id }; say({ k: 'hello', symbols, account: acc }); clearInterval(timer); timer = setInterval(() => { n++; for (const id in st) if ((n + id.length) % 2 && !st[id].hold) tick(id, st[id].p + (st[id].rnd() - 0.5) * st[id].step); if (n % 25 === 0) for (const id in st) if (st[id].bars && !st[id].mute) say({ k: 'bars', s: id, x: st[id].bars.slice(-240).map(b => [broker(b[0]), ...b.slice(1)]) }); }, 100); };
  return {
    start, stop: () => clearInterval(timer),
    history: jobs => { for (const j of jobs) for (const [tf, count] of j.get) { const s = st[j.id]; if (tf === 'DAY') { const d = past(s, 'D1', 2); say({ k: 'day', s: j.id, x: d.map(r => [r[0], r[2], r[3], r[4]]) }); continue; } let r = tf === 'S1' ? null : past(s, tf, count); if (tf === 'S1') { const t = Math.floor(Date.now() / 1000); let p = s.secs[0]?.[1] ?? s.p; const old = []; for (let k = (s.secs[0]?.[0] ?? t) - 1; k > t - 3600; k--) { const c = p, o = round(p + (s.rnd() - 0.5) * s.step, s.digits); old.push([k, o, Math.max(o, c), Math.min(o, c), c, 1]); p = o; } r = [...old.reverse(), ...s.secs]; } say({ k: 'hist', s: j.id, tf, n: r.length, want: count, d: pack(r, tf === 'D1', s.digits) }); } },
    // Orders from the browser tests: move a price, drop the connection, open a position, lose minutes and get them back.
    act(q) {
      const s = st[q.s]; if (q.do === 'price') { s.hold = true; tick(q.s, +q.p); } else if (q.do === 'drop') { clearInterval(timer); say({ k: 'phase', phase: 'nomt5' }); } else if (q.do === 'back') start(); else if (q.do === 'free') s.hold = false;
      else if (q.do === 'late') { const b = s.bars.at(-30); b[2] = round(b[2] + s.step * 50, s.digits); }
      else if (q.do === 'position') { acc = { ...acc, profit: 125, equity: 100125, positions: [{ id: 7, name: q.s, side: 'buy', lots: 0.5, entry: +q.p, sl: +q.sl, tp: +q.tp, pnl: 125, t: broker(Date.now() / 1000) }] }; say({ k: 'account', account: acc }); }
    },
  };
}
