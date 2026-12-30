// Drawing tools: painting, hit-testing and editing. Points are stored as {t: UTC seconds, p: price} so they stay put on every timeframe.
import { fmtDur } from './time.js';

const lv = (list, col = {}) => list.map(([v, on]) => ({ v, on: !!on, color: col[v] || 'auto' }));
export const FIB = lv([[0, 1], [0.25, 0], [0.382, 0], [0.5, 1], [0.62, 1], [0.705, 1], [0.79, 1], [1, 1], [1.27, 0], [1.62, 0], [-0.27, 0], [-0.62, 0], [-1, 0], [-2, 0], [-2.5, 0], [-4, 0]], { 0.705: '#e6b800' });
// n: number of points; -1 means keep clicking until finished.
export const TOOLS = {
  cursor: { name: 'Cursor', n: 0, key: 'Esc' },
  trend: { name: 'Trend line', n: 2, key: 'Alt+T' }, ray: { name: 'Ray', n: 2 }, hray: { name: 'Horizontal ray', n: 1, key: 'Alt+J' }, extended: { name: 'Extended line', n: 2 }, hline: { name: 'Horizontal line', n: 1, key: 'Alt+H' }, vline: { name: 'Vertical line', n: 1, key: 'Alt+V' }, cross: { name: 'Cross line', n: 1 }, channel: { name: 'Parallel channel', n: 3 },
  path: { name: 'Price path', n: -1, key: 'Alt+P' }, ghost: { name: 'Ghost candles', n: -1, key: 'Alt+G' }, arrow: { name: 'Arrow', n: 2 }, curve: { name: 'Curved arrow', n: 3 },
  fib: { name: 'Fib retracement', n: 2, key: 'Alt+F' }, long: { name: 'Long position', n: 1, key: 'Alt+L' }, short: { name: 'Short position', n: 1, key: 'Alt+S' },
  rect: { name: 'Rectangle', n: 2, key: 'Alt+R' }, ellipse: { name: 'Ellipse', n: 2 }, triangle: { name: 'Triangle', n: 3 }, brush: { name: 'Brush', n: 0 }, marker: { name: 'Highlighter', n: 0 },
  text: { name: 'Text', n: 1 }, note: { name: 'Callout', n: 2 }, tag: { name: 'Price label', n: 1 }, prange: { name: 'Price range', n: 2 },
  cut: { name: 'Select bar', n: 1, key: 'X' },
  measure: { name: 'Measure', n: 2, key: 'Shift+drag' }, zoom: { name: 'Zoom to area', n: 2 },
};
export const HAS_FILL = new Set(['rect', 'ellipse', 'channel', 'triangle', 'note', 'tag']);
export const HAS_TEXT = new Set(['trend', 'ray', 'hray', 'extended', 'hline', 'vline', 'arrow', 'curve', 'path', 'rect', 'ellipse', 'triangle', 'channel', 'text', 'note', 'tag']);
export const FREE = new Set(['brush', 'marker']);
const SHAPE = new Set(['rect', 'ellipse', 'triangle', 'channel']);
export const defaults = t => ({
  color: ['brush', 'trend', 'ray', 'extended', 'arrow'].includes(t) ? '#1f5eff' : t === 'marker' ? '#f2c94c' : t === 'path' || t === 'curve' ? '#1f5eff' : 'auto', width: t === 'marker' ? 14 : t === 'brush' || ['path', 'curve', 'trend', 'ray', 'extended', 'arrow'].includes(t) ? 2 : 1, dash: 0,
  ...(HAS_FILL.has(t) ? { fill: t === 'note' || t === 'tag' ? '#1f5eff' : '#7d828f', alpha: t === 'note' || t === 'tag' ? 1 : 0.25 } : {}),
  ...(SHAPE.has(t) && t !== 'channel' ? { border: true } : {}), ...(t === 'rect' ? { mid: false, ext: false } : {}),
  ...(t === 'trend' || t === 'path' || t === 'arrow' || t === 'curve' ? { arrow: t !== 'trend' } : {}),
  ...(t === 'trend' ? { arrowL: false, extL: false, extR: false, stats: false } : {}),
  ...(HAS_TEXT.has(t) ? { text: t === 'note' || t === 'tag' ? '#ffffff' : 'auto', size: t === 'text' ? 14 : 12, bold: false, h: SHAPE.has(t) ? 'center' : 'right', v: SHAPE.has(t) ? 'middle' : 'top' } : {}),
  ...(t === 'fib' ? { levels: FIB.map(l => ({ ...l })), prices: false, extend: false, zone: false } : {}),
});

