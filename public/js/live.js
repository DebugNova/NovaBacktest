// Live charts: the same workspace as the backtest, fed by MetaTrader 5 and Binance through the server.
// The desk owns the markets, the connection, alerts and the live panels. app.js asks it wherever Live differs from the replay.
import { h, put, icon, ibtn, toast, menu, modal, field, seg, toggle, usd, pn, api, closeMenu } from './ui.js';
import { anim, flip, slideMark, CALM } from './motion.js';
import { Engine } from './engine.js';
import { DrawingStore } from './drawings.js';
import { DEFS, makeIndicator } from './indicators.js';
import { LiveMarket, pack } from './livedata.js';
import { openPicker, logo } from './picker.js';
import { marketById } from './markets.js';
import { upper } from './data.js';
import { NY, fmtDate, fmtTime, isoDate, bucket, parseTf, hm, mod, p2 } from './time.js';

export const V = 2;
const LIST = ['EURUSD', 'GBPUSD', 'XAUUSD', 'NAS100', 'SPX500', 'BTCUSD'];
const isLive = () => location.hash.startsWith('#/live');
export function modeSwitch(app) {
  const on = isLive(), b = (t, me, tip, to) => h('button', { type: 'button', class: me ? 'on' : '', 'aria-pressed': String(me), title: tip, 'aria-label': t, onclick: () => { if (!me) location.hash = to(); } }, t === 'Live' ? h('i') : null, t);
  const back = () => { const id = app.settings.lastSession; return id && app.list.some(s => s.id === id) ? '#/chart/' + id : '#/sessions'; };
  const box = h('div', { class: 'mode', role: 'group', 'aria-label': 'Backtest or live' }, b('Backtest', !on, 'Replay old prices', back), b('Live', on, 'Live charts from MetaTrader 5', () => '#/live'));
  requestAnimationFrame(() => box.isConnected && slideMark(box, 'mode')); return box;
}
const pctText = d => d == null ? '' : `${d >= 0 ? '+' : ''}${d.toFixed(2)}%`;
const PHASE = {
  off: ['wait', 'Connecting'], starting: ['wait', 'Connecting to MetaTrader 5', 'If MetaTrader 5 is closed, it is being started now.'], setup: ['wait', 'Setting up, one time only', 'The connection to MetaTrader 5 is being installed. This needs the internet.'],
  clock: ['wait', 'Checking the broker clock', 'Only the first time with a new broker.'],
  nomt5: ['bad', 'MetaTrader 5 is not open', 'Open MetaTrader 5 and log in. Live connects by itself.'], nologin: ['bad', 'No account in MetaTrader 5', 'Log in to an account in MetaTrader 5. Live connects by itself.'],
  offline: ['bad', 'MetaTrader 5 has no connection', 'MetaTrader 5 cannot reach the broker. Check the internet and the account.'], nopython: ['bad', 'Python is missing', 'Install Python from python.org, then close and start start.bat again.'], server: ['bad', 'The app server is closed', 'Start start.bat again. The charts continue by themselves.'],
};
const plan = () => ({ mode: 'pct', pct: 0.5, usd: 250, own: false, size: 100000, side: 'buy', sl: {}, r: 2, fee: 0 });

export class Desk {
  constructor(app) { this.app = app; this.M = new Map(); this.meta = new Map(); this.stores = new Map(); this.S = { phase: 'off' }; this.src = {}; this.last = new Map(); this.used = []; this.lag = {}; this.queue = {}; this.busy = {}; this.prev = {}; this.timers = []; this.gone = false; }

  // ---- open and close
  async open(root) {
    const app = this.app; put(root, h('div', { class: 'boot' }, icon('candles', 40), h('p', {}, 'Opening live charts')));
    let r; try { r = await api('live'); if (!r.markets[0].group) throw new Error('old server'); } catch (e) { put(root, h('div', { class: 'boot' }, h('h1', {}, 'Live is not ready yet'), h('p', {}, 'The server window is still running the older version.'), h('p', { class: 'dim' }, 'Close the start.bat window, start it again, then reload this page.'), h('div', { class: 'row' }, h('a', { class: 'btn', href: '#/sessions' }, 'Back'), h('button', { class: 'btn primary', onclick: () => location.reload() }, 'Reload')))); return false; }
    this.ids = r.markets.map(m => m.symbol); for (const m of r.markets) this.meta.set(m.symbol, m); for (const id of this.ids) this.M.set(id, this.none(id));
    const W = this.ws = this.upgrade(r.saved); this.home = { market: app.market, meta: app.meta, engine: app.engine, drawings: app.drawings };
    this.home.drawings ??= null; const n = { 1: 1, '2v': 2, '2h': 2 }[W.layout] || (W.layout === '3' ? 3 : 4), first = W.charts[0].sym; this.start = [...new Set([...W.charts.slice(0, n).map(c => c.sym), ...W.alerts.map(a => a.sym)])]; this.connect();
    // Wait a moment for the first chart, so the workspace does not open empty. It opens anyway when nothing is there yet.
    await Promise.race([new Promise(ok => { this.first = id => { if (id === first) ok(); }; }), new Promise(ok => setTimeout(ok, 1500))]); this.first = null; if (this.gone) return false;
    app.live = this; app.ses = W; app.engine = new Engine({ balance: 1 }); app.tool = 'cursor'; app.preset = null; app.editing = null; app.cross = null; app.tab = 'pos'; app.grpSel = null;
    this.bind({ cfg: W.charts[0] }, true); app.build(root); this.every(1000, () => this.second()); this.every(200, () => this.paint()); return true;
  }
  every(ms, f) { this.timers.push(setInterval(f, ms)); }
  none(id) { const p = pack({}); return new LiveMarket({ ...this.meta.get(id), sections: p.sections, bytes: 0 }, p.buf); }
  upgrade(s) {
    const ind = () => ['killzones', 'opens', 'htf'].map(makeIndicator), d = { v: V, id: 'live', layout: '1', split: {}, right: '', charts: [['EURUSD', '5m'], ['GBPUSD', '5m'], ['NAS100', '5m'], ['SPX500', '5m']].map(([sym, tf]) => ({ sym, tf, indicators: ind() })), draw: {}, alerts: [], log: [], sound: true, ask: false, plan: plan(), value: {}, list: [...LIST] };
    const w = { ...d, ...s, v: V }; w.list = w.list.filter(x => this.ids.includes(x)); if (!w.list.length) w.list = [...LIST]; w.alerts = w.alerts.filter(a => this.ids.includes(a.sym)); w.plan = { ...d.plan, ...s?.plan }; w.charts.forEach((c, i) => { if (!this.ids.includes(c.sym)) c.sym = this.ids[i % this.ids.length]; c.indicators = c.indicators.filter(i => DEFS[i.type]); for (const i of c.indicators) i.p = { ...Object.fromEntries(DEFS[i.type].params.map(q => [q.k, q.def])), ...structuredClone(i.p) }; }); return w;
  }
  async save() { const W = this.ws; for (const [id, s] of this.stores) W.draw[id] = s.list; try { await api('live', 'PUT', W); } catch (e) { this.app.dirty = true; if (this.S.phase !== 'server') toast('Live charts not saved: ' + e.message, 'bad'); } }
  async close() {
    const app = this.app; this.gone = true; this.es?.close(); this.timers.forEach(clearInterval); await app.flush(); clearTimeout(app.saveT); app.saveT = null; for (const c of app.charts) c.destroy();
    Object.assign(app, { charts: [], ses: null, live: null, active: null, grpSel: null, tab: 'pos', botKey: '', ...this.home });
  }

