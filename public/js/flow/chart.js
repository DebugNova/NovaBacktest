// The main chart: several panes on one time axis. Input only changes the view and calls draw(); frame() paints once per screen refresh.
import { h, put } from '../ui.js';
import { CALM } from '../motion.js';
import { p2, MONTHS } from '../time.js';
import { Series } from './series.js';
import { C, alpha, ramp, step, on } from './colors.js';
import { price as fmtPrice, short } from './fmt.js';

export const AXIS = 76, FOOT = 22, FONT = '"Segoe UI",Roboto,sans-serif', ROWH = 19;
const NICE = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 2500, 5000, 10000, 20000, 50000, 100000, 200000, 500000];
export const niceUp = x => NICE.find(n => n >= x - 1e-9) || Math.ceil(x);
export const kindName = (k, s) => k === 'time' ? s % 36e5 === 0 ? s / 36e5 + 'h' : s % 60000 === 0 ? s / 60000 + 'm' : s / 1000 + 's' : { range: 'R', volume: 'V', trades: 'T', delta: 'D' }[k] + (s >= 10000 && s % 1000 === 0 ? s / 1000 + 'K' : s);
export const STATS = {
  volume: ['Volume', (s, i) => s.vol(i), 0], delta: ['Delta', (s, i) => s.delta(i), 1], pct: ['Delta %', (s, i) => s.vol(i) ? 100 * s.delta(i) / s.vol(i) : 0, 1, 1], nt: ['Buys minus sells', (s, i) => s.nb[i] - s.ns[i], 1, 1], trades: ['Trades', (s, i) => s.nb[i] + s.ns[i], 0, 1],
  dmax: ['Highest delta', (s, i) => s.dmax[i], 1], dmin: ['Lowest delta', (s, i) => s.dmin[i], 1], cvd: ['CVD', (s, i) => s.cvd[3][i], 1], speed: ['Volume per second', (s, i) => s.vol(i) / Math.max(1, (s.t1[i] - s.t[i]) / 1000), 0], effort: ['Volume per tick', (s, i) => s.vol(i) / (s.h[i] - s.l[i] + 1), 0], secs: ['Seconds', (s, i) => (s.t1[i] - s.t[i]) / 1000, 0, 1],
};
export const PANES = { volume: 'Volume', delta: 'Delta', cvd: 'CVD', table: 'Table' };

export class FlowChart {
  constructor(flow, id, host, cfg) {
    Object.assign(this, { flow, id, host, cfg }); this.s = new Series(); this.bw = cfg.bw || 9; this.right = null; this.follow = true; this.auto = true; this.lo = this.hi = null; this.layers = []; this.cross = null; this.drag = null; this.pts = new Map(); this.ms = 0; this.frames = [];
    host.append(this.cv = h('canvas', { class: 'fcv' }), this.top = h('canvas', { class: 'fcv ftopcv', tabindex: 0, 'aria-label': 'Order flow chart' }), this.legend = h('div', { class: 'flegend' }), this.tip = h('div', { class: 'ftip' }), this.wait = h('div', { class: 'fwait' }, h('span', {}, 'Loading trades')), this.back = h('button', { class: 'ibtn flast', title: 'Back to the newest candle (End)', onclick: () => this.toLast() }, '»'));
    this.g = this.cv.getContext('2d', { alpha: false }); this.q = this.top.getContext('2d'); this.ro = new ResizeObserver(() => this.size()); this.ro.observe(host); this.input(); this.sub = [flow.core.on('bars', p => p.id === id && this.data(p)), flow.core.on('reset', () => { this.keepT = this.s.n && this.right !== null ? this.timeAt(this.right) : null; this.s.asked.clear(); })]; this.configure(); this.size();
  }
  destroy() { this.dead = true; this.ro.disconnect(); for (const f of this.sub) f(); this.flow.core.send('unchart', { id: this.id }); clearTimeout(this.tipT); }
  get m() { return this.flow.market || { tick: 1, step: 1 }; }
  calc() { const c = this.cfg; return { kind: c.kind, size: c.size, cvd: { start: c.cvd.start, min: c.cvd.min, max: c.cvd.max }, vwap: c.vwap || [] }; }
  configure() { const k = JSON.stringify(this.calc()); if (k === this.sentCfg) return; const other = this.sentCfg && (this.cfg.kind !== this.s.kind || this.cfg.size !== this.s.size); if (other && this.s.n) this.keepT = this.follow ? null : this.timeAt(this.right); this.sentCfg = k; this.flow.core.send('chart', { id: this.id, cfg: this.calc() }); }
  data(p) {
    const S = this.s, n0 = S.n, first = p.first; S.apply(p); if (!p.n) { this.wait.classList.toggle('on', true); this.draw(); return; } this.wait.classList.remove('on');
    if (first || this.right === null) { if (this.keepT != null && !this.follow) { const i = S.idx(this.keepT); this.right = i < 0 ? this.home() : i + 1; } else { this.right = this.home(); this.follow = true; } this.keepT = null; this.snap = true; this.vg = null; } else if (p.n > n0 && this.follow && CALM) this.right = this.home();
    this.onbars?.(p); this.draw(); if (this.hover != null) this.drawCross();
  }
  pad() { return Math.max(3, Math.min(12, this.W / this.bw * 0.08)); }
  home() { return this.s.n + this.pad(); }
  toLast() { this.follow = true; this.auto = true; this.draw(); }
  size() { const r = this.host.getBoundingClientRect(), d = this.dpr = window.devicePixelRatio || 1; if (!r.width || !r.height) return; this.w = r.width; this.H = r.height; this.W = r.width - AXIS; for (const c of [this.cv, this.top]) { c.width = Math.round(r.width * d); c.height = Math.round(r.height * d); c.style.width = r.width + 'px'; c.style.height = r.height + 'px'; } if (this.follow && this.s.n) this.right = this.home(); this.render(); this.drawCross(); }

