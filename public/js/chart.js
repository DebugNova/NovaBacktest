// Canvas chart: candles, axes, panes, crosshair, drawings and draggable orders.
import { bucket, MONTHS, DAYS, isDaily, labelDate, fmtDate, fmtTime, fmtSec } from './time.js';
import { TOOLS, FREE, paint, hit, hitHandle, moveHandle, smartFit, rgba } from './drawings.js';
import { CALM, anim, leave } from './motion.js';
import { DEFS, drawMain, subData, indLabel } from './indicators.js';
import { htfRange, htfWidth, htfScale } from './htf.js';

const MINW = 0.4, MAXW = 120, clampW = w => Math.max(MINW, Math.min(MAXW, w));
const AXIS_W = 64, AXIS_H = 26, FONT = '-apple-system,"Segoe UI",Roboto,sans-serif';
const el = (tag, cls, parent) => { const e = document.createElement(tag); if (cls) e.className = cls; parent?.append(e); return e; };
const nice = x => { const e = 10 ** Math.floor(Math.log10(x)), f = x / e; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * e; };

export class Chart {
  constructor(app, host, cfg) {
    this.app = app; this.cfg = cfg; this.host = host;
    host.classList.add('chart');
    this.cv = el('canvas', '', host); this.ov = el('canvas', 'ov', host);
    this.legend = el('div', 'legend', host);
    this.toLast = el('button', 'to-last', host); this.toLast.title = 'Scroll to the latest candle'; this.toLast.textContent = '»'; this.toLast.onclick = () => this.glideToLast();
    this.autoBtn = el('button', 'auto-btn', host); this.autoBtn.textContent = 'A'; this.autoBtn.title = 'Auto-fit prices'; this.autoBtn.onclick = () => { this.auto = !this.auto; this.draw(); };
    this.maxBtn = app.ibtn('big', 'Enlarge or restore this chart (Alt+Enter)', () => { app.activate(this); app.maximize(); }, 'max-btn', 15); host.append(this.maxBtn);
    this.g = this.cv.getContext('2d'); this.o = this.ov.getContext('2d');
    this.barW = cfg.barW || 8; this.auto = true; this.lo = 0; this.hi = 1; this.mouse = null; this.pending = null; this.drag = null; this.hoverD = null; this.zones = [];
    this.kin = null; this.zoomA = null; this.snap = true; this.need = 0; this.drew = [false, false]; // whether the last two presses were used by a drawing tool
    this.ptrs = new Map(); this.axisTags = []; this.slots = []; this.hotspots = []; this.cache = new Map(); this.touch = false;
    this.subs = []; this.top = 0; this.bottom = 1; this.series = this.market.series(cfg.tf); this.axis(); this.right = this.series.n + 12;
    this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(host);
    this.bind(); this.buildLegend(); this.resize(); this.scrollToLast();
  }
  destroy() { this.ro.disconnect(); cancelAnimationFrame(this.raf); this.raf = 1; this.host.innerHTML = ''; this.host.className = ''; this.host.replaceWith(this.host.cloneNode(false)); }
  // In the backtest every chart shows the same market, in Live each chart has its own.
  get market() { return this.app.marketOf(this); }
  get draws() { return this.app.drawingsOf(this); }
  get tick() { return this.market.tick; }
  get pip() { return this.market.meta.pip; }
  get word() { return this.market.meta.word || 'pips'; }
  get ink() { return this.app.settings.chart.text; }
  fmt(p) { return p.toFixed(this.market.meta.digits); }

  // ---- geometry
  xi(i) { return this.W - (this.right - i) * this.barW; }
  ix(x) { return this.right - (this.W - x) / this.barW; }
  X(t) { return this.xi(this.series.idx(t)); }
  Xf(t) { const S = this.series, i = S.idx(t); return this.xi(i + Math.max(0, Math.min(0.99, (t - S.time(i)) / S.tf.sec))); }
  Y(p) { return this.top + (this.hi - p) / (this.hi - this.lo) * (this.bottom - this.top); }
  P(y) { return this.hi - (y - this.top) / (this.bottom - this.top) * (this.hi - this.lo); }
  resize() {
    const r = this.host.getBoundingClientRect(); if (!r.width || !r.height) return;
    this.dpr = window.devicePixelRatio || 1; const old = this.W, end = this.series.n - 1, gap = this.right - end; this.w = r.width; this.h = r.height; this.W = r.width - this.axW;
    // Looking at the latest candles: keep them in the same place, with room for what is drawn beside them.
    if (old && gap >= 0 && gap < old / this.barW && old !== this.W) { const o = this.W; this.W = old; const roomy = gap >= this.pad() - 1; this.W = o; this.right = end + (roomy ? Math.max(this.pad(), gap * o / old) : gap * o / old); }
    for (const c of [this.cv, this.ov]) { c.width = Math.round(r.width * this.dpr); c.height = Math.round(r.height * this.dpr); c.style.width = r.width + 'px'; c.style.height = r.height + 'px'; }
    if (this.lgAuto && this.lv && this.lgShut !== (this.h < 340 || this.w < 560)) this.buildLegend();
    if (!old) this.scrollToLast(); this.render();
  }
  // Long prices such as 27843.90 need a wider price scale.
  axis() { const S = this.series, p = S.n ? this.fmt(S.c[S.n - 1] * this.tick).length : 7; this.axW = AXIS_W + Math.max(0, p - 7) * 7; if (this.w) this.W = this.w - this.axW; }
  setSym(id) { this.veil(); this.still(); this.cfg.sym = id; this.pending = this.temp = null; this.hoverD = null; this.lines = []; this.zones = []; this.fvgKey = null; this.cache.clear(); this.series = this.market.series(this.cfg.tf); this.axis(); this.buildLegend(); this.scrollToLast(); }
  // The candles were loaded again, usually with more history: stay where the view was.
  reload() {
    const s = this.series, n = s.n, end = n - 1, follow = !n || (end <= this.right && end >= this.right - this.W / this.barW), keep = this.right - end, t = n && s.time(Math.floor(this.right)), part = this.right - Math.floor(this.right);
    this.fvgKey = null; this.cache.clear(); this.series = this.market.series(this.cfg.tf); this.axis(); this.slideTo = null; this.buildLegend(); if (!n) { this.veil(); return this.scrollToLast(); } this.right = follow ? this.series.n - 1 + keep : this.series.idx(t) + part; this.draw();
  }
  // Room kept free to the right of the last candle, more when higher timeframe candles are drawn there.
  pad() { const q = this.cfg.indicators.find(i => i.type === 'htf' && !i.hidden), w = this.W || 800; return Math.max(6, (q ? Math.min(w * 0.6, htfWidth(q, w) + q.p.offset * htfScale(w) + 6) : w * 0.12) / this.barW); }
  still() { this.kin = null; this.zoomA = null; this.slideTo = null; this.snap = true; }
  // Fade from the current picture into the next one: timeframe, indicator, color and session changes.
  veil(ms = 190) { if (CALM || !this.W || this.host.querySelector('.veil')) return; const v = el('canvas', 'veil'); v.width = this.cv.width; v.height = this.cv.height; v.style.width = this.w + 'px'; v.style.height = this.h + 'px'; v.getContext('2d').drawImage(this.cv, 0, 0); this.ov.before(v); leave(v, [{ opacity: 1 }, { opacity: 0 }], ms, () => v.remove()); }
  // Travel back to the newest candle, or cut to it with a fade when it is far away.
  glideToLast() { const to = this.series.n - 1 + this.pad(); if (CALM || Math.abs(to - this.right) * this.barW > this.W * 4) { this.veil(); return this.scrollToLast(); } this.kin = this.zoomA = null; this.auto = true; this.slideTo = to; this.draw(); }
  scrollToLast() { this.still(); this.right = this.series.n - 1 + this.pad(); this.auto = true; this.draw(); }
  scrollToTime(t) { this.veil(); this.still(); this.right = this.series.idx(t) + (this.W / this.barW) * 0.4; this.auto = true; this.draw(); }
  // Show from time t to the latest candle.
  fit(t) { const s = this.series, n = s.n - 1 - Math.max(0, Math.min(s.n - 2, s.idx(t))); this.barW = Math.max(0.4, Math.min(60, this.W * 0.92 / Math.max(5, n))); this.scrollToLast(); }
  setTf(id) {
    this.veil(); this.still();
    const s = this.series, n = s.n, last = n - 1 <= this.right && n - 1 >= this.right - this.W / this.barW, t = s.time(Math.round(this.right));
    this.cfg.tf = id; this.series = this.market.series(id); this.auto = true; this.fvgKey = null; this.pending = null;
    if (last) this.scrollToLast(); else { this.right = this.series.idx(t); this.draw(); }
    this.buildLegend(); this.app.live?.need(this.cfg.sym);
  }
  // Called around a replay move so the view follows the newest candle.
  beforeMove() { this.n0 = this.series.n; this.keep = this.series.n - 1 - (this.slideTo ?? this.right); this.follow = this.keep <= 0 && -this.keep <= this.W / this.barW; }
  afterMove(jump) {
    // A jump to another session starts with a fitted price scale: the old one was set for other prices.
    if (jump) { this.still(); this.auto = true; }
    const to = this.series.n - 1 - this.keep;
    if (jump && !this.follow) this.scrollToLast(); else if (jump) this.right = to;
    else if (this.follow) {
      if (this.zoomA) this.zoomA.i += this.series.n - this.n0; // zooming while the replay runs stays on the newest candle
      else if (CALM || this.drag || (to - this.right) * this.barW > this.W / 2) { this.slideTo = null; this.right = to; } else this.slideTo = to; // the chart slides to make room for the new candle
    }
    // With a hand-set price scale, slide it just enough to keep the newest price in view.
    if (!this.auto && this.follow) { const p = this.series.c[this.series.n - 1] * this.tick, h = this.hi - this.lo, m = h * 0.12; if (p > this.hi - m || p < this.lo + m) { const d = jump ? p - (this.hi + this.lo) / 2 : p > this.hi - m ? p - this.hi + m : p - this.lo - m; this.hi += d; this.lo += d; } }
    this.draw();
  }

