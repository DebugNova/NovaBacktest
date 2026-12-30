import { h, put, icon, ibtn, drop, swatch, lineSample, toast, modal, confirmBox, menu, closeMenu, field, select, seg, toggle, usd, pn, api, download } from './ui.js';
import { CALM, anim, leave, appear, tween, flip, keyOf, slideMark, fadeState } from './motion.js';
import { Market } from './data.js';
import { Engine } from './engine.js';
import { Chart } from './chart.js';
import { DrawingStore, TOOLS, HAS_FILL, HAS_TEXT, PRESETS, presetById, defaults, labelAt, FIB, FONT } from './drawings.js';
import { DEFS, makeIndicator, indLabel } from './indicators.js';
import { groupTfs, validTf, MAX_GROUPS } from './htf.js';
import { zone, NY, parseTf, nextNyTime, fmtFull, fmtDate, fmtTime, isoDate, hm, fmtDur, bucket, mod } from './time.js';
import { sessionsPage, tradesPage, analyticsPage, sessionForm, editTrade, noTip, usualSpread } from './pages.js';
import { dayKey, compute } from './stats.js';
import { faceSwitch, startFace, rememberFace } from './flow/switch.js';
import { Desk, modeSwitch } from './live.js';
import { openPicker, logo } from './picker.js';
import { marketById } from './markets.js';

const TFS = ['1m', '2m', '3m', '5m', '10m', '15m', '30m', '1h', '2h', '4h', 'D', 'W', 'M'], BAR_TFS = ['1m', '3m', '5m', '15m', '30m', '1h', '4h', 'D', 'W'], SEC_TFS = ['1s', '5s', '10s', '15s', '30s'];
const THEMES = {
  'FX Replay grey': { bg: '#caced6', text: '#14161c', up: '#9398a1', down: '#0a0a0a', upBorder: '#0a0a0a', downBorder: '#0a0a0a', upWick: '#14161c', downWick: '#0a0a0a', grid: false, gridColor: '#bcc0c9', lastLine: true },
  'TradingView grey': { bg: '#e2e2e2', text: '#1f1f23', up: '#b8b8b8', down: '#434343', upBorder: '#434343', downBorder: '#434343', upWick: '#434343', downWick: '#434343', grid: false, gridColor: '#d2d2d2', lastLine: true },
  'Green and black': { bg: '#ffffff', text: '#14161c', up: '#8dbb8f', down: '#000000', upBorder: '#2f3a30', downBorder: '#000000', upWick: '#3a3e48', downWick: '#000000', grid: false, gridColor: '#eceef1', lastLine: true },
  'TradingView dark': { bg: '#131722', text: '#c9ccd4', up: '#089981', down: '#f23645', upBorder: '#089981', downBorder: '#f23645', upWick: '#089981', downWick: '#f23645', grid: true, gridColor: '#1e2430', lastLine: true },
  'TradingView light': { bg: '#ffffff', text: '#131722', up: '#089981', down: '#f23645', upBorder: '#089981', downBorder: '#f23645', upWick: '#089981', downWick: '#f23645', grid: true, gridColor: '#eef0f3', lastLine: true },
};
const FAV2 = ['p:bsl', 'p:ssl', 'p:bfvg', 'p:sfvg', 'p:bob', 'p:sob', 'trend', 'path', 'hray', 'rect', 'p:ote', 'long', 'short', 'text'];
// One-click indicator sets.
const TEMPLATES = [['Clean', 'Key opens only', ['opens']], ['Killzones', 'Sessions, opens, day separators', ['killzones', 'opens', 'daysep', 'htf']], ['ICT', 'Killzones, opens, liquidity, fair value gaps', ['killzones', 'opens', 'liquidity', 'fvg', 'htf']], ['ICT full', 'Adds structure, order blocks and 1h candles', ['killzones', 'opens', 'liquidity', 'fvg', 'structure', 'blocks', 'htf']], ['PO3', 'Opens, 4h candles, premium and discount', ['opens', 'htf', 'range', 'killzones']], ['None', 'Remove everything', []]];
const DEF_SETTINGS = {
  tz: 'America/New_York', theme: 'dark', chart: { ...THEMES['FX Replay grey'] }, v: 3, magnet: false, syncCross: true, syncTime: false, freePan: false, hideHolidays: true, presets: [], presetOver: {}, focus: false, botH: 150, sideW: 284,
  opens: [{ name: 'Midnight Open', time: '00:00', on: true, color: '#14161c' }, { name: 'London Open', time: '03:00', on: false, color: '#1f5eff' }, { name: 'News Open', time: '08:30', on: false, color: '#8b5cf6' }, { name: 'New York Open', time: '09:30', on: true, color: '#b3242b' }, { name: '10 AM Open', time: '10:00', on: false, color: '#b45309' }, { name: 'Daily Open', time: '17:00', on: false, color: '#5b6070' }],
  markers: true, keepTool: false, pauseOnFill: true,
  sessions: [{ name: 'Asia', short: 'AS', from: '20:00', to: '00:00', color: '#8b5cf6', on: true }, { name: 'London', short: 'LDN', from: '02:00', to: '05:00', color: '#1f5eff', on: true }, { name: 'New York', short: 'NYAM', from: '07:00', to: '10:00', color: '#5b6070', on: true }, { name: 'NY PM', short: 'NYPM', from: '13:30', to: '16:00', color: '#b45309', on: false }],
  tags: ['IFVG', 'Rejection block', 'PO3', 'Key open', 'OTE', 'Liquidity sweep', 'Order block'], fav: [...FAV2], styles: {}, favPos: null, favBar: true,
  risk: { mode: 'pct', pct: 1, usd: 500, lots: 1, sl: 10, tp: 20, useSl: true, useTp: true }, speed: 2, panelH: 190, bottom: false, right: '',
};
const ZONES = [['America/New_York', 'New York'], ['Europe/London', 'London'], ['UTC', 'UTC'], ['Asia/Kolkata', 'India'], ['Asia/Tokyo', 'Tokyo'], ['Asia/Dubai', 'Dubai'], ['Australia/Sydney', 'Sydney'], ['Europe/Berlin', 'Berlin']];
const LAYOUTS = { 1: ['One chart', 1], '2v': ['Two side by side', 2], '2h': ['Two stacked', 2], 3: ['One large, two small', 3], 4: ['Four charts', 4] };
const CTYPES = [['candles', 'Candles'], ['hollow', 'Hollow candles'], ['heikin', 'Heikin Ashi'], ['bars', 'Bars'], ['line', 'Line'], ['area', 'Area']];
const uid = () => (Date.now().toString(36) + Math.random().toString(36).slice(2, 9)).replace(/[^a-z0-9]/g, '');