// ---- ICT presets. snap: a single click fits the drawing to the candle or gap under the mouse.
const G = '#089981', R = '#e5484d', B = '#1f5eff', V = '#8b5cf6', O = '#d9730d';
const line = (id, name, text, color, snap, st) => ({ id, name, type: 'hray', text, snap, style: { color, text: color, width: 1, dash: 0, bold: true, h: 'right', v: snap === 'low' ? 'bottom' : 'top', ...st } });
const box = (id, name, text, color, snap, st) => ({ id, name, type: 'rect', text, snap, style: { color, fill: color, alpha: 0.2, text: color, bold: true, border: true, h: 'right', v: 'middle', ...st } });
const seg = (id, name, text, color, st, type = 'trend') => ({ id, name, type, text, style: { color, text: color, bold: true, h: 'center', v: 'top', arrow: false, ...st } });
export const PRESETS = [
  ['Liquidity', [line('bsl', 'Buy-side liquidity', 'BSL', B, 'high'), line('ssl', 'Sell-side liquidity', 'SSL', R, 'low'), line('eqh', 'Equal highs', 'EQH $$$', B, 'high', { dash: 1 }), line('eql', 'Equal lows', 'EQL $$$', R, 'low', { dash: 1 }), line('ldnh', 'Session high', 'Session high', '#5b6070', 'high', { dash: 2 }), line('ldnl', 'Session low', 'Session low', '#5b6070', 'low', { dash: 2 })]],
  ['Fair value gaps', [box('bfvg', 'Bullish FVG', '+FVG', G, 'fvg+', { mid: true }), box('sfvg', 'Bearish FVG', '-FVG', R, 'fvg-', { mid: true }), box('ifvgb', 'Bullish IFVG', '+IFVG', V, 'fvg-', { mid: true }), box('ifvgs', 'Bearish IFVG', '-IFVG', V, 'fvg+', { mid: true })]],
  ['Blocks', [box('bob', 'Bullish order block', '+OB', G, 'bar', { mid: true }), box('sob', 'Bearish order block', '-OB', R, 'bar', { mid: true }), box('bbb', 'Bullish breaker', '+BRK', '#0e7490', 'bar'), box('sbb', 'Bearish breaker', '-BRK', O, 'bar'), box('mit', 'Mitigation block', 'MB', '#5b6070', 'bar'), box('rbh', 'Bearish rejection block', '-RB', R, 'wickh', { dash: 1 }), box('rbl', 'Bullish rejection block', '+RB', G, 'wickl', { dash: 1 })]],
  ['Structure', [seg('mssu', 'Bullish market shift', 'MSS', G), seg('mssd', 'Bearish market shift', 'MSS', R, { v: 'bottom' }), seg('bosu', 'Bullish break of structure', 'BOS', G, { dash: 1 }), seg('bosd', 'Bearish break of structure', 'BOS', R, { dash: 1, v: 'bottom' }), { id: 'sweep', name: 'Liquidity sweep', type: 'ellipse', text: 'Sweep', style: { color: O, fill: O, alpha: 0.12, text: O, bold: true, border: true, h: 'center', v: 'top' } }]],
  ['Where price goes next', [{ id: 'up', name: 'Expected move up', type: 'path', text: '', style: { color: G, text: G, width: 2, arrow: true } }, { id: 'dn', name: 'Expected move down', type: 'path', text: '', style: { color: R, text: R, width: 2, arrow: true } }, line('dol', 'Draw on liquidity', 'DOL', O, null, { dash: 1, bold: true })]],
  ['Fibs', [{ id: 'ote', name: 'OTE (0.62 to 0.79)', type: 'fib', style: { zone: true, prices: false, levels: lv([[0, 1], [0.5, 1], [0.62, 1], [0.705, 1], [0.79, 1], [1, 1]], { 0.705: '#e6b800', 0.62: B, 0.79: B }) } }, { id: 'sd', name: 'Standard deviations', type: 'fib', style: { zone: false, levels: lv([[0, 1], [1, 1], [-1, 1], [-2, 1], [-2.5, 1], [-4, 1]], { '-2': O, '-2.5': O, '-4': R }) } }, { id: 'pd', name: 'Premium and discount', type: 'fib', style: { zone: false, levels: lv([[0, 1], [0.25, 1], [0.5, 1], [0.75, 1], [1, 1]], { 0.5: '#e6b800' }) } }]],
  ['Power of three', [box('acc', 'Accumulation', 'Accumulation', '#5b6070', null, { v: 'bottom', h: 'center', bold: false }), box('man', 'Manipulation', 'Manipulation', R, null, { v: 'bottom', h: 'center', bold: false }), box('dis', 'Distribution', 'Distribution', G, null, { v: 'bottom', h: 'center', bold: false })]],
];
export const presetById = (id, mine = []) => mine.find(p => p.id === id) || PRESETS.flatMap(g => g[1]).find(p => p.id === id);