  // ---- places
  X(i) { return this.W - (this.right - i - 0.5) * this.bw; } // middle of candle i
  I(x) { return this.right - (this.W - x) / this.bw - 0.5; }
  Y(p) { const a = this.box.price; return a.y + (this.hi + 0.5 - p) / (this.hi - this.lo + 1) * a.h; } // middle of the tick
  P(y) { const a = this.box.price; return this.hi + 0.5 - (y - a.y) / a.h * (this.hi - this.lo + 1); }
  timeAt(i) { const S = this.s, k = Math.floor(i); if (!S.n) return null; if (k < 0) return S.t[0] + k * this.sec(); if (k >= S.n) return S.t[S.n - 1] + (k - S.n + 1) * this.sec(); return S.t[k]; }
  sec() { const S = this.s; return S.kind === 'time' ? S.size : S.n > 20 ? (S.t[S.n - 1] - S.t[S.n - 21]) / 20 : 60000; }
  iAt(t) { const S = this.s, i = S.idx(t); if (i < 0) return S.n ? (t - S.t[0]) / this.sec() : 0; if (i === S.n - 1) { const over = (t - S.t[i]) / this.sec(); return S.kind === 'time' ? i + Math.floor(over) : i + (over > 1 ? over : 0); } return i; }
  layout() {
    const on = this.cfg.panes.filter(p => p.on), tab = on.find(p => p.k === 'table'), th = tab ? this.cfg.rows.length * ROWH + 1 : 0, H = this.H - FOOT - th, box = {}, rest = on.filter(p => p.k !== 'table'), sum = Math.min(0.75, rest.reduce((a, p) => a + p.h, 0)), k = rest.length ? sum / rest.reduce((a, p) => a + p.h, 0) : 0; let y = 0; box.price = { k: 'price', y: 0, h: Math.round(H * (1 - sum)) }; y = box.price.h;
    for (const p of on) { const hh = p.k === 'table' ? th : Math.round(H * p.h * k); box[p.k] = { k: p.k, y, h: hh, cfg: p }; y += hh; } this.order = ['price', ...on.map(p => p.k)]; const last = box[this.order.filter(q => q !== 'table').at(-1)]; if (last && y !== this.H - FOOT) { const d = this.H - FOOT - y; last.h += d; let seen = false; for (const q of this.order) { if (seen) box[q].y += d; if (box[q] === last) seen = true; } } this.box = box;
  }
  visible() { const n = this.s.n; return [Math.max(0, Math.floor(this.I(0) - 0.5)), Math.min(n, Math.ceil(this.I(this.W) + 1.5))]; }
  fit(a, b) {
    const S = this.s; let hi = -Infinity, lo = Infinity; for (let i = a; i < b; i++) { if (S.h[i] > hi) hi = S.h[i]; if (S.l[i] < lo) lo = S.l[i]; } if (!isFinite(hi)) return null; const seen = [lo, hi]; for (const l of this.layers) { const r = l.range?.(this, a, b, seen); if (r) { lo = Math.min(lo, r[0]); hi = Math.max(hi, r[1]); } } const m = Math.max(2, (hi - lo) * 0.07), px = (hi - lo + 2 * m) / Math.max(60, this.box.price.h - 40); let top = m, low = m; for (const l of this.layers) { const r = l.room?.(this); if (r) { top = Math.max(top, r[0] * px); low = Math.max(low, r[1] * px); } } return [lo - low, hi + top];
  }

