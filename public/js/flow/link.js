// A panel in its own browser window, for a second screen. It is the same view with one panel, its own worker, and the clock, market, crosshair and drawings of the main window.
// The main window stays the only one that writes files, trades and alerts. Messages go over a BroadcastChannel and never leave the browser.
import { h, toast } from '../ui.js';
import { PANELS } from './panels.js';
import { WORKSPACES, leaves } from './layout.js';
// Panels that change trades or notes stay in the main window.
export const OWN = { chart: [], heatmap: ['heat'], pressure: [], ladder: ['dom'], tape: ['tape'], days: ['bias'], composite: ['bias'], zones: [], vola: [] };
const tabId = () => { let id = sessionStorage.getItem('flowTab'); if (!id) sessionStorage.setItem('flowTab', id = Math.random().toString(36).slice(2, 10)); return id; };
export const linkMethods = {
  startLink() {
    const m = /^#\/flow\/panel\/(\w+)\/(\w+)/.exec(location.hash); this.win = m && OWN[m[1]] ? m[1] : null; this.of = this.win ? m[2] : tabId(); this.guests = new Map(); this.bus = new BroadcastChannel('orderflow-view'); this.bus.onmessage = ({ data }) => { if (data.of === this.of && !!data.win !== !!this.win && !this.closed) this.heard(data); }; this.undo.push(() => { this.tell(this.win ? 'gone' : 'bye'); this.bus.close(); this.bus = null; });
  },
  tell(k, d = {}) { try { this.bus?.postMessage({ of: this.of, win: this.win, k, ...d }); } catch (e) { console.error(e); } },
  // The state every guest follows: market, mode, time, look.
  beat(force) { if (this.win || !this.guests.size) return; const now = performance.now(); if (!force && now - (this.beatT || 0) < 90) return; this.beatT = now; const S = this.S; this.tell('now', { t: this.T, market: S.market, mode: S.mode, day: S.replayDay, back: S.back, playing: this.playing, tz: S.tz, look: S.look, eyes: S.eyes, hidden: !!this.hidden }); },
  sendMarks() { if (this.win || this.guests.size) this.tell('marks', { symbol: this.marks.symbol, d: this.marks.d }); },
  heard(d) { const f = this.win ? GUEST[d.k] : HOST[d.k]; f?.call(this, d); },
  popOut(id) {
    const w = open(`${location.pathname}#/flow/panel/${id}/${this.of}`, `flow-${this.of}-${id}`, `popup,width=${id === 'ladder' || id === 'tape' || id === 'vola' || id === 'composite' ? 420 : 1100},height=760`); if (!w) return toast('The browser blocked the new window. Allow pop-ups for this page and try again', 'bad'); w.focus?.();
  },
  // The first message of the main window decides where a guest starts. Without one it opens on its own.
  async joinHost() { this.tell('hello', { panel: this.win }); await new Promise(ok => { this.joined = ok; setTimeout(ok, 1500); }); this.joined = null; if (!this.host) this.lone(true); },
  lone(on) { if (on === !!this.loneEl) return; if (on) { this.loneEl = h('p', { class: 'flone', role: 'status' }, 'The main window is closed. This one waits for it.'); this.el.work?.append(this.loneEl); } else { this.loneEl.remove(); this.loneEl = null; } },
  take1(d) { const S = this.S; Object.assign(S, { market: d.market, mode: d.mode, replayDay: d.day, back: d.back, tz: d.tz, replayT: d.t }); this.hidden = d.hidden; },
  // Follows the clock of the main window: small steps forward are played, everything else is a jump.
  async follow(d) {
    const S = this.S; if (this.moving) { this.nextBeat = d; return; } this.moving = true; try {
      if (d.market !== S.market || d.mode !== S.mode || d.back !== S.back) { this.take1(d); this.buildTop(); document.title = `${PANELS[this.win].title}, ${S.market}`; await this.openFeed(); } else if (d.mode === 'replay' && d.t && this.T) { const by = d.t - this.T; if (by > 0 && by <= 180000) this.core.send('advance', { t: d.t }); else if (by) { S.replayDay = d.day; await this.core.ask('jump', { t: d.t }); this.buildTop(); } this.S.replayT = d.t; } else if (d.mode === 'replay' && d.t && !this.T) { this.take1(d); await this.openFeed(); }
    } catch (e) { console.error(e); } finally { this.moving = false; const n = this.nextBeat; this.nextBeat = null; if (n && !this.closed) this.follow(n); }
  },
};
const HOST = {
  hello(d) { this.guests.set(d.panel, Date.now()); this.beat(true); this.sendMarks(); if (this.acc) this.tell('acc', { v: this.acc }); const L = this.S.layouts[this.S.ws]; if (d.panel !== 'chart' && leaves(L.tree).includes(d.panel) && !L.hidden.includes(d.panel) && leaves(L.tree).length - L.hidden.length > 1) this.ws.hide(d.panel); },
  alive(d) { if (!this.guests.has(d.panel)) HOST.hello.call(this, d); this.guests.set(d.panel, Date.now()); },
  gone(d) { const id = d.win; this.guests.delete(id); for (const [k, L] of Object.entries(this.S.layouts)) if (L.hidden.includes(id) && WORKSPACES[k]) { if (k === this.S.ws) this.ws.show(id); else L.hidden = L.hidden.filter(x => x !== id); } this.save(); },
  cross(d) { for (const p of [this.chart, this.heatPanel]) p?.shared(d.m); }, marks(d) { if (d.symbol !== this.marks.symbol) return; this.marks.replace(d.d); for (const [k] of this.guests) if (k !== d.win) this.sendMarks(); },
  set(d) { for (const k of OWN[d.win] || []) if (d.s?.[k]) this.S[k] = d.s[k]; this.save(); }, key(d) { ({ ' ': () => this.play(), ArrowLeft: () => this.step(-1), ArrowRight: () => this.step(1) })[d.key]?.(); }, act(d) { if (['breakEven', 'close', 'setStop', 'setTarget', 'cancel', 'move'].includes(d.what)) this.act(d.what, ...d.args); },
};
const GUEST = {
  bye() { this.host = 0; this.lone(true); },
  now(d) { this.host = Date.now(); this.lone(false); if (d.look !== this.S.look || d.eyes !== this.S.eyes) { this.S.look = d.look; this.S.eyes = d.eyes; this.applyLook(); } if (this.joined) { this.take1(d); this.joined(); return; } if (this.core && this.el.work) this.follow(d); },
  cross(d) { for (const p of [this.chart, this.heatPanel]) p?.shared(d.m); }, marks(d) { if (this.marks.symbol === d.symbol) this.marks.replace(d.d); }, acc(d) { this.acc = d.v; this.chart?.drawCross(); },
};
