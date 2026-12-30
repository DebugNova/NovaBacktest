// The order flow view: frame, workspaces, side panel and keys. Opened by the route #/flow and closed when it is left.
import { h, put, icon, ibtn, menu, closeMenu, modal, confirmBox, field, select, seg, api, toast } from '../ui.js';
import { anim, slideMark } from '../motion.js';
import { zone, NY, fmtDate, p2, DAYS } from '../time.js';
import { faceSwitch } from './switch.js';
import { setColors, palette } from './colors.js';
import { upgrade } from './store.js';
import { WORKSPACES } from './layout.js';
import { Workspace } from './workspace.js';
import { SIDE } from './panels.js';
import { Core } from './core.js';
import { DataPage } from './datapage.js';
import { Marks } from './marks.js';
import { TOOLS } from './drawlayer.js';
import { zoneMethods } from './zones.js';
import { biasMethods } from './bias.js';
import { toolMethods } from './toolwin.js';
import { tradeMethods } from './trading.js';
import { JournalPage } from './journal.js';
import { BigStore } from './bigstore.js';
import { bookMethods } from './bookpanels.js';
import { setupMethods } from './setupview.js';
import { testMethods } from './testpage.js';
import { templateMethods } from './templates.js';
import { linkMethods, OWN } from './link.js';
import { routineMethods } from './routine.js';
import { paletteMethods } from './palette.js';
import { tourMethods } from './tour.js';
import { jumpMethods } from './jump.js';
import { backupMethods } from './backup.js';
import { PANELS } from './panels.js';
import { autoGroup } from './calc/profiles.js';
import { price } from './fmt.js';
import { NICE } from './calc/profile.js';
import { FIRST, crypto, nameOf, note, title } from './calc/kinds.js';
import { DAY, dayName, dayMs, dayOf } from './calc/format.js';

export const ZONES = [['America/New_York', 'New York'], ['Europe/London', 'London'], ['Europe/Berlin', 'Berlin'], ['UTC', 'UTC'], ['Asia/Kolkata', 'India'], ['Asia/Dubai', 'Dubai'], ['Asia/Tokyo', 'Tokyo'], ['Australia/Sydney', 'Sydney']];
export const SPEEDS = [1, 8, 40, 100, 200, 400];
export const openFlow = (app, root) => { const f = new Flow(app, root); f.ready = f.start(); return f; };

class Flow {
  constructor(app, root) { this.app = app; this.root = root; this.undo = []; this.el = {}; this.status = { light: 'off' }; this.tool = 'cursor'; this.boxes = new WeakMap(); this.gaps = []; this.marks = new Marks(quiet => this.marksChanged(quiet)); }
  listen(target, type, fn, opt) { target.addEventListener(type, fn, opt); this.undo.push(() => target.removeEventListener(type, fn, opt)); }
  every(ms, fn) { const t = setInterval(fn, ms); this.undo.push(() => clearInterval(t)); }