  // ---- painting
  draw() { if (!this.raf && !this.dead) this.raf = requestAnimationFrame(t => { this.raf = 0; this.frame(t); }); }
  frame(t) {
    let more = false; const dt = Math.min(50, t - (this.ft || t - 16)); this.ft = t;
    if (this.kin && !this.drag) { this.right += this.kin * dt; this.kin *= Math.exp(-dt / 260); if (Math.abs(this.kin) < 0.0004) this.kin = 0; else more = true; this.limit(); }
    if (this.zoomTo) { const z = this.zoomTo, k = CALM ? 1 : 1 - Math.exp(-dt / 45), i = this.I(z.x); this.bw += (z.bw - this.bw) * k; if (Math.abs(z.bw - this.bw) < z.bw * 0.004) { this.bw = z.bw; this.zoomTo = null; } else more = true; if (this.follow) this.right = this.home(); else this.right = i + 0.5 + (this.W - z.x) / this.bw; }
    if (this.follow && this.right !== null && this.s.n) { const d = this.home() - this.right; if (Math.abs(d) > 0.01 && !this.snap && !CALM && Math.abs(d) * this.bw < this.W) { this.right += d * (1 - Math.exp(-dt / 70)); more = true; } else this.right = this.home(); }
    this.render(dt); if (this.moving) more = true; if (more) this.draw(); else this.ft = 0; this.paintCross();
  }
  render(dt = 16) {
    if (!this.w || !this.g) return; const t0 = performance.now(), g = this.g, d = this.dpr; g.setTransform(d, 0, 0, d, 0, 0); g.fillStyle = C.bg; g.fillRect(0, 0, this.w, this.H); this.layout(); this.said = []; this.moving = false; if (!this.s.n || this.right === null) return; const [a, b] = this.visible(); this.va = a; this.vb = b;
    if (this.auto || this.lo === null) { const f = this.fit(a, b); if (f) { if (this.lo === null || this.snap || CALM || this.drag?.k === 'pan') { [this.lo, this.hi] = f; } else { const k = 1 - Math.exp(-dt / 55), e = (f[1] - f[0]) * 0.002; for (const [q, v] of [['lo', f[0]], ['hi', f[1]]]) { if (Math.abs(v - this[q]) > e) { this[q] += (v - this[q]) * k; this.moving = true; } else this[q] = v; } } } } this.snap = false;
    this.grid(g, a, b); const P = this.box.price; g.save(); g.beginPath(); g.rect(0, P.y, this.W, P.h); g.clip(); for (const l of this.layers) if (l.under) l.draw(this, g, a, b); this.candles(g, a, b); for (const l of this.layers) if (!l.under && !l.pane) l.draw(this, g, a, b); g.restore();
    for (const k of this.order) if (k !== 'price') { const B = this.box[k]; g.save(); g.beginPath(); g.rect(0, B.y, this.W, B.h); g.clip(); this[k](g, a, b, B); for (const l of this.layers) if (l.pane) l.draw(this, g, a, b, k); g.restore(); }
    this.gapMarks(g, a, b); this.axes(g, a, b); this.legendNow(); this.back.classList.toggle('on', !this.follow); this.ms = performance.now() - t0; this.frames.push(this.ms); if (this.frames.length > 240) this.frames.shift();
  }
  // Steps of the price scale, in ticks.
  priceStep() { const P = this.box.price, per = (this.hi - this.lo + 1) / P.h * 46; const m = 10 ** Math.floor(Math.log10(Math.max(1, per))); return [1, 2, 2.5, 5, 10].map(x => x * m).find(x => x >= per && Number.isInteger(x)) || Math.ceil(per); }
  grid(g, a, b) { const P = this.box.price, s = this.priceStep(); g.strokeStyle = C.grid; g.lineWidth = 1; g.beginPath(); for (let p = Math.ceil(this.lo / s) * s; p <= this.hi; p += s) { const y = Math.round(this.Y(p)) + 0.5; g.moveTo(0, y); g.lineTo(this.W, y); } this.marks = this.timeMarks(a, b); for (const m of this.marks) { const x = Math.round(this.X(m.i)) + 0.5; g.moveTo(x, 0); g.lineTo(x, this.H - FOOT); } g.stroke(); void P; }
  timeMarks(a, b) {
    const S = this.s, Z = this.flow.zone, L = i => S.t[i] / 1000 + Z.off(S.t[i] / 1000), steps = [1, 5, 10, 30, 60, 300, 600, 900, 1800, 3600, 7200, 14400, 28800, 86400, 172800, 604800]; if (b <= a) return [];
    for (const s of steps) { if (S.kind === 'time' && s < S.size / 1000) continue; const out = []; let last = -1e9, prev = a > 0 ? Math.floor(L(a - 1) / s) : null, ok = true; for (let i = a; i < b; i++) { const v = L(i), k = Math.floor(v / s); if (prev !== null && k !== prev) { if (this.X(i) - last < 74) { ok = false; if (s !== steps.at(-1)) break; } else { const d = new Date(v * 1000), day = Math.floor(v / 86400) !== Math.floor(L(Math.max(0, i - 1)) / 86400); out.push({ i, day, text: day || s >= 86400 ? this.flow.hidden ? 'New day' : `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}` : `${p2(d.getUTCHours())}:${p2(d.getUTCMinutes())}${s < 60 ? ':' + p2(d.getUTCSeconds()) : ''}` }); last = this.X(i); } } prev = k; } if (ok) return out; if (s === steps.at(-1)) return out; } return [];
  }
  // What the footprint shows at this zoom: 'numbers', 'colors' or null for normal candles.
  footMode() { const c = this.cfg; if (!c.foot) return null; const w = this.bw; if (w < 3.5) return null; const need = c.style === 1 ? 62 : c.style === 4 ? 66 : 42, px = this.rowPx(); return w >= need && px >= 11.5 ? 'numbers' : 'colors'; }
  groupNow() { const c = this.cfg; if (c.group > 0) return c.group; const need = c.style === 1 ? 62 : c.style === 4 ? 66 : 42, per = (this.hi - this.lo + 1) / this.box.price.h; return niceUp(per * (this.bw >= need ? 13.5 : 4)); }
  rowPx() { return this.groupNow() / (this.hi - this.lo + 1) * this.box.price.h; }
  candles(g, a, b) {
    const S = this.s, bw = this.bw, mode = this.footMode(); this.mode = mode; if (mode && this.footprint(g, a, b, mode)) return; if (!mode && this.sentG) { this.sentG = null; this.flow.core.send('foot', { id: this.id, g: 0 }); }
    if (this.hideCandles) return; const w = Math.max(1, Math.min(bw - 1, Math.round(bw * 0.72))), thin = bw < 2.6; for (const up of [true, false]) { g.fillStyle = up ? C.up : C.dn; g.beginPath(); for (let i = a; i < b; i++) { if (S.c[i] >= S.o[i] !== up) continue; const x = Math.round(this.X(i)), y0 = this.Y(S.h[i]), y1 = this.Y(S.l[i]); g.rect(x - (thin ? 0 : 0.5), y0, 1, Math.max(1, y1 - y0)); if (!thin) { const q = this.Y(Math.max(S.o[i], S.c[i])), z = this.Y(Math.min(S.o[i], S.c[i])); g.rect(x - w / 2, q, w, Math.max(1, z - q)); } } g.fill(); }
  }
  num(lots) { const v = lots * this.m.step, a = Math.abs(v); return a >= 1000 ? short(v) : a >= 100 ? v.toFixed(0) : a >= 10 ? v.toFixed(a >= 30 ? 0 : 1) : a >= 1 ? v.toFixed(1) : a >= 0.095 ? v.toFixed(1) : a > 0 ? (v < 0 ? '-' : '') + '.0' : '0'; }
  footprint(g, a, b, mode) {
    const S = this.s, G = this.groupNow(), core = this.flow.core; if (this.sentG !== G) { this.sentG = G; core.send('foot', { id: this.id, g: G }); }
    const miss = S.missing(G, a, b); if (miss) { const pad = Math.max(20, b - a), k = `${S.gen}:${G}:${miss}`; if (!S.asked.has(k)) { S.asked.add(k); const x = Math.max(0, miss[0] === a ? miss[0] - pad : miss[0]), y = Math.min(S.n, miss[1] === b ? miss[1] + pad : miss[1]), n = S.n; core.ask('cells', { id: this.id, a: x, b: y, g: G }).then(c => { S.asked.delete(k); if (this.dead || !c || c.gen !== S.gen) return; const keepLast = S.cell(G, n - 1); S.keep(c); if (keepLast && c.b >= n) S.levels.get(G).set(n - 1, keepLast); this.draw(); }).catch(() => S.asked.delete(k)); } }
    const g0 = miss ? this.vg && !S.missing(this.vg, a, b) ? this.vg : null : G; if (g0 === null) { if (!this.vg || this.vg === G) return false; } const use = g0 ?? this.vg; this.vg = use; const style = this.cfg.style, bw = this.bw, P = this.box.price, px = use / (this.hi - this.lo + 1) * P.h, numbers = mode === 'numbers' && px >= 11, cw = numbers ? Math.max(4, Math.min(9, bw * 0.07)) : bw > 11 ? Math.max(1.5, bw * 0.12) : 0, gap = bw > 8 ? Math.max(1, bw * 0.05) : 0.5;
    const buyR = ramp(C.cell, C.buy), sellR = ramp(C.cell, C.sell), paths = new Map(), add = (color, x, y, w, hh) => { let p = paths.get(color); if (!p) paths.set(color, p = []); p.push(x, y, w, hh); }, texts = [], pocs = [], line = px >= 5 ? 0.6 : 0, volR = ramp(C.cell, C.vol);
    // thin candle on the left
    for (const up of [true, false]) { g.fillStyle = up ? C.up : C.dn; g.beginPath(); for (let i = a; i < b; i++) { if (S.c[i] >= S.o[i] !== up) continue; const x = this.X(i) - bw / 2 + gap, y0 = this.Y(S.h[i]), y1 = this.Y(S.l[i]), q = this.Y(Math.max(S.o[i], S.c[i])), z = this.Y(Math.min(S.o[i], S.c[i])); if (cw) { g.rect(x + cw / 2 - 0.5, y0, 1, Math.max(1, y1 - y0)); g.rect(x, q, cw, Math.max(1, z - q)); } else if (!S.cell(use, i)) g.rect(x + bw / 2 - 1, y0, 1, Math.max(1, y1 - y0)); } g.fill(); }
    for (let i = a; i < b; i++) {
      const c = S.cell(use, i); if (!c) continue; const n = c.buy.length, x0 = this.X(i) - bw / 2 + gap + (cw ? cw + 1.5 : 0), W = bw - gap * 2 - (cw ? cw + 1.5 : 0); let mb = 1, mv = 1, md = 1, poc = 0; for (let r = 0; r < n; r++) { const u = c.buy[r], s = c.sell[r]; mb = Math.max(mb, u, s); md = Math.max(md, Math.abs(u - s)); if (u + s > mv) { mv = u + s; poc = r; } }
      const imb = numbers && style === 1 && this.cfg.imb.on ? this.imbalance(c) : null;
      for (let r = 0; r < n; r++) {
        const u = c.buy[r], s = c.sell[r], v = u + s, yt = this.Y((c.lo + r + 1) * use - 0.5), yb = this.Y((c.lo + r) * use - 0.5), y = yt, hh = Math.max(0.8, yb - yt - line); if (yb < P.y || yt > P.y + P.h) continue; const mid = (yt + yb) / 2;
        if (numbers && style === 1) { const w2 = W / 2; add(s > u ? sellR[step(s / mb)] : C.cell, x0, y, w2 - 0.5, hh); add(u >= s && u ? buyR[step(u / mb)] : C.cell, x0 + w2, y, w2, hh); texts.push(x0 + w2 / 2, mid, this.num(s), imb?.[r] === -1 ? 2 : s > u ? 1 : 0, x0 + w2 * 1.5, mid, this.num(u), imb?.[r] === 1 ? 3 : u > s ? 1 : 0); }
        else if (style === 3) { const L = Math.max(1, W * v / mv); add(numbers && r === poc ? C.bright : volR[9], x0, y, L, hh); if (numbers) texts.push(x0 + W - 3 + 1e6, mid, this.num(v), r === poc ? 4 : 1); }
        else if (numbers && style === 4) { const w2 = W * 0.46, d = u - s; add(d >= 0 ? buyR[step(d / md)] : sellR[step(-d / md)], x0, y, w2, hh); add(volR[9], x0 + w2 + 1, y, Math.max(1, (W - w2 - 1) * v / mv), hh); texts.push(x0 + w2 / 2, mid, (d > 0 ? '+' : '') + this.num(d), 1, x0 + w2 + (W - w2) / 2, mid, this.num(v), 1); }
        else { const d = u - s; add(v ? d >= 0 ? buyR[step(d / md)] : sellR[step(-d / md)] : C.cell, x0, y, W, hh); if (numbers) texts.push(x0 + W / 2, mid, (d > 0 ? '+' : '') + this.num(d), 1); }
      }
      if ((numbers || px >= 6 && bw >= 16) && n > 1) pocs.push(x0, this.Y((c.lo + poc + 1) * use - 0.5), W, px);
      if (numbers && !this.plain) { const y = this.Y(c.lo * use - 0.5) + 11, d = S.delta(i); texts.push(x0 + W / 2, y, `V ${this.num(S.vol(i))}  Δ ${d > 0 ? '+' : ''}${this.num(d)}`, d >= 0 ? 5 : 6); }
    }
    for (const [color, r] of paths) { g.fillStyle = color; g.beginPath(); for (let k = 0; k < r.length; k += 4) g.rect(r[k], r[k + 1], r[k + 2], r[k + 3]); g.fill(); }
    if (pocs.length) { g.strokeStyle = C.poc; g.lineWidth = numbers ? 1.6 : 1; g.beginPath(); for (let k = 0; k < pocs.length; k += 4) g.rect(pocs[k] + 0.5, pocs[k + 1], pocs[k + 2] - 1, pocs[k + 3] - 1); g.stroke(); }
    if (texts.length) { const fs = Math.max(8.5, Math.min(12, px - 3, bw / 8.2)), ink = [C.cellInk, '#ffffff', C.imbS, C.imbB, '#10141c', C.buyInk, C.sellInk]; g.textBaseline = 'middle'; for (const kind of [0, 1, 2, 3, 4, 5, 6]) { g.fillStyle = ink[kind]; g.font = `${kind >= 2 ? 700 : 500} ${fs}px ${FONT}`; for (let k = 0; k < texts.length; k += 4) if (texts[k + 3] === kind) { const right = texts[k] > 5e5; g.textAlign = right ? 'right' : 'center'; g.fillText(texts[k + 2], right ? texts[k] - 1e6 : texts[k], texts[k + 1]); } } }
    this.shown = { g: use, numbers, x0: gap + (cw ? cw + 1.5 : 0) }; return true;
  }
  // Same rule as in the worker, on the rows that are on the screen.
  imbalance(c) { const { ratio, min } = this.cfg.imb, n = c.buy.length, out = new Int8Array(n); let least = min / this.m.step; if (!(least > 0)) { let s = 0; for (let r = 0; r < n; r++) s += c.buy[r] + c.sell[r]; least = Math.max(1, s / n / 2); } for (let r = 0; r < n; r++) { const u = c.buy[r], s = c.sell[r], below = r ? c.sell[r - 1] : 0, above = r + 1 < n ? c.buy[r + 1] : 0; if (u >= least && u >= ratio * below) out[r] = 1; else if (s >= least && s >= ratio * above) out[r] = -1; } return out; }