  // ---- markets
  market(id) { return this.M.get(id) || this.M.get(this.ids[0]); }
  store(id) { let s = this.stores.get(id); if (!s) { s = new DrawingStore(this.ws.draw[id], () => { this.app.touch(); this.app.drawAll(); this.app.syncBar(); }); this.stores.set(id, s); } return s; }
  // A chart changed its timeframe, or a new one was added.
  charts() { for (const c of this.app.charts) this.need(c.cfg.sym); }
  // The chart that was clicked decides which market the tools and panels work on.
  bind(c, quiet) {
    const app = this.app, id = c.cfg.sym, m = this.market(id), other = this.sym !== id; if (other && app.drawings && this.sym) app.drawings.sel = null; this.sym = id; app.market = m; app.meta = m.meta; app.drawings = this.store(id);
    if (other && !quiet && app.el?.left?.children.length) { app.syncBar(); app.buildLeft(); app.buildSide(); this.title(); }
  }
  setSym(id) { const app = this.app, c = app.active; if (c.cfg.sym === id) return; if (!this.offers(id)) return toast(`${id} is not offered by the account in MetaTrader 5`, 'bad'); app.endText(); if (app.tool !== 'cursor') app.setTool('cursor'); this.need(id); c.setSym(id); this.bind(c); app.buildTop(); app.buildReplay(); app.touch(); }
  // Symbol search. Typing a letter on the chart opens it too.
  symMenu(q = '') {
    if (document.querySelector('.picker2')) return; const list = this.ids.map(marketById).filter(Boolean);
    openPicker({ q, list, current: this.app.active.cfg.sym, favs: () => this.ws.list, star: (id, on) => this.star(id, on), pick: id => this.setSym(id), side: id => { if (!this.offers(id)) return { off: 'Not on this account' }; const x = this.info(id); return x ? { price: this.fmt(id, x.p), change: pctText(x.ch) } : { note: 'Waiting for a price' }; } });
  }
  star(id, on) { const W = this.ws; W.list = on ? [...W.list, id] : W.list.filter(x => x !== id); this.app.touch(); this.app.buildReplay(); if (this.app.side === 'watch') this.app.buildSide(); }
  // Whether prices for a market can come in. Before the first answer nobody knows, so it is not held back.
  offers(id) { return !Object.keys(this.src).length || !!this.src[id]?.src || (this.S.phase !== 'live' && this.S.phase !== 'offline'); }
  // Newest price and change of the day, also for markets that are not loaded.
  info(id) { const m = this.market(id), x = this.last.get(id); if (m.ready) { const D = m.series('D'), i = D.n - 1; return { p: m.price(), ch: m.change(), lo: D.l[i] * m.tick, hi: D.h[i] * m.tick, a: m.quote?.a ?? x?.a, b: m.quote?.b ?? x?.b, t: m.quote?.t }; } return x?.p ? { ...x, ch: x.prev ? (x.p / x.prev - 1) * 100 : null } : null; }
  // Load what a chart needs: the market, and its seconds for charts below one minute.
  secs(id) { return (this.app.live ? this.app.charts : this.ws.charts.slice(0, 1).map(cfg => ({ cfg }))).some(c => c.cfg.sym === id && parseTf(c.cfg.tf)?.sec < 60); }
  need(id) { this.used = [id, ...this.used.filter(x => x !== id)]; const m = this.market(id); if (!m.ready || (this.secs(id) && !m.hasSeconds)) this.load(id); this.tidy(); }
  // Markets nobody looks at any more are dropped after a while. They are back in a moment.
  tidy() { const keep = new Set([...(this.app.live ? this.app.charts.map(c => c.cfg.sym) : []), ...this.ws.alerts.map(a => a.sym), ...this.used.slice(0, 10)]); for (const id of this.ids) if (!keep.has(id) && this.market(id).ready) this.M.set(id, this.none(id)); }
  fmt(id, p) { return p == null ? '' : p.toFixed(this.market(id).meta.digits); }

