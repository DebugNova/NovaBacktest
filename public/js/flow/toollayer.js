// Draws the order flow tools on the chart: big trades, imbalance zones, VWAP, opening range, framing, pattern hints, effort zones.
import { C, alpha } from './colors.js';
import { FONT } from './chart.js';
import { price as fmtPrice, short, count } from './fmt.js';
import { p2 } from '../time.js';
import { h, put } from '../ui.js';
import { bubbleResult } from './calc/lines.js';
import { HINTS } from './tooldefs.js';

export class ToolLayer {
  constructor(flow, ch) {
    this.flow = flow; this.ch = ch; this.t = null; this.ivb = flow.ivbNow || []; this.big = flow.big; this.card = h('div', { class: 'ftip fcardtip' }); ch.host.append(this.card); const core = flow.core; ch.layers.splice(1, 0, this.under = { under: true, draw: (c, g, a, b) => this.below(g, a, b) }); ch.layers.push(this);
    this.offs = [core.on('tools', d => { if (d.id === ch.id) { this.t = d; ch.draw(); } }), core.on('ivb', d => { this.ivb = d.list; flow.onlevels?.(); ch.draw(); }), core.on('reset', () => { this.t = null; }), flow.big.on((from, d) => this.news(from, d))];
  }
  destroy() { this.offs.forEach(f => f()); }
  get S() { return this.flow.S.tools; }
  // A sound for a big trade inside one of the own zones.
  news(from, d) { const B = this.big; if (this.S.big.alarm) for (let i = from; i < B.n; i++) if (B.a[i * 8 + 2] >= this.filter()) { const p = Math.round(B.a[i * 8 + 1]), z = this.flow.marks.zones.find(q => p >= q.lo && p <= q.hi && this.flow.zoneState(q.id) !== 'used'); if (z && this.flow.T - B.a[i * 8] < 5000) this.flow.alarm(`Big ${B.a[i * 8 + 3] > 0 ? 'buy' : 'sell'} of ${short(B.a[i * 8 + 2] * this.ch.m.step)} in your zone at ${this.flow.P(p)}`, { t: B.a[i * 8] }); } if (d.a.length) this.ch.draw(); this.onauto?.(); }
  key() { const c = this.ch.cfg; return `${this.flow.S.market}:${c.kind}${c.size}`; }
  filter() { return this.S.big.sizes[this.key()] || this.big.auto || Infinity; }
  bubble(i) { const a = this.big.a, k = i * 8; return { t: a[k], price: a[k + 1], size: a[k + 2], side: a[k + 3], n: a[k + 4], first: a[k + 5], last: a[k + 6], t1: a[k + 7] }; }
  lower(t) { return this.big.lower(t); }
  below(g, a, b) { for (const k of this.S.order) if (this.S[k]?.on) { if (k === 'effort') this.effort(g, a, b); else if (k === 'imb') this.imb(g, a, b); else if (k === 'vwap') this.vwap(g, a, b); else if (k === 'ivb') this.ranges(g, a, b); } this.anchors(g, a, b); }
  draw(ch, g, a, b) { for (const k of this.S.order) if (this.S[k]?.on) { if (k === 'framing') this.framing(g, a, b); else if (k === 'big') this.bubbles(g, a, b); else if (k === 'hints') this.hints(g, a, b); } }