  // ---- lower panes
  volume(g, a, b, B) {
    const S = this.s; let top = 1; for (let i = a; i < b; i++) top = Math.max(top, S.vol(i)); B.max = top; const k = (B.h - 8) / top, w = Math.max(1, this.bw * 0.76), up = ramp(C.vol, C.buy), dn = ramp(C.vol, C.sell); for (let i = a; i < b; i++) { const v = S.vol(i), d = S.delta(i) / (v || 1); g.fillStyle = d >= 0 ? up[step(d * 2)] : dn[step(-d * 2)]; const hh = Math.max(1, v * k); g.fillRect(this.X(i) - w / 2, B.y + B.h - hh, w, hh); }
    let s = 0; const N = 20, from = Math.max(0, a - N); g.strokeStyle = alpha(C.ink, 0.55); g.lineWidth = 1; g.beginPath(); for (let i = from; i < b; i++) { s += S.vol(i); if (i - N >= from) s -= S.vol(i - N); if (i >= a && i >= N - 1) { const y = B.y + B.h - s / N * k; i === a || i === N - 1 ? g.moveTo(this.X(i), y) : g.lineTo(this.X(i), y); } } g.stroke();
    if (this.cfg.effort) { g.fillStyle = C.gap; let bodies = 0; s = 0; for (let i = from; i < b; i++) { if (i >= a && i >= N && S.vol(i) > 1.5 * s / N && Math.abs(S.c[i] - S.o[i]) < bodies / N / 2 && i < S.closed) { const x = this.X(i), y = B.y + B.h - S.vol(i) * k - 4; g.beginPath(); g.moveTo(x, y); g.lineTo(x - 3, y - 5); g.lineTo(x + 3, y - 5); g.fill(); } s += S.vol(i); bodies += Math.abs(S.c[i] - S.o[i]); if (i - N >= from) { s -= S.vol(i - N); bodies -= Math.abs(S.c[i - N] - S.o[i - N]); } } }
  }
  delta(g, a, b, B) {
    const S = this.s, pct = this.cfg.deltaPct, V = i => pct ? S.vol(i) ? 100 * S.delta(i) / S.vol(i) : 0 : S.delta(i); let top = 1; for (let i = a; i < b; i++) top = Math.max(top, Math.abs(V(i)), pct ? 0 : S.dmax[i], pct ? 0 : -S.dmin[i]); B.max = top; B.mid = B.y + B.h / 2; const k = (B.h / 2 - 5) / top, w = Math.max(1, this.bw * 0.76);
    if (!pct && this.bw >= 5) { g.fillStyle = alpha(C.dim, 0.6); g.beginPath(); for (let i = a; i < b; i++) g.rect(Math.round(this.X(i)) - 0.5, B.mid - S.dmax[i] * k, 1, (S.dmax[i] - S.dmin[i]) * k); g.fill(); }
    for (const up of [true, false]) { g.fillStyle = up ? C.buy : C.sell; g.beginPath(); for (let i = a; i < b; i++) { const v = V(i); if (v >= 0 !== up || !v) continue; const hh = Math.max(1, Math.abs(v) * k); g.rect(this.X(i) - w / 2, up ? B.mid - hh : B.mid, w, hh); } g.fill(); }
    // Delta one way, candle the other way: a hint for absorption.
    g.fillStyle = C.gap; g.beginPath(); for (let i = a; i < b; i++) { const v = S.vol(i), d = v ? 100 * S.delta(i) / v : 0; if (Math.abs(d) >= 15 && (S.c[i] - S.o[i]) * d < 0 && this.bw >= 4) { const y = d > 0 ? B.mid - V(i) * k - 4 : B.mid - V(i) * k + 4; g.moveTo(this.X(i) + 2, y); g.arc(this.X(i), y, 2, 0, 7); } } g.fill(); g.strokeStyle = C.line; g.beginPath(); g.moveTo(0, B.mid + 0.5); g.lineTo(this.W, B.mid + 0.5); g.stroke();
  }
  cvd(g, a, b, B) {
    const [o, hi, lo, c] = this.s.cvd; let x = -Infinity, y = Infinity; for (let i = a; i < b; i++) { x = Math.max(x, hi[i]); y = Math.min(y, lo[i]); } if (!isFinite(x)) return; const m = Math.max(1, (x - y) * 0.08); x += m; y -= m; B.hi = x; B.lo = y; const Y = B.Y = v => B.y + (x - v) / (x - y) * B.h; B.P = q => x - (q - B.y) / B.h * (x - y);
    if (y < 0 && x > 0) { g.strokeStyle = C.line; g.beginPath(); g.moveTo(0, Math.round(Y(0)) + 0.5); g.lineTo(this.W, Math.round(Y(0)) + 0.5); g.stroke(); }
    if (this.cfg.cvd.view === 'candles') { const w = Math.max(1, this.bw * 0.7); for (const up of [true, false]) { g.fillStyle = up ? C.buy : C.sell; g.beginPath(); for (let i = a; i < b; i++) { if (c[i] >= o[i] !== up) continue; const X = Math.round(this.X(i)); g.rect(X - 0.5, Y(hi[i]), 1, Math.max(1, Y(lo[i]) - Y(hi[i]))); if (this.bw >= 2.6) { const t = Y(Math.max(o[i], c[i])); g.rect(X - w / 2, t, w, Math.max(1, Y(Math.min(o[i], c[i])) - t)); } } g.fill(); } }
    else { g.strokeStyle = C.cvd; g.lineWidth = 1.5; g.lineJoin = 'round'; g.beginPath(); let pen = false; for (let i = Math.max(0, a - 1); i < Math.min(this.s.n, b + 1); i++) { const cut = i > 0 && Math.abs(o[i] - c[i - 1]) > 0 && o[i] === 0; if (!pen || cut) g.moveTo(this.X(i), Y(c[i])); else g.lineTo(this.X(i), Y(c[i])); pen = true; } g.stroke(); }
  }
  table(g, a, b, B) {
    const S = this.s, rows = this.cfg.rows, w = this.bw, text = w >= 25; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `500 ${Math.min(11, w / 3.1)}px ${FONT}`; const amt = ramp(C.cell, C.va), up = ramp(C.cell, C.buy), dn = ramp(C.cell, C.sell);
    rows.forEach((k, r) => { const [, f, signed, plain] = STATS[k], y = B.y + 1 + r * ROWH; let top = 1e-9; for (let i = a; i < b; i++) top = Math.max(top, Math.abs(f(S, i))); for (let i = a; i < b; i++) { const v = f(S, i), z = Math.abs(v) / top; g.fillStyle = signed ? v >= 0 ? up[step(z)] : dn[step(z)] : amt[step(z)]; g.fillRect(this.X(i) - w / 2 + (w > 6 ? 0.5 : 0), y, w - (w > 6 ? 1 : 0), ROWH - 1); } if (text) { g.fillStyle = C.bright; for (let i = a; i < b; i++) { const v = f(S, i); g.fillText(plain ? Math.abs(v) >= 1000 ? short(v) : String(Math.round(v)) : this.num(v), this.X(i), y + ROWH / 2); } } });
  }
  gapMarks(g, a, b) { const S = this.s; for (const q of this.flow.gaps || []) { if (q.n < 1 || !S.n || q.t1 < S.t[a] || q.t0 > S.t1[b - 1]) continue; const x0 = this.X(Math.max(a, S.idx(q.t0))), x1 = this.X(Math.min(S.n - 1, S.idx(q.t1))); g.fillStyle = alpha(C.gap, 0.12); g.fillRect(x0, 0, Math.max(3, x1 - x0), this.H - FOOT); g.fillStyle = C.gap; g.font = `600 11px ${FONT}`; g.textAlign = 'left'; g.textBaseline = 'top'; g.fillText(`${q.n.toLocaleString('en-US')} trades missing`, x0 + 6, this.box.price.y + this.box.price.h - 18); } }