  // ---- connection
  connect() {
    const es = this.es = new EventSource('/api/live/stream'); es.onmessage = e => { try { this.message(JSON.parse(e.data)); } catch (x) { console.error(x); } };
    es.onerror = () => { this.lost = true; this.S = { ...this.S, phase: 'server', binance: false, account: null }; this.status(); };
    es.onopen = () => { if (this.lost) { this.lost = false; for (const id of this.ids) if (this.market(id).ready) this.load(id); } };
  }
  message(m) {
    if (m.k === 's') { const a = this.S.account; if (m.ahead !== this.S.ahead) for (const x of this.M.values()) x.skew = -(m.ahead || 0) / 1000; this.S = m; this.status(); if (this.app.live && JSON.stringify([a?.positions, a?.orders]) !== JSON.stringify([m.account?.positions, m.account?.orders])) this.app.drawAll(); return; }
    if (m.k === 'm') return this.sources(m.x); if (m.k === 'd') { for (const [id, [p, b, a, t, prev, hi, lo]] of Object.entries(m.x)) if (p) this.last.set(id, { p, b, a, t, prev, hi, lo }); this.dirtyBar = true; return; }
    if (m.k === 'h') { if (this.used.includes(m.s) || this.start.includes(m.s)) this.load(m.s); return; } if (this.queue[m.s]) this.queue[m.s].push(m); this.apply(m);
  }
  // Where every market comes from. After a change of account the old prices do not count any more.
  sources(x) {
    const was = this.src; this.src = x; for (const id of this.ids) { const n = x[id], o = was[id], meta = this.meta.get(id); if (!n) continue; Object.assign(meta, { src: n.src, name: n.name, digits: n.digits, contract: n.contract, step: n.step, min: n.min }); const m = this.market(id); if (!m.ready) { Object.assign(m.meta, meta); m.tick = 10 ** -n.digits; } if (o?.src && (o.src !== n.src || o.name !== n.name)) { this.last.delete(id); this.M.set(id, this.none(id)); for (const c of this.app.live ? this.app.charts : []) if (c.cfg.sym === id) { c.reload(); this.bind(this.app.active); } } }
    for (const id of new Set([...this.start, ...(this.app.live ? this.app.charts.map(c => c.cfg.sym) : [])])) if (!this.market(id).ready) this.need(id); if (this.app.live) this.status();
  }
  apply(m, again) {
    const M = this.market(m.s); if (m.k === 'q') { if (M.quote) { M.quote.b = m.b; M.quote.a = m.a; } return; }
    if (m.k === 't' && !again) { const x = this.last.get(m.s) || {}; for (const [t, p, b, a, hi, lo] of m.x) { Object.assign(x, { t, p, b, a, hi: Math.max(x.hi ?? p, hi ?? p), lo: Math.min(x.lo ?? p, lo ?? p) }); this.watch(m.s, p, hi ?? p, lo ?? p, t); } this.last.set(m.s, x); const l = Date.now() - x.t; this.lag[m.s] = this.lag[m.s] == null ? l : this.lag[m.s] * 0.9 + l * 0.1; }
    if (!M.ready) return;
    const mine = this.app.live ? this.app.charts.filter(c => c.cfg.sym === m.s) : []; for (const c of mine) c.beforeMove();
    if (m.k === 'b') M.bars(m.x); else for (const [t, p, b, a, hi, lo, v, o] of m.x) M.take({ t, p, b, a, h: hi, l: lo, v, o });
    for (const c of mine) c.afterMove(false);
  }
  async load(id) {
    if (this.busy[id]) { this.busy[id] = 2; return; } this.busy[id] = 1; this.queue[id] = [];
    try {
      const r = await fetch('/api/live/data/' + id + (this.secs(id) ? '?secs=1' : '')); if (r.status === 200) {
        const x = JSON.parse(r.headers.get('x-live')), buf = await r.arrayBuffer(); if (this.gone) return; const m = new LiveMarket(x.meta, buf), old = this.market(id); m.quote = x.quote || old.quote; m.skew = -(this.S.ahead || 0) / 1000; this.meta.set(id, x.meta); this.M.set(id, m); if (this.sym === id) { this.app.market = m; this.app.meta = m.meta; }
        const q = this.queue[id]; this.queue[id] = null; for (const c of this.app.live ? this.app.charts : []) if (c.cfg.sym === id) c.reload(); for (const e of q) if (e.i > x.i) this.apply(e, true);
        if (!old.ready) { this.missed(id); this.prev[id] ??= m.price(); if (this.app.live) { this.app.refresh(); this.app.buildSide(); } } this.first?.(id); this.dirtyBar = true;
      }
    } catch (e) { if (!this.gone) console.error('Live prices of', id, e.message); }
    this.queue[id] = null; const again = this.busy[id] === 2; this.busy[id] = 0; if (again && !this.gone) this.load(id);
    else if (!this.gone && this.app.live && this.market(id).ready && !this.market(id).hasSeconds && this.secs(id) && !this.asked?.[id]) { (this.asked ??= {})[id] = 1; setTimeout(() => { this.asked[id] = 0; if (!this.gone && !this.market(id).hasSeconds) this.need(id); }, 4000); }
  }
  // State of one market in words: [color, title, help]
  health(id = this.sym) {
    const S = this.S, m = this.market(id), crypto = this.src[id]?.src === 'Binance'; if (S.phase === 'server') return PHASE.server;
    if (crypto) { if (!S.binance) return ['wait', 'Connecting to Binance', 'Crypto prices come from Binance.']; }
    else { if (S.phase !== 'live') return PHASE[S.phase] || PHASE.off; if (!this.src[id]?.src) return ['bad', `${id} is not on this account`, 'The account in MetaTrader 5 does not offer it under a known name. If it does, add the name in config.json under "live", "names".']; }
    if (!m.ready) return ['wait', 'Loading prices']; if (!m.open(m.now)) return ['off', 'Market closed']; const age = m.quote ? m.now - m.quote.t / 1000 : 0; if (age > 120) return ['wait', `No new price for ${Math.floor(age / 60)} min`, 'The connection is fine, but no price arrives. This is normal on holidays.']; return ['good', 'Live'];
  }
  waiting(c) { const x = this.health(c.cfg.sym); if (c.market.ready && !c.market.hasSeconds) return 'Loading seconds'; return x[1] === 'Loading prices' ? `Loading ${c.cfg.sym}` : x[1]; }

