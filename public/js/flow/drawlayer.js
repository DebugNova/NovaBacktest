// Draws and edits drawings and zones on a chart. The same layer works on price and on the lower panes.
import { C, alpha } from './colors.js';
import { FONT, AXIS } from './chart.js';
import { price as fmtPrice, short, count } from './fmt.js';
import { uid } from './marks.js';

export const TOOLS = { cursor: ['Cursor', 0, 'cursor'], hline: ['Horizontal line (H)', 1, 'hline'], ray: ['Ray (R)', 1, 'hray'], trend: ['Trend line (T)', 2, 'trend'], arrow: ['Arrow', 2, 'arrow'], box: ['Box (B)', 2, 'rect'], text: ['Text', 1, 'text'], measure: ['Measure (M)', 2, 'measure'], prof: ['Fixed volume profile (V)', 2, 'chart'], zone: ['Zone (Z)', 2, 'layers'], long: ['Long position', 1, 'long'], short: ['Short position', 1, 'short'] };
export const ZKIND = { support: ['Support', '#2f9e6b'], resistance: ['Resistance', '#d0525a'], warning: ['Warning', '#d98a2b'], undecided: ['Undecided', '#5b8def'] };
const NEAR = 6, seg = (x, y, a, b, c, d) => { const l = (c - a) ** 2 + (d - b) ** 2, k = l ? Math.max(0, Math.min(1, ((x - a) * (c - a) + (y - b) * (d - b)) / l)) : 0; return Math.hypot(x - a - k * (c - a), y - b - k * (d - b)); };
export class DrawLayer {
  constructor(flow, ch) { this.flow = flow; this.ch = ch; this.pend = null; this.low = { pane: true, draw: (c, g, a, b, k) => this.paint(g, k) }; ch.layers.push(this, this.low); }
  get M() { return this.flow.marks; }
  // Time and value of a point on the screen, and back.
  val(k, y) { const B = this.ch.box[k]; return k === 'price' ? Math.round(this.ch.P(y)) : k === 'cvd' ? B.P?.(y) ?? 0 : k === 'volume' ? (B.y + B.h - y) / (B.h - 8) * B.max : (B.mid - y) / (B.h / 2 - 5) * B.max; }
  y(k, v) { const B = this.ch.box[k]; if (!B) return NaN; return k === 'price' ? this.ch.Y(v) : k === 'cvd' ? B.Y?.(v) ?? NaN : k === 'volume' ? B.y + B.h - v / B.max * (B.h - 8) : B.mid - v / B.max * (B.h / 2 - 5); }
  x(t) { return this.ch.X(this.ch.iAt(t)); }
  point(p, k, free) {
    const ch = this.ch, i = Math.round(ch.I(p.x)), t = ch.timeAt(i), S = ch.s; let v = this.val(k, p.y); if (this.flow.S.magnet && !free && i >= 0 && i < S.n) { const c = k === 'price' ? [S.h[i], S.l[i], S.o[i], S.c[i], ...(this.flow.levels?.().map(l => l.price) || [])] : k === 'cvd' ? S.cvd.map(a => a[i]) : []; let best = 11; for (const q of c) { const d = Math.abs(this.y(k, q) - p.y); if (d < best) { best = d; v = q; } } } return { t, p: v };
  }
  pts(d) { return d.pts.map(q => [this.x(q.t), this.y(d.pane, q.p)]); }
  dist(d, x, y) {
    const P = this.pts(d), W = this.ch.W; if (P.some(q => !isFinite(q[1]))) return 1e9; const [a, b] = P;
    if (d.type === 'avwap') return Math.hypot(x - a[0], y - a[1]) < 9 ? 0 : 1e9; if (d.type === 'hline') return Math.abs(y - a[1]); if (d.type === 'ray') return x >= a[0] - NEAR ? Math.abs(y - a[1]) : 1e9; if (d.type === 'text') { const w = (this.flow.boxes.get(d) || 60) + 8; return x >= a[0] - 4 && x <= a[0] + w && Math.abs(y - a[1]) < 11 ? 0 : 1e9; } if (!b) return 1e9;
    if (d.type === 'box') { const [l, r] = [Math.min(a[0], b[0]), Math.max(a[0], b[0])], [t, u] = [Math.min(a[1], b[1]), Math.max(a[1], b[1])]; return Math.min(seg(x, y, l, t, r, t), seg(x, y, l, u, r, u), seg(x, y, l, t, l, u), seg(x, y, r, t, r, u)); } if (d.type === 'pos') { const X = Math.max(a[0] + 60, b[0]); return x >= a[0] && x <= X && y >= Math.min(...P.map(q => q[1])) - 3 && y <= Math.max(...P.map(q => q[1])) + 3 ? 0 : 1e9; }
    if (d.type === 'trend' && d.extend) { const k = (W * 3) / Math.max(1, Math.hypot(b[0] - a[0], b[1] - a[1])); return seg(x, y, a[0], a[1], a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k); } return seg(x, y, a[0], a[1], b[0], b[1]);
  }
  hit(p) {
    const k = this.ch.paneAt(p.y)?.k, M = this.M, all = [...M.draw].reverse(); if (!k || p.x > this.ch.W) return null; const s = M.sel; if (s?.pts && s.type !== 'prof' && s.pane === k) { const P = this.pts(s), i = P.findIndex(q => Math.hypot(q[0] - p.x, q[1] - p.y) < 9); if (i >= 0) return { d: s, i }; }
    for (const d of all) if (d.type === 'prof' && this.flow.boxes.get(d) && k === 'price') { const [x0, y0, x1, y1] = this.flow.boxes.get(d), left = d.pts[0].t <= d.pts[1].t ? 0 : 1; if (p.y > y0 - NEAR && p.y < y1 + NEAR) { if (Math.abs(p.x - x0) < NEAR) return { d, i: left }; if (!d.live && Math.abs(p.x - x1) < NEAR) return { d, i: 1 - left }; if (p.x > x0 && p.x < x1 && (Math.abs(p.y - y0) < NEAR || Math.abs(p.y - y1) < NEAR || M.sel === d)) return { d, i: -1 }; } }
    for (const d of all) if (d.type !== 'prof' && d.pane === k && this.dist(d, p.x, p.y) <= NEAR) return { d, i: -1 };
    if (k === 'price') for (const z of [...M.zones].reverse()) { const y0 = this.ch.Y(z.hi + 0.5), y1 = this.ch.Y(z.lo - 0.5), x0 = this.x(z.t); if (p.x < x0 - 4) continue; if (Math.abs(p.y - y0) < 5) return { z, e: 'hi' }; if (Math.abs(p.y - y1) < 5) return { z, e: 'lo' }; if (p.y > y0 && p.y < y1 && M.sel === z) return { z, e: 'all' }; } return null;
  }
  cursor(ch, p) { if (this.flow.tool !== 'cursor') return 'crosshair'; const q = this.hit(p); return q ? q.z ? q.e === 'all' ? 'move' : 'ns-resize' : q.i >= 0 ? 'pointer' : 'move' : null; }
  down(ch, p, e) {
    const k = ch.paneAt(p.y)?.k, M = this.M, tool = this.flow.tool; if (!k || k === 'table') return null;
    if (tool !== 'cursor') {
      if (tool === 'zone') { if (k !== 'price') return null; const a = this.point(p, k); this.pend = { zone: true, a, b: a }; return { move: q => { this.pend.b = this.point(q, k); }, up: () => { const { a: x, b: y } = this.pend; this.pend = null; if (x.p !== y.p) { const z = M.addZone({ lo: Math.min(x.p, y.p), hi: Math.max(x.p, y.p), t: x.t, side: 0 }); M.sel = z; this.flow.setTool('cursor'); this.flow.zoneMenu?.(z, null); } M.onchange(); } }; }
      const n = TOOLS[tool]?.[1] ?? 2, a = this.point(p, k), st = this.flow.S.drawStyle[tool] || {};
      if (this.pend?.d) { const d = this.pend.d; d.pts[1] = this.point(p, d.pane); this.finish(d); return { up() {} }; }
      if ((tool === 'prof' || tool === 'long' || tool === 'short') && k !== 'price') return null;
      if (tool === 'long' || tool === 'short') { const s = tool === 'long' ? 1 : -1, far = Math.max(2, Math.round((ch.hi - ch.lo) / 14)), end = ch.timeAt(Math.round(ch.I(p.x)) + Math.max(8, Math.round(130 / ch.bw))); this.finish({ id: uid(), type: 'pos', pane: 'price', side: s, pts: [a, { t: end, p: a.p + s * far * 2 }, { t: end, p: a.p - s * far }], color: C.zone, width: 1, dash: 0, risk: this.flow.S.risk.money }); return { up() {} }; }
      const d = { id: uid(), type: tool, pane: k, pts: n === 1 ? [a] : [a, { ...a }], color: C.zone, width: 1, dash: 0, ...st }; if (tool === 'text') { d.text = ''; } if (n === 1) { this.finish(d); return { up() {} }; }
      this.pend = { d }; const t0 = performance.now(); let far = false; return { move: q => { d.pts[1] = this.point(q, k); if (Math.hypot(q.x - p.x, q.y - p.y) > (performance.now() - t0 < 250 ? 32 : 16)) far = true; }, up: () => { if (far) this.finish(d); } };
    }
    const q = this.hit(p); if (!q) { if (M.sel) { M.sel = null; M.onchange(); } return null; } const was = M.sel; M.sel = q.d || q.z; if (was !== M.sel) M.onchange(); let noted = false; const note = () => { if (!noted) { noted = true; M.note(); } };
    if (q.z) { const z = q.z, y0 = ch.P(p.y), lo = z.lo, hi = z.hi; return { move: r => { note(); const v = Math.round(ch.P(r.y) - y0); if (q.e !== 'lo') z.hi = hi + v; if (q.e !== 'hi') z.lo = lo + v; if (z.lo > z.hi) [z.lo, z.hi] = [z.hi, z.lo]; M.onchange(true); }, up: () => { if (noted) M.touch(); } }; }
    const d = q.d, base = d.pts.map(r => ({ ...r })); return { move: r => { if (d.locked || Math.hypot(r.x - p.x, r.y - p.y) < 2 && !noted) return; note(); if (q.i >= 0) { const v = this.point(r, k); d.pts[q.i] = v; if (d.type === 'pos') { const s = d.side; if (q.i === 0) d.pts[0] = { t: v.t, p: s > 0 ? Math.max(d.pts[2].p + 1, Math.min(d.pts[1].p - 1, v.p)) : Math.min(d.pts[2].p - 1, Math.max(d.pts[1].p + 1, v.p)) }; else { d.pts[q.i].p = (q.i === 1) === (s > 0) ? Math.max(d.pts[0].p + 1, v.p) : Math.min(d.pts[0].p - 1, v.p); d.pts[1].t = d.pts[2].t = Math.max(v.t, d.pts[0].t); } } } else { const di = Math.round(ch.I(r.x)) - Math.round(ch.I(p.x)), dv = this.val(k, r.y) - this.val(k, p.y); d.pts = base.map(b => ({ t: ch.timeAt(ch.iAt(b.t) + di), p: k === 'price' ? Math.round(b.p + dv) : b.p + dv })); } M.onchange(true); }, up: () => { if (noted) M.touch(); } };
  }
  finish(d) { this.pend = null; if (d.type === 'measure') { this.made = d; this.madeAt = performance.now(); this.flow.setTool('cursor'); this.ch.draw(); return; } this.M.add(d); if (!this.flow.S.keepTool) this.flow.setTool('cursor'); if (d.type === 'text') this.flow.editText(d); }
  cancel() { const had = !!(this.pend || this.made); this.pend = this.made = null; this.ch.draw(); return had; }
  draw(ch, g) { this.zones(g); this.paint(g, 'price'); if (this.pend?.zone) { const { a, b } = this.pend, y0 = ch.Y(Math.max(a.p, b.p) + 0.5), y1 = ch.Y(Math.min(a.p, b.p) - 0.5); g.fillStyle = alpha(C.zone, 0.25); g.fillRect(this.x(a.t), y0, ch.W, y1 - y0); } }
  zones(g) {
    const ch = this.ch; for (const z of this.M.zones) { const y0 = ch.Y(z.hi + 0.5), y1 = ch.Y(z.lo - 0.5), x = Math.max(0, this.x(z.t)), st = this.flow.zoneState?.(z.id) || 'new', col = ZKIND[z.kind]?.[1] || C.zone, on = this.M.sel === z, dim = st === 'used' ? 0.35 : st === 'touched' ? 0.7 : 1; if (x > ch.W || y1 < 0 || y0 > ch.box.price.h) continue;
      g.fillStyle = alpha(col, 0.2 * dim); g.fillRect(x, y0, ch.W - x, Math.max(1, y1 - y0)); g.strokeStyle = alpha(col, on ? 1 : 0.8 * dim); g.lineWidth = on ? 1.6 : 1; g.setLineDash(st === 'used' ? [3, 4] : []); g.beginPath(); g.moveTo(x, y0); g.lineTo(ch.W, y0); g.moveTo(x, y1); g.lineTo(ch.W, y1); g.stroke(); g.setLineDash([]);
      const s = `${z.setup ? z.setup + ' ' : ''}${ZKIND[z.kind]?.[0] || ''}${st === 'used' ? ', used up' : st === 'touched' ? ', touched' : ''}`; g.font = `600 11px ${FONT}`; g.fillStyle = alpha(C.ink, 0.9 * Math.max(0.6, dim)); g.textAlign = 'right'; g.textBaseline = 'bottom'; g.fillText(s, ch.W - 6, y1 - y0 > 15 ? y0 + 14 : y0 - 2); }
  }
  paint(g, k) {
    const M = this.M; for (const d of M.draw) if (d.pane === k) this.one(g, d, M.sel === d); if (this.pend?.d?.pane === k) this.one(g, this.pend.d, true); if (this.made?.pane === k) this.one(g, this.made, false);
  }
  one(g, d, on) {
    if (d.type === 'prof') { if (this.pend?.d === d) { const [x, y] = d.pts.map(q => this.x(q.t)); g.fillStyle = alpha(C.zone, 0.12); g.fillRect(Math.min(x, y), 0, Math.max(2, Math.abs(x - y)), this.ch.box.price.h); } return; }
    const ch = this.ch, P = this.pts(d), W = ch.W; if (P.some(q => !isFinite(q[1]))) return; const [a, b] = P; g.strokeStyle = d.color; g.fillStyle = d.color; g.lineWidth = d.width || 1; g.setLineDash(d.dash === 1 ? [7, 5] : d.dash === 2 ? [2, 3] : []); g.beginPath();
    if (d.type === 'avwap') { g.setLineDash([]); g.arc(a[0], a[1], 4, 0, 7); g.fill(); g.font = `600 10.5px ${FONT}`; g.textAlign = 'left'; g.textBaseline = 'bottom'; g.fillText('VWAP from here', a[0] + 7, a[1] - 3); } else if (d.type === 'hline' || d.type === 'ray') { const y = Math.round(a[1]) + 0.5; g.moveTo(d.type === 'ray' ? a[0] : 0, y); g.lineTo(W, y); g.stroke(); } else if (d.type === 'trend' || d.type === 'arrow') { const kk = d.extend ? W * 3 / Math.max(1, Math.hypot(b[0] - a[0], b[1] - a[1])) : 1; g.moveTo(a[0], a[1]); g.lineTo(a[0] + (b[0] - a[0]) * kk, a[1] + (b[1] - a[1]) * kk); g.stroke(); if (d.type === 'arrow') { const w = Math.atan2(b[1] - a[1], b[0] - a[0]), L = 9 + d.width * 2; g.setLineDash([]); g.beginPath(); g.moveTo(b[0], b[1]); g.lineTo(b[0] - L * Math.cos(w - 0.42), b[1] - L * Math.sin(w - 0.42)); g.lineTo(b[0] - L * Math.cos(w + 0.42), b[1] - L * Math.sin(w + 0.42)); g.fill(); } }
    else if (d.type === 'box') { g.fillStyle = alpha(d.color, 0.14); g.fillRect(a[0], a[1], b[0] - a[0], b[1] - a[1]); g.strokeRect(a[0], a[1], b[0] - a[0], b[1] - a[1]); }
    else if (d.type === 'measure') this.measure(g, d, a, b); else if (d.type === 'pos') this.position(g, d, P);
    g.setLineDash([]); if (d.text || d.type === 'text') { g.font = `600 12px ${FONT}`; g.fillStyle = d.color; g.textBaseline = 'middle'; g.textAlign = 'left'; const s = d.text || 'Text'; if (d.type === 'text') this.flow.boxes.set(d, g.measureText(s).width); if (d.type === 'text') g.fillText(s, a[0] + 2, a[1]); else if (d.type === 'hline') { g.textAlign = 'right'; g.fillText(s, W - 6, a[1] - 9); } else if (d.type !== 'pos') g.fillText(s, (b ? Math.min(a[0], b[0]) : a[0]) + 5, (b ? Math.min(a[1], b[1]) : a[1]) - 9); }
    if (on) { g.fillStyle = C.bg; g.strokeStyle = C.last; g.lineWidth = 1.5; for (const q of P) { g.beginPath(); g.arc(q[0], q[1], 4, 0, 7); g.fill(); g.stroke(); } }
  }
  // Entry, stop and target. The quantity follows from the money at risk.
  plan(d) { const m = this.ch.m, [e, t, s] = d.pts.map(q => q.p), stop = Math.abs(e - s), goal = Math.abs(t - e), qty = Math.floor(d.risk / (stop * m.tick) / m.step + 1e-9) * m.step; return { entry: e, target: t, stopAt: s, stop, goal, qty, lots: Math.round(qty / m.step), loss: qty * stop * m.tick, win: qty * goal * m.tick, rr: goal / stop }; }
  position(g, d, P) {
    const [a, b, c] = P, x0 = a[0], x1 = Math.max(a[0] + 60, b[0]), q = this.plan(d), usd = v => '$' + Math.round(v).toLocaleString('en-US'), n = v => +v.toPrecision(3); g.setLineDash([]); g.fillStyle = alpha(C.up, 0.16); g.fillRect(x0, Math.min(a[1], b[1]), x1 - x0, Math.abs(a[1] - b[1])); g.fillStyle = alpha(C.dn, 0.16); g.fillRect(x0, Math.min(a[1], c[1]), x1 - x0, Math.abs(a[1] - c[1]));
    for (const [y, col] of [[b[1], C.up], [c[1], C.dn], [a[1], C.ink]]) { g.strokeStyle = col; g.beginPath(); g.moveTo(x0, y); g.lineTo(x1, y); g.stroke(); } g.font = `600 11px ${FONT}`; g.textBaseline = 'middle'; const L = [[b[1], `Target ${fmtPrice(q.target, this.ch.m)}  ${count(q.goal)} ticks  +${usd(q.win)}`, C.up, '#04211d', d.side > 0 ? -11 : 11], [c[1], `Stop ${fmtPrice(q.stopAt, this.ch.m)}  ${count(q.stop)} ticks  -${usd(q.loss)}`, C.dn, '#2a0808', d.side > 0 ? 11 : -11], [a[1], `${d.side > 0 ? 'Long' : 'Short'} ${n(q.qty)}  1:${q.rr.toFixed(2)}`, '#3a465d', '#fff', 0]];
    for (const [y, s, bg, ink, dy] of L) { const w = g.measureText(s).width + 12, x = Math.max(2, Math.min(this.ch.W - w - 2, (x0 + x1) / 2 - w / 2)); g.fillStyle = bg; g.beginPath(); g.roundRect(x, y + dy - 9, w, 18, 4); g.fill(); g.fillStyle = ink; g.textAlign = 'left'; g.fillText(s, x + 6, y + dy + 0.5); }
  }
  measure(g, d, a, b) {
    const ch = this.ch, up = b[1] <= a[1], col = up ? C.up : C.dn, x = Math.min(a[0], b[0]), w = Math.abs(b[0] - a[0]), y = Math.min(a[1], b[1]), hh = Math.abs(b[1] - a[1]); g.fillStyle = alpha(col, 0.16); g.fillRect(x, y, w, hh); g.strokeStyle = col; g.beginPath(); g.moveTo(x + w / 2, a[1]); g.lineTo(x + w / 2, b[1]); g.moveTo(a[0], (a[1] + b[1]) / 2); g.lineTo(b[0], (a[1] + b[1]) / 2); g.stroke();
    const [i, j] = d.pts.map(q => ch.iAt(q.t)).sort((q, r) => q - r), S = ch.s; let v = 0, dl = 0; for (let k = Math.max(0, Math.round(i)); k <= Math.min(S.n - 1, Math.round(j)); k++) { v += S.vol(k); dl += S.delta(k); } const dp = d.pts[1].p - d.pts[0].p, sec = Math.abs(d.pts[1].t - d.pts[0].t) / 1000, T = sec >= 3600 ? `${Math.floor(sec / 3600)}h ${Math.round(sec % 3600 / 60)}m` : sec >= 60 ? `${Math.floor(sec / 60)}m ${Math.round(sec % 60)}s` : Math.round(sec) + 's';
    const L = d.pane === 'price' ? [`${dp > 0 ? '+' : ''}${fmtPrice(dp, ch.m)}  (${(100 * dp / d.pts[0].p).toFixed(2)}%)  ${count(Math.abs(dp))} ticks`] : [`${dp > 0 ? '+' : ''}${ch.num(dp)}`]; L.push(`${Math.round(j - i)} candles, ${T}`, `Volume ${short(v * ch.m.step)}, delta ${dl > 0 ? '+' : ''}${short(dl * ch.m.step)}`);
    g.font = `600 11.5px ${FONT}`; const bw = Math.max(...L.map(s => g.measureText(s).width)) + 16, bh = L.length * 16 + 8, bx = Math.max(4, Math.min(ch.W - bw - 4, x + w / 2 - bw / 2)), by = up ? Math.max(4, y - bh - 6) : y + hh + 6; g.fillStyle = col; g.beginPath(); g.roundRect(bx, by, bw, bh, 5); g.fill(); g.fillStyle = up ? '#04211d' : '#2a0808'; g.textAlign = 'center'; g.textBaseline = 'middle'; L.forEach((s, n) => g.fillText(s, bx + bw / 2, by + 12 + n * 16));
  }
  over(ch, g) { if (this.pend?.d && ch.cross) { this.pend.d.pts[1] = this.point(ch.cross, this.pend.d.pane); ch.draw(); } void g; void AXIS; }
  range() { return null; }
  tags(ch, out) { for (const d of this.M.draw) if ((d.type === 'hline' || d.type === 'ray') && d.pane === 'price') out.push({ y: ch.Y(d.pts[0].p), text: fmtPrice(d.pts[0].p, ch.m), color: d.color, ink: '#fff' }); for (const a of this.M.alerts) out.push({ y: ch.Y(a.price), text: fmtPrice(a.price, ch.m), color: '#4a3d12', ink: C.gap }); }
}
