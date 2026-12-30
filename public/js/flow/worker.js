// Everything heavy happens here, away from the page: the event stream and the calculations.
import { Feed } from './feed.js';
import { Desk } from './calc/desk.js';
import { readDigest } from './calc/digest.js';

const desk = new Desk(), foot = new Map(), say = (k, d = {}, t) => postMessage({ k, ...d }, t || []); let dirty = false, gen = 0, all = true, profs = [], profSet = { group: 0, share: 0.7 }, profAt = 0, profAsk = true, daysQ = null, daysAt = 0, digests = null;
const buffers = p => { const out = []; const go = v => { if (ArrayBuffer.isView(v)) out.push(v.buffer); else if (v && typeof v === 'object') for (const x of Object.values(v)) go(x); }; go(p); return out; };
const sink = {
  reset(i) { desk.reset(i); gen++; all = true; profAsk = true; daysAt = 0; loadDigests(i); say('reset', { info: i, gen }); }, market: m => { desk.market = m; say('market', { market: m }); }, trades(f, a, b, past) { desk.trades(f, a, b, past); dirty = true; }, book(e) { desk.onBook(e); dirty = true; }, time(t) { desk.time(t); dirty = true; }, status: s => say('status', s), play: on => say('play', { on }),
};
const feed = new Feed(sink);
// The short form of all stored days, for profiles of many days. Only days before the first loaded one are needed.
async function loadDigests(i) {
  if (!i.symbol) return; const P = desk.profiles; if (digests !== i.symbol) { P.dig.clear(); digests = i.symbol; } const mine = gen; let list; try { list = await (await fetch('/api/flow/days/' + i.symbol)).json(); } catch { return; }
  const first = desk.info.days?.[0] || '9', want = list.filter(d => d.trades?.sum && d.day < first).slice(0, 60); for (const d of want) { const t = Date.parse(d.day + 'T00:00:00Z'); if (P.dig.has(t)) continue; if (mine !== gen && digests !== i.symbol) return; try { const r = await fetch(`/api/flow/digest/${i.symbol}/${d.day}`); if (!r.ok) continue; const x = readDigest(await r.arrayBuffer()); if (digests !== i.symbol) return; P.dig.set(t, x); } catch { /* this day stays out */ } daysAt = 0; profAsk = true; dirty = true; } P.reset(); daysAt = 0; profAsk = true; dirty = true; say('digests', { days: P.dig.size });
}
const copy = v => v && JSON.parse(JSON.stringify(v, (k, x) => ArrayBuffer.isView(x) ? undefined : x)), prof = f => f && { ...copy(f), rows: { p: f.rows.p.slice(), v: f.rows.v.slice(), d: f.rows.d.slice(), g: f.rows.g } };
function extras() {
  const now = performance.now(); if (profs.length && (profAsk || now - profAt > 220)) { profAsk = false; profAt = now; const v = profs.map(q => { try { return prof(desk.profiles.one(q, profSet)); } catch (e) { console.error(e); return null; } }); say('profs', { list: profs.map((q, i) => ({ id: q.id, f: v[i] })) }); }
  if (daysQ && (!daysAt || now - daysAt > 1000)) { daysAt = now; say('days', { list: desk.profiles.days(daysQ, profSet).map(prof) }); }
  const e = desk.watch.take(); if (e.length) say('events', { list: e }); if (desk.watch.changed) { desk.watch.changed = false; say('zones', { list: desk.watch.states() }); }
}
function send() {
  dirty = false; const T = desk.tape; for (const [id, c] of desk.charts) { const p = c.packet(desk.t, all); p.id = id; p.gen = gen; const g = foot.get(id); if (g && p.n) p.cells = c.cells(p.first ? p.n - 1 : p.from, p.n, g); say('bars', p, buffers(p)); } all = false;
  say('now', { t: desk.t, n: T.n, price: T.n ? T.price(T.n - 1) : null, gaps: desk.gaps.slice(-50) }); extras();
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
  profs: d => { profs = d.list; if (d.set) { if (JSON.stringify(d.set) !== JSON.stringify(profSet)) { desk.profiles.reset(); daysAt = 0; } profSet = d.set; } profAsk = true; dirty = true; }, days: d => { daysQ = d.q; daysAt = 0; dirty = true; },
  // Zones are judged from their own time on: read the loaded trades again for new ones.
  rezone: d => { const w = desk.watch, z = d.zones; w.set(z, d.alerts); const fresh = [...z, ...d.alerts].filter(x => !w.get(x.id)); if (fresh.length && desk.tape.n) { const from = desk.tape.find(Math.min(...fresh.map(x => x.t))), last = w.last, min = w.min, keep = [w.zones, w.alerts]; w.zones = z.filter(x => fresh.includes(x)); w.alerts = d.alerts.filter(x => fresh.includes(x)); w.last = null; w.min = -1; for (const [f, a, b] of desk.tape.segs(from)) w.trades(f, a, b, true); [w.zones, w.alerts] = keep; w.last = last; w.min = min; } w.changed = true; dirty = true; },
  sums() { const f = { n: desk.tape.n, buy: 0, sell: 0, t: desk.t }; for (const [q, a, b] of desk.tape.segs(0)) for (let k = a * 4; k < b * 4; k += 4) if (q.rows[k + 1] >= 0x80000000) f.sell += q.rows[k + 3]; else f.buy += q.rows[k + 3]; return f; },
};
onmessage = async ({ data }) => { try { const v = await DO[data.k](data); if (data.id0) postMessage({ re: data.id0, v }, v ? buffers(v) : []); if (dirty && data.k !== 'chart') send(); else if (data.k === 'chart') send(); } catch (e) { if (data.id0) postMessage({ re: data.id0, error: e.message }); else { say('status', { light: 'bad', note: e.message }); console.error(e); } } };