  // ---- clockwork
  second() {
    const app = this.app, now = Math.floor(Date.now() / 60000); if (now !== this.minute) { this.minute = now; for (const m of this.M.values()) m.count++; app.drawAll(); } // a candle can close without a new price
    else for (const c of app.charts) if (c.series.n && c.series.n - 1 <= c.right) c.draw(); this.clock(); this.status(); this.title();
  }
  title() { const m = this.market(this.sym); document.title = m.ready ? `${this.fmt(this.sym, m.price())} ${this.sym}` : `${this.sym}, live`; }
  clock() { const E = this.app.el; if (!E?.clock) return; const m = this.market(this.sym), d = this.app.zone.date(m.now), t = `${fmtTime(d)}:${p2(d.getUTCSeconds())}`, day = fmtDate(d), L = E.clock.lastChild; if (E.day.textContent !== day) E.day.textContent = day; if (L.textContent !== t) L.textContent = t; const s = mod(NY.local(m.now), 86400), wd = NY.date(m.now).getUTCDay(), k = wd % 6 || m.cal?.all ? this.app.settings.sessions.find(q => { const a = hm(q.from), b = hm(q.to) || 86400; return q.on && (a < b ? s >= a && s < b : s >= a || s < b); }) : null; if (E.kz.dataset.k !== (k?.name || '')) { E.kz.dataset.k = k?.name || ''; put(E.kz, k ? [h('i', { style: { background: k.color } }), k.name] : null); } E.kz.style.display = k ? '' : 'none'; }
  countdown(c) { const S = c.series, m = c.market; if (!m.open(m.now)) return ''; const s = bucket(S.t[S.n - 1], S.tf)[1] - m.now; if (s <= 0) return '00:00'; const d = Math.floor(s / 86400), H = Math.floor(s % 86400 / 3600), a = p2(Math.floor(s % 3600 / 60)); return d ? `${d}d ${H}h` : H ? `${H}:${a}:${p2(s % 60)}` : `${a}:${p2(s % 60)}`; }
  ask(c) { return this.ws.ask ? c.market.quote?.a : null; }

  // ---- the bar under the chart: connection, markets, clock
  bar(R) {
    const E = this.app.el, app = this.app, now = app.active?.cfg.sym || this.sym, list = this.ws.list.includes(now) ? this.ws.list : [...this.ws.list, now]; this.chips = new Map(); R.classList.add('livebar');
    put(R, E.state = h('button', { class: 'state', onclick: e => this.stateMenu(e.currentTarget) }, h('i'), h('span')), h('i', { class: 'vr' }), E.mkts = h('div', { class: 'mkts' }, list.map(id => { const c = { p: h('span'), d: h('em') }; c.el = h('button', { class: 'mkt' + (app.active?.cfg.sym === id ? ' on' : ''), 'aria-pressed': String(app.active?.cfg.sym === id), title: this.market(id).meta.description, 'aria-label': id, onclick: () => this.setSym(id) }, logo(id), h('b', {}, id), c.p, c.d); this.chips.set(id, c); return c.el; }), ibtn('plus', 'All markets', () => this.symMenu(), 'addm', 17)),
      h('span', { class: 'sp' }), E.kz = h('span', { class: 'kz' }), E.clock = h('button', { class: 'clock', title: 'Scroll to a date', onclick: () => this.goto() }, icon('calendar', 17), E.day = h('span', { class: 'cday' }), h('span')),
      h('div', { class: 'quote', title: 'Bid, spread and ask' }, E.qb = h('b', { class: 'dn' }), E.qs = h('span'), E.qa = h('b', { class: 'up' })), app.settings.focus ? ibtn('focus', 'Leave focus mode (F)', () => app.focusMode(), 'on') : null);
    this.dirtyBar = true; this.paint(); slideMark(E.mkts, 'mkts'); const on = E.mkts.querySelector('.on'); if (on && E.mkts.scrollWidth > E.mkts.clientWidth) E.mkts.scrollLeft = on.offsetLeft - 40; this.clock(); this.status();
  }
  // Numbers in the bar and the watchlist, five times a second at most. The chart itself draws every price.
  paint() {
    if (!this.chips) return; const E = this.app.el;
    for (const [id, c] of this.chips) { const x = this.info(id); if (!x) { const t = this.offers(id) ? '...' : 'not offered'; if (c.p.textContent !== t) c.p.textContent = t; continue; } const p = x.p, t = this.fmt(id, p); if (c.t === t && !this.dirtyBar) continue; const up = p > c.v, was = c.v; c.v = p; c.t = t; c.p.textContent = t; const d = x.ch; c.d.textContent = pctText(d); c.d.className = d >= 0 ? 'up' : 'dn'; if (was && p !== was) this.flash(c.p, up); }
    // Prices can change their length: keep the highlight behind its market.
    const on = E.mkts?.querySelector('.on'), mark = on && E.mkts.querySelector('.mark'); if (mark && !mark.getAnimations().length && (mark.offsetLeft !== on.offsetLeft || mark.offsetWidth !== on.offsetWidth)) { mark.style.left = on.offsetLeft + 'px'; mark.style.width = on.offsetWidth + 'px'; }
    if (E.mkts) E.mkts.classList.toggle('more', E.mkts.scrollLeft + E.mkts.clientWidth < E.mkts.scrollWidth - 4);
    this.dirtyBar = false; const q = this.market(this.sym).quote, M = this.market(this.sym); if (E.qb && q?.b) { E.qb.textContent = this.fmt(this.sym, q.b); E.qa.textContent = this.fmt(this.sym, q.a); E.qs.textContent = ((q.a - q.b) / M.meta.pip).toFixed(1); }
    if (this.rows) for (const f of this.rows) f(); if (this.sum && this.app.side === 'size') this.sum();
  }
  flash(el, up) { if (!CALM) anim(el, [{ color: up ? 'var(--up)' : 'var(--dn)' }, { color: 'var(--ink)' }], 700); }
  status() { const E = this.app.el, x = this.health(); if (!this.app.live || !E?.state?.isConnected) return; const k = x.join(); if (this.shown !== k || E.state.lastChild.textContent !== x[1]) { this.shown = k; E.state.className = 'state ' + x[0]; E.state.lastChild.textContent = x[1]; E.state.dataset.tip = x[2] || 'Where the prices come from'; for (const c of this.app.charts) if (!c.series.n) c.draw(); } this.app.refresh(true); }
  stateMenu(at) {
    const S = this.S, a = S.account, row = (k, v) => h('div', {}, h('span', {}, k), h('b', {}, v)), x = this.health(), m = this.market(this.sym);
    menu(at, [h('div', { class: 'conn' }, h('h3', {}, x[1]), x[2] ? h('p', { class: 'dim' }, x[2]) : null, row(this.sym, m.meta.src ? `${m.meta.name}, ${m.meta.src}` : 'No source yet'), a ? [row('Account', a.server), row('Balance', `${a.balance.toLocaleString('en-US', { minimumFractionDigits: 2 })} ${a.currency}`), row('Delay to the broker', a.ping + ' ms')] : null, this.lag[this.sym] != null ? row('Age of a new price', Math.max(0.05, (this.lag[this.sym] - (this.S.ahead || 0)) / 1000).toFixed(2) + ' s') : null, h('p', { class: 'dim' }, 'This page only reads. It cannot place or change orders.'))]);
  }