  bubbles(g, a, b) {
    const ch = this.ch, S = ch.s, B = this.big, set = this.S.big, min = this.filter(); this.hits = []; if (!B.n || !isFinite(min)) return; const T0 = S.t[a], T1 = b < S.n ? S.t[b] : Infinity, list = []; let bar = a; for (let i = this.lower(T0); i < B.n; i++) { const k = i * 8; if (B.a[k] >= T1) break; if (B.a[k + 2] < min) continue; while (bar + 1 < S.n && S.t[bar + 1] <= B.a[k]) bar++; list.push([i, bar, B.a[k + 1], B.a[k + 2], B.a[k + 3]]); }
    list.sort((x, y) => y[3] - x[3]); const most = Math.max(9, Math.min(34, ch.bw * 1.5)), base = Math.max(3.2, Math.min(9, 3 + ch.bw * 0.35)) * set.scale; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 1.2; const y1 = ch.box.price.h;
    for (const [i, k, p, s, side] of list) { const x = ch.X(k), y = ch.Y(p), r = Math.min(most, base * Math.sqrt(s / min)); if (y < -r || y > y1 + r) continue; g.fillStyle = alpha(side > 0 ? C.buy : C.sell, 0.72); g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); this.hits.push([x, y, r, i, k]); if (set.result && k < S.closed) { const res = bubbleResult({ price: p, side }, S.o[k], S.c[k]); if (res === 'rewarded') { g.strokeStyle = side > 0 ? C.buyInk : C.sellInk; g.stroke(); } else if (res === 'absorbed') { g.strokeStyle = C.gap; g.setLineDash([2.5, 2.5]); g.stroke(); g.setLineDash([]); } } if (set.labels && r >= 8.5) { const t = ch.num(s); g.font = `700 ${Math.max(8, Math.min(12, r * 0.85, r * 3.1 / t.length))}px ${FONT}`; g.fillStyle = '#fff'; g.fillText(t, x, y + 0.5); } } this.hits.reverse();
  }
  hit(p) { return this.S.big.on && this.hits?.find(q => Math.hypot(q[0] - p.x, q[1] - p.y) <= Math.max(5, q[2])); }
  cursor(ch, p) { return this.flow.tool === 'cursor' && this.hit(p) ? 'pointer' : null; }
  click(p) {
    const q = this.hit(p); this.card.classList.remove('on'); if (!q) return false; const x = this.bubble(q[3]), ch = this.ch, S = ch.s, m = ch.m, d = this.flow.zone.date(x.t / 1000), res = q[4] < S.closed ? { rewarded: 'Rewarded', absorbed: 'Absorbed', open: 'Undecided' }[bubbleResult(x, S.o[q[4]], S.c[q[4]])] : 'Candle still open', row = (a, b) => h('div', {}, h('span', {}, a), h('b', {}, b));
    put(this.card, h('b', { class: x.side > 0 ? 'fbuy' : 'fsell' }, `Big ${x.side > 0 ? 'buy' : 'sell'}, ${short(x.size * m.step)}`), row('Time', `${p2(d.getUTCHours())}:${p2(d.getUTCMinutes())}:${p2(d.getUTCSeconds())}.${String(x.t % 1000).padStart(3, '0')}`), row('Average price', fmtPrice(Math.round(x.price), m)), row('First, last', `${fmtPrice(x.first, m)}, ${fmtPrice(x.last, m)}`), row('Made of', `${count(x.n)} trades in ${x.t1 - x.t} ms`), row('Value', '$' + short(x.size * m.step * x.price * m.tick)), row('Result', res)); const w = this.card.offsetWidth, hh = this.card.offsetHeight; this.card.style.left = (q[0] + q[2] + 8 + w > ch.W ? q[0] - q[2] - w - 8 : q[0] + q[2] + 8) + 'px'; this.card.style.top = Math.max(4, Math.min(ch.H - hh - 4, q[1] - hh / 2)) + 'px'; this.card.classList.add('on'); return true;
  }
  imb(g, a, b) {
    const t = this.t, ch = this.ch, S = ch.s, len = this.S.imb.len; if (!t) return; for (const z of t.imb) { if (z.bar > b || z.bar + len < a - 60 || z.bar >= S.n) continue; let end = z.bar + len, hit = null; for (let i = z.bar + 1; i < Math.min(S.n, end + 1); i++) if (S.l[i] <= z.hi && S.h[i] >= z.lo) { hit = i; break; } const x0 = ch.X(z.bar) + ch.bw * 0.4, x1 = ch.X(hit ?? end), y0 = ch.Y(z.hi + 0.5), y1 = ch.Y(z.lo - 0.5), hh = Math.max(2, y1 - y0), col = z.side > 0 ? C.buy : C.sell; if (x1 < 0) continue; g.fillStyle = alpha(col, hit ? 0.2 : 0.5); g.fillRect(x0, y0, Math.max(2, x1 - x0), hh); if (!hit) { g.fillStyle = alpha(z.side > 0 ? C.buyInk : C.sellInk, 0.9); g.fillRect(x0, y0, 2, hh); } }
  }
  path(g, vals, a, b, Y) { const ch = this.ch, S = ch.s; g.beginPath(); let pen = false; for (let i = Math.max(0, a - 1); i < Math.min(S.n, b + 1); i++) { const v = vals(i); if (!isFinite(v)) { pen = false; continue; } const x = ch.X(i), y = Y(v); pen ? g.lineTo(x, y) : g.moveTo(x, y); pen = true; } g.stroke(); }
  vwap(g, a, b) {
    const ch = this.ch, S = ch.s, v = S.vwap[0], set = this.S.vwap, Y = p => ch.Y(p); if (!v || !this.flow.vwapOn) return; const [m, s] = v, cut = i => i > 0 && s[i] < s[i - 1] * 0.5 && Math.abs(m[i] - S.c[i]) < s[i - 1] * 0.5; g.lineJoin = 'round'; const line = (k, col, w) => { g.strokeStyle = col; g.lineWidth = w; this.path(g, i => cut(i) ? NaN : m[i] + k * s[i], a, b, Y); }; [1, 2, 3].forEach((k, i) => { if (!set.bands[i]) return; const c = alpha(C.vwap, [0.55, 0.35, 0.22][i]); line(k, c, 1); line(-k, c, 1); }); line(0, C.vwap, 1.8); const e = Math.min(b, S.n) - 1, x = Math.min(ch.W - 6, ch.X(e) + ch.bw * 0.6 + 4); g.font = `600 11px ${FONT}`; g.textAlign = 'left'; g.textBaseline = 'middle'; if (e >= 0) for (const [k, n] of [[0, 'VWAP'], ...[1, 2, 3].flatMap(q => set.bands[q - 1] ? [[q, '+' + q], [-q, '-' + q]] : [])]) { g.fillStyle = alpha(C.vwap, k ? 0.65 : 1); if (x < ch.W - 34) g.fillText(n, x, Y(m[e] + k * s[e])); }
  }
  anchors(g, a, b) { const ch = this.ch, S = ch.s, list = this.flow.marks.draw.filter(d => d.type === 'avwap'), off = this.flow.vwapOn ? 1 : 0; list.forEach((d, n) => { const v = S.vwap[off + n]; if (!v) return; g.strokeStyle = d.color; g.lineWidth = d.width || 1.6; this.path(g, i => v[0][i] || NaN, a, b, p => ch.Y(p)); }); }
  ranges(g, a, b) {
    const ch = this.ch, S = ch.s, set = this.S.ivb, L = this.ivb.slice(-Math.max(1, set.days)); for (let n = 0; n < L.length; n++) {
      const v = L[n], x0 = ch.X(Math.max(0, ch.iAt(v.from))) - ch.bw / 2, next = L[n + 1], x1 = next ? ch.X(ch.iAt(next.from)) - ch.bw / 2 : ch.W, xr = ch.X(ch.iAt(v.to)) - ch.bw / 2; if (x1 < 0 || x0 > ch.W || S.n && v.to < S.t[0]) continue; g.fillStyle = alpha(C.zone, 0.07); g.fillRect(x0, ch.Y(v.high + 0.5), Math.max(1, Math.min(xr, ch.X(S.n - 1) + ch.bw / 2) - x0), ch.Y(v.low - 0.5) - ch.Y(v.high + 0.5));
      const line = (p, name, col, dash, from = x0) => { const y = Math.round(ch.Y(p)) + 0.5; g.strokeStyle = col; g.lineWidth = 1.3; g.setLineDash(dash); g.beginPath(); g.moveTo(from, y); g.lineTo(x1, y); g.stroke(); g.setLineDash([]); g.font = `600 11px ${FONT}`; g.fillStyle = col; g.textAlign = 'left'; g.textBaseline = 'bottom'; ch.name(g, name, Math.max(4, from + 4), y); }; line(v.high, v.forming ? 'IVB high, forming' : 'IVB high', C.sellInk, [6, 4]); line(v.low, v.forming ? 'IVB low, forming' : 'IVB low', C.buyInk, [6, 4]); if (v.forming) continue; line(v.mid, 'IVB middle', alpha(C.cvd, 0.8), [2, 4]);
      if (v.brk) { const t = v.brk.side > 0 ? v.up : v.down, k = v.brk.side > 0 ? [v.high, 1] : [v.low, -1], bx = Math.max(0, ch.X(ch.iAt(v.brk.t))); line(k[0] + k[1] * set.protection * v.size, 'Protection', C.up, [8, 4], bx); line(k[0] + k[1] * set.ext * v.size, 'Ext. Avg', C.warm, [8, 4], bx); void t; }
    } void b;
  }
  framing(g, a, b) {
    const ch = this.ch, t = this.t, S = ch.s, set = this.S.framing, bw = ch.bw; if (!t || bw < 3) return; const e = Math.min(b, t.poc.length); g.setLineDash([4, 3]); g.strokeStyle = alpha(C.bright, 0.55); g.lineWidth = 1; if (bw >= 14) { g.beginPath(); for (let i = a; i < e; i++) for (const v of [t.vah[i], t.val[i]]) { const y = Math.round(ch.Y(v)) + 0.5, x = ch.X(i); g.moveTo(x - bw * 0.35, y); g.lineTo(x + bw * 0.95, y); } g.stroke(); } g.setLineDash([]);
    if (set.line) { g.strokeStyle = C.pocLine; g.lineWidth = 1.6; g.lineJoin = 'round'; g.beginPath(); for (let i = Math.max(0, a - 1); i < e; i++) { const y = ch.Y(t.poc[i] + t.groups.framing / 2); i === Math.max(0, a - 1) ? g.moveTo(ch.X(i), y) : g.lineTo(ch.X(i), y); } g.stroke(); }
    if (set.numbers && bw >= 34) { g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `600 ${Math.min(11.5, bw / 4)}px ${FONT}`; for (let i = a; i < Math.min(b, S.n); i++) { const y = ch.Y(S.h[i] + 0.5) - 8, d = S.delta(i), v = S.vol(i), x = ch.X(i); g.fillStyle = C.bright; g.fillText(ch.num(v), x, y); g.fillStyle = d >= 0 ? C.buyInk : C.sellInk; g.fillText(ch.num(d), x, y - 13); g.fillText(Math.round(100 * d / (v || 1)) + '%', x, y - 26); } }
    if (set.marks) for (const f of t.flow) { if (f.bar < a || f.bar >= b) continue; const x = ch.X(f.bar), up = f.side > 0, y = up ? ch.Y(S.l[f.bar]) + 9 : ch.Y(S.h[f.bar]) - (set.numbers && bw >= 34 ? 44 : 9), s = up ? 1 : -1; g.fillStyle = up ? C.buyInk : C.sellInk; g.beginPath(); g.moveTo(x, y); g.lineTo(x - 5, y + 8 * s); g.lineTo(x + 5, y + 8 * s); g.fill(); }
  }
  hints(g, a, b) {
    const ch = this.ch, t = this.t, S = ch.s, set = this.S.hints; this.hhits = []; if (!t || ch.bw < 2) return; const used = new Map(); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 9.5px ${FONT}`; for (const q of t.hints) { if (q.bar < a || q.bar >= b || !set[q.kind]) continue; const up = q.side > 0, k = q.bar + ':' + up, n = used.get(k) || 0; used.set(k, n + 1); const x = ch.X(q.bar), y = up ? ch.Y(S.l[q.bar]) + 14 + n * 13 : ch.Y(S.h[q.bar]) - 14 - n * 13; g.fillStyle = alpha(up ? C.buyInk : C.sellInk, 0.16); g.beginPath(); g.arc(x, y, 6.5, 0, 7); g.fill(); g.fillStyle = up ? C.buyInk : C.sellInk; g.fillText(HINTS[q.kind][1], x, y + 0.5); this.hhits.push([x, y, q]); }
  }
  effort(g, a, b) { const ch = this.ch, t = this.t; if (!t || ch.cfg.kind !== 'range') return; for (const z of t.effort) { const x0 = ch.X(z.bar) - ch.bw / 2, x1 = z.end === null ? ch.W : ch.X(z.end) + ch.bw / 2; if (x1 < 0 || z.bar > b) continue; const c = z.side > 0 ? C.buy : C.sell; g.fillStyle = alpha(c, z.end === null ? 0.22 : 0.1); g.fillRect(x0, ch.Y(z.hi + 0.5), x1 - x0, Math.max(2, ch.Y(z.lo - 0.5) - ch.Y(z.hi + 0.5))); } g.font = `600 11px ${FONT}`; g.fillStyle = C.gap; g.textAlign = 'left'; g.textBaseline = 'top'; g.fillText('Effort zones: experiment, not the original formula', 10, 26); void a; }
  // Space above and below the candles that numbers and letters need, in pixels.
  room(ch) { const S = this.S; ch.plain = S.framing.on && S.framing.numbers && ch.bw >= 34; return ch.plain ? [56, 24] : S.hints.on ? [38, 38] : null; }
  levels() {
    const out = [], S = this.S, v = this.ivb.at(-1), add = (id, name, price, kind = 'ivb') => isFinite(price) && out.push({ id, name, price: Math.round(price), kind }); if (S.ivb.on && v) { add('i-h', 'IVB high', v.high); add('i-l', 'IVB low', v.low); if (!v.forming) { add('i-m', 'IVB middle', v.mid); add('i-p', 'IVB POC', v.poc, 'poc'); if (v.brk) { const s = v.brk.side, k = s > 0 ? v.high : v.low; add('i-t1', 'Protection', k + s * S.ivb.protection * v.size); add('i-t2', 'Ext. Avg', k + s * S.ivb.ext * v.size); } } }
    const q = this.ch.s, e = q.n - 1; if (this.flow.vwapOn && q.vwap[0] && e >= 0 && S.vwap.on) { const [m, s] = q.vwap[0]; add('vw', 'VWAP', m[e], 'vwap'); [1, 2, 3].forEach((k, i) => { if (S.vwap.bands[i]) { add('vw+' + k, `VWAP +${k}`, m[e] + k * s[e], 'vwap'); add('vw-' + k, `VWAP -${k}`, m[e] - k * s[e], 'vwap'); } }); } return out;
  }
}