  // ---- rendering
  draw() { this.need = 2; this.raf ||= requestAnimationFrame(t => this.frame(t)); }
  drawCross() { this.need ||= 1; this.raf ||= requestAnimationFrame(t => this.frame(t)); }
  // One pass per screen refresh: move whatever is gliding, then paint once.
  frame(ts) {
    this.raf = 0; const dt = ts - this.ts < 100 ? Math.max(1, ts - this.ts) : 16; this.ts = ts;
    if (this.kin) { this.right -= this.kin * dt / this.barW; this.kin *= Math.exp(-dt / 260); if (Math.abs(this.kin) < 0.015) this.kin = null; else this.need = 2; }
    if (this.zoomA) { const z = this.zoomA, k = Math.log(z.to / this.barW), done = Math.abs(k) < 0.003 || CALM; this.barW = done ? z.to : this.barW * Math.exp(k * (1 - Math.exp(-dt / 55))); this.right = z.i + (this.W - z.x) / this.barW; if (done) this.zoomA = null; this.cfg.barW = this.barW; this.need = 2; }
    if (this.slideTo != null) { if (this.kin || this.zoomA) this.slideTo = null; else { const d = this.slideTo - this.right; if (Math.abs(d) * this.barW < 0.3) { this.right = this.slideTo; this.slideTo = null; } else this.right += d * (1 - Math.exp(-dt / 65)); this.need = 2; } }
    const full = this.need === 2, moving = this.kin || this.zoomA || this.slideTo != null; this.need = 0;
    if (full) { if (this.render(dt) || moving) this.draw(); } else { this.overlay(); this.updateLegend(); }
  }
  // Results that only change when a candle does.
  memo(key, fn) { const k = this.series.n + ':' + this.market.rev, id = this.series.tf.id + key, q = this.cache.get(id); if (q && q.k === k) return q.v; const v = fn(); if (this.cache.size > 40) this.cache.clear(); this.cache.set(id, { k, v }); return v; }
  // Slide a right-aligned label left until it clears the ones already placed.
  place(x, y, w) { for (let g = 0; g < 6; g++) { const o = this.slots.find(q => Math.abs(q.y - y) < 13 && x > q.x - q.w - 8 && x - w < q.x + 8); if (!o) break; x = o.x - o.w - 10; } this.slots.push({ x, y, w }); return x; }
  layout() {
    const subs = this.cfg.indicators.filter(i => DEFS[i.type].pane === 'sub' && !i.hidden), H = this.h - AXIS_H;
    let tot = 0; for (const s of subs) tot += s.height || 0.18; const k = Math.min(1, 0.7 / (tot || 1));
    let y = H; this.subs = [];
    for (const s of [...subs].reverse()) { const h = Math.round((s.height || 0.18) * k * H); this.subs.unshift({ ind: s, top: y - h + 1, bottom: y }); y -= h; }
    this.top = 0; this.bottom = y;
  }
  range() { return [Math.max(0, Math.floor(this.ix(0)) - 1), Math.min(this.series.n - 1, Math.ceil(this.right) + 1)]; }
  render(dt) {
    if (!this.W) return false; if (!this.series.n) return this.blank();
    let easing = false; this.axisTags = []; this.slots = []; this.hotspots = []; this.labels = [];
    const { g, series: S, app } = this, st = app.settings.chart, tk = this.tick;
    this.layout(); this.right = Math.max(3, Math.min(S.n - 2 + this.W / this.barW, this.right));
    const [a, b] = this.range(); this.a = a; this.b = b;
    if (this.auto && b >= a) {
      let hi = -1e9, lo = 1e9; for (let i = a; i <= b; i++) { if (S.h[i] > hi) hi = S.h[i]; if (S.l[i] < lo) lo = S.l[i]; }
      let head = 0; for (const ind of this.cfg.indicators) if (ind.type === 'htf' && !ind.hidden) { const q = htfRange(this, ind); if (q) { hi = Math.max(hi, q[0]); lo = Math.min(lo, q[1]); if (ind.p.labels) head = 48; } }
      // Room above the highest candle, enough for the timeframe names.
      const pad = Math.max((hi - lo) * 0.1, 5), box = this.bottom - this.top, top = Math.max(pad, head && box > 120 ? (hi - lo + pad) * head / (box - head) : 0), H = (hi + top) * tk, L = (lo - pad) * tk;
      if (dt && !this.snap && !CALM) { const k = 1 - Math.exp(-dt / 45), px = (this.bottom - this.top) / (H - L); this.hi += (H - this.hi) * k; this.lo += (L - this.lo) * k; if (Math.max(Math.abs(H - this.hi), Math.abs(L - this.lo)) * px > 0.4) easing = true; else { this.hi = H; this.lo = L; } } else { this.hi = H; this.lo = L; }
    }
    this.snap = false;
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    g.fillStyle = st.bg; g.fillRect(0, 0, this.w, this.h);
    const tt = this.timeTicks(), pt = this.priceTicks(this.lo, this.hi, this.bottom - this.top);
    if (st.grid) { g.strokeStyle = st.gridColor; g.lineWidth = 1; g.beginPath(); for (const q of tt) { const x = Math.round(q.x) + 0.5; g.moveTo(x, 0); g.lineTo(x, this.h - AXIS_H); } for (const p of pt) { const y = Math.round(this.Y(p)) + 0.5; g.moveTo(0, y); g.lineTo(this.W, y); } g.stroke(); }
    g.save(); g.beginPath(); g.rect(0, 0, this.W, this.bottom); g.clip();
    const inds = this.cfg.indicators.filter(i => !i.hidden && DEFS[i.type].pane === 'main');
    const under = new Set(['killzones', 'fvg', 'volume', 'windows', 'range', 'blocks', 'daysep']);
    for (const i of inds) if (under.has(i.type)) drawMain(g, this, i, a, b);
    this.bars(a, b, st); g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    for (const i of inds) if (i.type === 'htf') drawMain(g, this, i, a, b);
    for (const i of inds) if (!under.has(i.type) && i.type !== 'htf') drawMain(g, this, i, a, b);
    this.words(st);
    this.markers(a);
    const D = this.draws;
    if (!D.hidden) for (const d of D.list) if (!d.hidden) paint(g, d, this, { selected: D.sel === d, hover: this.hoverD === d, editing: app.editing === d });
    if (this.pending) paint(g, this.pending, this, {});
    if (this.temp) paint(g, this.temp, this, {});
    g.restore();
    const last = S.c[S.n - 1] * tk; this.lastY = this.Y(last);
    g.save(); g.beginPath(); g.rect(0, 0, this.w, this.bottom); g.clip();
    if (st.lastLine !== false) { g.strokeStyle = this.ink; g.globalAlpha = 0.45; g.setLineDash([1, 3]); g.beginPath(); g.moveTo(0, Math.round(this.lastY) + 0.5); g.lineTo(this.W, Math.round(this.lastY) + 0.5); g.stroke(); g.setLineDash([]); g.globalAlpha = 1; }
    this.orders();
    g.restore();
    this.axes(tt, pt, st, last); this.panes(a, b, st);
    this.toLast.classList.toggle('show', S.n - 1 > this.right); this.toLast.style.bottom = this.h - this.bottom + 12 + 'px';
    this.autoBtn.classList.toggle('on', this.auto); if (this.bgSet !== st.bg) { this.bgSet = st.bg; this.host.style.setProperty('--cbg', st.bg); } this.legend.classList.toggle('dark', parseInt(st.bg.slice(1, 3), 16) + parseInt(st.bg.slice(3, 5), 16) < 256);
    if (app.active === this && this.sent !== this.right) { this.sent = this.right; app.syncScroll(this); }
    this.overlay(); this.updateLegend(); return easing;
  }
  // No candles yet.
  blank() {
    const g = this.g, st = this.app.settings.chart; this.layout(); this.subs = []; this.bottom = this.h - AXIS_H; this.lines = []; this.zones = []; g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); g.fillStyle = st.bg; g.fillRect(0, 0, this.w, this.h);
    g.fillStyle = st.text; g.globalAlpha = 0.7; g.font = `14px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(this.app.live?.waiting(this) || '', this.w / 2, this.h / 2); g.globalAlpha = 1; this.host.style.setProperty('--cbg', st.bg); return false;
  }
  // Names of levels and sessions go on last, outlined in the background color so candles never hide them.
  words(st) {
    const g = this.g; g.font = `12px ${FONT}`; g.textBaseline = 'middle'; g.lineJoin = 'round';
    for (const l of [...this.labels.filter(q => !q.left), ...this.labels.filter(q => q.left)]) {
      const w = g.measureText(l.text).width; let x = l.x;
      if (l.left) { if (this.slots.some(s => Math.abs(s.y - l.y) < 13 && l.x + w > s.x - s.w - 6 && l.x < s.x + 6)) continue; this.slots.push({ x: l.x + w, y: l.y, w }); } else x = this.place(l.x, l.y, w);
      if (x < -20 || x - w > this.W) continue; g.textAlign = l.left ? 'left' : 'right'; g.globalAlpha = 0.85; g.strokeStyle = st.bg; g.lineWidth = 3; g.strokeText(l.text, x, l.y); g.globalAlpha = l.a ?? 1; g.fillStyle = l.col; g.fillText(l.text, x, l.y); g.globalAlpha = 1;
    }
  }
  bars(a, b, st) {
    const { g, series: S, dpr } = this, tk = this.tick, type = this.cfg.type || 'candles', bw = this.barW;
    if (type === 'line' || type === 'area') {
      g.beginPath(); for (let i = a; i <= b; i++) { const x = this.xi(i), y = this.Y(S.c[i] * tk); i === a ? g.moveTo(x, y) : g.lineTo(x, y); }
      g.strokeStyle = '#1f5eff'; g.lineWidth = 2; g.lineJoin = 'round'; g.stroke();
      if (type === 'area') { g.lineTo(this.xi(b), this.bottom); g.lineTo(this.xi(a), this.bottom); g.fillStyle = 'rgba(31,94,255,.12)'; g.fill(); }
      return;
    }
    // Device pixels keep wicks centred and edges sharp.
    g.setTransform(1, 0, 0, 1, 0, 0);
    const wick = Math.max(1, Math.floor(dpr)); let w = Math.max(1, Math.floor(bw * dpr * (bw < 3 ? 0.9 : 0.72))); if ((w - wick) % 2) w += bw * dpr > w + 1 ? 1 : -1; w = Math.max(wick, w);
    const Yd = p => Math.round(this.Y(p * tk) * dpr), half = (w - wick) / 2, ha = type === 'heikin';
    let po, pc; if (ha) { const s = Math.max(0, a - 60); po = (S.o[s] + S.c[s]) / 2; pc = (S.o[s] + S.h[s] + S.l[s] + S.c[s]) / 4; for (let i = s + 1; i < a; i++) { po = (po + pc) / 2; pc = (S.o[i] + S.h[i] + S.l[i] + S.c[i]) / 4; } }
    for (let i = a; i <= b; i++) {
      let o = S.o[i], c = S.c[i], h = S.h[i], l = S.l[i];
      if (ha) { const nc = (o + h + l + c) / 4, no = (po + pc) / 2; o = no; c = nc; h = Math.max(h, no, nc); l = Math.min(l, no, nc); po = no; pc = nc; }
      const up = c >= o, x = Math.round(this.xi(i) * dpr - wick / 2), yo = Yd(o), yc = Yd(c), yh = Yd(h), yl = Yd(l), t = Math.min(yo, yc), hgt = Math.max(wick, Math.abs(yo - yc));
      g.fillStyle = up ? st.upWick : st.downWick;
      if (type === 'bars') { g.fillRect(x, yh, wick, Math.max(1, yl - yh)); g.fillRect(x - half, yo, half, wick); g.fillRect(x, yc, half + wick, wick); continue; }
      if (w <= 2 * wick) { g.fillRect(x, yh, wick, Math.max(1, yl - yh)); if (w > wick) { g.fillStyle = up ? st.upBorder : st.downBorder; g.fillRect(x - half, t, w, hgt); } continue; }
      g.fillRect(x, yh, wick, t - yh); g.fillRect(x, t + hgt, wick, yl - t - hgt);
      g.fillStyle = up ? st.upBorder : st.downBorder; g.fillRect(x - half, t, w, hgt);
      if (w > 2 * wick && hgt > 2 * wick) { const hollow = type === 'hollow' && up; g.fillStyle = hollow ? st.bg : up ? st.up : st.down; g.fillRect(x - half + wick, t + wick, w - 2 * wick, hgt - 2 * wick); }
    }
  }
  priceTicks(lo, hi, h) { const step = nice((hi - lo) / Math.max(2, h / 32)), out = []; for (let k = Math.ceil(lo / step); k * step <= hi; k++) out.push(k * step); return out; }
  timeTicks() {
    const S = this.series, tf = S.tf, z = this.app.zone, bw = this.barW, out = [], a = Math.floor(this.ix(0)) - 1, b = Math.ceil(this.right);
    const step = isDaily(tf) ? 0 : [5, 10, 15, 30, 60, 120, 300, 600, 900, 1800, 3600, 7200, 10800, 14400, 21600, 43200].find(s => s >= tf.sec && s / tf.sec * bw >= 72);
    let lvl = 0; if (!step) { const dpx = bw * 86400 / tf.sec; lvl = [1, 2, 5, 10, 21.7, 65, 130, 260, 520, 1300].findIndex(d => d * dpx >= 60); if (lvl < 0) lvl = 9; }
    let pk = null, pd = null, py = null, pm = null, lastX = -99, lastMaj = false;
    for (let i = a; i <= b; i++) {
      const t = S.time(i), dt = labelDate(t, tf, z), L = dt.getTime() / 1000, day = Math.floor(L / 86400), y = dt.getUTCFullYear(), m = dt.getUTCMonth();
      let key, txt, maj = false;
      if (step) { key = Math.floor(L / step); txt = step < 60 ? fmtSec(dt) : fmtTime(dt); if (pd !== null && day !== pd) { txt = String(dt.getUTCDate()); maj = true; } }
      else { const week = Math.floor((day + 3) / 7); key = [day, Math.floor(day / 2), week, week >> 1, y * 12 + m, y * 4 + Math.floor(m / 3), y * 2 + Math.floor(m / 6), y, y >> 1, Math.floor(y / 5)][lvl]; txt = String(dt.getUTCDate()); }
      if (pm !== null && m !== pm) { txt = MONTHS[m]; maj = true; } if (py !== null && y !== py) { txt = String(y); maj = true; }
      if (pk !== null && (key !== pk || (step && day !== pd) || (lvl < 5 && !step && m !== pm))) {
        const x = this.xi(i), gap = 44;
        if (x - lastX >= gap) { out.push({ x, txt, maj }); lastX = x; lastMaj = maj; }
        else if (maj && !lastMaj) { out[out.length - 1] = { x, txt, maj }; lastX = x; lastMaj = maj; }
      }
      pk = key; pd = day; pm = m; py = y;
    }
    return out;
  }
  axes(tt, pt, st, last) {
    const g = this.g, x = this.W, line = rgba(st.text, 0.35);
    g.fillStyle = st.bg; g.fillRect(x, 0, this.axW, this.h); g.fillRect(0, this.h - AXIS_H, this.w, AXIS_H);
    g.strokeStyle = line; g.lineWidth = 1; g.beginPath(); g.moveTo(x + 0.5, 0); g.lineTo(x + 0.5, this.h - AXIS_H); g.moveTo(0, this.h - AXIS_H + 0.5); g.lineTo(this.w, this.h - AXIS_H + 0.5); g.stroke();
    g.font = `12px ${FONT}`; g.fillStyle = st.text; g.textAlign = 'left'; g.textBaseline = 'middle';
    // Leave out scale numbers that a price tag would half cover.
    const DR = this.draws, tags = [last, ...this.axisTags.map(q => q.p), ...(this.lines || []).map(q => q.price), ...(DR.hidden ? [] : DR.list.filter(d => !d.hidden && (d.type === 'hline' || d.type === 'hray')).map(d => d.pts[0].p))].map(p => this.Y(p));
    for (const p of pt) { const y = this.Y(p); if (y > 8 && y < this.bottom - 6 && !tags.some(t => Math.abs(t - y) < 15)) g.fillText(this.fmt(p), x + 8, y); }
    g.textAlign = 'center';
    for (const q of tt) if (q.x > 18 && q.x < this.W - 14) { g.font = `${q.maj ? '600 ' : ''}12px ${FONT}`; g.fillText(q.txt, q.x, this.h - AXIS_H / 2 + 1); }
    const tag = (p, bg, fg) => { const y = this.Y(p); if (y < 0 || y > this.bottom) return; g.fillStyle = bg; g.fillRect(x + 1, y - 9.5, this.axW - 1, 19); g.fillStyle = fg; g.font = `12px ${FONT}`; g.textAlign = 'left'; g.fillText(this.fmt(p), x + 8, y + 0.5); };
    for (const q of this.axisTags) { const y = this.Y(q.p); if (y > 0 && y < this.bottom) { g.fillStyle = st.bg; g.fillRect(x + 1, y - 9, this.axW - 1, 18); g.strokeStyle = q.color; g.lineWidth = 1; g.strokeRect(x + 1.5, y - 8.5, this.axW - 3, 17); g.fillStyle = q.color; g.font = `12px ${FONT}`; g.textAlign = 'left'; g.fillText(this.fmt(q.p), x + 8, y + 0.5); } }
    const D = this.draws; if (!D.hidden) for (const d of D.list) if (!d.hidden && (d.type === 'hline' || d.type === 'hray')) tag(d.pts[0].p, d.style.color === 'auto' ? '#14161c' : d.style.color, '#fff');
    for (const z of this.lines || []) tag(z.price, z.color, '#fff');
    const L = this.app.live; if (!L) return tag(last, '#8d9099', '#0a0a0a');
    // Live: the price in the color of the running candle, with the time left in it.
    const S = this.series, i = S.n - 1, col = S.c[i] >= S.o[i] ? '#067a67' : '#d93c42', y = this.Y(last), left = L.countdown(this), ask = L.ask(this); if (ask) tag(ask, '#7d828f', '#fff'); tag(last, col, '#fff');
    if (left && y > 0 && y < this.bottom - 12) { g.fillStyle = col; g.fillRect(x + 1, y + 9, this.axW - 1, 15); g.fillStyle = '#fff'; g.globalAlpha = 0.85; g.font = `11px ${FONT}`; g.fillText(left, x + 8, y + 16); g.globalAlpha = 1; }
  }
  panes(a, b, st) {
    const g = this.g;
    for (const s of this.subs) {
      const d = s.data = subData(s.ind, this.series, this.tick, a, b); let lo = d.min ?? Infinity, hi = d.max ?? -Infinity;
      if (d.min == null) { for (const arr of [...d.lines.map(l => l[0]), ...(d.hist ? [d.hist] : [])]) for (const v of arr) if (!Number.isNaN(v)) { if (v < lo) lo = v; if (v > hi) hi = v; } if (d.zero) { lo = Math.min(lo, 0); hi = Math.max(hi, 0); } if (!(hi > lo)) { lo = 0; hi = 1; } const p = (hi - lo) * 0.1; lo -= p; hi += p; }
      const Y = v => s.top + (hi - v) / (hi - lo) * (s.bottom - s.top); s.a = a;
      g.save(); g.beginPath(); g.rect(0, s.top, this.w, s.bottom - s.top); g.clip();
      g.strokeStyle = rgba(st.text, 0.35); g.lineWidth = 1; g.beginPath(); g.moveTo(0, s.top + 0.5); g.lineTo(this.w, s.top + 0.5); g.stroke();
      if (d.refs) { g.fillStyle = 'rgba(124,58,237,.07)'; g.fillRect(0, Y(d.refs[0]), this.W, Y(d.refs[1]) - Y(d.refs[0])); g.setLineDash([4, 4]); g.beginPath(); for (const r of d.refs) { g.moveTo(0, Y(r)); g.lineTo(this.W, Y(r)); } g.stroke(); g.setLineDash([]); }
      g.save(); g.beginPath(); g.rect(0, s.top, this.W, s.bottom - s.top); g.clip();
      if (d.hist) { const w = Math.max(1, Math.round(this.barW * 0.7)), y0 = Y(0); d.hist.forEach((v, i) => { if (Number.isNaN(v)) return; const pr = d.hist[i - 1], grow = Math.abs(v) >= Math.abs(pr); g.fillStyle = v >= 0 ? rgba('#089981', grow ? 0.9 : 0.4) : rgba('#e5484d', grow ? 0.9 : 0.4); const y = Y(v); g.fillRect(Math.round(this.xi(a + i) - w / 2), Math.min(y, y0), w, Math.max(1, Math.abs(y - y0))); }); }
      for (const [arr, col] of d.lines) { g.strokeStyle = col; g.lineWidth = 1.5; g.lineJoin = 'round'; g.beginPath(); let on = false; for (let i = 0; i < arr.length; i++) { if (Number.isNaN(arr[i])) continue; const x = this.xi(a + i), y = Y(arr[i]); on ? g.lineTo(x, y) : g.moveTo(x, y); on = true; } g.stroke(); }
      g.restore();
      g.font = `11px ${FONT}`; g.fillStyle = st.text; g.textAlign = 'left'; g.textBaseline = 'middle';
      for (const v of d.refs ? [d.refs[0], 50, d.refs[1]] : this.priceTicks(lo, hi, (s.bottom - s.top) * 0.7)) { const y = Y(v); if (y > s.top + 8 && y < s.bottom - 6) g.fillText(d.fmt(v), this.W + 8, y); }
      g.restore();
    }
  }
  // Entries and exits of trades.
  markers(a) {
    const { g, app } = this, S = this.series; if (app.settings.markers === false) return;
    const t0 = S.t[a]; const tri = (x, y, up, col) => { g.fillStyle = col; g.beginPath(); g.moveTo(x, y); g.lineTo(x - 5, y + (up ? 9 : -9)); g.lineTo(x + 5, y + (up ? 9 : -9)); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 1; g.stroke(); };
    const one = (x, exits) => { const e = [this.X(x.openT - 60), this.Y(x.entry)]; for (const q of exits) { const p = [this.X(q.t - 60), this.Y(q.price)], w = q.pnl >= 0; g.strokeStyle = w ? '#089981' : '#e5484d'; g.lineWidth = 1.5; g.setLineDash([4, 3]); g.beginPath(); g.moveTo(...e); g.lineTo(...p); g.stroke(); g.setLineDash([]); g.fillStyle = g.strokeStyle; g.beginPath(); g.arc(p[0], p[1], 4, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 1; g.stroke(); } tri(e[0], e[1], x.side === 'buy', x.side === 'buy' ? '#1f5eff' : '#d93c42'); };
    for (const x of app.engine.closed) if (x.closeT >= t0) one(x, x.exits);
    for (const p of app.engine.positions) one(p, p.exits);
  }
  // Position and order lines, with buttons on them.
  orders() {
    const { g, app } = this, E = app.engine, L = this.lines = app.live ? app.live.lines(this) : [], pv = this.linePreview; this.zones = [];
    const val = (id, k, v) => pv && pv.id === id && pv.k === k ? pv.price : v, usd = v => (v >= 0 ? '+$' : '-$') + Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const legs = (x, entry, lots) => { for (const [k, name, col] of [['tp', 'TP', '#067a67'], ['sl', 'SL', '#d93c42']]) { const v = val(x.id, k, x[k]); if (v == null) continue; const m = (v - entry) * (x.side === 'buy' ? 1 : -1); L.push({ id: x.id, k, price: v, color: col, dash: [5, 4], drag: true, text: `${name}  ${usd(m * lots * E.worth(v))}  ${(m / this.pip).toFixed(1)} ${this.word}`, btns: [['✕', { act: 'clear', id: x.id, k }]] }); } };
    const need = x => [['tp', 'TP'], ['sl', 'SL']].filter(([k]) => x[k] == null && !(pv && pv.id === x.id && pv.k === k)).map(([k, n]) => [n, { act: 'add', id: x.id, k }]);
    for (const p of E.positions) { L.push({ id: p.id, k: 'pos', price: p.entry, color: p.side === 'buy' ? '#1f5eff' : '#d93c42', text: `${p.side === 'buy' ? 'Long' : 'Short'} ${p.lots.toFixed(2)}   ${usd(E.floating(p))}`, btns: [...need(p), ['✕', { act: 'close', id: p.id }]] }); legs(p, p.entry, p.lots); }
    for (const o of E.orders) { const pr = val(o.id, 'price', o.price); L.push({ id: o.id, k: 'price', price: pr, color: '#5b6070', dash: [5, 4], drag: true, text: `${o.side === 'buy' ? 'Buy' : 'Sell'} ${o.type} ${o.lots.toFixed(2)}`, btns: [...need(o), ['✕', { act: 'cancel', id: o.id }]] }); const sh = pr - o.price; legs({ ...o, sl: o.sl == null ? null : o.sl + sh, tp: o.tp == null ? null : o.tp + sh }, pr, o.lots); }
    // The order being prepared in the order panel: drag its lines to set it up.
    const dr = app.live ? null : app.draftOrder();
    if (dr) {
      const pr = val('draft', 'price', dr.price), sh = pr - dr.price, mv = v => v == null ? null : v + sh; if (dr.type !== 'market') L.push({ id: 'draft', k: 'price', price: pr, color: '#7d828f', dash: [2, 3], drag: true, text: `${dr.side === 'buy' ? 'Buy' : 'Sell'} ${dr.type} ${dr.lots.toFixed(2)}, not placed`, btns: [['Place', { act: 'place', id: 'draft' }]] });
      const n = L.length; legs({ ...dr, id: 'draft', sl: mv(dr.sl), tp: mv(dr.tp) }, pr, dr.lots); for (const q of L.slice(n)) { q.dash = [2, 3]; q.text = 'Plan ' + q.text; }
    }
    g.font = `11px ${FONT}`; g.textBaseline = 'middle'; g.textAlign = 'left';
    for (const q of L) {
      const y = Math.round(this.Y(q.price)) + 0.5; if (y < -10 || y > this.bottom + 10) continue;
      g.strokeStyle = q.color; g.lineWidth = 1; g.setLineDash(q.dash || []); g.beginPath(); g.moveTo(0, y); g.lineTo(this.W, y); g.stroke(); g.setLineDash([]);
      const tw = g.measureText(q.text).width + 14, bw = q.btns.map(b => g.measureText(b[0]).width + 12), tot = tw + bw.reduce((s, x) => s + x, 0); let x = Math.max(4, this.W - tot - 60);
      g.fillStyle = q.color; g.beginPath(); g.roundRect(x, y - 10, tot, 20, 3); g.fill(); g.fillStyle = '#fff'; g.fillText(q.text, x + 7, y + 0.5);
      if (q.drag) this.zones.push({ x0: x, x1: x + tw, y, line: q });
      x += tw; q.btns.forEach((b, i) => { g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(x, y - 7, 1, 14); g.fillStyle = '#fff'; g.fillText(b[0], x + 6, y + 0.5); this.zones.push({ x0: x, x1: x + bw[i], y, btn: b[1], line: q }); x += bw[i]; });
      if (q.drag) this.zones.push({ x0: 0, x1: this.W, y, line: q, thin: true });
    }
  }
  // Crosshair layer.
  overlay() {
    const { o, app } = this, m = this.mouse, st = app.settings.chart; o.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); o.clearRect(0, 0, this.w, this.h); this.plus = null;
    let x, y, t; const cr = app.cross;
    if (m && m.x < this.W && m.y < this.h - AXIS_H) { const i = Math.round(this.ix(m.x)); x = this.xi(i); y = this.snapY ?? m.y; t = this.series.time(i); }
    else if (!m && cr && cr.src !== this && app.settings.syncCross !== false) { x = this.X(cr.t); t = this.series.time(this.series.idx(cr.t)); y = cr.p != null && cr.src.market === this.market ? this.Y(cr.p) : null; if (y != null && (y < 0 || y > this.bottom)) y = null; }
    else return;
    if (m && app.tool === 'cut') { const x2 = this.xi(Math.min(this.series.n - 1, Math.round(this.ix(m.x)))) + this.barW / 2; o.fillStyle = rgba(st.bg.length === 7 ? st.bg : '#cccccc', 0.62); o.fillRect(x2, 0, Math.max(0, this.W - x2), this.bottom); o.fillStyle = '#1f5eff'; o.fillRect(x2 - 1, 0, 2, this.bottom); }
    o.strokeStyle = rgba(st.text, 0.6); o.lineWidth = 1; o.setLineDash([4, 4]); o.beginPath(); if (x >= 0 && x <= this.W) { o.moveTo(Math.round(x) + 0.5, 0); o.lineTo(Math.round(x) + 0.5, this.h - AXIS_H); } if (y != null) { o.moveTo(0, Math.round(y) + 0.5); o.lineTo(this.W, Math.round(y) + 0.5); } o.stroke(); o.setLineDash([]);
    if (x >= 0 && x <= this.W) { const d = labelDate(t, this.series.tf, app.zone), tx = `${DAYS[d.getUTCDay()]} ${fmtDate(d)}` + (isDaily(this.series.tf) ? '' : `  ${this.series.tf.sec < 60 ? fmtSec(d) : fmtTime(d)}`); o.font = `600 12px ${FONT}`; const w = o.measureText(tx).width + 20, lx = Math.max(0, Math.min(this.W - w, x - w / 2)); o.fillStyle = '#0a0a0f'; o.fillRect(lx, this.h - AXIS_H + 1, w, AXIS_H - 3); o.fillStyle = '#fff'; o.textAlign = 'center'; o.textBaseline = 'middle'; o.fillText(tx, lx + w / 2, this.h - AXIS_H / 2); }
    const hb = m && this.hs?.bar; if (hb) this.barTip(o, hb, m);
    if (y != null) {
      const sub = this.subs.find(s => y >= s.top), price = this.P(y);
      if (!sub) { o.fillStyle = '#0a0a0f'; o.fillRect(this.W + 1, y - 10, this.axW - 1, 20); o.fillStyle = '#fff'; o.font = `600 12px ${FONT}`; o.textAlign = 'left'; o.textBaseline = 'middle'; o.fillText(this.fmt(price), this.W + 8, y + 0.5);
        if (m) { this.plus = { x: this.W - 21, y: y - 9, p: price }; o.fillStyle = '#1f5eff'; o.beginPath(); o.roundRect(this.W - 21, y - 9, 18, 18, 3); o.fill(); o.strokeStyle = '#fff'; o.lineWidth = 1.5; o.beginPath(); o.moveTo(this.W - 16, y); o.lineTo(this.W - 8, y); o.moveTo(this.W - 12, y - 4); o.lineTo(this.W - 12, y + 4); o.stroke(); } }
    }
  }

  // Prices of the higher timeframe candle under the mouse.
  barTip(o, { s, i }, m) {
    if (i >= s.n) return; const tk = this.tick, d = labelDate(s.t[i], s.tf, this.app.zone), rows = [`${s.tf.id}  ${fmtDate(d)}${isDaily(s.tf) ? '' : ' ' + fmtTime(d)}`, `O ${this.fmt(s.o[i] * tk)}   H ${this.fmt(s.h[i] * tk)}`, `L ${this.fmt(s.l[i] * tk)}   C ${this.fmt(s.c[i] * tk)}`];
    o.font = `12px ${FONT}`; const w = Math.max(...rows.map(r => o.measureText(r).width)) + 18, x = Math.max(4, m.x - w - 14), y = Math.min(this.bottom - 66, m.y + 12); o.fillStyle = '#0a0a0f'; o.beginPath(); o.roundRect(x, y, w, 60, 5); o.fill(); o.fillStyle = '#fff'; o.textAlign = 'left'; o.textBaseline = 'middle'; rows.forEach((r, k) => o.fillText(r, x + 9, y + 14 + k * 17));
  }

  // ---- legend
  buildLegend() {
    const L = this.legend; L.replaceChildren(); const { app, cfg } = this, meta = this.market.meta; this.lgKey = '';
    const row = el('div', 'lg-main', L), s = el(app.live ? 'button' : 'b', app.live ? 'lg-tf lg-sym' : '', row); s.textContent = meta.symbol; if (app.live) { s.dataset.tip = 'Change the market of this chart'; s.onclick = () => { app.activate(this); app.live.symMenu(); }; } const d = el('button', 'lg-tf', row); d.textContent = cfg.tf; d.dataset.tip = 'Change the timeframe of this chart'; d.onclick = () => { app.activate(this); app.tfMenu(d); }; const o = el('span', 'lg-ohlc', row); this.lv = {};
    for (const k of 'OHLC') { o.append(k); this.lv[k] = el('i', '', o); } this.lv.ch = el('em', '', o);
    // Small charts start with the names folded away.
    const off = cfg.lgOff ?? (this.h < 340 || this.w < 560), list = el('div', 'lg-list' + (off ? ' shut' : ''), L); this.lgAuto = cfg.lgOff == null; this.lgShut = off; this.subRows = new Map();
    // New names slide in with translate, because pane names are placed with transform.
    for (const ind of cfg.indicators) {
      const sub = DEFS[ind.type].pane === 'sub', q = el('div', 'lg-ind' + (ind.hidden ? ' off' : ''), sub && !ind.hidden ? L : list), n = el('span', '', q); if (this.seen && !this.seen.has(ind.id)) anim(q, [{ opacity: 0, translate: '-8px 0' }, { opacity: 1, translate: '0 0' }], 220); n.textContent = indLabel(ind); if (sub && !ind.hidden) { q.classList.add('sub'); this.subRows.set(ind, q); }
      for (const [ic, tip, fn] of [[ind.hidden ? 'eyeoff' : 'eye', ind.hidden ? 'Show' : 'Hide', () => { this.veil(); ind.hidden = !ind.hidden; app.touch(); this.buildLegend(); this.draw(); }], ['settings', 'Settings', () => app.editIndicator(this, ind)], ['close', 'Remove', () => { this.veil(); cfg.indicators = cfg.indicators.filter(i => i !== ind); app.touch(); this.buildLegend(); this.draw(); }]]) q.append(app.ibtn(ic, `${tip} ${DEFS[ind.type].name}`, fn, '', 14));
    }
    this.seen = new Set(cfg.indicators.map(i => i.id));
    if (list.children.length) { const b = el('button', 'lg-fold', L); const set = () => { b.replaceChildren(app.icon('down', 13), this.lgShut ? String(list.children.length) : ''); b.classList.toggle('up180', !this.lgShut); b.dataset.tip = this.lgShut ? 'Show indicator names' : 'Hide indicator names'; b.setAttribute('aria-label', this.lgShut ? 'Show indicator names' : 'Hide indicator names'); }; set(); b.onclick = () => { cfg.lgOff = this.lgShut = !this.lgShut; this.lgAuto = false; if (cfg.lgOff) leave(list, [{ height: list.offsetHeight + 'px', opacity: 1 }, { height: 0, opacity: 0 }], 150, () => { list.classList.toggle('shut', !!cfg.lgOff); list.getAnimations().forEach(a => a.cancel()); }); else { list.classList.remove('shut'); anim(list, [{ height: 0, opacity: 0 }, { height: list.offsetHeight + 'px', opacity: 1 }], 170); } set(); app.touch(); }; }
  }
  updateLegend() {
    for (const s of this.subs || []) { const q = this.subRows.get(s.ind); if (q) q.style.transform = `translateY(${s.top - 4}px)`; }
    const S = this.series; if (!S.n) return; let i = S.n - 1; const m = this.mouse, cr = this.app.cross;
    if (m && m.x < this.W) i = Math.max(0, Math.min(S.n - 1, Math.round(this.ix(m.x)))); else if (cr && cr.src !== this) i = Math.max(0, Math.min(S.n - 1, S.idx(cr.t)));
    const key = i + ':' + S.c[i] + ':' + S.h[i] + ':' + S.l[i]; if (key === this.lgKey) return; this.lgKey = key;
    const tk = this.tick, ch = i ? S.c[i] - S.c[i - 1] : 0, pc = i ? ch / S.c[i - 1] * 100 : 0, v = this.lv, sg = ch >= 0 ? '+' : '';
    v.O.textContent = this.fmt(S.o[i] * tk); v.H.textContent = this.fmt(S.h[i] * tk); v.L.textContent = this.fmt(S.l[i] * tk); v.C.textContent = this.fmt(S.c[i] * tk);
    v.ch.textContent = `${sg}${(ch * tk / this.pip).toFixed(1)} ${this.word} (${sg}${pc.toFixed(2)}%)`; v.ch.className = ch >= 0 ? 'up' : 'dn';
  }

  // ---- input
  point(x, y, free) {
    const i = Math.round(this.ix(x)), S = this.series; let p = this.P(y); this.snapY = null;
    if (!free && this.app.settings.magnet !== this.ctrl && i >= 0 && i < S.n) { let best = 24, bp = null; for (const v of [S.o[i], S.h[i], S.l[i], S.c[i]]) { const d = Math.abs(this.Y(v * this.tick) - y); if (d < best) { best = d; bp = v * this.tick; } } if (bp != null) { p = bp; this.snapY = this.Y(bp); } }
    return { t: S.time(i), p: +p.toFixed(this.market.meta.digits) };
  }
  zoneAt(x, y) { const z = this.zones; return z.find(q => q.btn && x >= q.x0 && x <= q.x1 && Math.abs(y - q.y) <= 10) || z.find(q => !q.btn && !q.thin && x >= q.x0 && x <= q.x1 && Math.abs(y - q.y) <= 10) || z.find(q => q.thin && Math.abs(y - q.y) <= 3); }
  spotAt(p) { return p.x < this.W ? this.hotspots.find(q => p.x >= q.x0 && p.x <= q.x1 && p.y >= q.y0 && p.y <= q.y1) : null; }
  // Shift keeps a line flat, upright or at 45 degrees on screen.
  straight(p) { const q = this.pending.pts[this.pending.stage - 1], x = this.X(q.t), y = this.Y(q.p), dx = p.x - x, dy = p.y - y, k = Math.PI / 4, a = Math.round(Math.atan2(dy, dx) / k) * k, r = Math.abs(Math.cos(a)) > 0.9 ? Math.abs(dx) : Math.abs(Math.sin(a)) > 0.9 ? Math.abs(dy) : (Math.abs(dx) + Math.abs(dy)) / 2, u = Math.abs(Math.sin(a)) < 0.1 ? 0 : Math.sign(Math.sin(a)), v = Math.abs(Math.cos(a)) < 0.1 ? 0 : Math.sign(Math.cos(a)); const z = this.point(x + v * r, y + u * r, true); if (!u) z.p = q.p; if (!v) z.t = q.t; return z; }
  drawingAt(x, y) { const D = this.draws; if (D.hidden || y > this.bottom || !this.series.n) return null; this.edge = 2; if (D.sel && !D.sel.hidden && hitHandle(D.sel, x, y, this) >= 0) return D.sel;
    // Lines and borders win over the inside of a box, so things drawn on top of a zone stay reachable.
    let inside = null; for (let i = D.list.length - 1; i >= 0; i--) { const d = D.list[i]; if (d.hidden) continue; const h = hit(d, x, y, this); if (h === 2) return d; if (h === 1 && !inside) inside = d; } if (inside) this.edge = 1; return inside; }
  bind() {
    const e = this.ov, pos = ev => { const r = this.host.getBoundingClientRect(); return { x: ev.clientX - r.left, y: ev.clientY - r.top }; }, pair = () => { const [a, b] = [...this.ptrs.values()]; return { d: Math.max(10, Math.hypot(a.x - b.x, a.y - b.y)), x: (a.x + b.x) / 2 }; };
    e.addEventListener('pointerdown', ev => {
      this.app.activate(this); this.app.endText(); this.touch = ev.pointerType === 'touch'; const p = pos(ev); if (ev.button !== 0) return;
      this.ptrs.set(ev.pointerId, p); this.kin = null; this.zoomA = null; this.slideTo = null; try { e.setPointerCapture(ev.pointerId); } catch { /* synthetic events have no capture */ }
      if (this.ptrs.size === 2) { if (this.drag && (this.drag.k === 'handle' || this.drag.k === 'body')) this.draws.revert(); this.linePreview = null; const q = pair(); this.drag = { k: 'pinch', d: q.d, w: this.barW, i: this.ix(q.x) }; return; }
      this.ctrl = ev.ctrlKey; this.down(p, ev);
    });
    e.addEventListener('pointermove', ev => {
      const p = pos(ev); if (this.ptrs.has(ev.pointerId)) this.ptrs.set(ev.pointerId, p);
      if (this.drag?.k === 'pinch') { if (this.ptrs.size < 2) return; const q = pair(); this.barW = clampW(this.drag.w * q.d / this.drag.d); this.cfg.barW = this.barW; this.right = this.drag.i + (this.W - q.x) / this.barW; this.draw(); return; }
      this.ctrl = ev.ctrlKey; if (this.drag?.k === 'brush') for (const q of ev.getCoalescedEvents?.() || []) this.move(pos(q), ev); this.move(p, ev);
    });
    const end = ev => { this.ptrs.delete(ev.pointerId); };
    e.addEventListener('pointerup', ev => { end(ev); if (ev.button !== 0) return; if (this.drag?.k === 'pinch') { if (!this.ptrs.size) this.drag = null; return; } this.up(pos(ev), ev); });
    e.addEventListener('pointercancel', ev => { end(ev); if (this.drag?.k === 'handle' || this.drag?.k === 'body') this.draws.revert(); this.drag = null; this.linePreview = null; this.draw(); });
    e.addEventListener('pointerleave', () => { if (this.drag) return; this.mouse = null; this.hoverD = null; this.app.setCross(null); this.draw(); });
    e.addEventListener('dblclick', ev => { if (this.drew[0] || this.drew[1]) return; const p = pos(ev); if (p.x > this.W) { this.auto = true; this.draw(); } else if (p.y > this.h - AXIS_H) { this.barW = 8; this.scrollToLast(); } else { const d = this.drawingAt(p.x, p.y); if (d) this.app.openDrawing(d, this); } });
    e.addEventListener('contextmenu', ev => { ev.preventDefault(); this.drag = null; if (this.pending || this.app.tool !== 'cursor') { this.cancel(); return; } const p = pos(ev); if (p.x > this.W || p.y > this.h - AXIS_H) return this.app.axisMenu(ev, this, p.x > this.W, this.P(p.y)); const d = this.drawingAt(p.x, p.y); if (d) this.app.select(d); if (p.x < this.W && p.y < this.bottom) this.app.chartMenu(ev, this, { t: this.series.time(this.ix(p.x)), p: +this.P(p.y).toFixed(5) }, d); });
    // On the whole chart, so it also works over the indicator names.
    this.host.addEventListener('wheel', ev => {
      ev.preventDefault(); this.kin = null; this.slideTo = null; const p = pos(ev), unit = ev.deltaMode === 1 ? 33 : ev.deltaMode === 2 ? 400 : 1, dx = (ev.shiftKey && !ev.deltaX ? ev.deltaY : ev.deltaX) * unit, dy = (ev.shiftKey ? 0 : ev.deltaY) * unit;
      if (Math.abs(dx) > Math.abs(dy)) { this.zoomA = null; this.right += dx / this.barW; this.draw(); return; }
      if (p.x > this.W) { this.scaleY(Math.exp(dy * 0.001)); return; }
      const last = this.xi(this.series.n - 1), x = ev.ctrlKey || last > this.W || last < 0 ? p.x : last;
      this.zoomA = { to: clampW((this.zoomA ? this.zoomA.to : this.barW) * Math.exp(-Math.max(-150, Math.min(150, dy)) * 0.0017)), x, i: this.ix(x) }; this.app.touch(); this.draw();
    }, { passive: false });
  }
  zoom(f, x) { const i = this.ix(x), w = clampW(this.barW * f); this.barW = w; this.right = i + (this.W - x) / w; this.cfg.barW = w; this.draw(); }
  // Eased zoom for buttons and keys.
  zoomBy(f) { const last = this.xi(this.series.n - 1), x = last > this.W || last < 0 ? this.W / 2 : last; this.kin = null; this.zoomA = { to: clampW((this.zoomA ? this.zoomA.to : this.barW) * f), x, i: this.ix(x) }; this.draw(); }
  glide(px) { this.kin = Math.max(-6, Math.min(6, px / 260)); this.draw(); }
  scaleY(f) { this.auto = false; const m = (this.hi + this.lo) / 2, h = Math.max(5 * this.tick, Math.min(Math.max(3, m * 0.9), (this.hi - this.lo) / 2 * f)); this.hi = m + h; this.lo = m - h; this.draw(); }
  // Escape or right-click: finish an open path, otherwise drop the tool.
  cancel() { const q = this.pending; if (q && TOOLS[q.type].n === -1 && q.stage >= 2) return this.finishPath(); this.pending = null; this.temp = null; this.drag = null; this.linePreview = null; this.app.setTool('cursor'); this.draw(); }

  down(p, ev) {
    if (!this.series.n) return; const { app } = this, D = this.draws; this.mouse = p; this.start = p; this.t0 = performance.now(); this.drew = [this.drew[1], app.tool !== 'cursor']; if (this.temp) { this.temp = null; this.draw(); }
    const sep = this.subs.find(s => Math.abs(p.y - s.top) < 5);
    if (sep) { this.drag = { k: 'sep', s: sep.ind, h: sep.bottom }; return; }
    if (p.x > this.W) { this.drag = { k: 'py', y: p.y }; return; }
    if (p.y > this.h - AXIS_H) { this.drag = { k: 'px', x: p.x, w: this.barW }; return; }
    if (this.plus && p.x >= this.plus.x && Math.abs(p.y - this.plus.y - 9) < 11 && app.tool === 'cursor') { app.priceMenu(ev, this, +this.plus.p.toFixed(5)); this.drag = { k: 'none' }; return; }
    const tool = ev.shiftKey && app.tool === 'cursor' ? 'measure' : app.tool;
    if (tool !== 'cursor' && p.y < this.bottom) return this.toolDown(tool, p, ev.shiftKey);
    const hs = this.spotAt(p); if (hs?.ind) { this.drag = { k: 'none' }; app.htfMenu(ev, this, hs.ind, hs.menu); return; }
    const z = this.zoneAt(p.x, p.y);
    if (z) { if (z.btn && z.btn.act !== 'add') { this.drag = { k: 'btn', z }; return; } this.drag = { k: 'line', id: z.line.id, f: z.btn ? z.btn.k : z.line.k, isNew: !!z.btn }; return; }
    const d = this.drawingAt(p.x, p.y), pan = click => { this.drag = { k: 'pan', x: p.x, y: p.y, v: [[performance.now(), p.x]], click }; };
    // Dragging from inside a zone pans the chart until the zone is selected, so big boxes never get in the way.
    if (d && this.edge === 1 && D.sel !== d) return pan(d);
    app.select(d);
    if (d && !d.locked && !D.locked) {
      const h = hitHandle(d, p.x, p.y, this); D.hold();
      this.drag = h >= 0 ? { k: 'handle', d, h } : { k: 'body', d, i: Math.round(this.ix(p.x)), p: this.P(p.y), o: JSON.parse(JSON.stringify(d)), idx: d.pts.map(q => this.series.idx(q.t)) }; return;
    }
    pan();
  }
  toolDown(tool, p, shift) {
    const { app } = this, q = this.point(p.x, p.y), n = TOOLS[tool].n, st = () => app.styleFor(tool), snap = app.preset?.snap, i = Math.round(this.ix(p.x)); app.select(null);
    if (tool === 'cut') { this.drag = { k: 'none' }; const S = this.series, b = S.t[Math.max(0, Math.min(S.n - 1, i))], last = i >= S.n - 1; app.setTool('cursor'); if (!last) app.go(bucket(b, S.tf)[1]); return; }
    if (FREE.has(tool)) { this.pending = { type: tool, pts: [this.point(p.x, p.y, true)], style: st() }; this.drag = { k: 'brush' }; return; }
    if (tool === 'long' || tool === 'short') { this.drag = { k: 'none' }; const s = tool === 'long' ? 1 : -1, r = Math.max((this.hi - this.lo) * 0.07, 2 * this.pip), t2 = this.series.time(this.series.idx(q.t) + Math.max(8, Math.round(130 / this.barW))); app.addDrawing({ type: tool, pts: [q, { t: t2, p: q.p }], tp: +(q.p + 2 * r * s).toFixed(5), sl: +(q.p - r * s).toFixed(5), style: st() }); app.toolDone(); return; }
    if (n === 1) {
      this.drag = { k: 'none' }; const d = { type: tool, pts: (snap && smartFit(snap, this.series, this.tick, i, this.P(p.y))) || [q], style: st() };
      if (tool === 'text') { d.text = ''; app.toolDone(); app.editText(d, this, true); return; }
      app.addDrawing(d); app.toolDone(); return;
    }
    const w = this.pending;
    if (w && n === -1) { const l = w.pts[w.stage - 1]; if (Math.hypot(this.X(l.t) - p.x, this.Y(l.p) - p.y) < (this.touch ? 18 : 8)) { this.drag = { k: 'none' }; this.finishPath(); return; } }
    if (!w) { this.pending = { type: tool, pts: [q, { ...q }], style: st(), stage: 1 }; this.drag = { k: 'tool', i }; }
    else { w.pts[w.stage] = shift ? this.straight(p) : q; this.drag = { k: 'tool', next: true }; }
    this.draw();
  }
  finishPath() { const d = this.pending; this.pending = null; this.drag = null; d.pts.length = d.stage; delete d.stage; if (d.pts.length > 1) this.app.addDrawing(d); this.app.toolDone(); this.draw(); }
  finishStage() {
    const d = this.pending, { app } = this, n = TOOLS[d.type].n; d.stage++;
    if (n === -1 || d.stage < n) { d.pts.push({ ...d.pts[d.pts.length - 1] }); return; }
    delete d.stage; this.pending = null;
    if (d.type === 'measure') { this.temp = d; app.toolDone(true); }
    else if (d.type === 'zoom') { const i = d.pts.map(q => this.series.idx(q.t)).sort((a, b) => a - b), p = d.pts.map(q => q.p).sort((a, b) => a - b); if (i[1] > i[0] && p[1] > p[0]) { this.barW = clampW(this.W / (i[1] - i[0] + 1)); this.right = i[1] + 0.5; this.hi = p[1]; this.lo = p[0]; this.auto = false; } app.toolDone(true); }
    else { app.addDrawing(d); app.toolDone(); if (d.type === 'note') app.editText(d, this); }
    this.draw();
  }
  move(p, ev) {
    if (!this.series.n) return; const { app } = this, d = this.drag; this.mouse = p; this.snapY = null;
    if (!d) {
      if (this.pending) { this.pending.pts[this.pending.stage] = ev.shiftKey ? this.straight(p) : this.point(p.x, p.y); this.draw(); }
      else if (app.tool !== 'cursor') this.point(p.x, p.y);
      const cur = app.tool === 'cursor', hs = this.hs = cur ? this.spotAt(p) : null, z = cur && !hs?.ind && this.zoneAt(p.x, p.y), h = cur && !z && !hs?.ind && p.x < this.W ? this.drawingAt(p.x, p.y) : null, on = p.x > this.W ? 'ns-resize' : p.y > this.h - AXIS_H ? 'ew-resize' : this.subs.some(s => Math.abs(p.y - s.top) < 5) ? 'row-resize' : hs?.ind ? 'pointer' : z ? (z.btn && z.btn.act !== 'add' ? 'pointer' : 'ns-resize') : h ? 'pointer' : 'crosshair';
      if (on !== this.cur) this.ov.style.cursor = this.cur = on; if (h !== this.hoverD) { this.hoverD = h; this.draw(); }
    } else if (d.k === 'pan') {
      const ty = p.y - this.start.y, tx = p.x - this.start.x;
      if (this.auto && app.settings.freePan && Math.abs(ty) > 36 && Math.abs(ty) > Math.abs(tx) * 1.3) this.auto = false; else if (!this.auto) { const dp = (p.y - d.y) / (this.bottom - this.top) * (this.hi - this.lo); this.hi += dp; this.lo += dp; }
      this.right -= (p.x - d.x) / this.barW; d.x = p.x; d.y = p.y; d.v.push([performance.now(), p.x]); if (d.v.length > 12) d.v.shift(); if (this.cur !== 'grabbing') this.ov.style.cursor = this.cur = 'grabbing'; this.draw();
    }
    else if (d.k === 'py') { this.scaleY(Math.exp((p.y - d.y) * 0.005)); d.y = p.y; }
    else if (d.k === 'px') { const f = Math.exp((p.x - d.x) * 0.005); d.x = p.x; this.zoom(f, this.W); }
    else if (d.k === 'sep') { d.s.height = Math.max(0.06, Math.min(0.5, (d.h - p.y) / (this.h - AXIS_H))); this.draw(); }
    else if (d.k === 'brush') { const l = this.last || this.start; if (Math.hypot(p.x - l.x, p.y - l.y) > 3) { const i = this.ix(p.x), S = this.series; this.pending.pts.push({ t: Math.round(S.time(Math.floor(i)) + (i - Math.floor(i)) * S.tf.sec * 0.99), p: this.P(p.y) }); this.last = p; this.draw(); } }
    else if (d.k === 'tool') { this.pending.pts[this.pending.stage] = ev.shiftKey && this.pending.type !== 'measure' ? this.straight(p) : this.point(p.x, p.y); this.draw(); }
    else if (d.k === 'line') { this.linePreview = { id: d.id, k: d.f, price: +this.P(p.y).toFixed(5) }; this.draw(); }
    else if (d.k === 'handle') { moveHandle(d.d, d.h, this.point(p.x, p.y)); app.drawAll(); }
    else if (d.k === 'body') {
      const di = Math.round(this.ix(p.x)) - d.i, dp = this.P(p.y) - d.p, r = v => +(v + dp).toFixed(5);
      d.d.pts = d.o.pts.map((q, i) => ({ t: d.d.type === 'hline' || !di ? q.t : q.t + this.series.time(d.idx[i] + di) - this.series.time(d.idx[i]), p: r(q.p) })); if (d.o.tp != null) { d.d.tp = r(d.o.tp); d.d.sl = r(d.o.sl); } app.drawAll();
    }
    app.setCross({ src: this, t: this.series.time(this.ix(p.x)), p: p.y < this.bottom ? this.P(this.snapY ?? p.y) : null }); this.drawCross();
  }
  up(p) {
    const { app } = this, d = this.drag; this.drag = null; this.last = null; if (!d) return;
    const dist = Math.hypot(p.x - this.start.x, p.y - this.start.y), quick = performance.now() - this.t0 < 250; let moved = dist > (this.touch ? 10 : 5);
    if (d.k === 'tool') {
      // Hands shake: a click that slides a little is still a click, and the line waits for its second point.
      if (!FREE.has(this.pending.type)) moved = dist > (quick ? 32 : 16);
      const snap = !d.next && !moved && app.preset?.snap && TOOLS[this.pending.type].n === 2, fit = snap && smartFit(app.preset.snap, this.series, this.tick, d.i, this.P(p.y));
      if (fit) { this.pending.pts = fit; this.pending.stage = 1; this.finishStage(); } else if (d.next || moved) this.finishStage();
    }
    else if (d.k === 'brush') { const q = this.pending; this.pending = null; if (q.pts.length > 2) app.addDrawing(q, true); this.draw(); }
    else if (d.k === 'btn') { const z = this.zoneAt(p.x, p.y); if (z && z.btn && z.btn.act === d.z.btn.act && z.btn.id === d.z.btn.id) app.lineAction(z.btn); }
    else if (d.k === 'line') { const l = this.linePreview; this.linePreview = null; if (l && moved) app.modifyOrder(l.id, { [l.k]: l.price }); this.draw(); }
    else if (d.k === 'handle' || d.k === 'body') { this.draws.commit(); this.draw(); }
    else if (d.k === 'sep') app.touch();
    else if (d.k === 'pan') {
      if (!moved) { if (d.click) app.select(d.click); }
      else if (!CALM) { const now = performance.now(), v = d.v.filter(q => now - q[0] < 90); if (v.length > 1) { const a = v[0], b = v[v.length - 1], sp = (b[1] - a[1]) / Math.max(8, b[0] - a[0]); if (Math.abs(sp) > 0.12 && now - b[0] < 45) this.kin = Math.max(-5, Math.min(5, sp)); } }
      this.draw();
    }
    this.ov.style.cursor = this.cur = 'crosshair'; if (this.touch) { this.mouse = null; app.setCross(null); this.draw(); }
  }
  // Image of the chart with its title, for screenshots.
  image() { const c = document.createElement('canvas'); c.width = this.cv.width; c.height = this.cv.height; const g = c.getContext('2d'); g.drawImage(this.cv, 0, 0); g.scale(this.dpr, this.dpr); g.font = `600 14px ${FONT}`; g.fillStyle = this.ink; g.fillText(`${this.market.meta.symbol} · ${this.cfg.tf} · ${this.app.clockText()}`, 14, 24); return c; }
}