  // ---- account panel at the bottom
  accValues() { const a = this.S.account; return [['Balance', a ? usd(a.balance) : 'None'], ['Equity', a ? usd(a.equity) : 'None'], ['Open P&L', a ? usd(a.profit, true) : 'None', a ? pn(a.profit) : '']]; }
  tabs() { const a = this.S.account; return [['pos', 'Positions', a?.positions.length || 0], ['ord', 'Orders', a?.orders.length || 0]]; }
  key0() { const a = this.S.account; return JSON.stringify([a?.positions.map(p => [p.id, p.sl, p.tp, p.lots]), a?.orders]); }
  table() {
    const a = this.S.account, f = (x, p) => p == null ? '' : x.s ? this.fmt(x.s, p) : String(p), td = (v, c) => h('td', { class: c ?? 'num' }, v), D = t => { const d = this.app.zone.date(t); return `${fmtDate(d)} ${fmtTime(d)}`; }, T = (head, rows, none) => rows.length ? h('table', {}, h('thead', {}, h('tr', {}, head.map((x, i) => h('th', { class: i > 2 ? 'num' : '' }, x)))), h('tbody', {}, rows)) : h('p', { class: 'none' }, none);
    const none = a ? `Nothing open on ${a.server}. Trades you place on your phone show up here when this computer uses the same account.` : 'MetaTrader 5 is not connected', mkt = x => x.s ? h('button', { class: 'chip', onclick: () => this.setSym(x.s) }, x.s) : x.name;
    return this.app.tab === 'ord' ? T(['Market', 'Order', '', 'Lots', 'Price', 'Stop loss', 'Take profit'], (a?.orders || []).map(o => h('tr', {}, td(mkt(o), ''), td(o.type[0].toUpperCase() + o.type.slice(1), ''), td('', ''), td(o.lots.toFixed(2)), td(f(o, o.price)), td(f(o, o.sl)), td(f(o, o.tp)))), none)
      : T(['Market', 'Side', 'Opened', 'Lots', 'Entry', 'Stop loss', 'Take profit', 'P&L'], (a?.positions || []).map(p => h('tr', {}, td(mkt(p), ''), td(h('span', { class: 'side ' + p.side }, p.side === 'buy' ? 'Long' : 'Short'), ''), td(D(p.t), ''), td(p.lots.toFixed(2)), td(f(p, p.entry)), td(f(p, p.sl)), td(f(p, p.tp)), td(usd(p.pnl, true), 'num ' + pn(p.pnl)))), none);
  }
  // Lines on the chart: positions and orders of the account, and alerts. Only alerts can be moved.
  lines(c) {
    const id = c.cfg.sym, a = this.S.account, L = [], pv = c.linePreview;
    for (const p of a?.positions || []) if (p.s === id) { L.push({ id: 'p' + p.id, k: 'pos', price: p.entry, color: p.side === 'buy' ? '#1f5eff' : '#d93c42', text: `${p.side === 'buy' ? 'Long' : 'Short'} ${p.lots.toFixed(2)}   ${usd(p.pnl, true)}`, btns: [] }); for (const [k, n, col] of [['tp', 'TP', '#067a67'], ['sl', 'SL', '#d93c42']]) if (p[k]) L.push({ id: 'p' + p.id, k, price: p[k], color: col, dash: [5, 4], text: n, btns: [] }); }
    for (const o of a?.orders || []) if (o.s === id) L.push({ id: 'o' + o.id, k: 'order', price: o.price, color: '#5b6070', dash: [5, 4], text: `${o.type[0].toUpperCase() + o.type.slice(1)} ${o.lots.toFixed(2)}`, btns: [] });
    for (const q of this.ws.alerts) if (q.sym === id) L.push({ id: q.id, k: 'price', price: pv?.id === q.id ? pv.price : q.p, color: '#b45309', dash: [2, 3], drag: true, text: 'Alert' + (q.note ? '  ' + q.note.slice(0, 30) : ''), btns: [['✕', { act: 'unalert', id: q.id }]] });
    return L;
  }
  lineAction(b) { if (b.act === 'unalert') this.dropAlert(b.id); }
  modify(id, ch) { const a = this.ws.alerts.find(q => q.id === id); if (!a || ch.price == null) return; a.p = +this.fmt(a.sym, ch.price); a.at = Math.floor(Date.now() / 1000); this.app.touch(); this.app.drawAll(); if (this.app.side === 'alerts') this.app.buildSide(); }