  // ---- axes and labels
  // The name of a line: above it, below it where it would cover the numbers at the top, and beside a name that is already there.
  name(g, text, x, y) { const b = y < 38 ? Math.max(y + 14, 38) : y - 2, w = g.measureText(text).width; for (let k = 0; k < this.said.length; k++) { const q = this.said[k]; if (Math.abs(q[2] - b) < 12 && x < q[1] + 7 && x + w > q[0] - 7) { x = q[1] + 8; k = -1; } } this.said.push([x, x + w, b]); g.fillText(text, x, b); }
  tag(g, y, text, bg, ink = '#fff', sub) { const H = sub ? 32 : 18; y = Math.max(H / 2, Math.min(this.H - FOOT - H / 2, y)); g.fillStyle = bg; g.beginPath(); g.roundRect(this.W + 1, y - H / 2, AXIS - 4, H, 3); g.fill(); g.fillStyle = ink; g.font = `600 11.5px ${FONT}`; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(text, this.W + 7, sub ? y - 7 : y + 0.5); if (sub) { g.font = `500 10.5px ${FONT}`; g.fillText(sub, this.W + 7, y + 8); } }
  axes(g, a, b) {
    const S = this.s, P = this.box.price, T = this.H - FOOT; g.fillStyle = C.bg; g.fillRect(this.W, 0, AXIS, this.H); g.fillRect(0, T, this.w, FOOT); g.strokeStyle = C.line; g.lineWidth = 1; g.beginPath(); g.moveTo(this.W + 0.5, 0); g.lineTo(this.W + 0.5, T); g.moveTo(0, T + 0.5); g.lineTo(this.w, T + 0.5); for (const k of this.order.slice(1)) { const y = Math.round(this.box[k].y) + 0.5; g.moveTo(0, y); g.lineTo(this.w, y); } g.stroke();
    g.font = `500 11.5px ${FONT}`; g.textBaseline = 'middle'; g.textAlign = 'left'; const s = this.priceStep(), last = S.c[S.n - 1], ly = this.Y(last), tags = this.tags = []; for (const l of this.layers) l.tags?.(this, tags); g.fillStyle = C.dim; for (let p = Math.ceil(this.lo / s) * s; p <= this.hi; p += s) { const y = this.Y(p); if (y > P.y + 6 && y < P.y + P.h - 6 && Math.abs(y - ly) > 20) g.fillText(fmtPrice(p, this.m), this.W + 7, y); }
    const small = (B, v, y) => { if (B.h > 34) g.fillText(Math.abs(v * this.m.step) < 0.095 ? short(v * this.m.step) : this.num(v), this.W + 7, y); }; for (const k of ['volume', 'delta', 'cvd']) { const B = this.box[k]; if (!B) continue; g.fillStyle = C.dim; g.font = `500 11px ${FONT}`; if (k === 'volume') small(B, B.max, B.y + 10); else if (k === 'delta') { const f = this.cfg.deltaPct ? v => g.fillText(Math.round(v) + '%', this.W + 7, v > 0 ? B.y + 10 : B.y + B.h - 9) : v => small(B, v, v > 0 ? B.y + 10 : B.y + B.h - 9); f(B.max); f(-B.max); } else if (B.Y) { const v = S.cvd[3][S.n - 1]; for (const q of [B.hi - (B.hi - B.lo) * 0.1, B.lo + (B.hi - B.lo) * 0.1]) if (Math.abs(B.Y(q) - B.Y(v)) > 15) small(B, q, B.Y(q)); if (v <= B.hi && v >= B.lo) { g.fillStyle = C.cvd; small(B, v, B.Y(v)); } } }
    const tb = this.box.table; if (tb) { g.font = `500 11px ${FONT}`; this.cfg.rows.forEach((k, r) => { g.fillStyle = C.dim; g.fillText({ nt: 'Buys-sells', dmax: 'High delta', dmin: 'Low delta', speed: 'Per second', effort: 'Per tick' }[k] || STATS[k][0], this.W + 7, tb.y + 1 + r * ROWH + ROWH / 2); }); }
    g.fillStyle = C.dim; g.textAlign = 'center'; for (const m of this.marks) { g.font = `${m.day ? 700 : 500} 11.5px ${FONT}`; g.fillStyle = m.day ? C.ink : C.dim; const x = this.X(m.i); if (x < this.W - 20) g.fillText(m.text, x, T + FOOT / 2 + 1); }
    for (const t of tags) if (t.y > P.y && t.y < P.y + P.h) this.tag(g, t.y, t.text, t.color, t.ink); if (ly > P.y - 1 && ly < P.y + P.h + 1) { const up = S.c[S.n - 1] >= S.o[S.n - 1]; g.strokeStyle = alpha(up ? C.up : C.dn, 0.7); g.setLineDash([2, 3]); g.beginPath(); g.moveTo(0, Math.round(ly) + 0.5); g.lineTo(this.W, Math.round(ly) + 0.5); g.stroke(); g.setLineDash([]); this.tag(g, ly, fmtPrice(last, this.m), up ? C.up : C.dn, on(up ? C.up : C.dn), this.count()); }
    void a; void b;
  }
  count() { const S = this.s; if (S.kind !== 'time' || !this.flow.T) return ''; const d = Math.max(0, Math.ceil((S.t[S.n - 1] + S.size - this.flow.T) / 1000)); if (d > S.size / 1000) return ''; return d >= 3600 ? `${Math.floor(d / 3600)}:${p2(Math.floor(d / 60) % 60)}:${p2(d % 60)}` : `${p2(Math.floor(d / 60))}:${p2(d % 60)}`; }
  legendNow() {
    const S = this.s, i = this.hover != null && this.hover >= 0 && this.hover < S.n ? this.hover : S.n - 1, F = p => fmtPrice(p, this.m), v = S.vol(i), d = S.delta(i), k = `${i}:${S.c[i]}:${v}:${d}`; if (k === this.lk) return; this.lk = k; const up = S.c[i] >= S.o[i], seg = (a, b, cls = '') => h('span', { class: cls }, h('i', {}, a), b);
    put(this.legend, seg('O', F(S.o[i])), seg('H', F(S.h[i])), seg('L', F(S.l[i])), seg('C', F(S.c[i]), up ? 'cup' : 'cdn'), seg('Volume', short(v * this.m.step)), seg('Delta', `${d > 0 ? '+' : ''}${short(d * this.m.step)} (${v ? Math.round(100 * d / v) : 0}%)`, d >= 0 ? 'buy' : 'sell'));
  }