  async start() {
    document.documentElement.dataset.face = 'flow'; document.title = 'Order flow';
    put(this.root, h('div', { class: 'boot' }, icon('indicators', 40), h('p', {}, 'Opening order flow')));
    let saved; try { saved = await api('flow/settings'); } catch (e) { put(this.root, h('div', { class: 'boot' }, h('h1', {}, 'Order flow could not start'), h('p', {}, e.message), h('p', { class: 'dim' }, 'Close the server window, open start.bat again, then reload.'), faceSwitch())); return; }
    if (this.closed) return;
    this.S = upgrade(saved); if (/^#\//.test(this.app.lastCandles || '')) this.S.candlesAt = this.app.lastCandles; this.S.face = 'flow'; this.applyLook(); this.startLink(); if (this.win) { const S = this.S; S.layouts.win = { tree: this.win, hidden: [], max: null }; S.side = ''; S.ws = { chart: 'execution', days: 'bias', composite: 'bias', zones: 'bias' }[this.win] || 'liquidity'; this.marks.guest = true; document.title = PANELS[this.win].title; await this.joinHost(); if (this.closed) return; } this.marks.ontouch = () => this.sendMarks();
    this.zone = zone(this.S.tz); this.core = new Core(); this.big = new BigStore(this.core); this.connect(); this.startSetups(); this.build(); this.save(); if (this.win) { if (!this.host) this.lone(true); this.moving = true; await this.openFeed(); this.moving = false; } else { this.offerMoment(); this.openFeed(); }
    this.listen(window, 'keydown', e => this.key(e)); this.loadMarkets().then(() => { if (!this.closed && !crypto(this.about())) { this.buildTop(); this.buildBar(); } }); this.every(250, () => this.tick()); this.every(1000, () => { if (this.win) { this.tell('alive', { panel: this.win }); if (Date.now() - (this.host || 0) > 90000) this.lone(true); } else { for (const [k, t] of this.guests) if (Date.now() - t > 90000) this.heard({ k: 'gone', win: k }); this.beat(true); } });
    this.listen(window, 'beforeunload', () => { if (this.win) return this.tell('gone'); this.tell('bye'); if (this.frozen) return; this.keepTime(); this.flush(true); this.marks.flush(true); this.keepAccount(true); });
  }
  async close() {
    this.closed = true; clearInterval(this.tourT); for (const f of this.undo.splice(0)) f(); this.routine?.destroy(); this.ws?.clear(); this.data?.destroy(); this.journalPage?.destroy(); this.guide?.destroy(); this.testPage?.destroy(); this.bt?.run?.stop(); this.keepAccount(); this.sideView?.destroy?.(); this.marks.flush(); this.core?.close(); await this.flush();
    delete document.documentElement.dataset.face; delete document.documentElement.dataset.look; put(this.root);
  }
  save() { if (this.win) { const s = Object.fromEntries((OWN[this.win] || []).map(k => [k, this.S[k]])); clearTimeout(this.saveT); this.saveT = setTimeout(() => Object.keys(s).length && this.tell('set', { s }), 300); return; } this.dirty = true; clearTimeout(this.saveT); this.saveT = setTimeout(() => this.flush(), 300); }
  async flush(last) {
    clearTimeout(this.saveT); if (!this.dirty || this.win || this.frozen) return; this.dirty = false;
    try { if (last) fetch('/api/flow/settings', { method: 'PUT', keepalive: true, headers: { 'content-type': 'application/json' }, body: JSON.stringify(this.S) }); else await api('flow/settings', 'PUT', this.S); } catch (e) { this.dirty = true; toast('Layout not saved: ' + e.message, 'bad'); }
  }

  // ---- data
  connect() {
    const C = this.core; this.T = null; C.on('ivb', d => { this.ivbNow = d.list; }); // comes only when it changes, so a chart that is built later takes it from here
    C.on('market', d => { this.market = d.market; if (this.accKey) this.core.send('acfg', { cfg: this.brokerCfg() }); this.toolKey0 = null; this.pushTools(); }); C.on('vola', d => this.showVola(d.v)); C.on('account', d => this.onAccount(d)); C.on('undone', d => this.undone(d.t)); C.on('profs', d => { const s = d.list.find(x => x.id === 'session'); if (s) this.sessProf = s.f; }); C.on('status', d => { this.status = d; this.showLight(); }); C.on('play', d => { this.playing = d.on; this.showPlay(); this.beat(true); });
    C.on('now', d => { if (d.sym && d.sym !== this.S.market) return; /* the last words of the market before */ this.T = d.t; this.beat(); if (d.price != null && this.refit != null) this.fitChart(d.price); if (d.price != null && d.price !== this.last) { const up = d.price > (this.last ?? d.price); this.last = d.price; this.el.price.textContent = price(d.price, this.market); this.el.price.className = 'fprice ' + (up ? 'up' : 'dn'); } this.gaps = d.gaps; this.tick(); this.distances(); }); C.on('zones', d => { this.zstates = new Map(d.list.map(x => [x[0], x])); this.lists(); this.chart?.draw(); }); C.on('events', d => d.list.forEach(e => this.event(e))); C.on('reset', () => { this.pushZones(true); this.askDays(); });
  }
  async openFeed(fresh = false) {
    const S = this.S; if (fresh) S.runNo = (S.runNo || 0) + 1; this.last = null; this.T = null; this.playing = false; if (this.marks.symbol !== S.market) this.marks.load(S.market); if (this.el.price) this.el.price.textContent = '';
    if (S.mode === 'live') { await this.loadAccount(false); this.core.send('live', { symbol: S.market, back: S.back }); this.days = null; this.buildBar(); return; }
    try {
      this.days = (await api('flow/days/' + S.market)).filter(d => d.trades?.sum); const day = this.days.find(d => d.day === S.replayDay)?.day || this.days.find(d => d.trades.source === 'history')?.day || this.days[0]?.day;
      if (!day) { this.core.send('close'); this.status = { light: 'off', note: 'No stored days' }; this.showLight(); this.buildBar(); return; } const t = S.replayT && dayName(dayOf(S.replayT)) === day ? S.replayT : this.nyTime(day, 9.25); S.replayDay = day; this.buildBar(); const acc = await this.loadAccount(fresh), from = !fresh && acc && dayName(dayOf(acc.t)) === day ? Math.max(t, acc.t) : t; await this.core.ask('replay', { symbol: S.market, day, t: from, back: S.back }); this.core.send('speed', { x: S.speed }); this.buildBar();
    } catch (e) { toast(e.message, 'bad'); }
  }
  // Hour of the New York clock on this day, as UTC milliseconds.
  nyTime(day, hour) { return NY.toUtc(dayMs(day) / 1000 + hour * 3600) * 1000; }
  // Tick, name and kind of every market, also of those that are not open. The journal and the backtest show their prices with it.
  async loadMarkets() { try { this.markets = Object.fromEntries((await api('flow/markets')).list.map(m => [m.symbol, m])); this.journalPage?.refresh(); } catch { /* without a list the open market is enough */ } return this.markets || {}; }
  about(m = this.S.market) { return this.markets?.[m] || (this.market?.symbol === m && this.market) || { symbol: m }; }
  // The markets that are offered with one click and are not in the own list yet.
  async offers(own) { const M = Object.keys(this.markets || {}).length ? this.markets : await this.loadMarkets(); return FIRST.filter(m => M[m] && !own.includes(m)); }
  // The size of a candle in ticks, coins or trades means something else in another market. Range candles keep their share of the price, the others become one minute.
  leaveMarket(m) { const c = this.S.chart; if (m !== this.S.market) this.refit = c.kind === 'time' ? null : c.kind === 'range' && this.last ? c.size / this.last : 0; }
  fitChart(p) { const x = this.refit * p, k = this.refit ? { kind: 'range', size: NICE.reduce((a, b) => Math.abs(b - x) < Math.abs(a - x) ? b : a) } : { kind: 'time', size: 60000 }; this.refit = null; if (this.chartPanel) this.chartPanel.kind(k); else { Object.assign(this.S.chart, k); this.save(); } }
  setMarket(m) { if (m === this.S.market) return; this.leaveMarket(m); this.S.market = m; this.S.replayT = null; this.buildTop(); this.openFeed(); this.save(); }
  // Every page that lies over the charts.
  closePages() { this.showData(false); this.showJournal(false); this.showTest(false); this.showRoutine(false); this.closeGuide(); }
  replayDay(sym, day, t) { const S = this.S; this.leaveMarket(sym); S.market = sym; S.mode = 'replay'; S.replayDay = day; S.replayT = t || null; this.closePages(); this.hidden = false; this.buildTop(); this.openFeed(true); this.save(); }
  async jump(t) { if (this.S.mode !== 'replay' || !this.days) return; const d = dayName(dayOf(t)); if (!this.days.some(x => x.day === d)) return toast('This day is not stored', 'bad'); this.S.replayDay = d; try { await this.core.ask('jump', { t }); this.keepTime(); this.buildBar(); } catch (e) { toast(e.message, 'bad'); } }
  play(on = !this.playing) { if (this.S.mode === 'replay') { this.core.send('play', { on }); if (!on) this.keepTime(); } }
  // One crosshair for all panels: the same moment and the same price.
  share(src, m) { for (const p of [this.chart, this.heatPanel]) if (p && p !== src) p.shared(m); if (this.win || this.guests.size) this.tell('cross', { m: m && { t: m.t, p: m.p } }); }
  levelsProfile() { return this.sessProf || null; }
  get watchG() { return autoGroup(this.last || 1); }
  keepTime() { if (this.S.mode === 'replay' && this.T) { this.S.replayT = this.T; this.S.replayDay = dayName(dayOf(this.T)); this.save(); } }
  speed(x) { this.S.speed = x; this.core.send('speed', { x }); this.buildBar(); this.save(); }
  step(dir) { if (this.S.mode === 'replay' && this.T) this.core.ask('step', { id: 'main', dir }).then(() => this.keepTime()); }
  // A random stored day without its date, so that you do not remember what happened.
  hiddenDay() { const l = (this.days || []).filter(d => !d.trades.missing && d.day !== this.S.replayDay && new Date(dayMs(d.day)).getUTCDay() % 6); if (!l.length) return toast('Download more days for this', 'bad'); const d = l[Math.floor(Math.random() * l.length)]; this.hidden = true; this.S.mode = 'replay'; this.S.replayDay = d.day; this.S.replayT = null; this.buildTop(); this.openFeed(true); toast('A random day. The date stays hidden until you show it'); }
  showJournal(on = !this.journalPage) {
    if (on === !!this.journalPage) return; if (on) { this.closePages(); this.play(false); this.journalPage = new JournalPage(this); this.el.main.hidden = true; this.el.main.after(this.journalPage.el); this.journalPage.enter(); } else { this.journalPage.destroy(); this.journalPage.el.remove(); this.journalPage = null; this.el.main.hidden = false; anim(this.el.main, [{ opacity: 0.2 }, { opacity: 1 }], 180); } this.el.jourB?.classList.toggle('on', on);
  }
  showData(on = !this.data) {
    if (on === !!this.data) return; if (on) { this.closePages(); this.data = new DataPage(this); this.el.main.hidden = true; this.el.main.after(this.data.el); this.data.enter(); } else { this.data.destroy(); this.data.el.remove(); this.data = null; this.el.main.hidden = false; anim(this.el.main, [{ opacity: 0.2 }, { opacity: 1 }], 180); } this.el.dataB?.classList.toggle('on', on);
  }
  showLight() {
    const s = this.status, k = s.light, M = { live: ['live', 'Live'], reconnecting: ['wait', 'Reconnecting'], delayed: ['wait', `Delayed ${((s.lag || 0) / 1000).toFixed(1)} s`], offline: ['off', 'Offline'], off: ['off', 'Not connected'], loading: ['wait', 'Loading'], replay: ['off', s.end ? 'End of the stored days' : 'Replay'], bad: ['bad', 'Error'] }[k] || ['off', k];
    let [c, t] = M; if (k === 'live' && s.filling?.left) { t = 'Live, filling today'; } else if (k === 'live' && s.gap) { c = 'bad'; t = 'Live, with a gap'; } this.el.light.className = 'light ' + c; this.el.light.lastChild.textContent = t; this.el.light.dataset.tip = s.note || (k === 'live' ? s.filling?.left ? `${s.filling.left.toLocaleString('en-US')} earlier trades of today are still being loaded` : s.gap ? 'Some trades of today are missing. The data page shows them' : 'Connected to the exchange' : k === 'offline' ? 'No connection in this mode' : 'Connection to the exchange');
  }

  // ---- frame
  build() {
    const E = this.el;
    put(this.root, E.work = h('div', { class: 'flow' + (this.win ? ' fwin' + (this.win === 'chart' || this.win === 'heatmap' ? ' fdrawable' : '') : '') }, E.top = h('header', { class: 'ftop' }), E.left = h('nav', { class: 'fleft', 'aria-label': 'Drawing tools' }), E.main = h('main', { class: 'fmain' }),
      E.side = h('aside', { class: 'fside', 'aria-label': 'Side panel' }), E.rail = h('nav', { class: 'frail', 'aria-label': 'Side panel tabs' }), E.bar = h('div', { class: 'fbar', role: 'toolbar', 'aria-label': 'Replay' })));
    this.marks.now = () => this.T || Date.now(); this.ws = new Workspace(this, E.main); this.buildTop(); this.buildLeft(); this.buildRail(); this.buildSide(); this.buildBar(); this.ws.open(this.win ? 'win' : this.S.ws); this.showLight(); this.tick(); anim(E.work, [{ opacity: 0 }, { opacity: 1 }], 220);
  }
  buildTop() {
    const S = this.S, E = this.el, tabs = h('div', { class: 'wtabs', role: 'tablist', 'aria-label': 'Workspaces' }, Object.entries(WORKSPACES).map(([k, w], i) => h('button', { role: 'tab', 'aria-selected': String(k === S.ws), class: k === S.ws ? 'on' : '', title: `${w.name} workspace (${i + 1})`, 'aria-label': w.name, onclick: () => this.go(k) }, w.name)));
    put(E.top, faceSwitch(), h('i', { class: 'vr' }), E.market = h('button', { class: 'fmarket', title: 'Market', 'aria-label': 'Market', onclick: e => this.marketMenu(e.currentTarget) }, h('b', {}, S.market), crypto(this.about()) ? null : h('small', {}, nameOf(S.market)), icon('down', 13)), E.price = h('span', { class: 'fprice' }, this.last != null && this.market ? price(this.last, this.market) : ''),
      E.mode = seg([['live', 'Live'], ['replay', 'Replay']], S.mode, v => this.setMode(v), 'Live or replay'), h('i', { class: 'vr' }), tabs, h('span', { class: 'sp' }),
      E.vola = h('span', { class: 'fvola', title: 'Volatility of the day' }, this.vola?.word ? '' : 'Volatility: no data yet'), E.clock = h('button', { class: 'fclock', title: 'Time zone', onclick: () => this.openSettings() }), E.light = h('span', { class: 'light off', role: 'status', title: 'Connection to the exchange' }, h('i'), h('span', {}, 'Not connected')),
      this.win ? null : h('button', { class: 'fsearch', title: 'Search for any command (Ctrl+K)', 'aria-label': 'Search commands', onclick: () => this.openPalette() }, icon('zoom', 15), h('span', {}, 'Search')), ibtn('layers', 'Templates (P)', e => this.templateMenu(e.currentTarget), 'ftplB'), E.routB = ibtn('calendar', 'Morning and evening (Shift+M)', () => this.showRoutine(), this.routine ? 'on' : ''), E.jourB = ibtn('journal', 'Journal and reports (J)', () => this.showJournal(), this.journalPage ? 'on' : ''), E.testB = ibtn('dice', 'Backtest (K)', () => this.showTest(), this.testPage ? 'on' : ''), E.dataB = ibtn('save', 'Market data (D)', () => this.showData(), this.data ? 'on' : ''), ibtn('layout', 'Panels', e => this.ws.panelsMenu(e.currentTarget)), ibtn('settings', 'Settings', () => this.openSettings()), ibtn('keyboard', 'Keyboard shortcuts (?)', () => this.openKeys(), 'fkeys'));
    slideMark(tabs, 'ftabs'); this.shown = ''; this.tick(); if (this.status) this.showLight(); if (this.vola) this.showVola(this.vola);
  }
  async marketMenu(at) { let r; try { r = await api('flow/recorder'); } catch (e) { return toast(e.message, 'bad'); } const more = await this.offers(r.markets), item = m => ({ label: title(m), on: m === this.S.market, act: () => this.setMarket(m) }); menu(at, [...r.markets.map(item), more.length ? { head: 'Also free, from Binance' } : null, ...more.map(item), '-', { label: 'Markets and data...', icon: 'save', act: () => this.showData(true) }]); }
  buildLeft() {
    const M = this.marks; put(this.el.left, Object.entries(TOOLS).map(([k, t]) => ibtn(t[2], t[0], () => this.setTool(this.tool === k ? 'cursor' : k), this.tool === k ? 'on' : '')), ...(this.moreTools?.() || []), h('i', { class: 'hr' }), ibtn('magnet', 'Magnet to highs, lows and levels', () => { this.S.magnet = !this.S.magnet; this.buildLeft(); this.save(); }, this.S.magnet ? 'on' : ''), ibtn('edit', 'Keep the tool after drawing', () => { this.S.keepTool = !this.S.keepTool; this.buildLeft(); this.save(); }, this.S.keepTool ? 'on' : ''),
      ibtn('undo', 'Undo (Ctrl+Z)', () => M.undo(), M.undoS.length ? '' : 'mute'), ibtn('redo', 'Redo (Ctrl+Y)', () => M.redo(), M.redoS.length ? '' : 'mute'), ibtn('trash', 'Delete all drawings', async () => { if (M.draw.length && await confirmBox('Delete all drawings?', 'Zones stay. You can undo this.', 'Delete', true)) M.change(d => { d.draw = []; }); }));
  }
  setTool(k) { this.tool = k; if (k !== 'cursor') { this.marks.sel = null; this.chartPanel?.draw.cancel(); } this.buildLeft(); this.chartPanel?.marks(); }
  marksChanged(quiet) { this.chartPanel?.marks(quiet); if (!quiet) { this.buildLeft(); this.pushZones(); this.pushSetups(); this.vwapSpec(); this.lists(); } }
  editText(d) { const I = h('input', { value: d.text || '', autofocus: true, 'aria-label': 'Text' }), M = this.marks; modal('Text', field('Shown on the chart', I), { width: 380, onclose: () => { if (d.type === 'text' && !d.text) { M.change(x => { x.draw = x.draw.filter(q => q !== d); }, true); } }, actions: [['Cancel', null], ['Save', () => { M.change(() => { d.text = I.value.trim(); }); }, 'primary']] }); }
  buildRail() { put(this.el.rail, Object.entries(SIDE).map(([k, s]) => ibtn(s.icon, s.title, () => this.openSide(k), this.S.side === k ? 'on' : ''))); }
  openSide(k) {
    const S = this.S, E = this.el, from = E.side.offsetWidth; S.side = S.side === k ? '' : k; this.buildRail(); this.buildSide(); this.save();
    const to = E.side.offsetWidth; if (from !== to) anim(E.side, [{ marginRight: from - to + 'px', opacity: from ? 1 : 0.3 }, { marginRight: 0, opacity: 1 }], 190); else anim(E.side.lastChild, [{ opacity: 0.2 }, { opacity: 1 }], 150);
  }
  buildSide() {
    const S = this.S, E = this.el, d = SIDE[S.side]; E.side.style.width = d ? S.sideW + 'px' : '0'; E.side.classList.toggle('open', !!d); this.sideView?.destroy?.(); this.sideView = null; if (!d) return put(E.side);
    const g = h('div', { class: 'bord lrow fgrip', role: 'separator', 'aria-label': 'Resize side panel' });
    g.onpointerdown = e => { if (e.button) return; e.preventDefault(); g.setPointerCapture(e.pointerId); const a = e.clientX, w = S.sideW; document.body.classList.add('resizing'); g.classList.add('held'); g.onpointermove = m => { S.sideW = Math.max(220, Math.min(innerWidth * 0.4, w + a - m.clientX)); E.side.style.width = S.sideW + 'px'; }; g.onpointerup = g.onpointercancel = () => { g.onpointermove = null; g.classList.remove('held'); document.body.classList.remove('resizing'); this.save(); }; };
    const body = h('div', { class: 'sbody' }), tools = h('div', { class: 'ptools' }); put(E.side, g, h('section', { class: 'sbox' }, h('header', { class: 'phead' }, h('h2', {}, d.title), tools, h('span', { class: 'sp' }), ibtn('close', 'Close', () => this.openSide(S.side), 'pmore', 16)), body));
    this.sideView = d.build ? d.build(this, { body, tools }) : null; if (!this.sideView) put(body, h('p', { class: 'soon' }, d.hint));
  }
  buildBar() {
    const S = this.S, E = this.el; this.scrub = null; const mom = this.moment ? h('button', { class: 'chip', title: 'Open the moment you were looking at in Candles', onclick: () => this.useMoment() }, this.momentLabel()) : null, tour = this.offerTour(), says = note(this.about()), own = says ? h('span', { class: 'fsrc', title: says }, icon('note', 14), 'Binance\'s own market, not the CME') : null; if (S.mode === 'live') return put(E.bar, h('p', { class: 'dim' }, 'Live. Choose Replay above to play a past day.'), own, mom, tour);
    if (this.days && !this.days.length) return put(E.bar, h('p', { class: 'dim' }, `No stored days of ${S.market} yet.`), h('button', { class: 'chip', onclick: () => this.showData(true) }, 'Get data'), tour);
    const sp = h('div', { class: 'seg fspeed', role: 'group', 'aria-label': 'Speed' }, SPEEDS.map(x => h('button', { class: x === S.speed ? 'on' : '', 'aria-pressed': String(x === S.speed), onclick: () => this.speed(x) }, 'x' + x)));
    this.scrub = h('input', { type: 'range', min: 0, max: 1439, value: 0, class: 'fscrub', 'aria-label': 'Time of the day', oninput: () => { this.scrubbing = true; this.shown = ''; this.tick(); }, onchange: () => { this.scrubbing = false; this.jump(dayMs(S.replayDay) + this.scrub.value * 60000); } });
    put(E.bar, h('button', { class: 'chip', title: 'Choose a day', onclick: e => this.dayMenu(e.currentTarget) }, icon('calendar', 15), this.hidden ? 'Hidden day' : S.replayDay ? fmtDate(new Date(dayMs(S.replayDay))) : 'Choose a day'), this.hidden ? h('button', { class: 'chip', onclick: () => { this.hidden = false; this.shown = ''; this.buildBar(); this.tick(); this.chart?.draw(); } }, 'Show the date') : null, ibtn('prev', 'One candle back (Left)', () => this.step(-1)), E.play = ibtn('play', 'Play (Space)', () => this.play(), 'play'), ibtn('next', 'One candle forward (Right)', () => this.step(1)), sp,
      h('button', { class: 'chip', title: 'Jump to 15 minutes before the New York open', onclick: () => this.jump(this.nyTime(S.replayDay, 9.25)) }, 'New York open'), h('button', { class: 'chip', title: 'Jump to a time (G)', onclick: () => this.askTime() }, 'Go to...'), own, this.inCandles() ? h('button', { class: 'chip', title: 'Show this moment in the Candles view', onclick: () => this.toCandles() }, 'In Candles') : null, mom, tour, this.scrub, E.end = h('span', { class: 'dim' })); slideMark(sp, 'fspeed'); this.showPlay(); this.shown = ''; this.tick();
  }
  showPlay() { const b = this.el.play; if (!b?.isConnected) return; put(b, icon(this.playing ? 'pause' : 'play')); b.setAttribute('aria-label', this.playing ? 'Pause' : 'Play'); b.dataset.tip = this.playing ? 'Pause (Space)' : 'Play (Space)'; }
  dayMenu(at) { menu(at, [{ head: 'Stored days' }, ...(this.days || []).slice(0, 60).map(d => ({ label: `${DAYS[new Date(dayMs(d.day)).getUTCDay()]} ${fmtDate(new Date(dayMs(d.day)))}${d.book ? ', with order book' : ''}${d.trades.missing ? ', with gaps' : ''}`, on: d.day === this.S.replayDay, act: () => { this.hidden = false; this.S.replayDay = d.day; this.S.replayT = null; this.openFeed(true); this.save(); } })), '-', { label: 'Hidden day', icon: 'dice', act: () => this.hiddenDay() }, { label: 'Get more days...', icon: 'save', act: () => this.showData(true) }]); }
  askTime() {
    const d = this.zone.date((this.T || dayMs(this.S.replayDay)) / 1000), a = h('input', { type: 'date', value: d.toISOString().slice(0, 10), 'aria-label': 'Day' }), b = h('input', { type: 'time', step: 1, value: d.toISOString().slice(11, 19), 'aria-label': 'Time', autofocus: true });
    modal('Go to a moment', h('div', { class: 'form' }, field('Day', a), field('Time', b, ZONES.find(z => z[0] === this.S.tz)?.[1])), { width: 380, actions: [['Cancel', null], ['Go', () => { const t = Date.parse(`${a.value}T${b.value}Z`); if (isNaN(t)) { toast('Choose a day and a time', 'bad'); return false; } this.jump(this.zone.toUtc(t / 1000) * 1000); }, 'primary']] });
  }
  go(id) { if (id === this.S.ws) return; this.S.ws = id; this.buildTop(); this.ws.open(id); this.askDays(); if (id !== 'execution') { this.core.send('profs', { list: [{ id: 'session', kind: 'session', session: this.S.prof.session }, { id: 'previous', kind: 'previous', session: this.S.prof.session }], set: { group: this.S.prof.group, share: this.S.prof.share } }); } this.lists(); this.save(); }
  setMode(v) { this.keepTime(); this.S.mode = v; this.openFeed(); anim(this.el.bar, [{ opacity: 0.2 }, { opacity: 1 }], 170); this.save(); }
  now() { return this.scrubbing ? dayMs(this.S.replayDay) + this.scrub.value * 60000 : this.S.mode === 'replay' ? this.T || (this.S.replayT ?? null) : this.T || Date.now(); }
  tick() {
    const ms = this.now(); if (ms == null) return; if (this.scrub && !this.scrubbing && this.T) this.scrub.value = (this.T % DAY) / 60000; const t = ms / 1000, d = this.zone.date(t), s = `${this.hidden ? 'Hidden day' : DAYS[d.getUTCDay()] + ' ' + fmtDate(d)}  ${p2(d.getUTCHours())}:${p2(d.getUTCMinutes())}:${p2(d.getUTCSeconds())}`;
    if (s !== this.shown) { this.shown = s; put(this.el.clock, h('span', {}, s), h('small', {}, ZONES.find(z => z[0] === this.S.tz)?.[1] || this.S.tz)); }
  }

  // ---- dialogs and keys

  openSettings() {
    const S = this.S, v = { tz: S.tz, back: S.back, look: S.look, eyes: S.eyes };
    modal('Order flow settings', h('div', { class: 'form' }, field('Time zone', select(ZONES, S.tz, x => { v.tz = x; }), 'Sessions always follow New York time.'), field('Days before the current one', select([[0, 'None'], [1, 'One day'], [2, 'Two days'], [3, 'Three days'], [5, 'Five days']], S.back, x => { v.back = +x; }), 'More days need more memory. Only stored days can be shown.'), field('Look', select([['dark', 'Dark'], ['light', 'Light']], S.look, x => { v.look = x; }), 'The heatmap always stays dark.'), field('Colours', select([['usual', 'Green and red'], ['safe', 'Blue and orange']], S.eyes, x => { v.eyes = x; }), 'Blue and orange are easier to tell apart with red-green weakness.'), h('div', { class: 'wide row' }, h('button', { class: 'chip', onclick: () => this.openBackup() }, 'Backup and restore'), h('button', { class: 'chip', onclick: () => { document.querySelector('.modal header .ibtn')?.click(); setTimeout(() => this.startTour(true), 160); } }, 'Short tour'))), { width: 520, actions: [['Cancel', null], ['Save', () => { const again = v.back !== S.back; this.keepTime(); const { look, eyes, ...o } = v; Object.assign(S, o); if (again) this.openFeed(); this.newZone(); if (look !== S.look || eyes !== S.eyes) this.setLook(look, eyes); this.save(); }, 'primary']] });
  }
  newZone() { this.zone = zone(this.S.tz); this.shown = ''; this.tick(); this.chart?.draw(); this.beat(true); }
  // Dark or light, usual colours or those for red-green weakness.
  applyLook() { const S = this.S; document.documentElement.dataset.look = S.look; document.documentElement.dataset.eyes = S.eyes; setColors(palette(S.look, S.eyes), palette('dark', S.eyes)); if (this.ws?.id) this.ws.open(this.ws.id); }
  setLook(look, eyes = this.S.eyes) { Object.assign(this.S, { look, eyes }); this.applyLook(); this.beat(true); this.save(); }
  toolKey(k) { const t = { h: 'hline', r: 'ray', t: 'trend', b: 'box', m: 'measure', v: 'prof', z: 'zone' }[k]; if (k === 'c' && this.chartPanel) { this.chartPanel.toggleCandles(); return true; } if (k === 'i' && this.chartPanel) { this.openTools(); return true; } if (!t || !this.chart && !(this.heatPanel && ['hline', 'ray', 'zone'].includes(t))) return false; this.setTool(this.tool === t ? 'cursor' : t); return true; }
  key(e) {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k' && !document.querySelector('.scrim')) { e.preventDefault(); return this.openPalette(); }
    if (e.defaultPrevented || document.querySelector('.scrim') || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return; if (document.querySelector('.menu')) { if (e.key === 'Escape') closeMenu(); return; }
    if ((e.ctrlKey || e.metaKey) && !this.data) { if (/^[zy]$/i.test(e.key)) { e.preventDefault(); /y/i.test(e.key) || e.shiftKey ? this.marks.redo() : this.marks.undo(); } return; }
    if (e.ctrlKey || e.metaKey || e.altKey) return; const ids = Object.keys(WORKSPACES);
    const k = e.key, S = this.S, at = SPEEDS.indexOf(S.speed); if (this.win) { if ([' ', 'ArrowLeft', 'ArrowRight'].includes(k)) { e.preventDefault(); return this.tell('key', { key: k }); } if (k === 'Escape' && this.tool !== 'cursor') return this.setTool('cursor'); if (k === 'End') return this.heatPanel ? this.heatPanel.toLast() : this.chart?.toLast(); if (k === 'Delete' && this.marks.sel) return this.marks.remove(this.marks.sel); if (this.toolKey(k)) e.preventDefault(); return; } if (k === '/') { e.preventDefault(); return this.openPalette(); } if (e.shiftKey && k.toLowerCase() === 'm') { e.preventDefault(); return this.showRoutine(); } if (this.routine) { if (k === 'Escape') this.showRoutine(false); return; } if (this.data) { if (k === 'Escape' || k === 'd') this.showData(false); return; } if (this.journalPage) { if (k === 'Escape' || k === 'j') this.showJournal(false); return; } if (this.guide) { if (k === 'Escape' || k === 'f') this.closeGuide(); return; } if (this.testPage) { if (k === 'Escape' || k === 'k') this.showTest(false); return; }
    const T = e.shiftKey && { b: () => this.submit(1), s: () => this.submit(-1), e: () => this.act('breakEven'), h: () => this.act('close', 0.5), x: () => this.act('close', 1), c: () => this.act('cancel', null) }[k.toLowerCase()]; if (T) { e.preventDefault(); return T(); } if (k === 'j') return this.showJournal(true); if (k === 'k') return this.showTest(true); if (k === 'p') return this.openTemplates();
    if (k === ' ') { e.preventDefault(); document.activeElement?.blur(); this.play(); } else if (k === 'ArrowRight' || k === 'ArrowLeft') { e.preventDefault(); this.step(k === 'ArrowRight' ? 1 : -1); } else if (k === 'g' && S.mode === 'replay') { e.preventDefault(); this.askTime(); } else if (k === 'd') this.showData(true); else if (k === 'f') this.openGuide(this.setupSel?.slice(0, 3) || 'F01');
    else if (k === 'End' && this.heatPanel) this.heatPanel.toLast(); else if ((k === 'Delete' || k === 'Backspace') && this.marks.sel) { e.preventDefault(); this.marks.remove(this.marks.sel); } else if (k === 'End') this.chart?.toLast(); else if (this.toolKey(k)) e.preventDefault();
    else if ((k === '+' || k === '-') && SPEEDS[at + (k === '+' ? 1 : -1)]) this.speed(SPEEDS[at + (k === '+' ? 1 : -1)]);
    else if (/^[1-9]$/.test(e.key) && ids[e.key - 1]) { e.preventDefault(); this.go(ids[e.key - 1]); }
    else if (e.key === 'Escape' && (this.tool !== 'cursor' || this.marks.sel || this.chartPanel?.draw.cancel())) { this.marks.sel = null; this.setTool('cursor'); } else if (e.key === 'Escape' && this.ws.L.max) this.ws.enlarge(); else if (e.key === '?') this.openKeys();
  }
}
Object.assign(Flow.prototype, zoneMethods, biasMethods, toolMethods, tradeMethods, bookMethods, setupMethods, testMethods, templateMethods, linkMethods, routineMethods, paletteMethods, tourMethods, jumpMethods, backupMethods);