const app = {
  list: [], market: null, charts: [], tool: 'cursor', cross: null, ses: null, playing: false,

  // Live (live.js) uses this same workspace with other data. These say which market, drawings and side panel are meant.
  live: null,
  marketOf(c) { return this.live ? this.live.market(c.cfg.sym) : this.market; },
  drawingsOf(c) { return this.live ? this.live.store(c.cfg.sym) : this.drawings; },
  get side() { return (this.live ? this.ses : this.settings).right; }, set side(v) { (this.live ? this.ses : this.settings).right = v; },

  // ---- start-up and storage
  async start() {
    const root = document.getElementById('root'); put(root, h('div', { class: 'boot' }, icon('candles', 40), h('p', {}, 'Loading...')));
    try {
      const [syms, st, list] = await Promise.all([api('symbols'), api('settings'), api('sessions')]);
      this.metas = syms; this.meta = this.metaOf('EURUSD') || syms[0]; this.list = list; if (!this.meta) throw new Error('No price files were found. Set "dataDir" in config.json.');
      this.settings = { ...structuredClone(DEF_SETTINGS), ...st, chart: { ...DEF_SETTINGS.chart, ...st.chart }, risk: { ...DEF_SETTINGS.risk, ...st.risk } };
      // Settings from the first version: keep every choice, switch only the layout and the untouched favorites to the new defaults.
      if (st.tz && !(st.v >= 2)) { Object.assign(this.settings, { v: 2, bottom: false, right: '', favPos: null }); if ((st.fav || []).join() === 'trend,hline,rect,fib,long,short,text') this.settings.fav = [...FAV2]; this.saveSettings(); }
      if (st.v === 2 || (st.tz && !st.v)) { Object.assign(this.settings, { v: 3, freePan: false }); if (!this.settings.fav.includes('trend')) { const f = this.settings.fav, k = f.findIndex(x => !x.startsWith('p:')); f.splice(k < 0 ? f.length : k, 0, 'trend'); } this.saveSettings(); }
      this.zone = zone(this.settings.tz); document.documentElement.dataset.theme = this.settings.theme;
      addEventListener('resize', () => { clearTimeout(this.rsT); this.rsT = setTimeout(() => { if (this.ses && this.el?.fav) { this.buildTop(); this.buildFavs(); } }, 120); }); addEventListener('hashchange', () => this.route()); addEventListener('keydown', e => this.key(e));
      addEventListener('visibilitychange', () => { if (document.hidden) this.flush(); }); addEventListener('beforeunload', e => { if (this.dirty) { this.flush(); e.preventDefault(); } });
      await startFace(); await this.route();
    } catch (e) { console.error(e); put(root, h('div', { class: 'boot' }, h('h1', {}, 'Could not start'), h('p', {}, e.message), h('p', { class: 'dim' }, 'Check that the server window (start.bat) is still open, then reload.'), h('button', { class: 'btn primary', onclick: () => location.reload() }, 'Reload'))); }
  },
  async route() {
    noTip(); closeMenu(); const [, page, id] = location.hash.split('/'), root = document.getElementById('root');
    if (this.ses) await this.leave(); if (this.desk) { this.desk.gone = true; this.desk.es?.close(); this.desk = null; }
    if (this.flow) { const f = this.flow; this.flow = null; await f.close(); }
    rememberFace(this); if (page === 'flow') { this.lastPage = 'flow'; const m = await import('./flow/view.js'); if (location.hash.startsWith('#/flow') && !this.flow) { this.flow = m.openFlow(this, root); await this.flow.ready; } return; }
    if (page === 'chart' && id) return this.openSession(id, root);
    if (page === 'live') { this.lastPage = 'live'; const d = this.desk = new Desk(this); await d.open(root); if (!location.hash.startsWith('#/live') && this.live === d) await this.leave(); return; }
    document.title = 'Backtest Replay';
    const fresh = this.lastPage !== page || !document.querySelector('main'), y = fresh ? 0 : document.querySelector('main')?.scrollTop || 0; this.lastPage = page;
    put(root, ({ trades: tradesPage, analytics: analyticsPage }[page] || sessionsPage)(this)); document.querySelector('main').scrollTop = y; slideMark(root.querySelector('.top'), 'nav', '.tab.on'); if (fresh) { const s = root.querySelector('.shell'); s.classList.add('enter'); setTimeout(() => s.classList.remove('enter'), 900); }
  },
  metaOf(id) { return this.metas.find(m => m.symbol === id); },
  digits(id) { return this.metaOf(id)?.digits ?? 5; },
  fp(p) { return p.toFixed(this.meta.digits); },
  saveSettings() { if (this.ses && !this.live) (this.settings.riskBy ??= {})[this.ses.symbol] = { sl: this.settings.risk.sl, tp: this.settings.risk.tp }; clearTimeout(this.setT); this.setT = setTimeout(() => api('settings', 'PUT', this.settings).catch(e => toast('Settings not saved: ' + e.message, 'bad')), 300); },
  toggleTheme() { const d = document.documentElement; d.classList.add('recolor'); setTimeout(() => d.classList.remove('recolor'), 260); this.settings.theme = this.settings.theme === 'dark' ? 'light' : 'dark'; document.documentElement.dataset.theme = this.settings.theme; this.saveSettings(); },
  async createSession(f) {
    const ind = () => ['killzones', 'opens', 'htf'].map(makeIndicator);
    const s = { id: uid(), symbol: 'EURUSD', now: f.start, ...f, created: Date.now(), updated: Date.now(), notes: '', engine: { balance: f.balance, positions: [], orders: [], closed: [], seq: 1 }, snaps: [], drawings: [], layout: '1', charts: [{ tf: '5m', indicators: ind() }, { tf: '1m', indicators: ind() }, { tf: '15m', indicators: ind() }, { tf: '1h', indicators: ind() }], v: 3 };
    try { await api('sessions/' + s.id, 'PUT', s); } catch (e) { return toast(e.message, 'bad'); }
    this.list.unshift(s); this.settings.lastSession = s.id; this.saveSettings(); location.hash = '#/chart/' + s.id;
  },
  async patchSession(id, fn) { try { const s = await api('sessions/' + id); fn(s); s.updated = Date.now(); await api('sessions/' + id, 'PUT', s); const { drawings, snaps, ...x } = s; Object.assign(this.list.find(q => q.id === id), x); } catch (e) { toast('Not saved: ' + e.message, 'bad'); } },
  async patchTrade(ses, id, v) { if (this.ses?.id === ses) { Object.assign(this.engine.closed.find(t => t.id === id), v); this.touch(); this.refresh(); } else await this.patchSession(ses, s => Object.assign(s.engine.closed.find(t => t.id === id), v)); },
  touch() { this.dirty = true; if (!this.saveT) this.saveT = setTimeout(() => { this.saveT = null; this.flush(); }, this.playing ? 3000 : 600); },
  async flush() {
    if (!this.dirty || !this.ses) return; this.dirty = false; if (this.live) return this.live.save(); const s = this.ses;
    Object.assign(s, { now: this.market.now, engine: this.engine.toJSON(), snaps: this.engine.snaps, drawings: this.drawings.list, updated: Date.now() });
    try { await api('sessions/' + s.id, 'PUT', s); } catch (e) { this.dirty = true; toast('Session not saved: ' + e.message, 'bad'); }
  },
  async leave() { if (this.live) return this.live.close(); this.pause(); await this.flush(); const s = this.ses; const { drawings, snaps, ...x } = s, k = this.list.findIndex(q => q.id === s.id); if (k >= 0) this.list[k] = structuredClone(x); this.list.sort((a, b) => b.updated - a.updated); for (const c of this.charts) c.destroy(); this.charts = []; this.ses = null; clearTimeout(this.saveT); this.saveT = null; },

  async openSession(id, root) {
    let s; try { s = await api('sessions/' + id); } catch (e) { toast('Session not found', 'bad'); location.hash = '#/sessions'; return; }
    if (this.market && this.market.meta.symbol !== s.symbol) this.market = null;
    if (!this.market) {
      // Another market: the server prepares it the first time, then its candles are loaded.
      put(root, h('div', { class: 'boot' }, icon('candles', 40), h('p', {}, `Preparing ${s.symbol}`), h('p', { class: 'dim' }, 'A market takes a few seconds the first time.')));
      try { const m = this.metaOf(s.symbol)?.sections && this.metas.length === 1 ? this.meta : await api('symbols/' + s.symbol), q = m.quote; if (q && q !== 'USD' && !m.symbol.startsWith('USD')) m.rates = await api('rates/' + q); this.meta = m; const k = this.metas.findIndex(x => x.symbol === m.symbol); if (k >= 0) this.metas[k] = m; else this.metas.push(m); } catch (e) { put(root, h('div', { class: 'boot' }, h('h1', {}, `${s.symbol} could not be opened`), h('p', {}, e.message), h('a', { class: 'btn primary', href: '#/sessions' }, 'Back'))); return; }
      const bar = h('i'); put(root, h('div', { class: 'boot' }, icon('candles', 40), h('p', {}, `Loading ${this.meta.symbol} history`), h('div', { class: 'meter' }, bar)));
      try { this.market = await Market.load(this.meta, f => { bar.style.width = f * 100 + '%'; }, this.settings.hideHolidays); } catch (e) { put(root, h('div', { class: 'boot' }, h('h1', {}, 'Price data did not load'), h('p', {}, e.message), h('button', { class: 'btn primary', onclick: () => location.reload() }, 'Reload'))); return; }
    }
    this.ses = s; this.settings.lastSession = id; this.saveSettings(); document.title = `${s.name}, ${s.symbol}`;
    this.engine = new Engine({ balance: s.balance, spread: s.spread, commission: s.commission, leverage: s.leverage, contract: this.meta.contract, digits: this.meta.digits, rate: (t, p) => this.market.rate(t, p) }, { ...s.engine, snaps: s.snaps || [] });
    for (const c of s.charts) { if (!(s.v >= 2) && !c.indicators.some(i => i.type === 'opens')) c.indicators.push(makeIndicator('opens')); c.indicators = c.indicators.filter(i => DEFS[i.type]); if (!(s.v >= 3)) { const q = c.indicators.find(i => i.type === 'htf'); if (!q) c.indicators.push(makeIndicator('htf')); else if (!q.p.groups) q.p = { groups: [{ tf: q.p.tf, count: q.p.count, w: 16, on: true }, { tf: 'auto', count: 1, w: 34, on: true }] }; } for (const i of c.indicators) i.p = { ...Object.fromEntries(DEFS[i.type].params.map(q => [q.k, q.def])), ...structuredClone(i.p) }; } s.v = 3;
    this.market.setNow(s.now); this.engine.init(s.now, this.engine.px(this.market.price())); this.engine.time = s.now;
    this.drawings = new DrawingStore(s.drawings, () => { this.touch(); this.drawAll(); this.syncBar(); });
    // Stop and target distance are kept per market: 10 pips in EURUSD mean nothing in Nasdaq.
    const R = this.settings.risk, near = this.settings.riskBy?.[s.symbol]; if (near) Object.assign(R, near); else if (s.symbol !== 'EURUSD') { R.sl = Math.max(1, +(this.market.price() * 0.001 / this.meta.pip).toPrecision(1)); R.tp = R.sl * 2; } this.oprice = null;
    this.tool = 'cursor'; this.preset = null; this.editing = null; this.cross = null; this.tab = this.tab || 'pos'; this.stepTf = s.stepTf || 'chart';
    this.build(root); if (this.viewTrade) { const t = this.viewTrade; this.viewTrade = null; requestAnimationFrame(() => this.active.scrollToTime(t)); }
  },

  // ---- workspace
  ibtn, icon,
  build(root) {
    this.el = {}; const E = this.el, S = this.settings;
    put(root, E.work = h('div', { class: 'work' + (S.focus ? ' focus' : '') },
      E.top = h('header', { class: 'wtop' }), E.left = h('nav', { class: 'wleft', 'aria-label': 'Drawing tools' }),
      h('div', { class: 'wmid' }, E.stage = h('div', { class: 'stage' }, E.grid = h('div', { class: 'grid' }), E.splits = h('div', { class: 'splits' }), E.hint = h('div', { class: 'hintbar', role: 'status' })), this.grip('y'), E.replay = h('div', { class: 'replay', role: 'toolbar', 'aria-label': 'Replay' }), this.grip('y'), E.bottom = h('section', { class: 'wbot' })),
      E.sideW = h('div', { class: 'wside' }, this.grip('x'), E.side = h('aside', { class: 'sidein' })), E.rail = h('nav', { class: 'wrail', 'aria-label': 'Panels' }), E.fav = h('div', { class: 'favs', role: 'toolbar', 'aria-label': 'Favorite tools' }), E.style = h('div', { class: 'stylebar', role: 'toolbar', 'aria-label': 'Drawing style' })));
    E.dock = h('div', { class: 'dock', onscroll: () => this.dockFade(), onwheel: e => { if (E.dock.scrollWidth > E.dock.clientWidth) { e.preventDefault(); E.dock.scrollLeft += e.deltaY || e.deltaX; } } }); new ResizeObserver(() => { const r = E.stage.getBoundingClientRect(); document.documentElement.style.setProperty('--msg-b', innerHeight - r.bottom + 44 + 'px'); document.documentElement.style.setProperty('--msg-r', innerWidth - r.right + 78 + 'px'); }).observe(E.stage); this.buildCharts(); this.buildTop(); this.buildLeft(); this.buildReplay(); this.buildRail(); this.refresh(); this.syncBar(); this.buildFavs(); this.hint(); anim(this.el.work, [{ opacity: 0 }, { opacity: 1 }], 220);
  },
  dockFade() { const d = this.el.dock; d.classList.toggle('more-r', d.scrollLeft + d.clientWidth < d.scrollWidth - 4); },
  // Drag handle that resizes the side ('x') or bottom ('y') panel.
  grip(dir) {
    const S = this.settings, x = dir === 'x', g = h('div', { class: 'grip-' + dir, role: 'separator', 'aria-label': x ? 'Resize side panel' : 'Resize bottom panel' });
    g.onpointerdown = e => {
      if (e.button) return; e.preventDefault(); g.setPointerCapture(e.pointerId); const a = x ? e.clientX : e.clientY, from = x ? S.sideW : S.bottom ? S.botH : 0; let shut = false; this.resizing(x ? 'col-resize' : 'row-resize', g);
      g.onpointermove = m => {
        const v = from + a - (x ? m.clientX : m.clientY);
        if (x) { shut = v < 170; S.sideW = Math.max(250, Math.min(innerWidth * 0.45, v)); this.el.sideW.style.width = S.sideW + 'px'; this.el.sideW.style.opacity = shut ? 0.4 : ''; return; }
        // Pull up to open the panel, push down to close it.
        const open = v > 44; if (open !== S.bottom) { S.bottom = open; this.refresh(true); } if (open) { S.botH = Math.max(72, Math.min(innerHeight * 0.65, innerHeight - 330, v)); const t = this.el.bottom.querySelector('.tb'); if (t) t.style.height = S.botH + 'px'; }
      };
      g.onpointerup = g.onpointercancel = () => { g.onpointermove = null; this.resizing(); this.el.sideW.style.opacity = ''; if (x && shut) this.panel(this.side); this.saveSettings(); };
    };
    g.ondblclick = () => { if (x) { S.sideW = 284; this.el.sideW.style.width = '284px'; } else { S.bottom = !S.bottom; this.refresh(); } this.saveSettings(); }; return g;
  },
  // Borders between charts. Drag to resize, double-click for equal sizes, arrow keys work too.
  buildSplits() {
    const L = this.ses.layout, B = this.el.splits, s = (this.ses.split ??= {})[L] ??= { x: L === '3' ? 0.6 : 0.5, y: 0.5 }, hasX = L !== '1' && L !== '2h', hasY = L === '2h' || L === '3' || L === '4', home = { x: L === '3' ? 0.6 : 0.5, y: 0.5 };
    const apply = () => { const G = this.el.grid, f = v => `minmax(0,${v}fr) minmax(0,${1 - v}fr)`; G.style.gridTemplateColumns = hasX ? f(s.x) : ''; G.style.gridTemplateRows = hasY ? f(s.y) : ''; B.style.setProperty('--x', s.x * 100 + '%'); B.style.setProperty('--y', s.y * 100 + '%'); };
    const set = (k, v) => { const r = this.el.stage.getBoundingClientRect(), len = k === 'x' ? r.width : r.height, min = Math.min(0.4, (k === 'x' ? 220 : 130) / len); v = Math.max(min, Math.min(1 - min, v)); s[k] = Math.abs(v - home[k]) < 8 / len ? home[k] : v; };
    const bar = keys => { const e = h('div', { class: 'split ' + keys, role: 'separator', tabindex: 0, 'aria-label': keys === 'xy' ? 'Resize all charts' : 'Resize charts', 'aria-orientation': keys === 'y' ? 'horizontal' : 'vertical' });
      e.onpointerdown = d => { if (d.button) return; d.preventDefault(); e.setPointerCapture(d.pointerId); const r = this.el.stage.getBoundingClientRect(), ox = d.clientX - r.left - s.x * r.width, oy = d.clientY - r.top - s.y * r.height; this.resizing(keys === 'y' ? 'row-resize' : keys === 'x' ? 'col-resize' : 'move', e); e.onpointermove = m => { if (keys.includes('x')) set('x', (m.clientX - r.left - ox) / r.width); if (keys.includes('y')) set('y', (m.clientY - r.top - oy) / r.height); apply(); }; e.onpointerup = e.onpointercancel = () => { e.onpointermove = null; this.resizing(); this.touch(); }; };
      e.ondblclick = () => { const a = { ...s }; tween(210, k => { for (const q of keys) s[q] = a[q] + (home[q] - a[q]) * k; apply(); }, () => this.touch()); };
      e.onkeydown = v => { const q = { ArrowLeft: ['x', -1], ArrowRight: ['x', 1], ArrowUp: ['y', -1], ArrowDown: ['y', 1] }[v.key]; if (!q || !keys.includes(q[0])) return; v.preventDefault(); v.stopPropagation(); s[q[0]] = Math.max(0.12, Math.min(0.88, s[q[0]] + q[1] * 0.02)); apply(); this.touch(); }; return e; };
    put(B, hasX ? bar('x') : null, hasY ? bar('y') : null, hasX && hasY && L === '4' ? bar('xy') : null); B.className = 'splits s' + L; apply();
  },
  resizing(cursor, el) { document.body.classList.toggle('resizing', !!cursor); document.body.style.cursor = cursor || ''; document.querySelector('.held')?.classList.remove('held'); el?.classList.add('held'); },
  // Keep the other charts on the same moment while one is scrolled.
  syncScroll(src) { if (!this.settings.syncTime || this.charts.length < 2) return; const S = src.series, i = Math.floor(src.right), t = S.time(i) + (src.right - i) * S.tf.sec; for (const c of this.charts) if (c !== src) { const j = c.series.idx(t); c.kin = null; c.right = j + Math.max(0, Math.min(1, (t - c.series.time(j)) / c.series.tf.sec)); c.draw(); } },
  draftOrder() { if (!this.ses || this.side !== 'order' || (this.engine.positions.length && (this.otype || 'market') === 'market')) return null; const o = this.draft(this.oside || 'buy'); return o.price > 0 ? o : null; },
  moveDraft(ch) {
    const o = this.draft(this.oside || 'buy'), r = this.settings.risk, d = o.side === 'buy' ? 1 : -1, pip = this.meta.pip, E = this.engine;
    if (ch.price != null) { this.oprice = E.px(ch.price); const m = d > 0 ? E.ask : E.bid; this.otype = (this.oprice < m) === (d > 0) ? 'limit' : 'stop'; }
    for (const [k, on, s] of [['sl', 'useSl', -1], ['tp', 'useTp', 1]]) if (k in ch) { if (ch[k] == null) r[on] = false; else { const v = (ch[k] - o.price) * d * s / pip; if (v < 0.1) toast(k === 'sl' ? 'The stop loss belongs on the losing side of the entry' : 'The take profit belongs on the winning side of the entry', 'bad'); else r[k] = +v.toFixed(1); } }
    this.saveSettings(); this.buildSide(); this.drawAll();
  },
  tfItems() { const c = this.active.cfg, one = t => ({ label: t, on: t === c.tf, act: () => this.setTf(t) }), part = (n, l) => [{ head: n }, ...l.map(one)]; return [...(this.live ? part('Seconds', SEC_TFS) : []), ...part('Minutes', TFS.filter(t => t.endsWith('m'))), ...part('Hours', TFS.filter(t => t.endsWith('h'))), ...part('Days', ['D', 'W', 'M']), '-', { label: 'Custom...', act: () => this.askTf('') }]; },
  tfMenu(at) { menu(at, this.tfItems(), 'tfm'); },
  // Search for a market. In the backtest a market belongs to a session, so another one opens as a new session with the same settings.
  findMarket(q = '') {
    if (this.live) return this.live.symMenu(q); const s = this.ses; openPicker({ title: 'Backtest another market', q, current: s.symbol, list: this.metas.map(m => marketById(m.symbol)), side: id => this.years(id), pick: async id => {
      const old = this.list.find(x => x.symbol === id && x.start === s.start && x.end === s.end), m = this.metaOf(id), a = m.from ?? m.sections.m1.from; if (old) { location.hash = '#/chart/' + old.id; return toast(`Opened your ${id} session with the same dates`); }
      if (s.end - 5 * 86400 < a) return toast(`${id} starts later than this session ends`, 'bad'); const start = Math.max(s.start, a + 7 * 86400), now = Math.max(start, this.market.now); await this.createSession({ symbol: id, name: `${s.name.replace(/ \([A-Z0-9]+\)$/, '')} (${id})`, balance: s.balance, spread: +((this.meta.symbol === id ? s.spread : usualSpread(id) * m.pip)).toFixed(7), commission: s.commission, leverage: s.leverage, start, end: s.end, now }); toast(`New session in ${id} with the same dates and settings`);
    } });
  },
  years(id) { const m = this.metaOf(id), y = t => new Date(t * 1000).getUTCFullYear(), a = m.from ?? m.sections.m1.from, b = m.to ?? m.sections.m1.to; return { note: `${y(a)} to ${y(b)}` }; },
  axisMenu(ev, c, price, p) {
    const S = this.settings; this.activate(c);
    menu(ev, price ? [{ label: 'Fit prices automatically', key: 'Double-click', on: c.auto, act: () => { c.auto = !c.auto; c.draw(); } }, ...(this.live ? [...this.live.priceItems(p, c), ...this.live.axisItems(c)] : []), { label: 'Drag the chart up and down freely', on: S.freePan, act: () => { S.freePan = !S.freePan; this.saveSettings(); } }, '-', { label: `Copy ${c.fmt(p)}`, icon: 'copy', act: () => navigator.clipboard.writeText(c.fmt(p)).then(() => toast('Price copied'), () => toast('Copying is blocked here', 'bad')) }, { label: 'Show grid', on: S.chart.grid, act: () => { S.chart.grid = !S.chart.grid; this.saveSettings(); this.drawAll(); } }, { label: 'Chart settings...', icon: 'settings', act: () => this.openSettings() }]
      : [{ label: 'Reset zoom', key: 'Double-click', act: () => { c.barW = 8; c.scrollToLast(); } }, { label: 'Latest candle', key: 'End', act: () => c.scrollToLast() }, { label: 'Go to date...', icon: 'calendar', key: 'G', act: () => this.openGoto() }, { label: 'Scroll all charts together', on: S.syncTime, act: () => { S.syncTime = !S.syncTime; this.saveSettings(); this.syncScroll(c); } }, '-', { head: 'Time zone' }, ...ZONES.map(([z, t]) => ({ label: t, on: S.tz === z, act: () => { S.tz = z; this.zone = zone(z); this.saveSettings(); this.drawAll(); this.clock(); this.refresh(); } }))]);
  },
  focusMode() {
    const S = this.settings, W = this.el.work, on = S.focus = !S.focus, E = this.el, parts = [[E.top, 'height'], [E.rail, 'width'], [E.bottom, 'height']]; this.saveSettings(); this.focusDone?.();
    const apply = () => { this.focusDone = null; W.classList.toggle('focus', S.focus); this.buildReplay(); this.buildFavs(); };
    if (on) { toast('Focus mode. Press F to bring the panels back'); const run = parts.map(([e, k]) => [e, k, e.getBoundingClientRect()[k]]).filter(q => q[2]).map(([e, k, v]) => anim(e, [{ [k]: v + 'px', opacity: 1 }, { [k]: 0, opacity: 0 }], 190, { fill: 'forwards' })).filter(Boolean); const end = () => { if (this.focusDone !== end) return; apply(); run.forEach(a => a.cancel()); }; this.focusDone = end; run.length ? run[0].onfinish = end : end(); }
    else { apply(); for (const [e, k] of parts) { const v = e.getBoundingClientRect()[k]; if (v) anim(e, [{ [k]: 0, opacity: 0 }, { [k]: v + 'px', opacity: 1 }], 200); } }
  },
  maximize() { if (this.charts.length > 1) { const on = this.el.grid.classList.toggle('max'); this.el.splits.classList.toggle('off', on); for (const c of this.charts) anim(c.host, [{ opacity: 0.25, transform: `scale(${on ? 0.97 : 1.015})` }, { opacity: 1, transform: 'none' }], 210); } },
  buildCharts() {
    for (const c of this.charts) c.destroy();
    const n = LAYOUTS[this.ses.layout][1], G = this.el.grid; G.className = 'grid g' + this.ses.layout; put(G);
    this.charts = this.ses.charts.slice(0, n).map(cfg => { const d = h('div'); G.append(d); return new Chart(this, d, cfg); });
    this.activate(this.charts[0]); this.live?.charts(); this.buildSplits(); if (this.el.work.isConnected) anim(G, [{ opacity: 0.2 }, { opacity: 1 }], 210);
  },
  activate(c) { if (this.active === c && c.host.classList.contains('act')) return; this.active = c; this.live?.bind(c); for (const x of this.charts) x.host.classList.toggle('act', x === c && this.charts.length > 1); if (this.el.top?.children.length) { this.buildTop(); this.buildReplay(); } },
  drawAll() { for (const c of this.charts) c.draw(); },
  setCross(c) { this.cross = c; if (this.settings.syncCross && this.charts.length > 1) for (const x of this.charts) if (!c || x !== c.src) x.drawCross(); },
  setTf(id) { const tf = parseTf(id); if (!tf) return toast(this.live ? 'Use 1s, 5s, 10s, 15s, 30s, or minutes and hours like 7m or 6h' : 'Use minutes or hours below one day, like 7m, 45m or 6h', 'bad'); if (tf.sec < 60 && !this.live) return toast('The price files have 1-minute candles. Seconds are available in Live.', 'bad'); this.active.setTf(tf.id); this.touch(); this.buildTop(); this.buildReplay(); },
  buildTop() { const box = this.el.top; fadeState(box, () => this.buildTopNow()); slideMark(box.querySelector('.tfs'), 'tfs'); },
  buildTopNow() {
    const c = this.active.cfg, D = this.drawings, sec = parseTf(c.tf)?.sec < 60, base = [...(this.live ? ['5s', '15s'] : []), ...BAR_TFS], tfs = base.includes(c.tf) ? base : sec ? [c.tf, ...base] : [...base, c.tf];
    const types = at => menu(at, CTYPES.map(([k, t]) => ({ label: t, on: (c.type || 'candles') === k, act: () => { this.active.veil(); c.type = k; this.active.draw(); this.touch(); } }))), small = innerWidth <= 860;
    put(this.el.top, h('a', { class: 'ibtn', href: '#/sessions', title: 'Back to sessions' }, icon('back')), modeSwitch(this), h('button', { class: 'sym symb', title: this.live ? 'Change the market' : 'Backtest another market', 'aria-label': 'Market', onclick: () => this.findMarket() }, logo(this.live ? c.sym : this.meta.symbol), h('b', {}, this.live ? c.sym : this.meta.symbol), icon('down', 13)), h('i', { class: 'vr' }),
      h('div', { class: 'tfs' }, tfs.map(t => h('button', { class: (t === c.tf ? 'on' : '') + (t.endsWith('s') ? ' sec' : ''), 'aria-pressed': String(t === c.tf), onclick: () => this.setTf(t) }, t)), ibtn('down', 'All timeframes', e => this.tfMenu(e.currentTarget), '', 15)),
      h('i', { class: 'vr' }), ibtn('candles', 'Chart type', e => types(e.currentTarget), 'hs'),
      h('button', { class: 'tbtn', title: 'Indicators (I)', 'aria-label': 'Indicators', onclick: () => this.openIndicators() }, icon('indicators', 18), h('span', {}, 'Indicators')), h('button', { class: 'tbtn' + (c.indicators.some(i => i.type === 'htf' && !i.hidden) ? ' lit' : ''), title: 'Higher timeframe candles beside the chart', 'aria-label': 'Higher timeframe candles', onclick: () => this.htfEditor(this.active) }, 'HTF'), this.live ? null : h('a', { class: 'tbtn hs', href: '#/analytics', title: 'Results of this session', 'aria-label': 'Analytics', onclick: () => { this.filters = { ses: this.ses.id, side: 'all', tag: 'all', kz: 'all', range: 'all' }; } }, icon('chart', 18), h('span', {}, 'Analytics')),
      h('i', { class: 'vr' }), ibtn('undo', 'Undo drawing (Ctrl+Z)', () => D.undo(), D.undoS.length ? '' : 'mute'), ibtn('redo', 'Redo drawing (Ctrl+Y)', () => D.redo(), D.redoS.length ? 'hs' : 'mute hs'), this.el.dock, h('span', { class: 'sp' }), this.live ? null : h('span', { class: 'sname' }, this.ses.name), faceSwitch(),
      h('span', { class: 'small-only' }, (this.live ? this.live.rail().slice(0, 2) : [['order', 'Order', 'order'], ['journal', 'Journal', 'journal']]).map(([k, t, i]) => ibtn(i, t, () => this.panel(k), this.side === k ? 'on' : ''))),
      ibtn('layout', 'Chart layout', e => menu(e.currentTarget, [...Object.entries(LAYOUTS).map(([k, [t]]) => ({ label: t, on: this.ses.layout === k, act: () => { this.ses.layout = k; this.buildCharts(); this.buildTop(); this.touch(); } })), '-', { label: 'Enlarge this chart', key: 'Alt+Enter', on: this.el.grid.classList.contains('max'), act: () => this.maximize() }, { label: 'Scroll all charts together', on: this.settings.syncTime, act: () => { this.settings.syncTime = !this.settings.syncTime; this.saveSettings(); this.syncScroll(this.active); } }, { label: 'Sync crosshair', on: this.settings.syncCross, act: () => { this.settings.syncCross = !this.settings.syncCross; this.saveSettings(); } }]), 'hs'),
      ibtn('focus', 'Focus mode (F)', () => this.focusMode(), 'hs'), ibtn('camera', 'Save chart image', () => this.shot(), 'hs'), ibtn('settings', 'Settings', () => this.openSettings()), ibtn('more', 'More', e => menu(e.currentTarget, [...(small ? [{ label: 'Chart type...', icon: 'candles', act: () => types(this.el.top.lastChild) }, { label: 'Focus mode', icon: 'focus', act: () => this.focusMode() }, { label: 'Object tree', icon: 'layers', act: () => this.panel('objects') }, { label: 'Analytics', icon: 'chart', act: () => { location.hash = '#/analytics'; } }, { label: 'Save chart image', icon: 'camera', act: () => this.shot() }, '-'] : []), { label: 'Keyboard shortcuts', icon: 'keyboard', key: '?', act: () => this.openKeys() }, { label: this.settings.theme === 'dark' ? 'Light interface' : 'Dark interface', icon: 'moon', act: () => this.toggleTheme() }, { label: 'Full screen', icon: 'full', act: () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => toast('Full screen is blocked here')) }])));
  },

  // ---- tools
  presetOf(id) { const p = presetById(id, this.settings.presets), o = this.settings.presetOver[id]; return p && o ? { ...p, text: o.text ?? p.text, style: { ...p.style, ...o.style } } : p; },
  buildLeft() { const box = this.el.left; fadeState(box, () => this.buildLeftNow()); },
  buildLeftNow() {
    const S = this.settings, D = this.drawings, G = [['trend'], ['ray', 'hray', 'extended', 'hline', 'vline', 'cross', 'channel'], ['path', 'arrow', 'curve', 'ghost'], ['fib'], ['long', 'short'], ['rect', 'ellipse', 'triangle', 'brush', 'marker'], ['text', 'note', 'tag'], ['prange', 'measure', 'zoom']], cur = this.preset ? null : this.tool;
    this.grpSel ??= G.map(g => g[0]); const btn = k => h('button', { class: 'ibtn' + (cur === k ? ' on' : ''), title: TOOLS[k].name + (TOOLS[k].key ? ` (${TOOLS[k].key})` : ''), 'aria-label': TOOLS[k].name, 'aria-pressed': String(cur === k), onclick: () => this.setTool(cur === k ? 'cursor' : k) }, icon(k));
    const star = k => ({ star: S.fav.includes(k), onStar: v => this.setFav(k, v) });
    put(this.el.left, btn('cursor'), h('button', { class: 'ibtn ict' + (this.preset ? ' on' : ''), title: 'ICT presets: liquidity, FVG, order blocks', 'aria-label': 'ICT presets', onclick: e => this.ictMenu(e.currentTarget) }, 'ICT'), ...G.map((g, i) => { if (g.includes(cur)) this.grpSel[i] = cur; const more = at => menu(at, g.map(k => ({ icon: k, label: TOOLS[k].name, key: TOOLS[k].key, on: cur === k, act: () => this.setTool(k), ...star(k) })), 'side'); return h('div', { class: 'grp', oncontextmenu: e => { e.preventDefault(); if (g.length > 1) more(e.currentTarget); } }, btn(this.grpSel[i]), g.length > 1 ? h('button', { class: 'more', 'aria-label': 'More tools like ' + TOOLS[g[0]].name, onclick: e => more(e.currentTarget.parentElement) }) : null); }), h('hr'),
      ibtn('magnet', 'Magnet: snap to candle prices. Hold Ctrl to flip', () => { S.magnet = !S.magnet; this.saveSettings(); this.buildLeft(); }, S.magnet ? 'on' : ''), ibtn('edit', 'Keep the tool selected after drawing', () => { S.keepTool = !S.keepTool; this.saveSettings(); this.buildLeft(); }, S.keepTool ? 'on' : ''), ibtn(D.locked ? 'lock' : 'unlock', 'Lock all drawings', () => { D.locked = !D.locked; this.buildLeft(); }, D.locked ? 'on' : ''), ibtn(D.hidden ? 'eyeoff' : 'eye', 'Hide or show all drawings', () => { D.hidden = !D.hidden; this.select(null); this.buildLeft(); this.drawAll(); }, D.hidden ? 'on' : ''),
      ibtn('trash', 'Remove all drawings', async () => { const n = D.list.filter(d => !d.locked).length; if (!n) return toast('No drawings to remove'); if (await confirmBox('Remove drawings?', `${n} drawing${n > 1 ? 's' : ''} will be removed. You can undo this with Ctrl+Z.`, 'Remove', true)) { D.change(() => { D.list = D.list.filter(d => d.locked); }); this.select(null); } }), h('span', { class: 'sp' }), ibtn('star', 'Show or hide the favorites bar', () => { S.favBar = !S.favBar; this.saveSettings(); this.buildLeft(); this.buildFavs(); }, S.favBar ? 'on' : ''));
  },
  setFav(k, v) { const S = this.settings; S.fav = v ? [...S.fav, k] : S.fav.filter(x => x !== k); S.favBar ||= v; this.saveSettings(); this.buildFavs(); this.buildLeft(); },
  chipOf(p) { const s = p.style, c = s.color === 'auto' ? 'currentColor' : s.color; return p.type === 'rect' ? h('i', { class: 'pc-box', style: { borderColor: c, background: (s.fill || '#888888') + '44', borderStyle: s.dash ? 'dashed' : 'solid' } }) : p.type === 'path' || p.type === 'fib' || p.type === 'ellipse' ? h('span', { style: { color: c } }, icon(p.type, 16)) : h('i', { class: 'pc-line', style: { borderTopColor: c, borderTopStyle: s.dash ? 'dashed' : 'solid' } }); },
  ictMenu(at) {
    const S = this.settings, item = (q, mine) => { const p = this.presetOf(q.id), k = 'p:' + q.id; return h('div', { class: 'pre' + (this.preset?.id === q.id ? ' on' : '') }, h('button', { onclick: () => { closeMenu(); this.usePreset(q.id); } }, this.chipOf(p), h('span', {}, p.name)), mine ? ibtn('trash', 'Delete this preset', () => { S.presets = S.presets.filter(x => x.id !== q.id); this.setFav(k, false); closeMenu(); }, '', 14) : null, ibtn('star', 'Favorites bar', e => { const v = !S.fav.includes(k); e.currentTarget.classList.toggle('on', v); this.setFav(k, v); }, 'star' + (S.fav.includes(k) ? ' on' : ''), 14)); };
    menu(at, [h('div', { class: 'ictgrid' }, [...(S.presets.length ? [['My presets', S.presets, true]] : []), ...PRESETS].map(([t, l, mine]) => h('section', {}, h('h4', {}, t), l.map(q => item(q, mine))))), h('p', { class: 'dim tipline' }, 'Click a candle or gap and the preset fits itself. Or drag to draw it by hand.')], 'side ictmenu');
  },
  usePreset(id) { const p = this.presetOf(id); if (p) this.setTool(p.type, p); },
  buildFavs() { const box = this.el.fav; fadeState(box, () => this.buildFavsNow()); },
  buildFavsNow() {
    const F = this.el.fav, S = this.settings; F.style.display = S.favBar && S.fav.length ? '' : 'none';
    const grip = h('span', { class: 'grip', title: 'Drag to move' }, icon('grip', 18)), place = () => { if (S.favPos) { const w = F.offsetWidth || 300; F.style.left = Math.max(4, Math.min(S.favPos[0], innerWidth - w - 4)) + 'px'; F.style.top = Math.max(4, Math.min(S.favPos[1], innerHeight - 60)) + 'px'; F.style.right = F.style.transform = 'auto'; F.style.transform = 'none'; } };
    grip.onpointerdown = e => { const r = F.getBoundingClientRect(), dx = e.clientX - r.left, dy = e.clientY - r.top; grip.setPointerCapture(e.pointerId); grip.onpointermove = m => { if (!S.favPos && Math.hypot(m.clientX - e.clientX, m.clientY - e.clientY) < 6) return; if (F.classList.contains('docked')) { F.classList.remove('docked'); F.style.position = 'fixed'; this.el.work.classList.remove('dock-on'); } S.favPos = [m.clientX - dx, m.clientY - dy]; place(); }; grip.onpointerup = () => { grip.onpointermove = null; if (S.favPos) { F.style.position = ''; this.saveSettings(); this.buildFavs(); } }; };
    let n = 0;
    put(F, grip, S.fav.map(k => { if (k.startsWith('p:')) { const p = this.presetOf(k.slice(2)); if (!p) return null; n++; return h('button', { class: 'fp' + (this.preset?.id === p.id ? ' on' : ''), title: p.name + (n < 10 ? ` (Alt+${n})` : ''), 'aria-label': p.name, onclick: () => this.preset?.id === p.id ? this.setTool('cursor') : this.usePreset(p.id) }, this.chipOf(p), S.presets.some(x => x.id === p.id) ? p.name.slice(0, 12) : (p.text || p.name).split(' ')[0].slice(0, 6)); } return TOOLS[k] ? ibtn(k, TOOLS[k].name + (TOOLS[k].key ? ` (${TOOLS[k].key})` : ''), () => this.setTool(this.tool === k && !this.preset ? 'cursor' : k), this.tool === k && !this.preset ? 'on' : '', 18) : null; }));
    // Sits in the free part of the top bar when it fits, so it covers no candles. Drag it out to float, double-click the grip to put it back.
    const W = this.el.work, T = this.el.top; grip.ondblclick = () => { S.favPos = null; this.saveSettings(); this.buildFavs(); }; F.style.left = F.style.top = F.style.transform = ''; F.classList.remove('docked'); let docked = false;
    if (S.favBar && !S.favPos && !S.focus && innerWidth > 1100) { F.classList.add('docked'); this.el.dock.append(F); docked = this.el.dock.clientWidth >= Math.min(200, F.scrollWidth); }
    if (!docked) { F.classList.remove('docked'); W.append(F); place(); } W.classList.toggle('dock-on', docked || F.style.display === 'none'); this.dockFade();
  },
  setTool(k, preset = null) { this.endText(); this.tool = k; this.preset = preset; for (const c of this.charts) if (c.pending) { c.pending = null; c.draw(); } if (k !== 'cursor') this.select(null); this.buildLeft(); this.buildFavs(); this.hint(); },
  toolDone(always) { if (always || !this.settings.keepTool) this.setTool('cursor'); else this.hint(); },
  // Short instruction for the tool in hand.
  hint() {
    const t = this.tool, p = this.preset, n = TOOLS[t].n, H = this.el.hint, how = p?.snap ? ({ high: 'click near a high', low: 'click near a low', bar: 'click a candle to box it, or drag', wickh: 'click a candle to box its upper wick, or drag', wickl: 'click a candle to box its lower wick, or drag' }[p.snap] || 'click the middle candle of the gap, or drag') : p?.type === 'fib' ? 'drag from the start of the move to its end' : n === -1 ? 'click each turning point, then double-click to finish' : t === 'cut' ? 'click a candle and the replay goes back to it' : n === 3 ? 'click three points' : n === 2 ? 'click two points, or drag' : TOOLS[t].n === 0 ? 'drag to draw' : 'click to place';
    H.classList.toggle('show', t !== 'cursor'); if (t !== 'cursor') put(H, h('b', {}, p?.name || TOOLS[t].name), h('span', {}, how), h('kbd', {}, 'Esc'));
  },
  styleFor(t) { return { ...defaults(t), ...structuredClone(this.preset?.type === t ? this.preset.style : this.settings.styles[t] || {}) }; },
  addDrawing(d) { const p = this.preset; if (p && p.type === d.type) { d.preset = p.id; if (p.text && !d.text) d.text = p.text; } this.drawings.add(d); this.select(d); },
  select(d) { if (this.drawings.sel !== d) { this.drawings.sel = d; this.drawAll(); } this.syncBar(); },
  panelDirty() { if (this.side === 'objects') this.buildSide(); else if (this.live && this.side === 'size' && this.sized !== this.drawings.sel) this.buildSide(); this.sized = this.drawings.sel; },
  styleChange(d, ch, keep) { if (keep) { Object.assign(d.style, ch); this.drawAll(); } else this.drawings.change(() => Object.assign(d.style, ch)); if (!d.preset) { this.settings.styles[d.type] = { ...this.settings.styles[d.type], ...structuredClone(ch) }; this.saveSettings(); } this.touch(); },
  syncBar() {
    const B = this.el.style, D = this.drawings, d = D.sel; this.panelDirty(); if (this.el.top?.children.length) for (const [i, k] of [['Undo drawing (Ctrl+Z)', 'undoS'], ['Redo drawing (Ctrl+Y)', 'redoS']]) this.el.top.querySelector(`[data-tip="${i}"]`)?.classList.toggle('mute', !D[k].length);
    if (!d) { if (B.style.display !== 'none' && !B.inert) { B.inert = true; leave(B, [{ opacity: 1 }, { opacity: 0 }], 110, () => { B.getAnimations().forEach(a => a.cancel()); if (B.inert) B.style.display = 'none'; B.inert = false; }); } return; }
    if (B.style.display === 'none' || B.inert) { B.inert = false; B.getAnimations().forEach(a => a.cancel()); B.style.display = ''; anim(B, [{ opacity: 0, translate: '0 -6px' }, { opacity: 1, translate: '0 0' }], 160); }
    const st = d.style, ink = this.settings.chart.text, pos = d.type === 'long' || d.type === 'short', S = (k, title, o) => swatch(st[k], v => this.styleChange(d, { [k]: v }), { title, auto: ink, ...o }), bare = ['text', 'note', 'tag', 'prange', 'ghost'].includes(d.type), W = d.type === 'marker' ? [8, 14, 20, 28] : [1, 2, 3, 4];
    put(B, h('span', { class: 'nm' }, d.preset && this.presetOf(d.preset)?.name || TOOLS[d.type].name), pos ? h('button', { class: 'btn primary sm', onclick: () => this.live ? this.live.sizeFrom(d) : this.orderFromDrawing(d) }, this.live ? 'Position size' : 'Place order') : [
      bare ? null : S('color', d.type === 'rect' ? 'Border color' : 'Line color', { cls: 'ln' }), HAS_FILL.has(d.type) ? S('fill', 'Fill color', { alpha: st.alpha, onalpha: a => this.styleChange(d, { alpha: a }, true) }) : null,
      bare ? null : drop(W.map(w => [w, w + ' px', () => lineSample(Math.min(w, 8), 0)]), st.width, v => this.styleChange(d, { width: v }), { title: 'Line width' }), bare || d.type === 'marker' ? null : drop([[0, 'Solid', () => lineSample(1.5, 0)], [1, 'Dashed', () => lineSample(1.5, 1)], [2, 'Dotted', () => lineSample(1.5, 2)]], st.dash, v => this.styleChange(d, { dash: v }), { title: 'Line style' }),
      HAS_TEXT.has(d.type) ? [h('i', { class: 'vr' }), ibtn('text', d.text ? 'Edit text' : 'Add text', () => this.editText(d, this.active), '', 17), S('text', 'Text color', { glyph: 'A', cls: 'tx' }), drop([10, 11, 12, 14, 16, 20, 24, 32].map(x => [x, String(x)]), st.size, v => this.styleChange(d, { size: v }), { title: 'Text size' })] : null],
      h('i', { class: 'vr' }), pos ? null : ibtn('save', 'Presets', e => this.presetMenu(e.currentTarget, d), '', 17), ibtn('settings', 'All settings', () => this.editDrawing(d), '', 17), ibtn(d.locked ? 'lock' : 'unlock', d.locked ? 'Unlock' : 'Lock', () => { D.change(() => { d.locked = !d.locked; }); this.syncBar(); }, d.locked ? 'on' : '', 17), ibtn('trash', 'Delete (Del)', () => this.del(d), '', 17),
      ibtn('more', 'More', e => menu(e.currentTarget, [{ label: 'Duplicate', icon: 'copy', key: 'Ctrl+D', act: () => this.dup(d) }, { label: 'Bring to front', icon: 'layers', act: () => D.order(d, true) }, { label: 'Send to back', icon: 'layers', act: () => D.order(d, false) }, { label: 'Hide', icon: 'eyeoff', act: () => { D.change(() => { d.hidden = true; }); this.select(null); toast('Hidden. Bring it back from the object tree'); } }]), '', 17));
  },
  del(d) { if (d.locked) return toast('Unlock this drawing first'); this.drawings.remove(d); this.syncBar(); },
  presetMenu(at, d) {
    const S = this.settings, look = () => ({ text: d.text || '', style: structuredClone(d.style) }), p = d.preset && this.presetOf(d.preset), same = [...S.presets, ...PRESETS.flatMap(g => g[1])].filter(q => q.type === d.type);
    menu(at, [{ label: 'Save as my preset...', icon: 'plus', act: () => { const I = h('input', { value: d.text || TOOLS[d.type].name, maxLength: 40, autofocus: true }); modal('Save preset', field('Name', I), { width: 340, actions: [['Cancel', null], ['Save', () => { const n = I.value.trim(); if (!n) return false; const id = uid(); S.presets.push({ id, name: n, type: d.type, snap: p?.snap || null, ...look() }); this.setFav('p:' + id, true); toast(`"${n}" saved and added to your favorites bar`); }, 'primary']] }); } },
      p ? { label: `Use this look for every new "${p.name}"`, icon: 'check', act: () => { S.presetOver[d.preset] = look(); this.saveSettings(); this.buildFavs(); toast('Preset updated'); } } : null, p && S.presetOver[d.preset] ? { label: 'Reset preset to its original look', icon: 'undo', act: () => { delete S.presetOver[d.preset]; this.saveSettings(); this.buildFavs(); } } : null,
      ...(same.length ? ['-', { head: 'Turn this drawing into' }, ...same.map(q => ({ label: q.name, node: this.chipOf(q), on: q.id === d.preset, act: () => { const x = this.presetOf(q.id); this.drawings.change(() => { d.preset = q.id; d.text = x.text || ''; d.style = { ...defaults(d.type), ...structuredClone(x.style) }; }); this.syncBar(); } }))] : [])]);
  },
  dup(d, off = true) { const c = structuredClone(d), s = this.active.series, dy = off ? (this.active.hi - this.active.lo) * 0.04 : 0; c.locked = false; c.pts = c.pts.map(p => ({ t: d.type === 'hline' ? p.t : s.time(s.idx(p.t) + 4), p: +(p.p - dy).toFixed(5) })); if (c.tp != null) { c.tp = +(c.tp - dy).toFixed(5); c.sl = +(c.sl - dy).toFixed(5); } this.preset = null; this.addDrawing(c); },
  openDrawing(d, c) { ['text', 'note', 'tag'].includes(d.type) ? this.editText(d, c) : this.editDrawing(d); },
  // Type straight onto the chart. fresh: the drawing is only added once it has words.
  editText(d, c, fresh) {
    this.endText(); if (d.locked) return toast('Unlock this drawing first'); const q = labelAt(d, c), s = d.style, T = h('textarea', { class: 'inline', rows: 1, value: d.text || '', placeholder: 'Type here', 'aria-label': 'Text on the drawing', spellcheck: false }); this.editing = d; let over = false;
    const fit = () => { const L = T.value.split('\n'); T.style.height = L.length * s.size * 1.35 + 8 + 'px'; T.style.width = Math.max(90, Math.max(...L.map(l => l.length)) * s.size * 0.62 + 24) + 'px'; };
    Object.assign(T.style, { left: q.x + (['note', 'tag'].includes(d.type) ? 5 : 0) + 'px', top: q.y + 'px', font: `${s.bold ? 600 : 400} ${s.size}px/1.35 ${FONT}`, textAlign: q.align, transform: `translate(${q.align === 'right' ? '-100%' : q.align === 'center' ? '-50%' : '0'},${q.base === 'middle' ? '-50%' : q.base === 'bottom' ? '-100%' : '0'})` });
    const done = ok => { if (over) return; over = true; const v = T.value.trim(); T.remove(); this.editing = null; this.finishText = null; if (ok) { if (fresh) { if (v) { d.text = v; this.preset = null; this.addDrawing(d); } } else if (v !== (d.text || '')) this.drawings.change(() => { d.text = v; }); } this.drawAll(); this.syncBar(); };
    this.finishText = () => done(true); T.oninput = fit; T.onblur = () => done(true); T.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); done(true); } else if (e.key === 'Escape') done(false); };
    c.host.append(T); fit(); this.drawAll(); requestAnimationFrame(() => { T.focus(); T.select(); });
  },
  endText() { this.finishText?.(); },
  // Every change shows on the chart at once; Cancel puts the old look back.
  editDrawing(d) {
    const D = this.drawings, st = d.style, ink = this.settings.chart.text; let ok = false; D.hold(); const live = () => this.drawAll(), set = (k, v) => { st[k] = v; live(); }, sw = (k, t, o) => field(t, swatch(st[k], v => set(k, v), { title: t, auto: ink, cls: 'wide', ...o })), P = (get, put2) => h('input', { type: 'number', step: 10 ** -this.meta.digits, value: get().toFixed(this.meta.digits), oninput: e => { if (+e.target.value > 0) { put2(+e.target.value); live(); } } }), rows = [], bare = ['text', 'note', 'tag', 'prange', 'ghost', 'long', 'short'].includes(d.type), H = t => h('h3', { class: 'wide' }, t);
    if (HAS_TEXT.has(d.type)) rows.push(H('Text'), h('div', { class: 'wide' }, h('textarea', { rows: 2, value: d.text || '', placeholder: 'Words on the drawing', 'aria-label': 'Text', oninput: e => { d.text = e.target.value; live(); } })), sw('text', 'Text color'), field('Text size', h('input', { type: 'number', min: 8, max: 60, value: st.size, oninput: e => { if (+e.target.value >= 8 && +e.target.value <= 60) set('size', +e.target.value); } })), ...(['text', 'note', 'tag', 'path', 'curve'].includes(d.type) ? [] : [field('Across', seg([['left', 'Left'], ['center', 'Center'], ['right', 'Right']], st.h, v => set('h', v), 'Across')), field('Up and down', seg([['top', 'Top'], ['middle', 'Middle'], ['bottom', 'Bottom']], st.v, v => set('v', v), 'Up and down'))]), toggle('Bold', st.bold, v => set('bold', v)));
    if (!bare) rows.push(H('Look'), sw('color', d.type === 'rect' ? 'Border color' : 'Line color'), field('Line width', h('input', { type: 'number', min: 1, max: 40, value: st.width, oninput: e => { if (+e.target.value >= 1 && +e.target.value <= 40) set('width', +e.target.value); } })), field('Line style', seg([[0, 'Solid'], [1, 'Dashed'], [2, 'Dotted']], st.dash, v => set('dash', v), 'Line style')));
    if (HAS_FILL.has(d.type)) rows.push(sw('fill', 'Fill color', { alpha: st.alpha, onalpha: v => set('alpha', v) })); if (st.border !== undefined) rows.push(toggle('Show border', st.border, v => set('border', v))); if (st.mid !== undefined) rows.push(toggle('Midpoint line (50%)', st.mid, v => set('mid', v)), toggle('Extend to the right', st.ext, v => set('ext', v))); if (st.arrow !== undefined) rows.push(toggle(st.arrowL !== undefined ? 'Arrow at the end' : 'Arrow head', st.arrow, v => set('arrow', v))); if (st.arrowL !== undefined) rows.push(toggle('Arrow at the start', st.arrowL, v => set('arrowL', v)), toggle('Extend left', st.extL, v => set('extL', v)), toggle('Extend right', st.extR, v => set('extR', v)), toggle('Show pips, bars and angle', st.stats, v => set('stats', v)));
    if (d.type === 'fib') {
      const L = h('div', { class: 'levels wide' }), fill = () => flip(L, () => put(L, st.levels.map(l => h('div', { 'data-k': keyOf(l) }, h('input', { type: 'checkbox', checked: l.on, 'aria-label': 'Show level', onchange: e => { l.on = e.target.checked; live(); } }), h('input', { type: 'number', step: 0.01, value: l.v, 'aria-label': 'Level', oninput: e => { l.v = +e.target.value; live(); } }), swatch(l.color, v => { l.color = v; live(); }, { auto: ink }), ibtn('close', 'Remove level', () => { st.levels = st.levels.filter(x => x !== l); fill(); live(); }, '', 14))))); fill();
      rows.push(H('Levels'), L, h('div', { class: 'row wide' }, h('button', { class: 'chip', onclick: () => { st.levels.push({ v: 0.5, on: true, color: 'auto' }); fill(); live(); } }, 'Add level'), h('button', { class: 'chip', onclick: () => { st.levels = FIB.map(l => ({ ...l })); fill(); live(); } }, 'Reset levels')), toggle('Show prices', st.prices, v => set('prices', v)), toggle('Extend to the right', st.extend, v => set('extend', v)), toggle('Shade 0.62 to 0.79', st.zone, v => set('zone', v)));
    }
    if (d.tp != null) rows.push(field('Entry', P(() => d.pts[0].p, x => { d.pts[0].p = d.pts[1].p = x; })), field('Stop loss', P(() => d.sl, x => { d.sl = x; })), field('Take profit', P(() => d.tp, x => { d.tp = x; })));
    else if (!['brush', 'marker', 'vline'].includes(d.type) && d.pts.length < 4) rows.push(H('Price'), ...d.pts.map((p, i) => field(d.type === 'fib' ? (i ? 'Price at 0' : 'Price at 1') : d.pts.length > 1 ? `Point ${i + 1}` : 'Price', P(() => p.p, x => { p.p = x; }))));
    const m = modal(TOOLS[d.type].name, h('div', { class: 'form' }, rows), { width: 440, onclose: () => { if (!ok) D.revert(); this.syncBar(); }, actions: [['Cancel', null], ['Save', () => { if (d.tp != null && (d.tp - d.pts[0].p) * (d.pts[0].p - d.sl) <= 0) { toast('Entry must sit between stop loss and take profit', 'bad'); return false; } ok = true; D.commit(); if (!d.preset) { this.settings.styles[d.type] = structuredClone(st); this.saveSettings(); } }, 'primary']] }); m.box.parentElement.classList.add('clear');
  },

  // ---- replay
  buildReplay() {
    if (this.live) return this.live.bar(this.el.replay);
    const S = this.settings, R = this.el.replay, on = S.sessions.filter(s => s.on);
    const jump = s => h('button', { class: 'jump', title: `Next ${s.name} open, ${s.from} New York time. Shift+click for the previous one`, onclick: e => this.jump(s, e.shiftKey ? -1 : 1) }, h('i', { style: { background: s.color } }), s.name);
    put(R, ibtn('prev', 'Step back (Left arrow)', () => this.step(-1)), this.el.play = ibtn(this.playing ? 'pause' : 'play', this.playing ? 'Pause (Space)' : 'Play (Space)', () => this.toggle(), 'play'), ibtn('next', 'Step forward (Right arrow)', () => this.step(1)),
      drop([0.5, 1, 2, 4, 8, 15, 30].map(x => [x, x + '×']), S.speed, v => { S.speed = +v; this.saveSettings(); if (this.playing) { this.pause(); this.play(); } }, { title: 'Replay speed, candles per second' }), drop([['chart', `Step ${this.active.cfg.tf}`], ...TFS.slice(0, 11).map(t => [t, 'Step ' + t])], this.stepTf, v => { this.stepTf = this.ses.stepTf = v; this.touch(); }, { title: 'How far each step moves' }), h('i', { class: 'vr' }),
      on.map(jump), h('button', { class: 'jump', title: `Next trading day, ${this.dayOpen()} New York. Shift+click for the previous one`, onclick: e => this.go(this.liveTime(this.dayOpen(), e.shiftKey ? -1 : 1) ?? this.market.now) }, 'Next day'), h('i', { class: 'vr' }),
      this.el.clock = h('button', { class: 'clock', title: 'Go to a date and time (G)', onclick: () => this.openGoto() }, icon('calendar', 17), h('span')), this.el.kz = h('span', { class: 'kz' }), ibtn('dice', 'Random date in this session (R)', () => this.random(), '', 18), ibtn('cut', 'Select bar: go back to a candle you click (X)', () => this.setTool(this.tool === 'cut' ? 'cursor' : 'cut'), '', 18), h('span', { class: 'sp' }),
      h('div', { class: 'quick' }, h('button', { class: 'qs', title: 'Sell at market (Shift+S)', onclick: () => this.trade('sell') }, 'Sell', this.el.qs = h('b')), this.el.qr = h('button', { class: 'qr', title: 'Size, stop and target', onclick: () => this.panel('order') }), h('button', { class: 'qb', title: 'Buy at market (Shift+B)', onclick: () => this.trade('buy') }, 'Buy', this.el.qb = h('b'))), S.focus ? ibtn('focus', 'Leave focus mode (F)', () => this.focusMode(), 'on') : null);
    this.clock(); this.quick();
  },
  quick() { if (this.live) return; const E = this.engine, r = this.settings.risk; if (!this.el.qs) return; this.el.qs.textContent = E.bid.toFixed(this.meta.digits); this.el.qb.textContent = E.ask.toFixed(this.meta.digits); this.el.qr.textContent = r.mode === 'pct' ? r.pct + '%' : r.mode === 'usd' ? '$' + r.usd : r.lots + ' lots'; },
  // Index futures, metals and energy pause from 17:00 to 18:00.
  dayOpen() { return this.market.cal?.id === 'cme' ? '18:00' : '17:00'; },
  clockText() { return fmtFull(this.market.now, this.zone); },
  clock() { if (this.live) return this.live.clock(); if (!this.el.clock) return; this.el.clock.lastChild.textContent = this.clockText(); const s = mod(NY.local(this.market.now), 86400), k = this.settings.sessions.find(q => { const a = hm(q.from), b = hm(q.to) || 86400; return q.on && (a < b ? s >= a && s < b : s >= a || s < b); }), K = this.el.kz; if (K.dataset.k !== (k?.name || '')) { K.dataset.k = k?.name || ''; put(K, k ? [h('i', { style: { background: k.color } }), k.name] : null); K.style.display = k ? '' : 'none'; } if (!k) K.style.display = 'none'; },
  toggle() { this.playing ? this.pause() : this.play(); },
  play() {
    if (this.playing) return; if (this.market.now >= this.ses.end) return toast('This session has reached its end date. Extend it in Session settings.');
    this.playing = true; this.playIcon(); const tick = () => { if (!this.playing) return; const t0 = performance.now(); const go = this.step(1); if (go !== false && this.playing) this.timer = setTimeout(tick, Math.max(4, 1000 / this.settings.speed - (performance.now() - t0))); }; tick();
  },
  pause() { if (!this.playing) return; this.playing = false; clearTimeout(this.timer); this.playIcon(); this.touch(); },
  playIcon() { const b = this.el.play; if (!b) return; put(b, icon(this.playing ? 'pause' : 'play')); anim(b.firstChild, [{ transform: 'scale(.6)', opacity: 0.3 }, { transform: 'none', opacity: 1 }], 170); b.dataset.tip = this.playing ? 'Pause (Space)' : 'Play (Space)'; b.setAttribute('aria-label', b.dataset.tip); },
  tfStep() { return this.market.tf(this.stepTf === 'chart' ? this.active.cfg.tf : this.stepTf); },
  step(d) {
    const tf = this.tfStep(); if (d < 0) { this.pause(); const t = this.market.prev(tf); if (t == null || t < this.ses.start) return toast('This is the start of the session'); return this.rewind(t); }
    const t = this.market.next(tf); if (t == null || t > this.ses.end) { this.pause(); toast('End of the session reached'); return false; }
    return this.advance(t, true);
  },
  // Move forward through every minute so stops, targets and orders fill in order.
  advance(T, stepping) {
    const M = this.market, m = M.m1, E = this.engine, to = M.countAt(T); for (const c of this.charts) { c.beforeMove(); if (!stepping) c.veil(); }
    let i = M.cur, stop = false; const tk = M.tick, px = v => E.px(v * tk);
    while (i < to) {
      if (!E.positions.length && !E.orders.length) { i = to; break; }
      const ch = E.bar(m.t[i], px(m.o[i]), px(m.h[i]), px(m.l[i]), px(m.c[i])); i++;
      if (ch && E.events.length && this.settings.pauseOnFill && !stepping) { stop = true; break; }
    }
    const now = stop ? m.t[i - 1] + 60 : T; M.setNow(now); E.time = now; E.bid = px(m.c[M.cur - 1]);
    for (const c of this.charts) c.afterMove(!stepping);
    const ev = this.events(); if (ev && this.settings.pauseOnFill) this.pause(); this.clock(); this.refresh(true); this.touch();
    if (stop) toast(`Stopped at ${this.clockText()} because an order was filled or closed`);
  },
  events() {
    const E = this.engine.events; this.engine.events = [];
    for (const e of E) {
      if (e.kind === 'open' && e.pos.type !== 'market') toast(`${e.pos.side === 'buy' ? 'Buy' : 'Sell'} ${e.pos.type} filled at ${this.fp(e.pos.entry)}`);
      if (e.kind === 'close') toast(`${e.trade.reason}: ${usd(e.trade.pnl, true)}${e.trade.r != null ? `, ${e.trade.r} R` : ''}`, e.trade.pnl >= 0 ? 'good' : 'bad');
      if (e.kind === 'reject') toast('Order cancelled: not enough margin', 'bad');
    }
    return E.some(e => e.kind !== 'open' || e.pos.type !== 'market');
  },
  async rewind(T) {
    this.pause(); const M = this.market, E = this.engine, lost = E.lostBy(T);
    if (lost.changes && !await confirmBox('Go back in time?', lost.trades ? `${lost.trades} trade${lost.trades > 1 ? 's' : ''} opened or closed after ${fmtFull(T, this.zone)} will be undone, and your balance goes back to what it was then.` : `Order changes made after ${fmtFull(T, this.zone)} will be undone.`, 'Go back')) return;
    for (const c of this.charts) { c.beforeMove(); c.veil(); } const m = M.m1, px = v => E.px(v * M.tick);
    if (lost.changes || E.positions.length || E.orders.length) { const from = E.rewind(T); for (let i = M.countAt(from), n = M.countAt(T); i < n; i++) { if (!E.positions.length && !E.orders.length) break; E.bar(m.t[i], px(m.o[i]), px(m.h[i]), px(m.l[i]), px(m.c[i])); } E.events = []; }
    M.setNow(T); E.time = T; E.bid = px(m.c[Math.max(0, M.cur - 1)]);
    for (const c of this.charts) c.afterMove(true); this.clock(); this.refresh(); this.touch();
  },
  // date: a time typed by hand, moved on to the next open if the market was shut then.
  go(T, date) {
    this.pause(); const s = this.ses; if (date && !this.market.open(T)) { const n = this.market.nextOpen(T); if (n && n <= s.end) { T = n + 60; toast(`The market was closed then. Moved to the next open, ${fmtFull(n, this.zone)}`); } } if (T < s.start || T > s.end) { toast(`Outside this session (${fmtDate(this.zone.date(s.start))} to ${fmtDate(this.zone.date(s.end))}). Change the dates in Session settings.`, 'bad'); return; }
    if (T < this.market.now) return this.rewind(T); if (T > this.market.now) this.advance(T);
  },
  // The next (or previous) time of day at which the market is really trading: holidays are passed over.
  liveTime(hhmm, dir = 1, from = this.market.now) { let t = from; for (let k = 0; k < 12; k++) { t = nextNyTime(t, hhmm, dir); if (t == null || t > this.market.end) return null; if (this.market.open(t)) return t; } return null; },
  jump(s, dir) { const t = this.liveTime(s.from, dir); t ? this.go(t) : toast(dir > 0 ? 'That is the end of your price data' : 'That is the start of your price data'); },
  random() { const s = this.ses, a = s.start, b = s.end - 5 * 86400; if (b <= a) return toast('This session is too short'); const d = a + Math.random() * (b - a), t = this.liveTime((this.settings.sessions.find(x => x.name === 'New York') || this.settings.sessions[0]).from, 1, d); this.go(t ?? d); },
  openGoto() {
    if (this.live) return this.live.goto();
    const d = this.zone.date(this.market.now), v = { d: isoDate(d), t: fmtTime(d) }, z = this.zone, I = h('input', { type: 'date', value: v.d, min: isoDate(z.date(this.ses.start)), max: isoDate(z.date(this.ses.end)), autofocus: true, oninput: e => { v.d = e.target.value; } }), J = h('input', { type: 'time', value: v.t, oninput: e => { v.t = e.target.value; } });
    const at = () => { const x = Date.parse(`${v.d}T${v.t || '00:00'}Z`); return Number.isNaN(x) ? null : z.toUtc(x / 1000); };
    const m = modal('Go to date', h('div', { class: 'form' }, field('Date', I), field('Time (' + ZONES.find(x => x[0] === this.settings.tz)[1] + ')', J), h('div', { class: 'row wide' }, h('span', { class: 'dim' }, 'Or that day\'s open of'), ...this.settings.sessions.map(s => h('button', { class: 'chip', onclick: () => { const day = Date.parse(v.d + 'T00:00Z') / 1000; if (Number.isNaN(day)) return; m.close(); this.go(NY.toUtc(day + hm(s.from) - (hm(s.from) >= 61200 ? 86400 : 0)), true); } }, s.name))), h('p', { class: 'dim wide' }, `This session covers ${fmtDate(z.date(this.ses.start))} to ${fmtDate(z.date(this.ses.end))}.`)), { width: 440, actions: [['Random date', () => { this.random(); }], ['Go', () => { const t = at(); if (t == null) { toast('Pick a date', 'bad'); return false; } this.go(t, true); }, 'primary']] });
  },

  // ---- trading
  lots(entry, sl) { const r = this.settings.risk; if (r.mode === 'lots') return r.lots; if (sl == null) return 0; return this.engine.lotsForRisk(r.mode === 'pct' ? this.engine.balance * r.pct / 100 : r.usd, entry, sl); },
  positionInfo(d, chart) { if (this.live) return this.live.positionInfo(d, chart); const e = d.pts[0].p, l = this.lots(e, d.sl), c = this.engine.worth(e), f = l * (this.ses.commission || 0); return { lots: l.toFixed(2), risk: Math.round(Math.abs(e - d.sl) * l * c + f).toLocaleString('en-US'), reward: Math.round(Math.abs(d.tp - e) * l * c - f).toLocaleString('en-US') }; },
  submit(o) { const r = this.engine.place(o); if (r.error) { toast(r.error, 'bad'); return false; } this.engine.events = []; const p = r.position; toast(p ? `${p.side === 'buy' ? 'Bought' : 'Sold'} ${p.lots.toFixed(2)} lots at ${this.fp(p.entry)}` : `${o.side === 'buy' ? 'Buy' : 'Sell'} ${o.type} placed at ${this.fp(r.order.price)}`); this.tab = p ? 'pos' : 'ord'; this.refresh(); this.touch(); return true; },
  draft(side, type = this.otype || 'market', price = this.oprice) {
    const r = this.settings.risk, E = this.engine, d = side === 'buy' ? 1 : -1, entry = type === 'market' ? (d > 0 ? E.ask : E.bid) : price, sl = r.useSl ? E.px(entry - d * r.sl * this.meta.pip) : null, tp = r.useTp ? E.px(entry + d * r.tp * this.meta.pip) : null;
    return { side, type, price: entry, sl, tp, lots: this.lots(entry, sl), tag: this.otag || '' };
  },
  trade(side) { const o = this.draft(side); if (!o.lots && this.settings.risk.mode !== 'lots' && o.sl == null) return toast('Risk sizing needs a stop loss. Turn it on, or size in lots.', 'bad'); this.submit(o); },
  orderFromDrawing(d) {
    const side = d.type === 'long' ? 'buy' : 'sell', E = this.engine, m = side === 'buy' ? E.ask : E.bid, e = d.pts[0].p, near = Math.abs(e - m) <= 0.5 * this.meta.pip, type = near ? 'market' : (e < m) === (side === 'buy') ? 'limit' : 'stop';
    if (this.submit({ side, type, price: e, sl: d.sl, tp: d.tp, lots: this.lots(near ? m : e, d.sl), tag: this.otag || '' })) { this.drawings.remove(d); this.syncBar(); }
  },
  modifyOrder(id, ch) { if (this.live) return this.live.modify(id, ch); if (id === 'draft') return this.moveDraft(ch); const r = this.engine.modify(id, ch); if (r.error) toast(r.error, 'bad'); this.refresh(); this.drawAll(); this.touch(); },
  lineAction(b) { if (this.live) return this.live.lineAction(b); if (b.act === 'place') return this.trade(this.oside); if (b.act === 'close') this.closePos(b.id); else if (b.act === 'cancel') { this.engine.cancel(b.id); this.refresh(); this.drawAll(); this.touch(); } else if (b.act === 'clear') this.modifyOrder(b.id, { [b.k]: null }); },
  closePos(id, lots) { this.engine.close(id, lots); this.events(); this.refresh(); this.drawAll(); this.touch(); },
  orderItems(p) { const E = this.engine, up = p > E.ask, mk = (side, type) => ({ label: `${side === 'buy' ? 'Buy' : 'Sell'} ${type} at ${this.fp(p)}`, act: () => { const o = this.draft(side, type, p); if (!o.lots) return toast('Set a stop loss or a lot size in the order panel first', 'bad'); this.submit(o); } }); return up ? [mk('sell', 'limit'), mk('buy', 'stop')] : [mk('buy', 'limit'), mk('sell', 'stop')]; },
  priceMenu(ev, c, p) { menu(ev, [...(this.live ? this.live.priceItems(p, c) : this.orderItems(p)), '-', { label: 'Draw horizontal line here', icon: 'hline', act: () => this.addDrawing({ type: 'hline', pts: [{ t: c.series.t[c.series.n - 1], p }], style: this.styleFor('hline') }) }]); },
  chartMenu(ev, c, q, d) {
    const past = c.series.idx(q.t) < c.series.n - 1;
    menu(ev, [...(d ? [HAS_TEXT.has(d.type) ? { label: d.text ? 'Edit text' : 'Add text', icon: 'text', act: () => this.editText(d, c) } : null, { label: 'Drawing settings', icon: 'settings', act: () => this.editDrawing(d) }, { label: 'Duplicate', icon: 'copy', key: 'Ctrl+D', act: () => this.dup(d) }, { label: 'Delete drawing', icon: 'trash', key: 'Del', danger: true, act: () => this.del(d) }, '-'] : []), ...(this.live ? this.live.priceItems(d && (d.type === 'hline' || d.type === 'hray') ? d.pts[0].p : q.p, c) : this.orderItems(q.p)), '-', past && !this.live ? { label: 'Replay from this candle', icon: 'play', act: () => this.go(bucket(q.t, c.series.tf)[1]) } : null, { label: 'Reset chart view', act: () => { c.barW = 8; c.scrollToLast(); } }, { label: 'Indicators...', icon: 'indicators', act: () => this.openIndicators() }, { label: 'Chart settings...', icon: 'settings', act: () => this.openSettings() }]);
  },

  // ---- panels
  panel(k) {
    const S = this.settings, was = this.side, W = this.el.sideW, over = innerWidth <= 860, w = over ? W.offsetWidth || 330 : S.sideW; this.side = was === k ? '' : k; this.live ? this.touch() : this.saveSettings(); this.sideAnim?.cancel(); this.sideAnim = null;
    if (!this.side) { // slide shut, then clear
      this.drawAll(); this.buildRail(true); this.buildTop(); W.classList.add('sliding'); const done = () => { this.sideAnim = null; W.classList.remove('sliding'); if (!this.side) this.buildSide(); W.getAnimations().forEach(a => a.cancel()); };
      this.sideAnim = leave(W, over ? [{ transform: 'none' }, { transform: 'translateX(100%)' }] : [{ width: w + 'px' }, { width: 0 }], 180, done) || null; return;
    }
    this.buildRail(); this.buildTop(); this.drawAll();
    if (!was) { W.classList.add('sliding'); const a = this.sideAnim = anim(W, over ? [{ transform: 'translateX(100%)' }, { transform: 'none' }] : [{ width: 0 }, { width: w + 'px' }], 210); if (a) a.onfinish = a.oncancel = () => W.classList.remove('sliding'); else W.classList.remove('sliding'); } else anim(this.el.side, [{ opacity: 0, transform: 'translateX(10px)' }, { opacity: 1, transform: 'none' }], 180);
  },
  buildRail(keep) { const S = this.settings; fadeState(this.el.rail, () => put(this.el.rail, (this.live ? this.live.rail() : [['order', 'Order', 'order'], ['objects', 'Object tree', 'layers'], ['journal', 'Journal', 'journal']]).map(([k, t, i]) => h('button', { class: 'ibtn' + (this.side === k ? ' on' : ''), title: t, 'aria-label': t, 'aria-pressed': String(this.side === k), onclick: () => this.panel(k) }, icon(i, 20))))); if (!keep) this.buildSide(); },
  buildSide() {
    const S = this.settings, A = this.el.side, W = this.el.sideW; W.style.display = this.side ? '' : 'none'; W.style.width = S.sideW + 'px'; W.style.setProperty('--sw', S.sideW + 'px'); this.opSum = this.opEl = null; if (!this.side) return;
    if (this.live && this.side !== 'objects') return this.live.panel(A);
    if (this.side === 'order') return this.orderPanel(A);
    if (this.side === 'objects') { const D = this.drawings; flip(A, () => put(A, this.sideHead('Object tree'), D.list.length ? h('ul', { class: 'objs' }, [...D.list].reverse().map(d => h('li', { 'data-k': 'o' + d.id, class: D.sel === d ? 'on' : '' }, h('button', { onclick: () => { this.select(d); const c = this.active; if (d.type !== 'hline') c.scrollToTime(d.pts[0].t); } }, icon(d.type, 17), h('span', {}, d.text || TOOLS[d.type].name)), ibtn(d.hidden ? 'eyeoff' : 'eye', 'Show or hide', () => D.change(() => { d.hidden = !d.hidden; }), '', 15), ibtn('trash', 'Delete', () => { if (d.locked) return toast('Unlock this drawing first'); D.remove(d); this.syncBar(); }, '', 15)))) : h('p', { class: 'dim' }, 'Drawings you add to the chart are listed here.'))); return; }
    const E = this.engine, st = compute(E.closed, this.ses.balance);
    put(A, this.sideHead('Journal'), h('div', { class: 'mini' }, [['P&L', usd(st.net, true), pn(st.net)], ['Win rate', st.winRate.toFixed(0) + '%'], ['Profit factor', st.pf === Infinity ? '∞' : st.pf.toFixed(2)], ['Average R', st.nR ? st.avgR.toFixed(2) : 'None']].map(([a, b, c]) => h('div', {}, h('span', {}, a), h('b', { class: c || '' }, b)))), field('Session notes', h('textarea', { rows: 5, value: this.ses.notes || '', placeholder: 'What are you testing?', oninput: e => { this.ses.notes = e.target.value; this.touch(); } })), h('h3', {}, 'Recent trades'), E.closed.length ? h('ul', { class: 'jr' }, E.closed.slice(-30).reverse().map(t => h('li', {}, h('button', { onclick: () => editTrade(this, t, this.ses.id) }, h('b', { class: pn(t.pnl) }, usd(t.pnl, true)), h('span', {}, `${t.side === 'buy' ? 'Long' : 'Short'} ${t.lots.toFixed(2)}, ${fmtDate(NY.date(t.openT))}`), h('small', {}, t.tag || 'Add a setup and notes'))))) : h('p', { class: 'dim' }, 'Closed trades appear here so you can tag and review them.'));
  },
  sideHead(t) { return h('div', { class: 'sidehead' }, h('h2', {}, t), ibtn('close', 'Close panel', () => this.panel(this.side), '', 17)); },
  orderPanel(A) {
    const S = this.settings, r = S.risk, E = this.engine, m = this.meta; this.otype ??= 'market'; this.oside ??= 'buy'; this.oprice ??= E.bid;
    const num = (get, set, step, props) => h('input', { type: 'number', step, min: 0, value: get(), oninput: e => { const v = +e.target.value; if (v >= 0) { set(v); this.saveSettings(); sum(); this.drawAll(); } }, ...props }), re = () => this.orderPanel(A);
    const O = this.opEl = {}; const sum = this.opSum = () => { this.quick();
      const o = this.draft(this.oside), long = o.side === 'buy', c = E.worth(o.price || E.bid), risk = o.sl == null ? null : Math.abs(o.price - o.sl) * o.lots * c + o.lots * this.ses.commission, rew = o.tp == null ? null : Math.abs(o.tp - o.price) * o.lots * c - o.lots * this.ses.commission;
      O.bid.textContent = E.bid.toFixed(m.digits); O.ask.textContent = E.ask.toFixed(m.digits); O.slp && (O.slp.textContent = o.sl == null ? 'Off' : 'at ' + o.sl.toFixed(m.digits)); O.tpp && (O.tpp.textContent = o.tp == null ? 'Off' : 'at ' + o.tp.toFixed(m.digits));
      O.sum.replaceChildren(...[['Size', o.lots ? o.lots.toFixed(2) + ' lots' : 'Needs a stop loss'], ['Risk', risk == null ? 'No stop' : `${usd(risk)} (${(risk / E.balance * 100).toFixed(2)}%)`], ['Reward', rew == null ? 'No target' : usd(rew)], ['Risk/reward', risk && rew ? '1 : ' + (rew / risk).toFixed(2) : 'None'], ['Margin', usd(E.margin(o.lots, o.price || E.ask))]].map(([a, b]) => h('div', {}, h('span', {}, a), h('b', {}, b))));
      O.go.textContent = `${long ? 'Buy' : 'Sell'} ${o.lots ? o.lots.toFixed(2) : ''} ${this.otype === 'market' ? 'at market' : this.otype}`; O.go.className = 'btn big ' + (long ? 'buy' : 'sell');
    };
    put(A, this.sideHead('Order'), h('div', { class: 'sides' }, ...[['sell', 'Sell', 'bid'], ['buy', 'Buy', 'ask']].map(([k, t, q]) => h('button', { class: k + (this.oside === k ? ' on' : ''), 'aria-pressed': String(this.oside === k), onclick: () => { this.oside = k; re(); } }, h('span', {}, t), O[q] = h('b')))), seg([['market', 'Market'], ['limit', 'Limit'], ['stop', 'Stop']], this.otype, v => { this.otype = v; this.oprice = E.px(E.bid + (v === 'limit' ? -1 : 1) * (this.oside === 'buy' ? 1 : -1) * 5 * m.pip); re(); }, 'Order type'),
      this.otype !== 'market' ? field('Entry price', num(() => this.fp(this.oprice), v => { this.oprice = v; }, m.pip / 10)) : null,
      field('Size by', seg([['pct', 'Risk %'], ['usd', 'Risk $'], ['lots', 'Lots']], r.mode, v => { r.mode = v; this.saveSettings(); re(); }, 'Position size')), num(() => r[r.mode], v => { r[r.mode] = v; this.drawAll(); }, { pct: 0.25, usd: 50, lots: 0.01 }[r.mode], { 'aria-label': 'Size' }),
      h('div', { class: 'lv' }, toggle('Stop loss', r.useSl, v => { r.useSl = v; this.saveSettings(); re(); }), num(() => r.sl, v => { r.sl = v; }, 1, { disabled: !r.useSl, 'aria-label': 'Stop loss in ' + m.word }), h('small', {}, m.word + ' ', O.slp = h('span')) ), h('div', { class: 'lv' }, toggle('Take profit', r.useTp, v => { r.useTp = v; this.saveSettings(); re(); }), num(() => r.tp, v => { r.tp = v; }, 1, { disabled: !r.useTp, 'aria-label': 'Take profit in ' + m.word }), h('small', {}, m.word + ' ', O.tpp = h('span'))),
      h('div', { class: 'row' }, h('span', { class: 'dim' }, 'Target'), [1, 1.5, 2, 3].map(x => h('button', { class: 'chip', onclick: () => { r.tp = +(r.sl * x).toFixed(1); r.useTp = true; this.saveSettings(); re(); } }, x + 'R'))),
      field('Setup', select([['', 'Untagged'], ...S.tags], this.otag || '', v => { this.otag = v; })), O.sum = h('div', { class: 'sum' }), O.go = h('button', { onclick: () => this.trade(this.oside) }), h('p', { class: 'dim' }, 'You can also right-click the chart, or draw a long or short position and place it. Drag the lines to move stops and targets.')); sum();
  },
  refresh(quick) {
    const L = this.live, E = this.engine, B = this.el.bottom, S = this.settings, day = dayKey(this.market.now - 60), today = E.closed.filter(t => dayKey(t.closeT) === day).reduce((a, t) => a + t.pnl, 0), op = E.openPnl, key = [this.tab, S.bottom, E.positions.length, E.orders.length, E.closed.length, S.tz, L?.key0()].join(); this.quick();
    if (this.side === 'order') this.opSum?.(); else if (this.side === 'journal' && this.jn !== E.closed.length) this.buildSide(); this.jn = E.closed.length;
    const vals = L ? L.accValues() : [['Balance', usd(E.balance)], ['Equity', usd(E.equity)], ['Open P&L', usd(op, true), pn(op)], ['Today', usd(today, true), pn(today)]];
    // While replaying, only the numbers change: leave the rest of the panel alone.
    if (quick && key === this.botKey) { vals.forEach(([, v, c], i) => { const b = this.kv[i]; if (b.textContent !== v) { b.textContent = v; b.className = c || ''; } }); if (!(S.bottom && this.tab === 'pos' && (E.positions.length || L?.S.account?.positions.length))) return; }
    else {
      this.botKey = key; this.kv = vals.map(([, v, c]) => h('b', { class: c || '' }, v));
      const ranges = h('div', { class: 'ranges' }, [['1D', 1, '1m'], ['5D', 5, '5m'], ['1M', 30, '30m'], ['3M', 91, '1h'], ['6M', 182, '2h'], ['1Y', 365, 'D'], ['5Y', 1826, 'W'], ['All', 99999, 'M']].map(([t, d, tf]) => h('button', { title: `Last ${t}, ${tf} candles`, onclick: () => { this.setTf(tf); this.active.fit(this.market.now - d * 86400); } }, t)));
      const acc = h('div', { class: 'acc' }, h('div', { class: 'btabs', role: 'tablist' }, (L ? L.tabs() : [['pos', 'Positions', E.positions.length], ['ord', 'Orders', E.orders.length], ['his', 'History', E.closed.length]]).map(([k, t, n]) => h('button', { role: 'tab', 'aria-selected': String(this.tab === k && S.bottom), class: this.tab === k && S.bottom ? 'on' : '', onclick: () => { S.bottom = !(S.bottom && this.tab === k); this.tab = k; this.saveSettings(); this.refresh(); } }, t, n ? h('i', {}, n) : null))), h('span', { class: 'sp' }), vals.map(([a], i) => h('span', { class: 'kv' }, a, this.kv[i])), drop(ZONES, S.tz, v => { S.tz = v; this.zone = zone(v); this.saveSettings(); this.drawAll(); this.clock(); this.refresh(); }, { title: 'Time zone of the chart' }), ibtn('down', S.bottom ? 'Hide this panel' : 'Show this panel', () => { S.bottom = !S.bottom; this.saveSettings(); this.refresh(); }, S.bottom ? '' : 'up180', 16));
      const y = B.querySelector('.tb')?.scrollTop || 0; const old = B.querySelector('.tb:not(.shut)'), grow = S.bottom && !old && !quick && this.kvs;
      put(B, ranges, acc, S.bottom ? h('div', { class: 'tb tablewrap', style: { height: S.botH + 'px' } }) : old && !quick ? old : null); slideMark(B.querySelector('.btabs'), 'btabs'); const tb = B.querySelector('.tb');
      if (!S.bottom && tb) { tb.classList.add('shut'); tb.inert = true; leave(tb, [{ height: tb.offsetHeight + 'px', opacity: 1 }, { height: 0, opacity: 0 }], 180, () => tb.remove()); } else if (grow) anim(tb, [{ height: 0, opacity: 0 }, { height: S.botH + 'px', opacity: 1 }], 200);
      if (this.kvs) this.kv.forEach((b, i) => { if (this.kvs[i] !== b.textContent && i !== 2) anim(b, [{ opacity: 0.2, transform: 'translateY(4px)' }, { opacity: 1, transform: 'none' }], 240); }); this.kvs = this.kv.map(b => b.textContent); if (S.bottom) { put(tb, this.botTable()); tb.scrollTop = y; if (this.tabWas !== this.tab) anim(tb.firstChild, [{ opacity: 0 }, { opacity: 1 }], 170); this.tabWas = this.tab; } if (!quick) this.drawAll(); return;
    }
    if (!document.activeElement?.classList.contains('cell')) put(B.querySelector('.tb'), this.botTable());
  },
  botTable() {
    if (this.live) return this.live.table();
    const E = this.engine, f = p => p == null ? '' : this.fp(p), D = t => { const d = this.zone.date(t); return `${fmtDate(d)} ${fmtTime(d)}`; }, sd = x => h('span', { class: 'side ' + x.side }, x.side === 'buy' ? 'Long' : 'Short'), td = (v, c) => h('td', { class: c ?? 'num' }, v), T = (head, rows, none) => rows.length ? h('table', {}, h('thead', {}, h('tr', {}, head.map((x, i) => h('th', { class: i > 1 ? 'num' : '' }, x)))), h('tbody', {}, rows)) : h('p', { class: 'none' }, none);
    const lvl = (x, k) => h('td', { class: 'num' }, h('input', { class: 'cell', type: 'number', step: 'any', placeholder: 'None', value: f(x[k]), 'aria-label': k === 'sl' ? 'Stop loss' : 'Take profit', onchange: e => this.modifyOrder(x.id, { [k]: e.target.value ? +e.target.value : null }) }));
    return this.tab === 'pos' ? T(['Side', 'Opened', 'Lots', 'Entry', 'Stop loss', 'Take profit', this.meta.word === 'points' ? 'Points' : 'Pips', 'P&L', ''], E.positions.map(p => { const v = E.floating(p), be = p.side === 'buy' ? E.bid > p.entry : E.ask < p.entry; return h('tr', {}, td(sd(p), ''), td(D(p.openT), ''), td(p.lots.toFixed(2)), td(f(p.entry)), lvl(p, 'sl'), lvl(p, 'tp'), td(((E.exitPrice(p) - p.entry) * (p.side === 'buy' ? 1 : -1) / this.meta.pip).toFixed(1)), td(usd(v, true), 'num ' + pn(v)), td([h('button', { class: 'chip', disabled: !be, title: be ? 'Move the stop to entry' : 'Only once the trade is in profit', onclick: () => this.modifyOrder(p.id, { sl: p.entry }) }, 'Breakeven'), h('button', { class: 'chip', disabled: p.lots < 0.02, onclick: () => this.closePos(p.id, Math.round(p.lots * 50) / 100) }, 'Close half'), h('button', { class: 'chip', onclick: () => this.closePos(p.id) }, 'Close')], 'acts')); }), 'No open positions') : this.tab === 'ord' ? T(['Order', 'Placed', 'Lots', 'Price', 'Stop loss', 'Take profit', ''], E.orders.map(o => h('tr', {}, td(`${o.side === 'buy' ? 'Buy' : 'Sell'} ${o.type}`, ''), td(D(o.created), ''), td(o.lots.toFixed(2)), td(f(o.price)), lvl(o, 'sl'), lvl(o, 'tp'), td(h('button', { class: 'chip', onclick: () => this.lineAction({ act: 'cancel', id: o.id }) }, 'Cancel'), 'acts'))), 'No pending orders')
      : T(['Side', 'Opened', 'Closed', 'Lots', 'Entry', 'Exit', 'P&L', 'R', 'Closed by', 'Setup', ''], E.closed.slice(-200).reverse().map(t => h('tr', {}, td(sd(t), ''), td(D(t.openT), ''), td(D(t.closeT)), td(t.lots.toFixed(2)), td(f(t.entry)), td(f(t.exit)), td(usd(t.pnl, true), 'num ' + pn(t.pnl)), td(t.r == null ? '' : t.r.toFixed(2)), td(t.reason), td(t.tag || ''), td([h('button', { class: 'chip', onclick: () => editTrade(this, t, this.ses.id) }, 'Notes'), h('button', { class: 'chip', onclick: () => this.active.scrollToTime(t.openT) }, 'Show')], 'acts'))), 'No closed trades yet');
  },

  // ---- dialogs
  // An indicator is either on the chart or in the list, never both. Its row travels between the two.
  openIndicators() {
    const c = this.active, L = h('div', { class: 'inds' }), many = new Set(['ema', 'sma']); let q = '';
    const search = h('input', { type: 'search', class: 'indsearch', placeholder: 'Search indicators', 'aria-label': 'Search indicators', autofocus: true, oninput: e => { q = e.target.value.trim().toLowerCase(); flip(L, fill); } });
    const set = (list, alias) => { c.veil(); c.cfg.indicators = list; c.buildLegend(); c.draw(); this.touch(); flip(L, fill, alias); };
    const add = type => { const ind = makeIndicator(type); set([...c.cfg.indicators, ind], { ['i' + ind.id]: 'd' + type }); if (type === 'htf') c.glideToLast(); }, drop1 = ind => set(c.cfg.indicators.filter(x => x !== ind), { ['d' + ind.type]: 'i' + ind.id });
    const apply = types => { const old = c.cfg.indicators, list = types.map(t => old.find(i => i.type === t) || makeIndicator(t)), a = {}; for (const i of list) if (!old.includes(i)) a['i' + i.id] = 'd' + i.type; for (const i of old) if (!list.includes(i)) a['d' + i.type] = 'i' + i.id; set(list, a); if (types.includes('htf')) c.glideToLast(); };
    const fill = () => {
      const on = c.cfg.indicators, has = new Set(on.map(i => i.type)), hit = t => t.toLowerCase().includes(q), mine = on.filter(i => hit(indLabel(i))), g = {}; for (const [k, d] of Object.entries(DEFS)) if (!has.has(k) && hit(d.name)) (g[d.group] ??= []).push([k, d]);
      const sets = q ? null : [h('h3', { 'data-k': 'h-sets' }, 'Ready-made sets'), h('div', { class: 'tpls' }, TEMPLATES.map(([n, t, k]) => h('button', { class: on.map(i => i.type).sort().join() === [...k].sort().join() ? 'on' : '', onclick: () => apply(k) }, h('b', {}, n), h('span', {}, t))))];
      put(L, sets, mine.length ? [h('h3', { 'data-k': 'h-on' }, 'On this chart', h('i', { class: 'cnt' }, on.length)), h('div', { class: 'indcard' }, mine.map(i => h('div', { class: 'indrow' + (i.hidden ? ' off' : ''), 'data-k': 'i' + i.id }, h('span', {}, indLabel(i)), many.has(i.type) ? ibtn('plus', `Add another ${DEFS[i.type].name}`, () => add(i.type), '', 16) : null, ibtn(i.hidden ? 'eyeoff' : 'eye', i.hidden ? 'Show' : 'Hide', () => { i.hidden = !i.hidden; set(on); }, '', 16), ibtn('settings', 'Settings', () => this.editIndicator(c, i, () => flip(L, fill)), '', 16), ibtn('trash', 'Remove', () => drop1(i), '', 16))))] : null,
        Object.entries(g).map(([n, a]) => [h('h3', { 'data-k': 'h-' + n }, n), ...a.map(([k, d]) => h('div', { class: 'indrow av', 'data-k': 'd' + k, onclick: () => add(k) }, h('span', {}, d.name), h('button', { class: 'chip', 'aria-label': 'Add ' + d.name, onclick: e => { e.stopPropagation(); add(k); } }, icon('plus', 13), 'Add')))]),
        !mine.length && !Object.keys(g).length ? h('p', { class: 'none' }, `Nothing matches "${q}"`) : !q && !Object.keys(g).length ? h('p', { class: 'none' }, 'Every indicator is on the chart') : null);
    };
    fill(); modal('Indicators', h('div', {}, search, L), { width: 560 }); L.parentElement.parentElement.classList.add('tall');
  },
  editIndicator(c, ind, after) {
    if (ind.type === 'htf') return this.htfEditor(c, after);
    const v = { ...ind.p }, d = DEFS[ind.type], el = p => p.type === 'check' ? toggle(p.label, v[p.k], x => { v[p.k] = x; }) : field(p.label, p.type === 'select' ? select(p.opts, v[p.k], x => { v[p.k] = x; }) : p.type === 'color' ? swatch(v[p.k], x => { v[p.k] = x; }, { title: p.label, cls: 'wide' }) : h('input', { type: p.type, value: v[p.k], min: p.min, max: p.max, step: p.step, oninput: e => { v[p.k] = p.type === 'number' ? +e.target.value : e.target.value; } }));
    modal(d.name, h('div', { class: 'form' }, d.params.map(el), d.note ? h('p', { class: 'dim wide' }, d.note) : null), { width: 440, actions: [['Cancel', null], ['Save', () => { for (const p of d.params) if (p.type === 'number') { let x = Number.isFinite(v[p.k]) ? v[p.k] : p.def; x = Math.min(p.max, Math.max(p.min, x)); v[p.k] = p.step === 1 ? Math.round(x) : x; } c.veil(); ind.p = v; c.fvgKey = null; c.buildLegend(); c.draw(); this.touch(); after?.(); }, 'primary']] });
  },
  tfOpts(auto) { return [['auto', auto], ...TFS.slice(1).map(t => [t, t]), ['custom', 'Custom...']]; },
  // Click on a timeframe name beside the chart to change it right there.
  htfMenu(at, c, ind, k) {
    const g = ind.p.groups[k], set = tf => { g.tf = tf; c.buildLegend(); c.draw(); this.touch(); }, a = structuredClone(ind); a.p.groups[k].tf = 'auto';
    menu(at, [...this.tfOpts(`Auto (${groupTfs(a, c.series.tf.sec)[k]})`).map(([v, t]) => ({ label: t, on: g.tf === v, act: () => v === 'custom' ? this.askTf('', set) : set(v) })), '-', { label: 'All settings...', icon: 'settings', act: () => this.htfEditor(c) }]);
  },
  // Live editor: every change shows on the chart straight away, Cancel restores.
  htfEditor(c, after) {
    let ind = c.cfg.indicators.find(i => i.type === 'htf'); const old = ind && structuredClone(ind); if (!ind) { ind = makeIndicator('htf'); c.cfg.indicators.push(ind); } ind.hidden = false; let ok = false;
    const p = ind.p, box = h('div', { class: 'htfed' }), upd = scroll => { c.buildLegend(); scroll && c.follow !== false ? c.scrollToLast() : c.draw(); }, num = (o, k, a, b, label) => h('input', { type: 'number', min: a, max: b, value: o[k], 'aria-label': label, oninput: e => { const v = Math.round(+e.target.value); if (v >= a && v <= b) { o[k] = v; upd(true); } } }), T = (k, t) => toggle(t, p[k], v => { p[k] = v; upd(); });
    const sets = [['Auto', ['auto', 'auto']], ['15m + 1h', ['15m', '1h']], ['1h + 4h', ['1h', '4h']], ['4h + D', ['4h', 'D']], ['D + W', ['D', 'W']], ['15m + 1h + 4h', ['15m', '1h', '4h']]];
    const fill = () => flip(box, build), build = () => { const now = groupTfs(ind, c.series.tf.sec); put(box,
      h('div', { class: 'row' }, sets.map(([n, l]) => h('button', { class: 'chip', onclick: () => { p.groups = l.map((tf, i) => ({ tf, count: i ? (l.length > 2 && i === 1 ? 2 : 1) : 4, w: [16, 34, 34][i], on: true })); fill(); upd(true); } }, n))),
      h('div', { class: 'gr head' }, ['Show', 'Timeframe', 'Candles', 'Width', ''].map(t => h('span', {}, t))),
      p.groups.map((g, i) => h('div', { class: 'gr', 'data-k': keyOf(g) }, h('input', { type: 'checkbox', checked: g.on, 'aria-label': 'Show this group', onchange: e => { g.on = e.target.checked; fill(); upd(true); } }), select([...this.tfOpts(`Auto (${now[i]})`), ...(TFS.includes(g.tf) || g.tf === 'auto' ? [] : [[g.tf, g.tf]])], g.tf, v => { if (v === 'custom') { fill(); this.askTf('', tf => { g.tf = tf; fill(); upd(); }); } else { g.tf = v; fill(); upd(); } }, { 'aria-label': 'Timeframe' }), num(g, 'count', 1, 30, 'Number of candles'), num(g, 'w', 3, 80, 'Candle width'), ibtn('trash', 'Remove', () => { p.groups.splice(i, 1); fill(); upd(true); }, p.groups.length < 2 ? 'mute' : '', 15))),
      p.groups.length < MAX_GROUPS ? h('button', { class: 'chip', onclick: () => { p.groups.push({ tf: 'auto', count: 1, w: 34, on: true }); fill(); upd(true); } }, icon('plus', 14), 'Add timeframe') : null,
      h('div', { class: 'form' }, field('Position', seg([['price', 'Next to price'], ['edge', 'Right edge']], p.place, v => { p.place = v; upd(true); }, 'Position')), field('Space before them', num(p, 'offset', 0, 400, 'Space before the candles')), T('labels', 'Timeframe names'), T('clock', 'Time left in the candle'), T('open', 'Line at the current open'), T('prev', 'Previous candle high and low'), T('gaps', 'Shade fair value gaps'), T('div', 'Mark each candle on the chart'), T('fit', 'Fit the price scale to them'), toggle('Own colors', p.own, v => { p.own = v; fill(); upd(); }), p.own ? [field('Up', swatch(p.up, v => { p.up = v; upd(); }, { cls: 'wide' })), field('Down', swatch(p.down, v => { p.down = v; upd(); }, { cls: 'wide' }))] : null)); };
    fill(); upd(true);
    modal('Higher timeframe candles', box, { width: 460, onclose: () => { if (!ok) { c.cfg.indicators = old ? c.cfg.indicators.map(i => i === ind ? old : i) : c.cfg.indicators.filter(i => i !== ind); upd(true); } this.buildTop(); this.buildFavs(); this.touch(); after?.(); }, actions: [['Turn off', () => { ok = true; c.cfg.indicators = c.cfg.indicators.filter(i => i !== ind); upd(true); }], ['Cancel', null], ['Done', () => { ok = true; }, 'primary']] }).box.parentElement.classList.add('clear');
  },
  openSettings(tab = 'chart') {
    const S = this.settings, v = structuredClone({ chart: S.chart, sessions: S.sessions, opens: S.opens, tags: S.tags, markers: S.markers, pauseOnFill: S.pauseOnFill, freePan: S.freePan, hideHolidays: S.hideHolidays }), box = h('div', { class: 'setbox' });
    const time = (o, k, l) => h('input', { type: 'time', value: o[k], 'aria-label': l, oninput: e => { if (e.target.value) o[k] = e.target.value; } }), C = (k, t) => field(t, swatch(v.chart[k], x => { v.chart[k] = x; }, { title: t, cls: 'wide' }));
    const pages = {
      chart: () => [h('div', { class: 'row themes' }, Object.entries(THEMES).map(([n, t]) => h('button', { class: 'theme' + (t.bg === v.chart.bg && t.up === v.chart.up ? ' on' : ''), onclick: () => { v.chart = { ...t }; show(); } }, h('i', { style: { background: t.bg } }, h('b', { style: { background: t.up, borderColor: t.upBorder } }), h('b', { style: { background: t.down, borderColor: t.downBorder } })), n))), h('div', { class: 'form three' }, C('bg', 'Background'), C('text', 'Text and lines'), C('gridColor', 'Grid'), C('up', 'Up candle'), C('upBorder', 'Up border'), C('upWick', 'Up wick'), C('down', 'Down candle'), C('downBorder', 'Down border'), C('downWick', 'Down wick')), h('div', { class: 'checks' }, toggle('Show grid', v.chart.grid, x => { v.chart.grid = x; }), toggle('Line at the last price', v.chart.lastLine, x => { v.chart.lastLine = x; }), toggle('Drag the chart up and down freely (turns off auto-fit)', v.freePan, x => { v.freePan = x; }), toggle('Leave out holiday sessions such as Christmas Day', v.hideHolidays, x => { v.hideHolidays = x; }))],
      opens: () => [h('p', { class: 'dim' }, 'Lines drawn from these New York times across the trading day, on charts up to 1h.'), h('div', { class: 'sesrows opens' }, v.opens.map(o => h('div', { 'data-k': keyOf(o) }, h('input', { type: 'checkbox', checked: o.on, 'aria-label': 'Show ' + o.name, onchange: e => { o.on = e.target.checked; } }), h('input', { value: o.name, 'aria-label': 'Name', oninput: e => { o.name = e.target.value; } }), time(o, 'time', 'Time'), swatch(o.color, x => { o.color = x; }), ibtn('trash', 'Remove', () => { v.opens = v.opens.filter(x => x !== o); show(); }, '', 15)))), h('button', { class: 'chip', onclick: () => { v.opens.push({ name: 'My open', time: '07:00', on: true, color: '#1f5eff' }); show(); } }, icon('plus', 14), 'Add an open')],
      sessions: () => [h('p', { class: 'dim' }, 'New York time. Used by the jump buttons, session boxes and analytics. London and New York start as the ICT killzones.'), h('div', { class: 'sesrows' }, v.sessions.map(o => h('div', {}, h('input', { type: 'checkbox', checked: o.on, 'aria-label': 'Show ' + o.name, onchange: e => { o.on = e.target.checked; } }), h('input', { value: o.name, 'aria-label': 'Name', oninput: e => { o.name = e.target.value; } }), time(o, 'from', 'From'), time(o, 'to', 'To'), swatch(o.color, x => { o.color = x; }))))],
      trading: () => [h('div', { class: 'checks' }, toggle('Pause when an order fills or closes', v.pauseOnFill, x => { v.pauseOnFill = x; }), toggle('Show my trades on the chart', v.markers, x => { v.markers = x; })), field('Setups you can tag trades with, one per line', h('textarea', { rows: 8, value: v.tags.join('\n'), oninput: e => { v.tags = e.target.value.split('\n').map(x => x.trim()).filter(Boolean); } }))],
    }, show = () => { const same = box.dataset.tab === tab; box.dataset.tab = tab; same ? flip(box, () => put(box, pages[tab]())) : (put(box, pages[tab]()), appear(box, 5)); };
    show(); modal('Settings', h('div', {}, seg([['chart', 'Chart'], ['opens', 'Key opens'], ['sessions', 'Sessions'], ['trading', 'Trading']], tab, t => { tab = t; show(); }, 'Settings section'), box), { width: 580, actions: [['Cancel', null], ['Save', async () => { for (const c of this.ses ? this.charts : []) c.veil(260); const re = v.hideHolidays !== S.hideHolidays; Object.assign(S, v); this.saveSettings(); if (re && this.market) { await this.flush(); await api('settings', 'PUT', S); location.reload(); return; } if (this.ses) { this.buildReplay(); this.buildSide(); this.drawAll(); } else this.route(); }, 'primary']] });
  },
  openKeys() {
    const G = [this.live ? ['Live', [['↑ / ↓', 'Next market'], ['← / →', 'Scroll'], ['Space', 'Latest candle'], ['A to Z', 'Search a market']]] : ['Replay', [['Space', 'Play or pause'], ['→ / ←', 'Step forward or back'], ['L, N, A', 'Next London, New York, Asia open'], ['Shift + L, N, A', 'Previous open'], ['X', 'Select bar'], ['G', 'Go to date'], ['R', 'Random date']]],
      ['Chart', [['0-9', 'Type a timeframe'], ['+ / -', 'Zoom'], ['Page up / down', 'Scroll'], ['End', 'Latest candle'], ['F', 'Focus mode'], ['I', 'Indicators'], ['Alt + Enter', 'Enlarge one chart']]],
      ['Drawing', [['Alt + T', 'Trend line'], ['Alt + H, J, V', 'Horizontal, ray, vertical'], ['Alt + F, R', 'Fib, rectangle'], ['Alt + P, G', 'Price path, ghost candles'], ['Alt + 1 to 9', 'Presets on the favorites bar'], ['Shift', 'Flat, upright or 45° line'], ['Shift + drag', 'Measure'], ['Enter / Esc', 'Finish a path / cancel']]],
      ['Editing and trading', [['Ctrl + Z, Y', 'Undo, redo'], ['Ctrl + C, V', 'Copy, paste'], ['Ctrl + D', 'Duplicate'], ['Del', 'Delete'], ['Right-click a tool', 'More tools like it'], ['Alt + L, S', 'Long or short position'], ...(this.live ? [] : [['Shift + B, S', 'Buy or sell at market']])]]];
    modal('Keyboard shortcuts', h('div', { class: 'keys' }, G.map(([t, l]) => h('section', {}, h('h3', {}, t), h('dl', {}, l.map(([k, d]) => h('div', {}, h('dt', {}, d), h('dd', {}, h('kbd', {}, k)))))))), { width: 760 });
  },
  askTf(v, cb = t => this.setTf(t)) { const I = h('input', { value: v, autofocus: true, placeholder: this.live ? '5, 45, 15s, 4h, D, W' : '5, 45, 4h, D, W, M', 'aria-label': 'Timeframe' }); modal('Change timeframe', field('Minutes, or 4h, D, W, M', I), { width: 320, actions: [['Go', () => { const x = I.value.trim(), t = /^\d+$/.test(x) ? x + 'm' : /^\d*[dwm]$/i.test(x) && !/^\d+m$/.test(x) ? x.replace(/^1/, '').toUpperCase() : x.toLowerCase(); if (!parseTf(t) || (parseTf(t).sec < 60 && (!this.live || cb.length > 1))) { toast(this.live ? 'Use something like 5, 45, 15s, 4h, D, W or M' : 'Use something like 5, 45, 4h, D, W or M', 'bad'); return false; } cb(parseTf(t).id); }, 'primary']] }); I.setSelectionRange(9, 9); },
  shot() { const c = this.active; c.render(); c.image().toBlob(b => download(`${this.meta.symbol}_${c.cfg.tf}_${isoDate(NY.date(this.market.now))}.png`, b)); },
  key(e) {
    if (!this.ses || !this.el || e.defaultPrevented || document.querySelector('.scrim') || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || document.querySelector('.menu')) { if (e.key === 'Escape') closeMenu(); return; }
    const k = e.key.toLowerCase(), D = this.drawings, stop = f => { e.preventDefault(); f(); return true; }, by = n => this.settings.sessions.find(s => s.name.toLowerCase().startsWith(n));
    if (e.ctrlKey || e.metaKey) { if (k === 'z') stop(() => { e.shiftKey ? D.redo() : D.undo(); }); else if (k === 'y') stop(() => D.redo()); else if (k === 'd' && D.sel) stop(() => this.dup(D.sel)); else if (k === 'c' && D.sel) stop(() => { this.clip = structuredClone(D.sel); toast('Drawing copied'); }); else if (k === 'v' && this.clip) stop(() => this.dup(this.clip)); return; }
    if (e.altKey) { if (e.key === 'Enter') return stop(() => this.maximize()); if (/^Digit[1-9]$/.test(e.code)) { const p = this.settings.fav.filter(x => x.startsWith('p:') && this.presetOf(x.slice(2)))[e.code[5] - 1]; return stop(() => p && this.usePreset(p.slice(2))); } const t = { KeyP: 'path', KeyG: 'ghost', KeyT: 'trend', KeyH: 'hline', KeyJ: 'hray', KeyV: 'vline', KeyF: 'fib', KeyR: 'rect', KeyL: 'long', KeyS: 'short' }[e.code]; if (t) stop(() => this.setTool(t)); return; }
    if (this.live?.onKey(e, k, stop)) return;
    if (e.key === ' ') stop(() => { document.activeElement?.blur(); this.toggle(); }); else if (k === 'arrowright') stop(() => this.step(1)); else if (k === 'arrowleft') stop(() => this.step(-1));
    else if (k === 'escape') { closeMenu(); this.select(null); (this.charts.find(c => c.pending) || this.active).cancel(); } else if (k === 'enter' && this.active.pending) this.active.cancel(); else if (k === 'f') this.focusMode(); else if (k === 'x') this.setTool('cut'); else if (k === '+' || k === '=') this.active.zoomBy(1.35); else if (k === '-') this.active.zoomBy(1 / 1.35); else if (k === 'end') this.active.glideToLast(); else if (k === 'pageup' || k === 'pagedown') stop(() => this.active.glide(this.active.W * 0.8 * (k === 'pageup' ? 1 : -1))); else if (k === 'i') stop(() => this.openIndicators()); else if (k === 'delete' || k === 'backspace') { if (D.sel) stop(() => this.del(D.sel)); }
    else if (e.shiftKey && k === 'b') this.trade('buy'); else if (e.shiftKey && k === 's') this.trade('sell');
    else if ('lna'.includes(k)) { const s = by({ l: 'london', n: 'new york', a: 'asia' }[k]); if (s) this.jump(s, e.shiftKey ? -1 : 1); } else if (k === 'g') stop(() => this.openGoto()); else if (k === 'r') this.random(); else if (/^\d$/.test(k)) stop(() => this.askTf(k)); else if (k === '?') this.openKeys();
  },
};
window.app = app;
app.start();