  // ---- crosshair, on its own canvas
  drawCross() { if (!this.crossRaf && !this.dead) this.crossRaf = requestAnimationFrame(() => { this.crossRaf = 0; this.paintCross(); }); }
  paintCross() {
    const g = this.q, d = this.dpr, c = this.cross || this.far; g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, this.w, this.H); if (!this.s.n || !this.box) return; for (const l of this.layers) l.over?.(this, g); if (!c) return; const S = this.s, i = Math.round(this.I(c.x)), x = Math.round(this.X(i)) + 0.5, T = this.H - FOOT; g.strokeStyle = alpha(C.dim, 0.75); g.lineWidth = 1; g.setLineDash([3, 3]); g.beginPath(); if (c.x <= this.W) { g.moveTo(x, 0); g.lineTo(x, T); } if (c.y != null && c.y < T) { g.moveTo(0, Math.round(c.y) + 0.5); g.lineTo(this.W, Math.round(c.y) + 0.5); } g.stroke(); g.setLineDash([]);
    if (c.x <= this.W) { const t = this.timeAt(i) / 1000, q = this.flow.zone.date(t), s = `${this.flow.hidden ? '' : q.getUTCDate() + ' ' + MONTHS[q.getUTCMonth()] + '  '}${p2(q.getUTCHours())}:${p2(q.getUTCMinutes())}${S.kind !== 'time' || S.size < 60000 ? ':' + p2(q.getUTCSeconds()) : ''}`; g.font = `600 11.5px ${FONT}`; const w = g.measureText(s).width + 14, X = Math.max(0, Math.min(this.W - w, x - w / 2)); g.fillStyle = '#3a465d'; g.beginPath(); g.roundRect(X, T + 2, w, FOOT - 4, 3); g.fill(); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, X + w / 2, T + FOOT / 2 + 0.5); }
    if (c.y != null && c.y < T) { const B = this.paneAt(c.y), v = B?.k === 'price' ? fmtPrice(Math.round(this.P(c.y)), this.m) : B?.k === 'cvd' && B.P ? this.num(B.P(c.y)) : B?.k === 'volume' ? this.num(Math.max(0, (B.y + B.h - c.y) / (B.h - 8) * B.max)) : B?.k === 'delta' ? this.cfg.deltaPct ? Math.round((B.mid - c.y) / (B.h / 2 - 5) * B.max) + '%' : this.num((B.mid - c.y) / (B.h / 2 - 5) * B.max) : ''; if (v) this.tag(g, c.y, v, '#3a465d'); }
  }
  paneAt(y) { for (const k of this.order) { const B = this.box[k]; if (y >= B.y && y < B.y + B.h) return B; } return null; }
  setCross(c) { this.cross = c; const i = c && c.x <= this.W ? Math.round(this.I(c.x)) : null; if (i !== this.hover) { this.hover = i; if (this.s.n && this.box) this.legendNow(); } this.drawCross(); this.flow.share?.(this, c && i !== null ? { t: this.timeAt(i), p: this.paneAt(c.y)?.k === 'price' ? this.P(c.y) : null } : null); }
  // Crosshair of another panel.
  shared(m) { this.far = m && this.s.n && this.box ? { x: this.X(Math.floor(this.iAt(m.t))), y: m.p != null && m.p >= this.lo && m.p <= this.hi ? this.Y(m.p) : null } : null; this.drawCross(); }
  tooltip(e) {
    clearTimeout(this.tipT); this.tip.classList.remove('on'); if (this.drag || !this.cross || this.cross.x > this.W) return; const { x, y } = this.cross; this.tipT = setTimeout(() => {
      const S = this.s, i = this.hover, B = this.paneAt(y); if (this.dead || i == null || i < 0 || i >= S.n || !B) return; const N = v => short(v * this.m.step), v = S.vol(i), d = S.delta(i), rows = []; const u = this.shown; if (B.k === 'price' && this.mode && u) { const c = S.cell(u.g, i), p = Math.floor(Math.round(this.P(y)) / u.g), r = c ? p - c.lo : -1; if (c && r >= 0 && r < c.buy.length) rows.push(['Price', u.g > 1 ? `${fmtPrice(p * u.g, this.m)} to ${fmtPrice((p + 1) * u.g - 1, this.m)}` : fmtPrice(p, this.m)], ['Sellers', N(c.sell[r])], ['Buyers', N(c.buy[r])], ['Delta here', N(c.buy[r] - c.sell[r])], null); }
      if (B.k === 'price' && !rows.length && (y < this.Y(S.h[i]) - 6 || y > this.Y(S.l[i]) + 6)) return; rows.push(['Volume', N(v)], ['Delta', `${N(d)} (${v ? (100 * d / v).toFixed(1) : 0}%)`], ['Highest, lowest', `${N(S.dmax[i])}, ${N(S.dmin[i])}`], ['Trades', (S.nb[i] + S.ns[i]).toLocaleString('en-US')], ['Buys minus sells', (S.nb[i] - S.ns[i]).toLocaleString('en-US')], ['CVD', N(S.cvd[3][i])], ['Height', `${S.h[i] - S.l[i]} ticks`]);
      put(this.tip, rows.map(r => r ? h('div', {}, h('span', {}, r[0]), h('b', {}, r[1])) : h('hr'))); const w = this.tip.offsetWidth, hh = this.tip.offsetHeight; this.tip.style.left = (x + 18 + w > this.W ? x - w - 14 : x + 18) + 'px'; this.tip.style.top = Math.max(4, Math.min(this.H - hh - 4, y + 14)) + 'px'; this.tip.classList.add('on');
    }, 420); void e;
  }

  // ---- input
  limit() { const n = this.s.n; this.right = Math.max(3, Math.min(n + this.W / this.bw * 0.9, this.right)); }
  zoomAt(x, f) { const now = this.zoomTo?.bw || this.bw, bw = Math.max(0.6, Math.min(260, now * f)); this.zoomTo = { x: Math.min(x, this.W), bw }; this.kin = 0; this.cfg.bw = bw; clearTimeout(this.keepBw); this.keepBw = setTimeout(() => this.flow.save(), 800); this.draw(); }
  zoomPrice(f, y) { this.auto = false; const P = this.box.price, at = y == null ? (this.lo + this.hi) / 2 : this.P(y), k = Math.max(4 / (this.hi - this.lo), f); void P; this.lo = at - (at - this.lo) * k; this.hi = at + (this.hi - at) * k; this.draw(); }
  input() {
    const el = this.top, pos = e => { const r = el.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    el.addEventListener('wheel', e => { e.preventDefault(); if (!this.s.n) return; const { x, y } = pos(e), dy = e.deltaY * (e.deltaMode ? 30 : 1); this.tip.classList.remove('on'); if (e.shiftKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) { this.follow = false; this.right += (e.deltaX || dy) / this.bw * 0.8; this.limit(); this.check(); return this.draw(); } if (x > this.W || e.ctrlKey) return this.zoomPrice(Math.exp(dy * 0.0012), y); this.zoomAt(x, Math.exp(-dy * 0.0014)); }, { passive: false });
    el.addEventListener('pointerdown', e => {
      if (e.button === 1 || !this.s.n) return; const p = pos(e); el.focus({ preventScroll: true }); this.pts.set(e.pointerId, p); el.setPointerCapture(e.pointerId); clearTimeout(this.tipT); this.tip.classList.remove('on'); if (e.button === 2) return;
      if (this.pts.size === 2) { const [a, b] = [...this.pts.values()]; this.drag = { k: 'pinch', d: Math.hypot(a.x - b.x, a.y - b.y), bw: this.bw }; return; } this.kin = 0; this.zoomTo = null; const bord = this.borderAt(p); if (bord) { this.drag = { k: 'pane', pane: bord, y: p.y, h: bord.cfg.h }; document.body.classList.add('resizing'); return; }
      if (p.x > this.W) { this.drag = { k: 'scale', y: p.y, lo: this.lo, hi: this.hi }; return; } if (p.y > this.H - FOOT) { this.drag = { k: 'time', x: p.x, bw: this.bw }; return; }
      for (const l of [...this.layers].reverse()) { const d = l.down?.(this, p, e); if (d) { this.drag = { k: 'layer', l, d }; this.draw(); return; } }
      this.drag = { k: 'pan', x: p.x, y: p.y, right: this.right, lo: this.lo, hi: this.hi, t: performance.now(), v: 0, lx: p.x, free: !this.auto || this.paneAt(p.y)?.k !== 'price' ? !this.auto : null, moved: false };
    });
    el.addEventListener('pointermove', e => {
      const p = pos(e); if (this.pts.has(e.pointerId)) this.pts.set(e.pointerId, p); const D = this.drag;
      if (!D) { this.setCross(p); if (e.pointerType !== 'touch') { this.tooltip(e); el.style.cursor = this.cursorAt(p); } return; } this.setCross(D.k === 'layer' || D.k === 'pan' ? p : null);
      if (D.k === 'pinch') { const [a, b] = [...this.pts.values()]; if (b) { const mid = (a.x + b.x) / 2, i = this.I(mid); this.bw = Math.max(0.6, Math.min(260, D.bw * Math.hypot(a.x - b.x, a.y - b.y) / D.d)); this.follow = false; this.right = i + 0.5 + (this.W - mid) / this.bw; this.limit(); } }
      else if (D.k === 'pan') { const dx = p.x - D.x, dy = p.y - D.y; if (!D.moved && Math.hypot(dx, dy) < 3) return; D.moved = true; if (Math.abs(dx) > 1) this.follow = false; this.right = D.right - dx / this.bw; this.limit(); if (D.free) { const k = (D.hi - D.lo + 1) / this.box.price.h; this.lo = D.lo + dy * k; this.hi = D.hi + dy * k; } const now = performance.now(); if (now > D.t) { D.v = D.v * 0.6 - (p.x - D.lx) / this.bw / (now - D.t) * 0.4; D.lx = p.x; D.t = now; } }
      else if (D.k === 'scale') { const f = Math.exp((p.y - D.y) * 0.005), m = (D.lo + D.hi) / 2, half = Math.max(2, (D.hi - D.lo) / 2 * f); this.auto = false; this.lo = m - half; this.hi = m + half; } else if (D.k === 'time') { this.bw = Math.max(0.6, Math.min(260, D.bw * Math.exp((p.x - D.x) * 0.006))); this.cfg.bw = this.bw; if (this.follow) this.right = this.home(); }
      else if (D.k === 'pane') { const H = this.H - FOOT; D.pane.cfg.h = Math.max(0.05, Math.min(0.6, D.h - (p.y - D.y) / H)); } else if (D.k === 'layer') D.d.move?.(p, e); this.draw();
    });
    const up = e => { this.pts.delete(e.pointerId); const D = this.drag, p = pos(e); if (e.button === 2 && e.type === 'pointerup') return; this.drag = null; if (!D) return; if (D.k === 'pan') { if (D.moved && performance.now() - D.t < 60 && Math.abs(D.v) > 0.002 && !CALM) this.kin = Math.max(-0.4, Math.min(0.4, D.v)); this.check(); if (!D.moved && e.type === 'pointerup') this.onclick?.(p, e); } else if (D.k === 'pane' || D.k === 'time') { document.body.classList.remove('resizing'); this.flow.save(); } else if (D.k === 'layer') D.d.up?.(p, e); this.draw(); };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('pointerleave', () => { if (!this.drag) { this.setCross(null); clearTimeout(this.tipT); this.tip.classList.remove('on'); } });
    el.addEventListener('dblclick', e => { const p = pos(e); if (p.x > this.W) { this.auto = true; this.draw(); } else if (this.borderAt(p)) { this.borderAt(p).cfg.h = 0.13; this.draw(); this.flow.save(); } else this.ondouble?.(p, e); });
    el.addEventListener('contextmenu', e => { e.preventDefault(); this.oncontext?.(pos(e), e); });
  }
  check() { if (this.s.n && Math.abs(this.right - this.home()) < 1.2) this.follow = true; }
  borderAt(p) { if (!this.box || p.x > this.W) return null; for (const k of this.order.slice(1)) { const B = this.box[k]; if (Math.abs(p.y - B.y) < 4) return k === 'table' ? null : B; } return null; }
  cursorAt(p) { if (this.borderAt(p)) return 'row-resize'; if (p.x > this.W) return 'ns-resize'; if (p.y > this.H - FOOT) return 'ew-resize'; for (const l of [...this.layers].reverse()) { const c = l.cursor?.(this, p); if (c) return c; } return 'crosshair'; }
  image() { const c = document.createElement('canvas'); c.width = this.cv.width; c.height = this.cv.height; const g = c.getContext('2d'); g.drawImage(this.cv, 0, 0); return c; }
}