  // ---- alerts
  addAlert(sym, p, note = '') {
    p = +this.fmt(sym, p); if (!(p > 0)) return toast('Enter a price', 'bad'); if (this.ws.alerts.some(a => a.sym === sym && a.p === p)) return toast('There is already an alert at this price');
    this.ws.alerts.push({ id: 'a' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), sym, p, note, at: Math.floor(Date.now() / 1000) }); toast(`Alert set: ${sym} at ${this.fmt(sym, p)}`); if (typeof Notification !== 'undefined' && Notification.permission === 'default') Notification.requestPermission().catch(() => {}); this.audio(); this.after();
  }
  dropAlert(id) { this.ws.alerts = this.ws.alerts.filter(a => a.id !== id); this.after(); }
  after() { this.app.touch(); this.app.drawAll(); if (this.app.side === 'alerts') flip(this.app.el.side, () => this.app.buildSide()); }
  watch(sym, p, hi, lo, t) { const was = this.prev[sym]; this.prev[sym] = p; if (was == null) return; const a = Math.min(was, lo), b = Math.max(was, hi); for (const q of [...this.ws.alerts]) if (q.sym === sym && q.p >= a && q.p <= b) this.fire(q, t / 1000); }
  // Prices that were reached while the page was closed.
  missed(sym) { const m = this.market(sym).m1, M = this.market(sym); for (const q of [...this.ws.alerts]) if (q.sym === sym) for (let i = upper(m.t, q.at, m.n); i < m.n; i++) if (m.l[i] <= M.int(q.p) && m.h[i] >= M.int(q.p)) { this.fire(q, m.t[i], true); break; } }
  fire(q, t, late) {
    this.ws.alerts = this.ws.alerts.filter(a => a !== q); this.ws.log.unshift({ sym: q.sym, p: q.p, note: q.note, t: Math.floor(t) }); this.ws.log.length = Math.min(this.ws.log.length, 30);
    const d = this.app.zone.date(t), text = `${q.sym} reached ${this.fmt(q.sym, q.p)}${q.note ? ': ' + q.note : ''}${late ? `, on ${fmtDate(d)} at ${fmtTime(d)} while the page was closed` : ''}`; toast(text, 'good'); if (this.app.live) this.after(); else this.app.dirty = true;
    if (!late && this.ws.sound) this.beep(); if (!late && document.hidden && typeof Notification !== 'undefined' && Notification.permission === 'granted') { const n = new Notification(`${q.sym} ${this.fmt(q.sym, q.p)}`, { body: q.note || 'Your price alert was reached' }); n.onclick = () => { window.focus(); n.close(); }; }
  }
  audio() { try { this.ac ??= new AudioContext(); if (this.ac.state === 'suspended') this.ac.resume(); } catch { /* no sound here */ } return this.ac; }
  beep() { const A = this.audio(); if (!A) return; for (const [k, f] of [[0, 880], [0.16, 1175], [0.32, 1568]]) { const o = A.createOscillator(), g = A.createGain(), t = A.currentTime + k; o.frequency.value = f; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.22, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3); o.connect(g).connect(A.destination); o.start(t); o.stop(t + 0.32); } }

  // ---- position size for the order on the phone
  value(id = this.sym) { return this.ws.value[id] ?? this.market(id).meta.contract; }
  account() { const P = this.ws.plan, a = this.S.account; return P.own || !a ? P.size : a.balance; }
  lots(id, entry, sl) { const P = this.ws.plan, m = this.market(id).meta, risk = P.mode === 'pct' ? this.account() * P.pct / 100 : P.usd, one = Math.abs(entry - sl) * this.value(id) + P.fee; if (!(one > 0)) return 0; return +(Math.floor(risk / one / m.step + 1e-9) * m.step).toFixed(4); }
  numbers(id, side, entry, sl, tp) { const P = this.ws.plan, m = this.market(id).meta, v = this.value(id), l = this.lots(id, entry, sl), n = l || m.min; return { lots: l, small: l < m.min, min: m.min, risk: Math.abs(entry - sl) * v * n + P.fee * n, reward: tp == null ? null : Math.abs(tp - entry) * v * n - P.fee * n, side, entry, sl, tp, id }; }
  positionInfo(d, c) { const x = this.numbers(c.cfg.sym, d.type === 'long' ? 'buy' : 'sell', d.pts[0].p, d.sl, d.tp), n = v => Math.round(v).toLocaleString('en-US'); return { lots: x.small ? `Under ${x.min}` : x.lots.toFixed(2), risk: n(x.risk), reward: n(x.reward) }; }
  picked() { const d = this.app.drawings.sel; return d && (d.type === 'long' || d.type === 'short') ? d : null; }
  sizePanel(A) {
    const P = this.ws.plan, app = this.app, id = this.sym, M = this.market(id), m = M.meta, w = m.word, d = this.picked(), save = () => { app.touch(); app.drawAll(); this.sum(); }, re = () => { app.touch(); app.drawAll(); app.buildSide(); }, num = (v, set, o) => h('input', { type: 'number', min: 0, step: 'any', value: v, oninput: e => { const x = +e.target.value; if (x > 0 || (x === 0 && o?.zero)) { set(x); save(); } }, ...o, zero: null });
    const dist = P.sl[id] ??= Math.max(1, +(M.price() * 0.001 / m.pip).toPrecision(1)) || 10, O = {}, a = this.S.account;
    this.sum = () => {
      if (!O.lots?.isConnected && O.done) return; O.done = true; const q = M.quote, D = this.picked(), side = D ? (D.type === 'long' ? 'buy' : 'sell') : P.side, s = side === 'buy' ? 1 : -1, e = D ? D.pts[0].p : (s > 0 ? q?.a : q?.b) ?? M.price(), sl = D ? D.sl : e - s * P.sl[id] * m.pip, tp = D ? D.tp : e + s * P.sl[id] * m.pip * P.r, x = this.numbers(id, side, e, sl, tp), F = v => v.toFixed(m.digits);
      O.lots.textContent = x.small ? `Under ${m.min} lots` : `${x.lots.toFixed(2)} lots`; O.side.textContent = `${side === 'buy' ? 'Buy' : 'Sell'} ${id}`; O.side.className = side === 'buy' ? 'up' : 'dn';
      const rows = [['Entry', F(e)], ['Stop loss', F(sl)], ['Take profit', F(tp)], ['Risk', `${usd(x.risk)} (${(x.risk / this.account() * 100).toFixed(2)}%)`], ['Reward', usd(x.reward)], ['Risk/reward', '1 : ' + (Math.abs(tp - e) / Math.abs(e - sl)).toFixed(2)]]; if (O.rows) rows.forEach(([, v], i) => { if (O.rows[i].textContent !== v) O.rows[i].textContent = v; }); else { O.rows = rows.map(([, v]) => h('b', {}, v)); put(O.sum, rows.map(([k], i) => h('div', {}, h('span', {}, k), O.rows[i]))); }
      O.warn.textContent = x.small ? `The smallest size is ${m.min} lots. Risk and reward are shown for that size.` : ''; O.warn.style.display = x.small ? '' : 'none';
    };
    put(A, app.sideHead('Position size'), h('div', { class: 'ticket' }, O.side = h('span'), O.lots = h('strong')), O.warn = h('p', { class: 'warn', style: { display: 'none' } }), O.sum = h('div', { class: 'sum' }),
      d ? h('p', { class: 'dim' }, 'From the position you selected on the chart. Drag its edges to change it.') : [seg([['buy', 'Long'], ['sell', 'Short']], P.side, v => { P.side = v; save(); }, 'Side'), h('div', { class: 'form' }, field(`Stop (${w})`, num(dist, v => { P.sl[id] = v; })), field('Target (R)', num(P.r, v => { P.r = v; }))), h('div', { class: 'row' }, ...['long', 'short'].map(t => h('button', { class: 'chip', onclick: () => app.setTool(t) }, icon(t, 15), t === 'long' ? 'Draw a long' : 'Draw a short')))],
      field('Risk per trade', seg([['pct', '%'], ['usd', '$']], P.mode, v => { P.mode = v; re(); }, 'Risk in')), num(P[P.mode], v => { P[P.mode] = v; }, { 'aria-label': 'Risk' }),
      toggle('Use the balance in MetaTrader 5', !P.own, v => { P.own = !v; re(); }), P.own || !a ? field('Account size ($)', num(P.size, v => { P.size = v; })) : null,
      h('div', { class: 'form' }, field(`$ per ${w === 'pips' ? 'pip' : 'point'}, 1 lot`, num(+(this.value(id) * m.pip).toPrecision(6), v => { this.ws.value[id] = v / m.pip; })), field('Fee per lot ($)', num(P.fee, v => { P.fee = v; }, { zero: true }))),
      h('p', { class: 'dim' }, m.src === 'Binance' ? 'The value per lot is a guess for Bitcoin. Compare it with your prop firm.' : `The value per lot comes from ${m.src || 'MetaTrader 5'}. Prop firms can differ, mostly for Nasdaq and S&P 500, so check it once.`), this.ws.value[id] != null ? h('button', { class: 'chip', onclick: () => { delete this.ws.value[id]; re(); } }, 'Use the value of the account') : null); this.sum();
  }

  // ---- other panels
  rail() { return [['watch', 'Watchlist', 'list'], ['alerts', 'Alerts', 'bell'], ['size', 'Position size', 'order'], ['objects', 'Object tree', 'layers']]; }
  panel(A) {
    this.rows = null; this.sum = null; const app = this.app, k = app.side; if (k === 'size') return this.sizePanel(A); if (k === 'alerts') return this.alertPanel(A); if (k !== 'watch') return;
    this.rows = []; put(A, app.sideHead('Watchlist'), h('div', { class: 'watch' }, this.ws.list.map(id => {
      const M = () => this.market(id), P = h('b'), C = h('em'), S = h('small'), R = h('i'), LO = h('small'), HI = h('small'); let was = '', v = 0;
      this.rows.push(() => { const m = M(), q = this.info(id); if (!q) { P.textContent = this.offers(id) ? '...' : 'Not offered'; return; } const p = q.p, lo = q.lo ?? p, hi = q.hi ?? p, t = [p, lo, hi, q.a, q.b].join(); if (t === was) return; was = t; P.textContent = this.fmt(id, p); if (v && v !== p) this.flash(P, p > v); v = p; const d = q.ch; C.textContent = pctText(d); C.className = d >= 0 ? 'up' : 'dn'; S.textContent = q.a ? `Spread ${((q.a - q.b) / m.meta.pip).toFixed(1)}` : ''; LO.textContent = this.fmt(id, lo); HI.textContent = this.fmt(id, hi); R.style.left = (hi > lo ? (p - lo) / (hi - lo) * 100 : 50) + '%'; });
      return h('button', { class: 'wrow' + (this.sym === id ? ' on' : ''), 'aria-label': 'Show ' + id, onclick: () => this.setSym(id) }, logo(id), h('span', { class: 'wn' }, h('b', {}, id), h('small', {}, M().meta.description)), h('span', { class: 'r' }, P, C), h('span', { class: 'rng', title: 'Low and high of the day' }, LO, h('u', {}, R), HI), S);
    })), h('button', { class: 'btn', onclick: () => this.symMenu() }, icon('plus', 16), 'Add markets'), h('p', { class: 'dim' }, 'Arrow up and down switch the market. Start typing a name to search.')); for (const f of this.rows) f();
  }
  alertPanel(A) {
    const app = this.app, W = this.ws, id = this.sym, I = h('input', { type: 'number', step: 'any', value: this.fmt(id, this.info(id)?.p ?? 0), 'aria-label': 'Price' }), N = h('input', { placeholder: 'Note, not needed', maxLength: 60, 'aria-label': 'Note' }), add = () => this.addAlert(id, +I.value, N.value.trim()); for (const x of [I, N]) x.onkeydown = e => { if (e.key === 'Enter') add(); };
    put(A, app.sideHead('Alerts'), h('div', { class: 'addal' }, field(`${id} reaches`, I), N, h('button', { class: 'btn primary', onclick: add }, icon('bell', 16), 'Set alert')), toggle('Play a sound', W.sound, v => { W.sound = v; app.touch(); if (v) this.beep(); }),
      W.alerts.length ? h('ul', { class: 'objs' }, W.alerts.map(a => h('li', { 'data-k': a.id }, h('button', { onclick: () => this.setSym(a.sym) }, icon('bell', 16), h('span', {}, `${a.sym} ${this.fmt(a.sym, a.p)}${a.note ? '  ' + a.note : ''}`)), ibtn('trash', 'Remove', () => this.dropAlert(a.id), '', 15)))) : h('p', { class: 'dim' }, 'No alerts yet. You can also right-click the chart at a price.'),
      W.log.length ? [h('h3', {}, 'Reached'), h('ul', { class: 'reached' }, W.log.map((a, i) => { const d = app.zone.date(a.t); return h('li', { 'data-k': 'l' + a.t + a.p + i }, h('b', {}, `${a.sym} ${this.fmt(a.sym, a.p)}`), h('span', {}, `${fmtDate(d)} ${fmtTime(d)}`), a.note ? h('small', {}, a.note) : null); })), h('button', { class: 'chip', onclick: () => { W.log = []; this.after(); } }, 'Clear the list')] : null, h('p', { class: 'dim' }, 'Alerts work while this page is open, also in the background. What was reached in between is shown at the next start.'));
  }

  // ---- menus and keys
  priceItems(p, c) { const id = c.cfg.sym; return [{ label: `Alert at ${this.fmt(id, p)}`, icon: 'bell', act: () => this.addAlert(id, p) }]; }
  axisItems(c) { return [{ label: 'Show the ask price', on: this.ws.ask, act: () => { this.ws.ask = !this.ws.ask; this.app.touch(); this.app.drawAll(); } }]; }
  sizeFrom() { if (this.app.side === 'size') this.app.buildSide(); else this.app.panel('size'); }
  goto() {
    const app = this.app, c = app.active, S = c.series; if (!S.n) return; const z = app.zone, d = z.date(S.time(Math.round(Math.min(S.n - 1, c.right)))), v = { d: isoDate(d), t: fmtTime(d) }; closeMenu();
    modal('Scroll to a date', h('div', { class: 'form' }, field('Date', h('input', { type: 'date', value: v.d, min: isoDate(z.date(S.t[0])), max: isoDate(z.date(S.t[S.n - 1])), autofocus: true, oninput: e => { v.d = e.target.value; } })), field('Time', h('input', { type: 'time', value: v.t, oninput: e => { v.t = e.target.value; } })), h('p', { class: 'dim wide' }, `${c.cfg.tf} candles reach back to ${fmtDate(z.date(S.t[0]))}.`)), { width: 420, actions: [['Latest candle', () => c.glideToLast()], ['Go', () => { const t = Date.parse(`${v.d}T${v.t || '00:00'}Z`); if (Number.isNaN(t)) { toast('Pick a date', 'bad'); return false; } c.scrollToTime(z.toUtc(t / 1000)); }, 'primary']] });
  }
  // True when the key is used here or belongs only to the replay.
  onKey(e, k, stop) {
    const c = this.app.active, step = d => stop(() => { const l = this.ws.list, i = l.indexOf(c.cfg.sym); this.setSym(l[(i + (i < 0 && d < 0 ? 0 : d) + l.length) % l.length]); });
    if (k === 'arrowup') step(-1); else if (k === 'arrowdown') step(1); else if (k === 'arrowleft') stop(() => c.glide(120)); else if (k === 'arrowright') stop(() => c.glide(-120)); else if (k === ' ') stop(() => c.glideToLast()); else if (/^[a-z]$/.test(k) && k !== 'i' && k !== 'f') stop(() => this.symMenu(k)); else return false; return true;
  }
}
