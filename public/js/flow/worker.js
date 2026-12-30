// Everything heavy happens here, away from the page: the event stream and the calculations.
import { Feed } from './feed.js';
import { Desk } from './calc/desk.js';

const desk = new Desk(), foot = new Map(), say = (k, d = {}, t) => postMessage({ k, ...d }, t || []); let dirty = false, gen = 0, all = true;
const buffers = p => { const out = []; const go = v => { if (ArrayBuffer.isView(v)) out.push(v.buffer); else if (v && typeof v === 'object') for (const x of Object.values(v)) go(x); }; go(p); return out; };
const sink = {
  reset(i) { desk.reset(i); gen++; all = true; say('reset', { info: i, gen }); }, market: m => { desk.market = m; say('market', { market: m }); }, trades(f, a, b) { desk.trades(f, a, b); dirty = true; }, book(e) { desk.onBook(e); dirty = true; }, time(t) { desk.time(t); dirty = true; }, status: s => say('status', s), play: on => say('play', { on }),
};
const feed = new Feed(sink);
function send() {
  dirty = false; const T = desk.tape; for (const [id, c] of desk.charts) { const p = c.packet(desk.t, all); p.id = id; p.gen = gen; const g = foot.get(id); if (g && p.n) p.cells = c.cells(p.first ? p.n - 1 : p.from, p.n, g); say('bars', p, buffers(p)); } all = false;
  say('now', { t: desk.t, n: T.n, price: T.n ? T.price(T.n - 1) : null, gaps: desk.gaps.slice(-50) });
}
setInterval(() => { if (dirty) send(); }, 30);
const DO = {
  live: d => feed.live(d.symbol, d.back), replay: d => feed.replay(d.symbol, d.day, d.t, d.back), close: () => feed.close(), play: d => feed.play(d.on), speed: d => { feed.speed = d.x; }, jump: d => feed.jump(d.t),
  chart: d => { desk.chart(d.id, d.cfg); dirty = true; }, unchart: d => { desk.charts.delete(d.id); foot.delete(d.id); }, foot: d => { if (d.g) foot.set(d.id, d.g); else foot.delete(d.id); }, cells: d => { const c = desk.charts.get(d.id); return c ? { gen, ...c.cells(d.a, d.b, d.g) } : null; },
  // One finished candle forward, or back to the start of the running one.
  step(d) {
    feed.play(false); if (feed.mode !== 'replay' || !feed.files) return; const c = desk.charts.get(d.id); if (!c) return feed.jump(desk.t + d.dir * 60000); c.update(); const B = c.bars;
    if (d.dir < 0 && B.kind === 'time') return feed.jump((Math.ceil(desk.t / B.size) - 1) * B.size);
    if (d.dir < 0) { let b = B.n - 1; if (b >= 0 && desk.t - B.slot(b) < 500) b--; return feed.jump(b >= 0 ? B.t0[b] - 1 : desk.t - 60000); }
    if (B.kind === 'time') return feed.advance((Math.floor(desk.t / B.size) + 1) * B.size); const n = B.n, end = desk.t + 4 * 36e5; while (B.n === n && desk.t < end && !feed.turning) { feed.advance(desk.t + 500); c.update(); }
  },
  sums() { const f = { n: desk.tape.n, buy: 0, sell: 0, t: desk.t }; for (const [q, a, b] of desk.tape.segs(0)) for (let k = a * 4; k < b * 4; k += 4) if (q.rows[k + 1] >= 0x80000000) f.sell += q.rows[k + 3]; else f.buy += q.rows[k + 3]; return f; },
};
onmessage = async ({ data }) => { try { const v = await DO[data.k](data); if (data.id0) postMessage({ re: data.id0, v }, v ? buffers(v) : []); if (dirty && data.k !== 'chart') send(); else if (data.k === 'chart') send(); } catch (e) { if (data.id0) postMessage({ re: data.id0, error: e.message }); else { say('status', { light: 'bad', note: e.message }); console.error(e); } } };
