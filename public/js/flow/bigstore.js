// Big trades on the page, shared by the chart and the heatmap. Eight numbers per trade: time, price, size, side, parts, first, last, end.
export class BigStore {
  constructor(core) { this.n = 0; this.a = new Float64Array(8192); this.auto = null; this.from = null; this.qs = []; this.subs = new Set(); core.on('reset', () => { this.n = 0; }); core.on('big', d => this.take(d)); }
  take(d) { if (d.first) this.n = 0; const n = d.a.length; while (this.n * 8 + n > this.a.length) { const x = new Float64Array(this.a.length * 2); x.set(this.a); this.a = x; } this.a.set(d.a, this.n * 8); const from = this.n; this.n += n / 8; this.auto = d.auto; this.from = d.from; this.qs = d.qs; for (const f of this.subs) f(d.first ? this.n : from, d); }
  on(f) { this.subs.add(f); return () => this.subs.delete(f); }
  lower(t) { let lo = 0, hi = this.n; while (lo < hi) { const m = (lo + hi) >> 1; if (this.a[m * 8] < t) lo = m + 1; else hi = m; } return lo; }
}
