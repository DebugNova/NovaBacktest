// Everything heavy happens here, away from the page: the event stream and the calculations.
import { Feed } from './feed.js';
import { Desk } from './calc/desk.js';
import { readDigest, QS } from './calc/digest.js';
import { Broker } from './calc/broker.js';
import { Heat, ladder } from './calc/heat.js';
import { autoGroup } from './calc/profiles.js';
import { pressure } from './calc/bookwatch.js';
import { TMASK, SELL } from './calc/format.js';
import { Assistant } from './calc/assist.js';
import { ChartTools, bigFilter, openings, volatility, ivbStats, DEF } from './calc/tools.js';

const desk = new Desk(), foot = new Map(), say = (k, d = {}, t) => postMessage({ k, ...d }, t || []); let dirty = false, gen = 0, all = true, profs = [], profSet = { group: 0, share: 0.7 }, profAt = 0, profAsk = true, daysQ = null, daysAt = 0, digests = null, toolSet = structuredClone(DEF), tools = new Map(), bigGen = -1, slowAt = 0, ivbKey = '', broker = null, freshRun = false, accAt = 0, heat = null, heatSet = null, heatRun = 0, heatWait = null, dom = null, domAt = 0, tape = null, tapeI = 0;
let assist = null, assistCfg = null, assistFrom = 0, assistAt = 0, assistT = 0, assistOk = false;
const buffers = p => { const out = []; const go = v => { if (ArrayBuffer.isView(v)) out.push(v.buffer); else if (v && typeof v === 'object') for (const x of Object.values(v)) go(x); }; go(p); return out; };
const sink = {
  reset(i) { desk.reset(i); assist = null; say('setups', { first: true, events: [], v: null }); assistOk = digests === i.symbol && i.mode === 'live'; if (broker && i.mode === 'replay') { if (freshRun) broker.fresh(i.t); else { const n = broker.rewind(i.t); if (n) say('undone', { n, t: i.t }); } freshRun = false; } tapeI = -1; if (i.mode === 'replay' || i.symbol !== heatOf) { heat = null; if (heatSet) heatSoon = true; } gen++; all = true; profAsk = true; daysAt = 0; loadDigests(i); say('reset', { info: i, gen }); },  market: m => { desk.market = m; say('market', { market: m }); }, trades(f, a, b, past) { desk.trades(f, a, b, past); assist?.trades(f, a, b); if (broker) { broker.book = desk.hasBook && !past ? desk.book : null; broker.run(f, a, b); } if (!past && heat) for (let i = a, k = a * 4; i < b; i++, k += 4) heat.trade(f.day + (f.rows[k + 1] & TMASK), f.rows[k + 2], f.rows[k + 3], f.rows[k + 1] >= SELL ? -1 : 1); dirty = true; }, book(e) { desk.onBook(e); assist?.book(e); if (heatWait) heatWait.push(e); else heat?.event(e); dirty = true; }, time(t) { desk.time(t); if (assistOk && !assist) makeAssist(); if (heatSoon) { heatSoon = false; startHeat(); } if (broker && t > broker.t) broker.t = t; dirty = true; }, status: s => say('status', s), play: on => say('play', { on }),
};
const feed = new Feed(sink);
// The short form of all stored days, for profiles of many days. Only days before the first loaded one are needed.
async function loadDigests(i) {
  if (!i.symbol) return; const mine = gen, ready = () => { if (mine === gen) { assistOk = true; if (desk.t) makeAssist(); } }; const P = desk.profiles; if (digests !== i.symbol) { P.dig.clear(); digests = i.symbol; } let list; try { list = await (await fetch('/api/flow/days/' + i.symbol)).json(); } catch { return ready(); }
  const last = desk.info.days?.at(-1) || '9', want = list.filter(d => d.trades?.sum && d.day < last).slice(0, 90); for (const d of want) { const t = Date.parse(d.day + 'T00:00:00Z'); if (P.dig.has(t)) continue; if (mine !== gen && digests !== i.symbol) return; try { const r = await fetch(`/api/flow/digest/${i.symbol}/${d.day}`); if (!r.ok) continue; const x = readDigest(await r.arrayBuffer()); if (digests !== i.symbol) return; P.dig.set(t, x); } catch { /* this day stays out */ } daysAt = 0; profAsk = true; dirty = true; } P.reset(); for (const c of desk.charts.values()) c.older(); daysAt = 0; slowAt = 0; bigGen = -1; profAsk = true; dirty = true; say('digests', { days: P.dig.size }); ready();
}
// The setup assistant gets its own copy of the stream. It starts at the beginning of the New York day and works in small pieces, so the page stays smooth.
function makeAssist() {
  if (!assistCfg || !desk.tape.n || !desk.market) { assist = null; return; } assist = new Assistant({ market: { ...desk.market, symbol: desk.info.symbol }, set: assistCfg.set, digs: desk.profiles.dig, bias: assistCfg.bias, zones: assistCfg.zones, live: desk.info.mode === 'live' }); for (const [f, a, b] of desk.tape.segs(0)) assist.trades(f, a, b);
  if (desk.hasBook) assist.book({ t: desk.bookT || desk.t, full: true, bids: [...desk.book.bids], asks: [...desk.book.asks] }); assistFrom = desk.t; assistAt = 0; say('setups', { first: true, events: [], v: null }); dirty = true;
}
function sendAssist() {
  if (!assist) return; const more = assist.time(desk.t, 14); if (more) dirty = true; const now = performance.now(); if (!assist.events.length && now - assistAt < (more ? 400 : 250)) { if (assist.t !== assistT) dirty = true; return; } const E = assist.take(); assistAt = now; assistT = assist.t; const live = desk.info.mode === 'live'; for (const e of E) e.past = live ? desk.t - e.t > 20000 : e.t <= assistFrom; say('setups', { events: E, v: { ...assist.view(), busy: more ? Math.round(assist.behind / 60000) : 0 } });
}
const copy = v => v && JSON.parse(JSON.stringify(v, (k, x) => ArrayBuffer.isView(x) ? undefined : x)), prof = f => f && { ...copy(f), rows: { p: f.rows.p.slice(), v: f.rows.v.slice(), d: f.rows.d.slice(), g: f.rows.g } };
function extras() {
  const now = performance.now(); if (profs.length && (profAsk || now - profAt > 220)) { profAsk = false; profAt = now; const v = profs.map(q => { try { return prof(desk.profiles.one(q, profSet)); } catch (e) { console.error(e); return null; } }); say('profs', { list: profs.map((q, i) => ({ id: q.id, f: v[i] })) }); }
  if (daysQ && (!daysAt || now - daysAt > 1000)) { daysAt = now; say('days', { list: desk.profiles.days(daysQ, profSet).map(prof) }); }
  const e = desk.watch.take(); if (e.length) say('events', { list: e }); if (desk.watch.changed) { desk.watch.changed = false; say('zones', { list: desk.watch.states() }); }
}
// The paper account: events and changes go to the page, which stores them.
function sendAccount(force) {
  if (!broker) return; broker.book = desk.hasBook ? desk.book : null; const e = broker.events; broker.events = []; const v = broker.view(), now = performance.now(); if (e.length || broker.changed || force) { broker.changed = false; say('account', { v, state: structuredClone(broker.toJSON()), events: structuredClone(e) }); accAt = now; } else if (now - accAt > 90) { accAt = now; say('account', { v: structuredClone(v) }); }
}
// The heatmap: first what was recorded before now, then every new change. Off when nobody looks at it.
let heatOf = null, heatSoon = false;
function sendHeat(first) { if (!heat) return; const [cols, marks] = heat.take(); if (!cols.length && !marks.length && !first) return; say('heat', { first: !!first, cols, marks, g: heat.g }, cols.filter(c => c.rows).map(c => c.rows.buffer)); }
async function startHeat() {
  const run = ++heatRun, s = heatSet; heat = null; heatWait = null; if (!s || !desk.tape.n || !desk.t) { heatSoon = !!s; return; } heatOf = desk.info.symbol; const auto = autoGroup(desk.tape.price(desk.tape.n - 1)), g = Math.max(1, Math.round(auto / 5)), h = new Heat({ group: g, watch: { ...s.watch, group: auto, big: bigFilter(desk, 0.999).size || 0 } }), now = desk.t; heatWait = []; const T = desk.tape;
  try {
    say('heat', { first: true, cols: [], marks: [], g }); const from = now - s.back * 60000; for (let a = from; a < now; a += 300000) { const z = Math.min(now, a + 300000), ev = await feed.past(h.on ? a + 1 : a, z); if (run !== heatRun) return; let i = T.find(a); const end = T.find(z + 1); for (const e of ev) { if (e.t < h.t && !e.gap || e.t > z) continue; /* older recordings: a gap can be stamped just before the last change, h.event() knows what to do */ for (; i < end; i++) { const x = T.at(i); if (x.t > e.t) break; h.trade(x.t, x.price, x.size, x.side); } h.event(e); } heat = h; sendHeat(); heat = null; }
  } catch (e) { console.error(e); } if (run !== heatRun) return; const w = heatWait; heatWait = null; for (const e of w) if (e.full || e.gap || e.t > h.t) h.event(e); if (!h.on && desk.hasBook) h.event({ t: Math.max(h.t, desk.bookT || now), full: true, bids: [...desk.book.bids], asks: [...desk.book.asks] }); heat = h; dirty = true; say('heatready', { on: h.on });
}
function sendBook() {
  const now = performance.now(); if (dom && now - domAt > 90) { domAt = now; const l = desk.hasBook ? ladder(desk.book, dom.g, dom.n) : null; if (l) { const T = desk.tape, N = l.bid.length; l.tb = new Float64Array(N); l.ts = new Float64Array(N); for (const [f, i, j] of T.segs(T.find(desk.t - dom.secs * 1000))) for (let k = i * 4; k < j * 4; k += 4) { const r = Math.floor(f.rows[k + 2] / l.g) - l.lo; if (r >= 0 && r < N) (f.rows[k + 1] >= SELL ? l.ts : l.tb)[r] += f.rows[k + 3]; } l.press = pressure(desk.book, dom.press * dom.g); l.t = desk.bookT; } say('dom', { l }); }
  if (tape && desk.tape.n) { const T = desk.tape, out = []; let i = tapeI; const first = i < 0; if (first) { i = T.n; let n = 0; for (let k = T.n - 1; k >= 0 && n < 200 && k > T.n - 400000; k--) { const x = T.at(k); if (x.size >= tape.min) { n++; i = k; } } } for (; i < T.n && out.length < 1200; i++) { const x = T.at(i); if (x.size >= tape.min) out.push(x.t, x.price, x.size, x.side); } tapeI = i; if (out.length || first) say('tape', { first, a: out }); }
}
// Tools on finished candles, big trades and the opening range.
function sendTools() {
  // Only the main chart shows them. The seconds below the heatmap are far too many candles for it.
  for (const [id, c] of desk.charts) { if (id !== 'main') continue; let t = tools.get(id); if (!t || t.bars !== c.bars || t.cvd !== c.cvd || t.gen !== gen || t.set !== toolSet) { t = new ChartTools(desk, c, toolSet); t.gen = gen; tools.set(id, t); } const v = t.update(); if (v) say('tools', { id, ...v }, [v.poc.buffer, v.val.buffer, v.vah.buffer]); }
  // Big trades: everything above the 95% line is kept on the page, so the filter can be moved without waiting.
  // The list is emptied after each packet. After a change of the stream or of the filter everything is read from the tape again.
  const now = performance.now(), slow = now - slowAt > 900, anew = bigGen !== gen || desk.bigOld; if (slow) slowAt = now; if (anew || desk.big.list.length || slow) { const f = bigFilter(desk, toolSet.pct), k = f.from === null ? 0 : bigFilter(desk, 0.95).size, out = []; if (f.from !== null) { bigGen = gen; const L = anew ? desk.bigAll(k) : desk.big.list; for (const x of L) if (x.size >= k) out.push(x.t, x.price, x.size, x.side, x.n, x.first, x.last, x.t1); desk.big.list.length = 0; const a = Float64Array.from(out); say('big', { first: anew, a, auto: f.size, from: f.from, qs: QS.map(q => bigFilter(desk, q).size) }, [a.buffer]); } }
  const o = openings(desk, toolSet.ivb), key = JSON.stringify(o); if (key !== ivbKey) { ivbKey = key; say('ivb', { list: o }); } if (slow) say('vola', { v: volatility(desk) });
}
function send() {
  dirty = false; const T = desk.tape; for (const [id, c] of desk.charts) { const p = c.packet(desk.t, all); p.id = id; p.gen = gen; const g = foot.get(id); if (g && p.n) p.cells = c.cells(p.first ? p.n - 1 : p.from, p.n, g); say('bars', p, buffers(p)); } all = false; sendTools(); sendAccount(); sendHeat(); sendBook(); sendAssist();
  say('now', { sym: desk.info.symbol, t: desk.t, n: T.n, price: T.n ? T.price(T.n - 1) : null, gaps: desk.gaps.slice(-50) }); extras();
}
setInterval(() => { if (dirty) send(); }, 30);
const DO = {
  live: d => feed.live(d.symbol, d.back), replay: d => feed.replay(d.symbol, d.day, d.t, d.back), close: () => feed.close(), play: d => feed.play(d.on), speed: d => { feed.speed = d.x; }, jump: d => feed.jump(d.t), advance: d => { if (feed.mode === 'replay' && feed.files && !feed.turning && d.t > feed.t) feed.advance(d.t); },
  chart: d => { desk.chart(d.id, d.cfg); dirty = true; }, unchart: d => { desk.charts.delete(d.id); foot.delete(d.id); tools.delete(d.id); }, foot: d => { if (d.g) foot.set(d.id, d.g); else foot.delete(d.id); }, cells: d => { const c = desk.charts.get(d.id); return c ? { gen, ...c.cells(d.a, d.b, d.g) } : null; },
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
  account: d => { broker = new Broker(d.cfg, d.state); freshRun = !!d.fresh; dirty = true; }, acfg: d => { if (broker) { Object.assign(broker.cfg, d.cfg); if (d.balance != null) { broker.s.balance = d.balance; broker.snap(); } broker.changed = true; } dirty = true; },
  trade: d => { if (!broker) return { error: 'No market is open' }; if (!desk.tape.n) return { error: 'No price yet' }; broker.book = desk.hasBook ? desk.book : null; const r = broker[d.do](...(d.args || [])); sendAccount(true); return r; },
  heat: d => { heatSet = d.set; startHeat(); dirty = true; }, dom: d => { dom = d.set; domAt = 0; dirty = true; }, tape: d => { tape = d.set; tapeI = -1; dirty = true; },
  tools: d => { toolSet = { ...structuredClone(DEF), ...d.set }; slowAt = 0; bigGen = -1; dirty = true; }, ivbstats: d => ivbStats([...desk.profiles.dig.values()], desk.t, { ...d.set, market: desk.market }),
  setups: d => { const k = JSON.stringify(d.cfg.set); const same = assistCfg && assistCfg.key === k; assistCfg = { ...d.cfg, key: k }; if (assist && same) { assist.own = d.cfg.bias; assist.allZones = d.cfg.zones; assistAt = 0; } else if (assistOk) makeAssist(); dirty = true; },
  sums() { const f = { n: desk.tape.n, buy: 0, sell: 0, t: desk.t }; for (const [q, a, b] of desk.tape.segs(0)) for (let k = a * 4; k < b * 4; k += 4) if (q.rows[k + 1] >= 0x80000000) f.sell += q.rows[k + 3]; else f.buy += q.rows[k + 3]; return f; },
};
onmessage = async ({ data }) => { try { const v = await DO[data.k](data); if (data.id0) postMessage({ re: data.id0, v }, v ? buffers(v) : []); if (dirty && data.k !== 'chart') send(); else if (data.k === 'chart') send(); } catch (e) { if (data.id0) postMessage({ re: data.id0, error: e.message }); else { say('status', { light: 'bad', note: e.message }); console.error(e); } } };
