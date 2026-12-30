// Drawings and zones of one market, stored by price and time. The same ones appear in every panel, live and in replay.
import { api, toast } from '../ui.js';
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
export class Marks {
  constructor(onchange) { this.onchange = onchange; this.guest = false; this.clear(); }
  clear() { this.d = { v: 1, draw: [], zones: [], alerts: [] }; this.sel = null; this.undoS = []; this.redoS = []; this.symbol = null; }
  async load(symbol) { await this.flush(); this.clear(); try { const d = await api('flow/store/marks-' + symbol); this.d = { v: 1, draw: [], zones: [], alerts: [], ...d }; this.symbol = symbol; } catch (e) { toast('Drawings not loaded: ' + e.message, 'bad'); } this.onchange(); }
  get draw() { return this.d.draw; }
  get zones() { return this.d.zones; }
  get alerts() { return this.d.alerts; }
  // Call before a change that can be undone.
  note() { this.undoS.push(JSON.stringify(this.d)); if (this.undoS.length > 100) this.undoS.shift(); this.redoS = []; }
  change(fn, quiet) { if (!quiet) this.note(); const r = fn(this.d); this.touch(); return r; }
  touch() { this.dirty = true; clearTimeout(this.t); this.t = setTimeout(() => this.flush(), 400); this.ontouch?.(); this.onchange(); }
  // The state of another window of the same view.
  replace(d) { const id = this.sel?.id; this.d = d; this.sel = [...d.draw, ...d.zones].find(x => x.id === id) || null; if (!this.guest) { this.dirty = true; clearTimeout(this.t); this.t = setTimeout(() => this.flush(), 400); } this.onchange(); }
  async flush(last) { clearTimeout(this.t); if (this.guest || !this.dirty || !this.symbol) return; this.dirty = false; const body = JSON.stringify(this.d); try { if (last) fetch('/api/flow/store/marks-' + this.symbol, { method: 'PUT', keepalive: true, headers: { 'content-type': 'application/json' }, body }); else await api('flow/store/marks-' + this.symbol, 'PUT', this.d); } catch (e) { this.dirty = true; toast('Drawings not saved: ' + e.message, 'bad'); } }
  step(from, to) { if (!from.length) return; to.push(JSON.stringify(this.d)); this.d = JSON.parse(from.pop()); this.sel = null; this.touch(); }
  undo() { this.step(this.undoS, this.redoS); }
  redo() { this.step(this.redoS, this.undoS); }
  add(x) { this.change(d => d.draw.push(x)); this.sel = x; this.onchange(); return x; }
  remove(x) { this.change(d => { d.draw = d.draw.filter(q => q !== x); d.zones = d.zones.filter(q => q !== x); d.alerts = d.alerts.filter(q => q !== x); }); this.sel = null; this.onchange(); }
  addZone(z) { const o = { id: uid(), lo: 0, hi: 0, side: 0, kind: 'undecided', setup: '', note: '', t: this.now?.() ?? Date.now(), alert: true, ...z }; if (o.lo > o.hi) [o.lo, o.hi] = [o.hi, o.lo]; this.change(d => d.zones.push(o)); return o; }
}