export const DASH = [[], [6, 4], [1.5, 3]];
export const rgba = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${n >> 8 & 255},${n & 255},${a})`; };
export const FONT = '-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif';

// Finds what a one-click preset should wrap around bar i. All values come from candles already on the chart.
export function smartFit(kind, S, tick, i, price) {
  const n = S.n, x1 = k => Math.max(k + 12, n + 4), P = v => +(v * tick).toFixed(5);
  if (i < 0 || i >= n || !kind) return null;
  if (kind === 'high' || kind === 'low') {
    // Prefer the obvious swing within a few candles of the click.
    let b = i; for (let k = Math.max(0, i - 3); k <= Math.min(n - 1, i + 3); k++) if (kind === 'high' ? S.h[k] > S.h[b] : S.l[k] < S.l[b]) b = k;
    return [{ t: S.t[b], p: P(kind === 'high' ? S.h[b] : S.l[b]) }];
  }
  if (kind === 'fvg+' || kind === 'fvg-') {
    let best = null, bd = Infinity;
    for (let k = Math.max(1, i - 4); k <= Math.min(n - 2, i + 4); k++) {
      const lo = kind === 'fvg+' ? S.h[k - 1] : S.h[k + 1], hi = kind === 'fvg+' ? S.l[k + 1] : S.l[k - 1]; if (hi <= lo) continue;
      const q = price / tick, d = Math.abs(k - i) * 3 + (q > hi ? q - hi : q < lo ? lo - q : 0) / Math.max(1, hi - lo); if (d < bd) { bd = d; best = [{ t: S.t[k], p: P(hi) }, { t: S.time(x1(k)), p: P(lo) }]; }
    }
    return best;
  }
  const bt = Math.max(S.o[i], S.c[i]), bb = Math.min(S.o[i], S.c[i]), [hi, lo] = kind === 'wickh' ? [S.h[i], bt] : kind === 'wickl' ? [bb, S.l[i]] : [S.h[i], S.l[i]];
  return hi > lo ? [{ t: S.t[i], p: P(hi) }, { t: S.time(x1(i)), p: P(lo) }] : null;
}

const xy = (d, c) => d.pts.map(q => [FREE.has(d.type) ? c.Xf(q.t) : c.X(q.t), c.Y(q.p)]);
const extend = (a, b, back) => { const dx = b[0] - a[0], dy = b[1] - a[1]; if (!dx && !dy) return [a, b]; const far = 20000 / Math.hypot(dx, dy); return [back ? [a[0] - dx * far, a[1] - dy * far] : a, [b[0] + dx * far, b[1] + dy * far]]; };
export const fibPrice = (d, v) => d.pts[1].p + (d.pts[0].p - d.pts[1].p) * v;
const lineY = (a, b, x) => b[0] === a[0] ? a[1] : a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]);
const curvePts = ([a, b, m]) => { if (!m) return [a, b]; const k = [2 * m[0] - (a[0] + b[0]) / 2, 2 * m[1] - (a[1] + b[1]) / 2], out = []; for (let i = 0; i <= 28; i++) { const t = i / 28, u = 1 - t; out.push([u * u * a[0] + 2 * u * t * k[0] + t * t * b[0], u * u * a[1] + 2 * u * t * k[1] + t * t * b[1]]); } return out; };
const chain = P => P.slice(1).map((q, i) => [P[i], q]);
const rectX = (d, c, a, b) => { const x0 = Math.min(a[0], b[0]); return [x0, d.style.ext ? Math.max(c.W, x0) : Math.max(a[0], b[0])]; };

function segs(d, c) {
  const P = xy(d, c), [a, b] = P, W = c.W;
  switch (d.type) {
    case 'trend': { const s = d.style, r = s.extR ? extend(a, b)[1] : b, l = s.extL ? extend(b, a)[1] : a; return [[l, r]]; }
    case 'arrow': return [[a, b]];
    case 'ray': return [extend(a, b)];
    case 'extended': return [extend(a, b, true)];
    case 'hline': return [[[0, a[1]], [W, a[1]]]];
    case 'hray': return [[a, [Math.max(W, a[0]), a[1]]]];
    case 'vline': return [[[a[0], c.top], [a[0], c.bottom]]];
    case 'cross': return [[[0, a[1]], [W, a[1]]], [[a[0], c.top], [a[0], c.bottom]]];
    case 'channel': { if (P.length < 3) return [[a, b]]; const o = P[2][1] - lineY(a, b, P[2][0]); return [[a, b], [[a[0], a[1] + o], [b[0], b[1] + o]]]; }
    case 'rect': case 'measure': case 'prange': case 'zoom': { const [x0, x1] = d.type === 'rect' ? rectX(d, c, a, b) : [a[0], b[0]]; return [[[x0, a[1]], [x1, a[1]]], [[x1, a[1]], [x1, b[1]]], [[x1, b[1]], [x0, b[1]]], [[x0, b[1]], [x0, a[1]]]]; }
    case 'triangle': return P.length < 3 ? [[a, b]] : [[a, b], [b, P[2]], [P[2], a]];
    case 'curve': return chain(curvePts(P));
    case 'note': return [[a, b]];
    case 'fib': { const x0 = Math.min(a[0], b[0]), x1 = d.style.extend ? W : Math.max(a[0], b[0]); return d.style.levels.filter(l => l.on).map(l => { const y = c.Y(fibPrice(d, l.v)); return [[x0, y], [x1, y]]; }).concat([[a, b]]); }
    case 'brush': case 'marker': case 'path': case 'ghost': return chain(P);
    default: return [];
  }
}
const posBox = (d, c) => ({ x0: c.X(d.pts[0].t), x1: Math.max(c.X(d.pts[1].t), c.X(d.pts[0].t) + 12), y: c.Y(d.pts[0].p), yt: c.Y(d.tp), ys: c.Y(d.sl) });
const font = s => `${s.bold ? '600 ' : ''}${s.size || 12}px ${FONT}`;
const widths = new Map();
function textW(ctx, s, t) { const k = font(s) + t; let w = widths.get(k); if (w === undefined) { ctx.font = font(s); w = ctx.measureText(t).width; if (widths.size > 800) widths.clear(); widths.set(k, w); } return w; }
function textBox(d, c) {
  const P = xy(d, c), a = P[d.type === 'note' ? 1 : 0], L = (d.text || (d.type === 'tag' ? '' : 'Text')).split('\n'), s = d.style; if (d.type === 'tag') L[0] = (L[0] ? L[0] + '  ' : '') + c.fmt(d.pts[0].p);
  const w = Math.max(...L.map(l => textW(c.g, s, l))) + (d.type === 'text' ? 8 : 18), h = L.length * s.size * 1.35 + (d.type === 'text' ? 4 : 10); return { x: d.type === 'tag' ? a[0] + 9 : a[0], y: a[1], w, h, L, s };
}
// Where a drawing's own text sits, for painting and for the inline editor.
export function labelAt(d, c) {
  const st = d.style, P = xy(d, c), [a, b] = P, pad = 6, H = st.h || 'right', T = st.v || 'top';
  if (d.type === 'text' || d.type === 'note' || d.type === 'tag') { const q = textBox(d, c); return { x: q.x, y: q.y, align: 'left', base: 'middle', ang: 0 }; }
  if (SHAPE.has(d.type)) {
    let xs = P.map(p => p[0]), ys = P.map(p => p[1]); if (d.type === 'rect') xs = rectX(d, c, a, b);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    // Keep the words on screen while the box runs off the edge.
    const l = Math.min(Math.max(x0, 0), x1), r = Math.max(Math.min(x1, c.W), x0), inside = d.type === 'rect' || T === 'middle';
    return { x: H === 'left' ? l + pad : H === 'right' ? r - pad : (l + r) / 2, y: T === 'middle' ? (y0 + y1) / 2 : T === 'top' ? (inside ? y0 + 4 : y0 - 4) : inside ? y1 - 4 : y1 + 4, align: H, base: T === 'middle' ? 'middle' : (T === 'top') === inside ? 'top' : 'bottom', ang: 0 };
  }
  if (d.type === 'vline') return { x: a[0] + 6, y: T === 'bottom' ? c.bottom - 10 : T === 'middle' ? (c.top + c.bottom) / 2 : c.top + 60, align: 'left', base: 'middle', ang: 0 };
  let p = a, q = b, ang = 0;
  if (d.type === 'hline' || d.type === 'cross') { p = [0, a[1]]; q = [c.W, a[1]]; } else if (d.type === 'hray') { p = [Math.max(0, a[0]), a[1]]; q = [c.W, a[1]]; } else if (d.type === 'path') { p = P[P.length - 2] || a; q = P[P.length - 1]; } else if (d.type === 'curve' && P[2]) { const k = curvePts(P); p = k[12]; q = k[16]; }
  if (d.type === 'path' || d.type === 'curve') return { x: d.type === 'path' ? q[0] + 8 : (p[0] + q[0]) / 2, y: d.type === 'path' ? q[1] : (p[1] + q[1]) / 2 - 6, align: d.type === 'path' ? 'left' : 'center', base: d.type === 'path' ? 'middle' : 'bottom', ang: 0 };
  if (p[0] > q[0]) [p, q] = [q, p]; ang = Math.atan2(q[1] - p[1], q[0] - p[0]); const edge = d.type === 'hline' || d.type === 'hray' || d.type === 'cross' ? pad : 0, k = H === 'left' ? 0 : H === 'right' ? 1 : 0.5, off = T === 'middle' ? 0 : T === 'top' ? -4 : 4;
  return { x: p[0] + (q[0] - p[0]) * k + (k === 1 ? -edge : k === 0 ? edge : 0) - Math.sin(ang) * off, y: p[1] + (q[1] - p[1]) * k + Math.cos(ang) * off, align: H, base: T === 'middle' ? 'middle' : T === 'top' ? 'bottom' : 'top', ang };
}

export function handles(d, c) {
  if (d.type === 'long' || d.type === 'short') { const b = posBox(d, c); return [[b.x0, b.y], [b.x1, b.y], [b.x0, b.yt], [b.x0, b.ys]]; }
  if (FREE.has(d.type) || d.type === 'text') return [];
  const P = xy(d, c);
  if (d.type === 'hline') return [[c.W / 2, P[0][1]]];
  if (d.type === 'vline') return [[P[0][0], (c.top + c.bottom) / 2]];
  if (d.type === 'rect' || d.type === 'ellipse' || d.type === 'prange') return [...P, [P[1][0], P[0][1]], [P[0][0], P[1][1]]];
  return P;
}
const distSeg = (x, y, [a, b]) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / l)) : 0; return Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy); };
export function hitHandle(d, x, y, c) { const H = handles(d, c); for (let i = 0; i < H.length; i++) if (Math.hypot(H[i][0] - x, H[i][1] - y) < (c.touch ? 18 : 8)) return i; return -1; }
// 0: miss, 1: inside a filled area, 2: on the drawing itself.
export function hit(d, x, y, c) {
  const near = c.touch ? 14 : 6;
  if (d.type === 'long' || d.type === 'short') { const b = posBox(d, c); return x >= b.x0 - 3 && x <= b.x1 + 3 && y >= Math.min(b.yt, b.ys) - 3 && y <= Math.max(b.yt, b.ys) + 3 ? 2 : 0; }
  if (d.type === 'text' || d.type === 'note' || d.type === 'tag') { const b = textBox(d, c); if (x >= b.x && x <= b.x + b.w && y >= b.y - b.h / 2 && y <= b.y + b.h / 2) return 2; if (d.type !== 'note') return 0; }
  if (d.type === 'ellipse') { const [a, b] = xy(d, c), rx = Math.abs(a[0] - b[0]) / 2 + 3, ry = Math.abs(a[1] - b[1]) / 2 + 3, q = Math.hypot((x - (a[0] + b[0]) / 2) / rx, (y - (a[1] + b[1]) / 2) / ry); return q > 1.08 ? 0 : q > 0.85 ? 2 : 1; }
  if (segs(d, c).some(s => distSeg(x, y, s) < near + (d.type === 'marker' ? 5 : 0))) return 2;
  if (d.type === 'rect' || d.type === 'prange') { const [a, b] = xy(d, c), [x0, x1] = rectX(d, c, a, b); return x > x0 && x < x1 && y > Math.min(a[1], b[1]) && y < Math.max(a[1], b[1]) ? 1 : 0; }
  if (d.type === 'triangle' && d.pts.length > 2) { const P = xy(d, c), s = (p, q) => (x - q[0]) * (p[1] - q[1]) - (p[0] - q[0]) * (y - q[1]), k = [s(P[0], P[1]), s(P[1], P[2]), s(P[2], P[0])]; return k.every(v => v > 0) || k.every(v => v < 0) ? 1 : 0; }
  return 0;
}
export function moveHandle(d, i, q) {
  if (d.type === 'long' || d.type === 'short') {
    const s = d.type === 'long' ? 1 : -1, eps = 0.00002;
    if (i === 0) { if (q.t < d.pts[1].t) d.pts[0].t = q.t; if ((d.tp - q.p) * s > eps && (q.p - d.sl) * s > eps) d.pts[0].p = d.pts[1].p = q.p; }
    else if (i === 1) { if (q.t > d.pts[0].t) d.pts[1].t = q.t; }
    else if (i === 2) d.tp = s > 0 ? Math.max(q.p, d.pts[0].p + eps) : Math.min(q.p, d.pts[0].p - eps);
    else d.sl = s > 0 ? Math.min(q.p, d.pts[0].p - eps) : Math.max(q.p, d.pts[0].p + eps);
    return;
  }
  if ((d.type === 'rect' || d.type === 'ellipse' || d.type === 'prange') && i > 1) { if (i === 2) { d.pts[1].t = q.t; d.pts[0].p = q.p; } else { d.pts[0].t = q.t; d.pts[1].p = q.p; } return; }
  if (d.type === 'hline') { d.pts[0].p = q.p; return; }
  if (d.type === 'vline') { d.pts[0].t = q.t; return; }
  d.pts[i] = q;
}
export function pill(ctx, x, y, text, bg, fg = '#fff', align = 'left', f = `11px ${FONT}`) {
  ctx.font = f; const w = ctx.measureText(text).width + 12, h = 19, x0 = align === 'left' ? x : align === 'right' ? x - w : x - w / 2;
  ctx.fillStyle = bg; ctx.beginPath(); ctx.roundRect(x0, y - h / 2, w, h, 3); ctx.fill();
  ctx.fillStyle = fg; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText(text, x0 + 6, y + 0.5); return w;
}
function words(ctx, d, c, ink) {
  const s = d.style, L = d.text.split('\n'), q = labelAt(d, c), lh = s.size * 1.3; if (q.x < -400 || q.x > c.W + 400) return;
  ctx.save(); ctx.translate(q.x, q.y); if (q.ang) ctx.rotate(q.ang); ctx.font = font(s); ctx.fillStyle = s.text === 'auto' || !s.text ? ink : s.text; ctx.textAlign = q.align; ctx.textBaseline = q.base;
  L.forEach((l, i) => ctx.fillText(l, 0, q.base === 'middle' ? (i - (L.length - 1) / 2) * lh : q.base === 'top' ? i * lh : (i - L.length + 1) * lh)); ctx.restore();
}

export function paint(ctx, d, c, { selected, hover, editing } = {}) {
  const st = d.style, col = k => k === 'auto' || !k ? c.ink : k, main = col(st.color), P = xy(d, c), [a, b] = P;
  // Skip anything completely off screen.
  if (!st.extL && !st.extR && !['hline', 'cross', 'ray', 'extended', 'fib', 'text', 'note', 'tag'].includes(d.type) && !st.ext && (Math.min(...P.map(p => p[0])) > c.W + 60 || (d.type !== 'hray' && Math.max(...P.map(p => p[0])) < -300))) return;
  ctx.save(); ctx.lineWidth = st.width || 1; ctx.strokeStyle = main; ctx.setLineDash(DASH[st.dash || 0]); ctx.lineJoin = ctx.lineCap = st.dash ? 'butt' : 'round';
  const go = s => { ctx.beginPath(); ctx.moveTo(s[0][0], s[0][1]); ctx.lineTo(s[1][0], s[1][1]); ctx.stroke(); }, poly = Q => { ctx.beginPath(); Q.forEach((q, i) => i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])); };
  const fill = k => { if (st.fill) { ctx.fillStyle = rgba(col(st.fill), st.alpha * (k || 1)); ctx.fill(); } };
  const head = (p, q) => { const an = Math.atan2(q[1] - p[1], q[0] - p[0]), r = 8 + (st.width || 1) * 2; ctx.setLineDash([]); ctx.beginPath(); for (const w of [-0.45, 0.45]) { ctx.moveTo(q[0], q[1]); ctx.lineTo(q[0] - r * Math.cos(an + w), q[1] - r * Math.sin(an + w)); } ctx.stroke(); };
  switch (d.type) {
    case 'long': case 'short': paintPosition(ctx, d, c, selected || hover); break;
    case 'text': case 'note': case 'tag': {
      const t = textBox(d, c), y0 = t.y - t.h / 2;
      if (d.type === 'note') { ctx.strokeStyle = main === c.ink ? col(st.fill) : main; go([a, [t.x + t.w / 2, t.y]]); ctx.beginPath(); ctx.arc(a[0], a[1], 3, 0, 7); ctx.fillStyle = ctx.strokeStyle; ctx.fill(); }
      if (d.type !== 'text') { ctx.beginPath(); ctx.roundRect(t.x, y0, t.w, t.h, 5); fill(); if (d.type === 'tag') { ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(t.x + 1, a[1] - 6); ctx.lineTo(t.x + 1, a[1] + 6); fill(); } }
      if (!editing) { ctx.font = font(st); ctx.fillStyle = col(st.text || st.color); ctx.textBaseline = 'middle'; ctx.textAlign = 'left'; t.L.forEach((l, i) => ctx.fillText(l, t.x + (d.type === 'text' ? 4 : 9), t.y + (i - (t.L.length - 1) / 2) * st.size * 1.35)); }
      if ((selected || hover) && !editing) { ctx.setLineDash([]); ctx.lineWidth = 1; ctx.strokeStyle = '#1f5eff'; ctx.globalAlpha = selected ? 1 : 0.5; ctx.strokeRect(t.x - 2, y0 - 2, t.w + 4, t.h + 4); ctx.globalAlpha = 1; } break;
    }
    case 'ellipse': ctx.beginPath(); ctx.ellipse((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.abs(a[0] - b[0]) / 2, Math.abs(a[1] - b[1]) / 2, 0, 0, 7); fill(); if (st.border !== false) ctx.stroke(); break;
    case 'measure': case 'prange': paintMeasure(ctx, d, c, a, b); break;
    case 'zoom': ctx.fillStyle = 'rgba(31,94,255,.15)'; ctx.strokeStyle = '#1f5eff'; ctx.fillRect(a[0], a[1], b[0] - a[0], b[1] - a[1]); ctx.strokeRect(a[0], a[1], b[0] - a[0], b[1] - a[1]); break;
    case 'rect': { const [x0, x1] = rectX(d, c, a, b), y0 = Math.min(a[1], b[1]), h = Math.abs(a[1] - b[1]); ctx.beginPath(); ctx.rect(Math.round(x0) + 0.5, Math.round(y0) + 0.5, Math.round(x1 - x0), Math.round(h)); fill(); if (st.border !== false) { ctx.lineJoin = 'miter'; ctx.stroke(); } if (st.mid) {
        ctx.lineWidth = 1; ctx.setLineDash([4, 4]); const y = Math.round(y0 + h / 2) + 0.5, seg = (p, q) => q - p > 9 && go([[p, y], [q, y]]);
        // Leave a gap for words that sit on the line.
        if (d.text && st.v === 'middle' && !editing) { const q = labelAt(d, c), w = Math.max(...d.text.split('\n').map(l => textW(ctx, st, l))), l = q.align === 'right' ? q.x - w : q.align === 'center' ? q.x - w / 2 : q.x; seg(x0, l - 5); seg(l + w + 5, x1); } else seg(x0, x1);
      } break; }
    case 'triangle': poly(P); if (P.length > 2) { ctx.closePath(); fill(); } if (st.border !== false || P.length < 3) ctx.stroke(); break;
    case 'channel': { const S = segs(d, c); if (S.length > 1) { poly([S[0][0], S[0][1], S[1][1], S[1][0]]); fill(0.6); } S.forEach(go); break; }
    case 'fib': {
      const S = segs(d, c), on = st.levels.filter(l => l.on), diag = S.pop();
      if (st.zone) { const y = v => c.Y(fibPrice(d, v)); ctx.fillStyle = 'rgba(31,94,255,.12)'; ctx.fillRect(S[0]?.[0][0] ?? 0, Math.min(y(0.62), y(0.79)), (S[0]?.[1][0] ?? 0) - (S[0]?.[0][0] ?? 0), Math.abs(y(0.62) - y(0.79))); }
      ctx.font = `12px ${FONT}`; ctx.textBaseline = 'middle';
      S.forEach((s, i) => { const k = col(on[i].color === 'auto' ? st.color : on[i].color), y = Math.round(s[0][1]) + 0.5; ctx.strokeStyle = ctx.fillStyle = k; go([[s[0][0], y], [s[1][0], y]]); const tx = on[i].v + (st.prices ? ` (${c.fmt(fibPrice(d, on[i].v))})` : ''); ctx.textAlign = st.extend ? 'right' : 'left'; ctx.fillText(tx, st.extend ? s[0][0] - 5 : s[1][0] + 5, y); });
      if (selected || hover) { ctx.globalAlpha = 0.4; ctx.setLineDash([4, 4]); ctx.strokeStyle = main; go(diag); ctx.globalAlpha = 1; } break;
    }
    case 'marker': ctx.globalAlpha = 0.4; ctx.lineCap = 'round'; ctx.setLineDash([]); poly(P); ctx.stroke(); ctx.globalAlpha = 1; break;
    case 'brush': { ctx.beginPath(); ctx.moveTo(a[0], a[1]); for (let i = 1; i < P.length - 1; i++) ctx.quadraticCurveTo(P[i][0], P[i][1], (P[i][0] + P[i + 1][0]) / 2, (P[i][1] + P[i + 1][1]) / 2); const z = P[P.length - 1]; ctx.lineTo(z[0], z[1]); ctx.stroke(); break; }
    case 'path': poly(P); ctx.stroke(); if (st.arrow && P.length > 1) { let k = P.length - 2; while (k > 0 && Math.hypot(P[k][0] - P[P.length - 1][0], P[k][1] - P[P.length - 1][1]) < 2) k--; head(P[k], P[P.length - 1]); } break;
    case 'curve': { const Q = curvePts(P); poly(Q); ctx.stroke(); if (st.arrow) head(Q[Math.max(0, Q.length - 4)], Q[Q.length - 1]); break; }
    case 'ghost': paintGhost(ctx, d, c, P); break;
    default: segs(d, c).forEach(go); if (st.arrow && b && !st.extR) head(a, b); if (st.arrowL && b && !st.extL) head(b, a); if (st.stats && b) lineStats(ctx, d, c, a, b);
  }
  ctx.setLineDash([]);
  if (d.text && !editing && HAS_TEXT.has(d.type) && !['text', 'note', 'tag'].includes(d.type)) words(ctx, d, c, main);
  if (hover && !selected) { ctx.globalAlpha = 0.6; }
  if ((selected || hover) && !d.locked) for (const [x, y] of handles(d, c)) { ctx.beginPath(); ctx.arc(x, y, selected ? 5 : 4, 0, 7); ctx.fillStyle = '#fff'; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = '#1f5eff'; ctx.stroke(); }
  ctx.restore();
}
// Projected candles between the clicked points. The wiggle is made up but fixed per drawing, so it never flickers.
function paintGhost(ctx, d, c, P) {
  const st = c.app.settings.chart, I = d.pts.map(q => c.series.idx(q.t)), w = Math.max(1, Math.round(c.barW * 0.72)), seed = d.pts[0].t % 997, rnd = k => { const x = Math.sin(k * 12.9898 + seed) * 43758.5453; return x - Math.floor(x); };
  if (d.pts.length < 2) return; ctx.globalAlpha = 0.55; let o = d.pts[0].p, k = 0;
  for (let s = 1; s < I.length; s++) {
    const n = Math.abs(I[s] - I[s - 1]), dir = Math.sign(I[s] - I[s - 1]), A = d.pts[s - 1].p, B2 = d.pts[s].p, amp = Math.abs(B2 - A) / Math.max(1, n);
    for (let j = 1; j <= n; j++) { k++; const e = A + (B2 - A) * j / n, cl = j === n ? e : e + (rnd(k) - 0.5) * amp * 2.4, hi = Math.max(o, cl) + rnd(k + 500) * amp * 0.8, lo = Math.min(o, cl) - rnd(k + 900) * amp * 0.8, x = Math.round(c.xi(I[s - 1] + dir * j)), up = cl >= o; if (x > -20 && x < c.W + 20) { ctx.fillStyle = up ? st.upWick : st.downWick; ctx.fillRect(x, c.Y(hi), 1, Math.max(1, c.Y(lo) - c.Y(hi))); const y0 = c.Y(Math.max(o, cl)), h = Math.max(1, Math.abs(c.Y(o) - c.Y(cl))); ctx.fillStyle = up ? st.up : st.down; ctx.fillRect(x - Math.floor(w / 2), y0, w, h); if (w > 3) { ctx.strokeStyle = up ? st.upBorder : st.downBorder; ctx.lineWidth = 1; ctx.strokeRect(x - Math.floor(w / 2) + 0.5, y0 + 0.5, w - 1, Math.max(0, h - 1)); } } o = cl; }
  }
  ctx.globalAlpha = 0.35; ctx.setLineDash([3, 4]); ctx.lineWidth = 1; ctx.strokeStyle = c.ink; ctx.beginPath(); P.forEach((q, i) => i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])); ctx.stroke(); ctx.globalAlpha = 1;
}
function lineStats(ctx, d, c, a, b) {
  const [p, q] = d.pts, df = q.p - p.p, bars = c.series.idx(q.t) - c.series.idx(p.t), an = Math.atan2(a[1] - b[1], b[0] - a[0]) * 180 / Math.PI;
  pill(ctx, b[0] + 10, b[1] + (b[1] < a[1] ? 14 : -14), `${df >= 0 ? '+' : ''}${(df / c.pip).toFixed(1)} ${c.word} (${(df / p.p * 100).toFixed(2)}%)   ${bars} bars, ${fmtDur(Math.abs(q.t - p.t))}   ${an.toFixed(1)}°`, '#2a2e39');
}
function paintMeasure(ctx, d, c, a, b) {
  const [p, q] = d.pts, up = q.p >= p.p, k = up ? '#1f5eff' : '#e5484d', x = Math.min(a[0], b[0]), y = Math.min(a[1], b[1]), w = Math.abs(b[0] - a[0]), h = Math.abs(b[1] - a[1]);
  ctx.fillStyle = rgba(k, 0.18); ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = k; ctx.lineWidth = 1; ctx.setLineDash([]); ctx.beginPath(); const mx = x + w / 2, my = y + h / 2, s = up ? 1 : -1, r = b[0] >= a[0] ? 1 : -1;
  ctx.moveTo(mx, a[1]); ctx.lineTo(mx, b[1]); ctx.moveTo(mx - 4, b[1] + 6 * s); ctx.lineTo(mx, b[1]); ctx.lineTo(mx + 4, b[1] + 6 * s); ctx.moveTo(a[0], my); ctx.lineTo(b[0], my); ctx.moveTo(b[0] - 6 * r, my - 4); ctx.lineTo(b[0], my); ctx.lineTo(b[0] - 6 * r, my + 4); ctx.stroke();
  const df = q.p - p.p, bars = c.series.idx(q.t) - c.series.idx(p.t);
  pill(ctx, mx, up ? y - 16 : y + h + 16, `${(df / c.pip).toFixed(1)} ${c.word} (${(df / p.p * 100).toFixed(2)}%)   ${bars} bars, ${fmtDur(Math.abs(q.t - p.t))}`, k, '#fff', 'center');
}
function paintPosition(ctx, d, c, active) {
  const b = posBox(d, c), w = b.x1 - b.x0, e = d.pts[0].p, info = c.app.positionInfo(d, c);
  ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(8,153,129,.22)'; ctx.fillRect(b.x0, Math.min(b.y, b.yt), w, Math.abs(b.yt - b.y));
  ctx.fillStyle = 'rgba(229,72,77,.22)'; ctx.fillRect(b.x0, Math.min(b.y, b.ys), w, Math.abs(b.ys - b.y));
  ctx.strokeStyle = c.ink; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(b.x0, Math.round(b.y) + 0.5); ctx.lineTo(b.x1, Math.round(b.y) + 0.5); ctx.stroke();
  const mx = (b.x0 + b.x1) / 2, up = d.type === 'long' ? -1 : 1;
  if (active || w > 90) {
    const tp = Math.abs(d.tp - e), sl = Math.abs(d.sl - e);
    pill(ctx, mx, b.yt + 13 * up, `Target ${c.fmt(d.tp)}  ${(tp / c.pip).toFixed(1)} ${c.word}  $${info.reward}`, '#067a67', '#fff', 'center');
    pill(ctx, mx, b.ys - 13 * up, `Stop ${c.fmt(d.sl)}  ${(sl / c.pip).toFixed(1)} ${c.word}  $${info.risk}`, '#d93c42', '#fff', 'center');
    pill(ctx, mx, b.y, `${info.lots} lots   RR ${(tp / sl).toFixed(2)}`, '#2a2e39', '#fff', 'center');
  }
}

// List of drawings with undo/redo.
export class DrawingStore {
  constructor(list, onChange) { this.list = (list || []).map(upgrade); this.undoS = []; this.redoS = []; this.onChange = onChange; this.sel = null; this.hidden = false; this.locked = false; this.held = null; this.id = this.list.reduce((m, d) => Math.max(m, d.id), 0) + 1; }
  hold() { this.held = JSON.stringify(this.list); }
  commit() { const now = JSON.stringify(this.list); if (this.held !== null && this.held !== now) { this.undoS.push(this.held); if (this.undoS.length > 100) this.undoS.shift(); this.redoS = []; } this.held = null; this.onChange(); }
  // Drop changes made since hold().
  revert() { if (this.held !== null) { const id = this.sel?.id; this.list = JSON.parse(this.held); this.sel = this.list.find(d => d.id === id) || null; this.held = null; this.onChange(); } }
  change(fn) { this.hold(); fn(); this.commit(); }
  add(d) { this.change(() => { d.id = this.id++; this.list.push(d); }); this.sel = d; return d; }
  remove(d) { if (d && !d.locked) { this.change(() => { this.list = this.list.filter(x => x !== d); }); if (this.sel === d) this.sel = null; } }
  order(d, front) { this.change(() => { this.list = this.list.filter(x => x !== d); front ? this.list.push(d) : this.list.unshift(d); }); }
  swap(from, to) { if (!from.length) return; to.push(JSON.stringify(this.list)); const id = this.sel?.id; this.list = JSON.parse(from.pop()); this.sel = this.list.find(d => d.id === id) || null; this.onChange(); }
  undo() { this.swap(this.undoS, this.redoS); }
  redo() { this.swap(this.redoS, this.undoS); }
}
// Drawings saved by the first version have no text settings yet.
const upgrade = d => { const def = defaults(d.type), s = d.style || {}; if (d.type === 'text' && !s.text) s.text = s.color; d.style = { ...def, ...s }; if (s.fill === null) delete d.style.fill; return d; };
