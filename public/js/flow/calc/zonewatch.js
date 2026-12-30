// Watches zones and price alerts, trade by trade. States: new, touched (first return), used (a minute closed on the other side).
import { TMASK } from './format.js';
export class ZoneWatch {
  constructor() { this.zones = []; this.alerts = []; this.reset(); }
  reset() { this.st = new Map(); this.last = null; this.min = -1; this.events = []; this.changed = true; }
  // Lists from the page. What is new is judged from now on, or from its own time when the trades are read again.
  set(zones, alerts) { this.zones = zones; this.alerts = alerts; const keep = new Set([...zones, ...alerts].map(x => x.id)); for (const [id, s] of this.st) { const z = zones.find(x => x.id === id); if (!keep.has(id) || z && (z.lo !== s.lo || z.hi !== s.hi)) { this.st.delete(id); this.changed = true; } } }
  get(id) { return this.st.get(id); }
  state(z) { let s = this.st.get(z.id); if (!s) this.st.set(z.id, s = { state: 'new', out: 0, from: 0, t: null, lo: z.lo, hi: z.hi }); return s; }
  trades(f, a, b, past) {
    const { zones, alerts, events } = this; if (!zones.length && !alerts.length) { if (b > a) { this.last = f.rows[(b - 1) * 4 + 2]; this.min = Math.floor((f.day + (f.rows[(b - 1) * 4 + 1] & TMASK)) / 60000); } return; } const Z = zones.map(z => [z, this.state(z)]), A = alerts.map(x => [x, this.state({ id: x.id, lo: x.price, hi: x.price })]), R = f.rows; let last = this.last, min = this.min;
    for (let i = a, k = a * 4; i < b; i++, k += 4) {
      const t = f.day + (R[k + 1] & TMASK), p = R[k + 2], m = Math.floor(t / 60000);
      if (m !== min) { if (min >= 0) for (const [z, s] of Z) if (s.state === 'touched' && (s.from > 0 ? last < z.lo : last > z.hi)) { s.state = 'used'; s.end = t; this.changed = true; if (!past) events.push({ kind: 'used', id: z.id, t, price: last }); } min = m; }
      for (const [z, s] of Z) { if (s.state !== 'new' || t < z.t) continue; if (p > z.hi) s.out = 1; else if (p < z.lo) s.out = -1; else if (s.out) { s.state = 'touched'; s.from = s.out; s.t = t; this.changed = true; if (!past) events.push({ kind: 'zone', id: z.id, t, price: p, from: s.out }); } if (s.out && s.was && s.was !== s.out && s.state === 'new') { s.state = 'touched'; s.from = s.was; s.t = t; this.changed = true; if (!past) events.push({ kind: 'zone', id: z.id, t, price: p, from: s.was }); } s.was = s.out; }
      if (last !== null) for (const [x, s] of A) if (s.state === 'new' && t >= x.t && (last < x.price && p >= x.price || last > x.price && p <= x.price)) { s.state = 'fired'; s.t = t; this.changed = true; if (!past) events.push({ kind: 'alert', id: x.id, t, price: p }); }
      last = p;
    }
    this.last = last; this.min = min;
  }
  states() { return [...this.st].map(([id, s]) => [id, s.state, s.t]); }
  take() { const e = this.events; this.events = []; return e; }
}
