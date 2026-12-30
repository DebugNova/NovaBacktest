// The order flow view: frame, workspaces, side panel and keys. Opened by the route #/flow and closed when it is left.
import { h, put, icon, ibtn, menu, closeMenu, modal, field, select, seg, api, toast } from '../ui.js';
import { anim, slideMark } from '../motion.js';
import { zone, fmtDate, p2, DAYS } from '../time.js';
import { faceSwitch } from './switch.js';
import { upgrade } from './store.js';
import { WORKSPACES } from './layout.js';
import { Workspace } from './workspace.js';
import { SIDE } from './panels.js';

export const ZONES = [['America/New_York', 'New York'], ['Europe/London', 'London'], ['Europe/Berlin', 'Berlin'], ['UTC', 'UTC'], ['Asia/Kolkata', 'India'], ['Asia/Dubai', 'Dubai'], ['Asia/Tokyo', 'Tokyo'], ['Australia/Sydney', 'Sydney']];
export const openFlow = (app, root) => { const f = new Flow(app, root); f.ready = f.start(); return f; };

class Flow {
  constructor(app, root) { this.app = app; this.root = root; this.undo = []; this.el = {}; }
  listen(target, type, fn, opt) { target.addEventListener(type, fn, opt); this.undo.push(() => target.removeEventListener(type, fn, opt)); }
  every(ms, fn) { const t = setInterval(fn, ms); this.undo.push(() => clearInterval(t)); }

  async start() {
    document.documentElement.dataset.face = 'flow'; document.title = 'Order flow';
    put(this.root, h('div', { class: 'boot' }, icon('indicators', 40), h('p', {}, 'Opening order flow')));
    let saved; try { saved = await api('flow/settings'); } catch (e) { put(this.root, h('div', { class: 'boot' }, h('h1', {}, 'Order flow could not start'), h('p', {}, e.message), h('p', { class: 'dim' }, 'Close the server window, open start.bat again, then reload.'), faceSwitch())); return; }
    if (this.closed) return;
    this.S = upgrade(saved); if (/^#\//.test(this.app.lastCandles || '')) this.S.candlesAt = this.app.lastCandles; this.S.face = 'flow'; this.zone = zone(this.S.tz); this.build(); this.save();
    this.listen(window, 'keydown', e => this.key(e)); this.every(250, () => this.tick());
    this.listen(window, 'beforeunload', () => this.flush(true));
  }
  async close() {
    this.closed = true; for (const f of this.undo.splice(0)) f(); this.ws?.clear(); await this.flush();
    delete document.documentElement.dataset.face; put(this.root);
  }
  save() { this.dirty = true; clearTimeout(this.saveT); this.saveT = setTimeout(() => this.flush(), 300); }
  async flush(last) {
    clearTimeout(this.saveT); if (!this.dirty) return; this.dirty = false;
    try { if (last) fetch('/api/flow/settings', { method: 'PUT', keepalive: true, headers: { 'content-type': 'application/json' }, body: JSON.stringify(this.S) }); else await api('flow/settings', 'PUT', this.S); } catch (e) { this.dirty = true; toast('Layout not saved: ' + e.message, 'bad'); }
  }

  // ---- frame
  build() {
    const E = this.el;
    put(this.root, E.work = h('div', { class: 'flow' }, E.top = h('header', { class: 'ftop' }), E.left = h('nav', { class: 'fleft', 'aria-label': 'Drawing tools' }), E.main = h('main', { class: 'fmain' }),
      E.side = h('aside', { class: 'fside', 'aria-label': 'Side panel' }), E.rail = h('nav', { class: 'frail', 'aria-label': 'Side panel tabs' }), E.bar = h('div', { class: 'fbar', role: 'toolbar', 'aria-label': 'Replay' })));
    this.ws = new Workspace(this, E.main); this.buildTop(); this.buildLeft(); this.buildRail(); this.buildSide(); this.buildBar(); this.ws.open(this.S.ws); this.tick(); anim(E.work, [{ opacity: 0 }, { opacity: 1 }], 220);
  }
  buildTop() {
    const S = this.S, E = this.el, tabs = h('div', { class: 'wtabs', role: 'tablist', 'aria-label': 'Workspaces' }, Object.entries(WORKSPACES).map(([k, w], i) => h('button', { role: 'tab', 'aria-selected': String(k === S.ws), class: k === S.ws ? 'on' : '', title: `${w.name} workspace (${i + 1})`, 'aria-label': w.name, onclick: () => this.go(k) }, w.name)));
    put(E.top, faceSwitch(), h('i', { class: 'vr' }), E.market = h('button', { class: 'fmarket', title: 'Market', 'aria-label': 'Market' }, h('b', {}, S.market)),
      E.mode = seg([['live', 'Live'], ['replay', 'Replay']], S.mode, v => this.setMode(v), 'Live or replay'), h('i', { class: 'vr' }), tabs, h('span', { class: 'sp' }),
      E.vola = h('span', { class: 'fvola', title: 'Volatility of the day' }, 'Volatility: no data yet'), E.clock = h('button', { class: 'fclock', title: 'Time zone', onclick: () => this.openSettings() }), E.light = h('span', { class: 'light off', role: 'status', title: 'Connection to the exchange' }, h('i'), h('span', {}, 'Not connected')),
      ibtn('layout', 'Panels', e => this.ws.panelsMenu(e.currentTarget)), ibtn('settings', 'Settings', () => this.openSettings()), ibtn('keyboard', 'Keyboard shortcuts (?)', () => this.openKeys(), 'fkeys'));
    slideMark(tabs, 'ftabs'); this.shown = ''; this.tick();
  }
  buildLeft() { put(this.el.left, ibtn('cursor', 'Cursor', () => {}, 'on')); }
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
    const off = (n, t) => { const b = ibtn(n, t, () => {}); b.disabled = true; return b; };
    put(this.el.bar, this.S.mode === 'live' ? h('p', { class: 'dim' }, 'Live. Choose Replay above to play a past day.') : [off('prev', 'One step back'), off('play', 'Play'), off('next', 'One step'), h('p', { class: 'dim' }, 'Days to replay will be chosen here.')]);
  }
  go(id) { if (id === this.S.ws) return; this.S.ws = id; this.buildTop(); this.ws.open(id); this.save(); }
  setMode(v) { this.S.mode = v; this.buildBar(); anim(this.el.bar, [{ opacity: 0.2 }, { opacity: 1 }], 170); this.save(); }
  now() { return Date.now(); }
  tick() {
    const t = this.now() / 1000, d = this.zone.date(t), s = `${DAYS[d.getUTCDay()]} ${fmtDate(d)}  ${p2(d.getUTCHours())}:${p2(d.getUTCMinutes())}:${p2(d.getUTCSeconds())}`;
    if (s !== this.shown) { this.shown = s; put(this.el.clock, h('span', {}, s), h('small', {}, ZONES.find(z => z[0] === this.S.tz)?.[1] || this.S.tz)); }
  }

