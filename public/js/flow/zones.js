// Zones, levels and alerts: the part of the view that connects drawings, worker and lists.
import { h, menu, modal, field, select, toast, toggle } from '../ui.js';
import { ZKIND } from './drawlayer.js';
import { price as fmtPrice } from './fmt.js';
import { uid } from './marks.js';

let audio;
export function beep(kind = 'alert') { try { audio ??= new AudioContext(); const t = audio.currentTime, notes = kind === 'signal' ? [660, 880, 1175] : [880, 660]; notes.forEach((f, i) => { const o = audio.createOscillator(), g = audio.createGain(); o.frequency.value = f; o.type = 'sine'; g.gain.setValueAtTime(0, t + i * 0.12); g.gain.linearRampToValueAtTime(0.16, t + i * 0.12 + 0.015); g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.12 + 0.22); o.connect(g).connect(audio.destination); o.start(t + i * 0.12); o.stop(t + i * 0.12 + 0.25); }); } catch { /* no sound device */ } }
export const SETUPS = ['', 'F01', 'F02', 'F03', 'F04', 'F05', 'F06', 'F07', 'F08', 'F09'];
export const zoneMethods = {
  zoneState(id) { return this.zstates?.get(id)?.[1] || 'new'; },
  pushZones(all) { const M = this.marks, z = M.zones.map(({ id, lo, hi, t }) => ({ id, lo, hi, t })), a = M.alerts.map(({ id, price, t }) => ({ id, price, t })), k = JSON.stringify([z, a]); if (!all && k === this.zkey) return; this.zkey = k; this.core?.send('rezone', { zones: z, alerts: a }); },
  levels() { return [...(this.chartPanel?.prof.levels() || []), ...(this.extraLevels() || [])]; },
  askDays() { const S = this.S; this.core.send('days', { q: S.ws === 'bias' || S.prof.periods !== 'none' ? { session: S.prof.session, n: S.bias.n, joins: S.bias.joins[S.market] || [], week: S.prof.periods === 'week' && S.ws !== 'bias' } : null }); },
  P(ticks) { return fmtPrice(ticks, this.market || { tick: 1 }); },
  lists() { clearTimeout(this.listT); this.listT = setTimeout(() => { if (this.closed) return; for (const p of this.ws.live.values()) p.view?.refresh?.(); this.sideView?.refresh?.(); }, 30); },
  onlevels() { if (performance.now() - (this.levAt || 0) > 400) { this.levAt = performance.now(); this.sideView?.levels?.(); } },
  distances() { if (performance.now() - (this.disAt || 0) < 250 || this.last == null) return; this.disAt = performance.now(); document.querySelectorAll('.flow [data-dist]').forEach(e => { const [lo, hi] = e.dataset.dist.split(':').map(Number), d = this.last > hi ? hi - this.last : this.last < lo ? lo - this.last : 0, s = d === 0 ? 'here' : (d > 0 ? '+' : '') + this.P(d); if (e.textContent !== s) e.textContent = s; }); },
  // A touch of a zone or an alert, reported by the worker for exactly one trade.
  event(e) { if (this.win) return;
    const M = this.marks, z = M.zones.find(x => x.id === e.id), a = M.alerts.find(x => x.id === e.id); if (e.kind === 'zone' && z?.alert) this.alarm(`${z.setup ? z.setup + ' ' : ''}First return to the zone ${this.P(z.lo)} to ${this.P(z.hi)}`, e); else if (e.kind === 'alert' && a) this.alarm(`${a.name || 'Price alert'} reached at ${this.P(a.price)}`, e);
  },
  alarm(text, e, kind) { (this.alarms ??= []).unshift({ text, t: e.t }); this.alarms.length = Math.min(this.alarms.length, 50); toast(text, 'alarm'); if (this.S.sound) beep(kind); if (this.S.pauseOnAlert && this.S.mode === 'replay') this.play(false); if (document.hidden && this.S.mode === 'live' && globalThis.Notification?.permission === 'granted') new Notification('Order flow', { body: text }); },
  addAlert(price, name = '') { if (this.marks.alerts.some(a => a.price === price)) return toast('There is already an alert at this price'); this.marks.change(d => d.alerts.push({ id: uid(), price, name, t: this.T || Date.now() })); toast(`Alert at ${this.P(price)}`); },
  // One click: a zone around a level.
  zoneFromLevel(l) { const w = Math.max(l.group || 1, Math.round((this.chart ? this.chart.hi - this.chart.lo : 100) / 60)), below = this.last != null && l.price < this.last, z = this.marks.addZone({ lo: l.price - (below ? w : 0), hi: l.price + (below ? 0 : w), kind: below ? 'support' : 'resistance', side: below ? 1 : -1, note: l.name, t: this.T || Date.now() }); this.marks.sel = z; this.marks.onchange(); toast('Zone made. Drag its edges to change it'); },
  // F05: the delta peak and the rows around it with at least 60% of its delta.
  zoneFromProfile(d) {
    const f = this.chartPanel?.prof.by.get(d.id); if (!f) return; const up = d.pts[0].t <= d.pts[1].t ? f.close >= f.open : f.open >= f.close, side = d.side || (up ? 1 : -1), { p, d: dl, g } = f.rows, peak = side > 0 ? f.peakBuy : f.peakSell; let i = p.findIndex(q => q === Math.floor(peak / g) * g); if (i < 0) return; const need = dl[i] * side * 0.6; let a = i, b = i; while (a > 0 && dl[a - 1] * side >= need && p[a] - p[a - 1] === g) a--; while (b < p.length - 1 && dl[b + 1] * side >= need && p[b + 1] - p[b] === g) b++;
    const z = this.marks.addZone({ lo: p[a], hi: p[b] + g - 1, side, kind: side > 0 ? 'support' : 'resistance', setup: 'F05', note: `Delta peak, rows of ${g} ticks`, t: this.T || Date.now() }); this.marks.sel = z; this.marks.onchange(); toast(`F05 zone ${this.P(z.lo)} to ${this.P(z.hi)}. You hear a sound at the first return`);
  },
  priceItems(p, q, panel) {
    const l = this.levels().map(x => ({ ...x, d: Math.abs(panel.ch.Y(x.price) - q.y) })).sort((a, b) => a.d - b.d)[0], near = l && l.d < 9 ? l : null, out = []; if (near) out.push({ head: `${near.name} ${this.P(near.price)}` }, { label: 'Make a zone of it', icon: 'rect', act: () => this.zoneFromLevel(near) }, { label: 'Alert at this level', icon: 'marker', act: () => this.addAlert(near.price, near.name) }, { label: 'Keep as a line', icon: 'hline', act: () => this.marks.add({ id: uid(), type: 'hline', pane: 'price', pts: [{ t: this.T || Date.now(), p: near.price }], color: '#5b8def', width: 1, dash: 1, text: near.name }) }, '-');
    const al = this.marks.alerts.find(a => Math.abs(panel.ch.Y(a.price) - q.y) < 9); if (al) out.push({ label: 'Delete this alert', icon: 'trash', act: () => this.marks.remove(al) }); return [...out, { label: `Alert at ${this.P(p)}`, icon: 'marker', act: () => this.addAlert(p) }, { label: `Copy ${this.P(p)}`, icon: 'copy', act: () => navigator.clipboard.writeText(this.P(p)).then(() => toast('Price copied'), () => {}) }, ...(this.moreItems?.(p, q, panel) || []), '-'];
  },
  zoneItems(z) { const M = this.marks, set = (k, v) => () => M.change(() => { z[k] = v; if (k === 'kind') z.side = v === 'support' ? 1 : v === 'resistance' ? -1 : 0; }); return [{ head: `Zone ${this.P(z.lo)} to ${this.P(z.hi)}` }, ...Object.entries(ZKIND).map(([k, [t]]) => ({ label: t, on: z.kind === k, act: set('kind', k) })), { label: 'Edit...', icon: 'edit', act: () => this.editZone(z) }, { label: 'Delete zone', icon: 'trash', act: () => M.remove(z) }]; },
  zoneMenu(z, at) { const b = this.chart?.top.getBoundingClientRect(); menu(at || { clientX: b.left + b.width / 2, clientY: b.top + Math.max(20, this.chart.Y(z.hi)) }, this.zoneItems(z)); },
  editZone(z) {
    const M = this.marks, m = this.market, v = { ...z }, num = k => h('input', { type: 'number', step: m.tick, value: +(z[k] * m.tick).toFixed(8), onchange: e => { v[k] = Math.round(+e.target.value / m.tick); } });
    modal('Zone', h('div', { class: 'form' }, field('Upper price', num('hi')), field('Lower price', num('lo')), field('Kind', select(Object.entries(ZKIND).map(([k, x]) => [k, x[0]]), z.kind, x => { v.kind = x; v.side = x === 'support' ? 1 : x === 'resistance' ? -1 : 0; })), field('Setup', select(SETUPS.map(s => [s, s || 'None']), z.setup, x => { v.setup = x; })), h('div', { class: 'wide' }, field('Note', h('input', { value: z.note || '', onchange: e => { v.note = e.target.value.trim(); } }))), toggle('Alert at the first return', z.alert, x => { v.alert = x; })), { width: 460, actions: [['Cancel', null], ['Save', () => { if (!(v.hi >= v.lo)) { toast('The upper price must be above the lower one', 'bad'); return false; } M.change(() => Object.assign(z, v)); }, 'primary']] });
  },
  editPosition(d) { const I = h('input', { type: 'number', min: 1, step: 'any', value: d.risk, autofocus: true }); modal('Money at risk', field('If the stop is hit, in dollars', I, 'The quantity follows from it'), { width: 340, actions: [['Cancel', null], ['Save', () => { const v = +I.value; if (!(v > 0)) { toast('Please type an amount', 'bad'); return false; } this.marks.change(() => { d.risk = v; }); this.S.risk.money = v; this.save(); this.chartPanel.barOf = null; this.chartPanel.styleBar(); }, 'primary']] }); },
};