  // ---- dialogs and keys
  openSettings() {
    const S = this.S, v = { tz: S.tz };
    modal('Order flow settings', h('div', { class: 'form' }, field('Time zone', select(ZONES, S.tz, x => { v.tz = x; }), 'Sessions always follow New York time.')), { width: 460, actions: [['Cancel', null], ['Save', () => { Object.assign(S, v); this.zone = zone(S.tz); this.shown = ''; this.tick(); this.save(); }, 'primary']] });
  }
  openKeys() {
    const K = [['Alt+O', 'Candles or order flow'], ['1 2 3', 'Bias, Execution, Liquidity'], ['Double-click a panel head', 'Enlarge a panel, or go back'], ['Drag a panel head', 'Swap two panels'], ['Escape', 'Back to all panels'], ['?', 'This list']];
    modal('Keyboard shortcuts', h('dl', { class: 'fkeylist' }, K.map(([k, t]) => h('div', {}, h('dt', {}, h('kbd', {}, k)), h('dd', {}, t)))), { width: 480 });
  }
  key(e) {
    if (e.defaultPrevented || document.querySelector('.scrim') || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return; if (document.querySelector('.menu')) { if (e.key === 'Escape') closeMenu(); return; }
    if (e.ctrlKey || e.metaKey || e.altKey) return; const ids = Object.keys(WORKSPACES);
    if (/^[1-9]$/.test(e.key) && ids[e.key - 1]) { e.preventDefault(); this.go(ids[e.key - 1]); }
    else if (e.key === 'Escape' && this.ws.L.max) this.ws.enlarge(); else if (e.key === '?') this.openKeys();
  }
}
