// Indicators are calculated only for the visible window plus a warm-up, and only ever from bars at or before the replay time.
import { bucket, dayStart, tradingDay, hm, isDaily, parseTf, mod } from './time.js';
import { upper } from './data.js';
import { rgba, DASH } from './drawings.js';
import { HTF_PARAMS, drawHtf } from './htf.js';

const num = (k, label, def, min = 1, max = 500, step = 1) => ({ k, label, type: 'number', def, min, max, step });
const color = (k, label, def) => ({ k, label, type: 'color', def });
const check = (k, label, def) => ({ k, label, type: 'check', def });
const src = { k: 'src', label: 'Source', type: 'select', def: 'close', opts: ['close', 'open', 'high', 'low', 'hl2', 'hlc3'] };

export const DEFS = {
  killzones: { name: 'Sessions / Killzones', group: 'ICT and price levels', pane: 'main', note: 'Session times are edited in Settings', params: [check('box', 'Session boxes', true), check('lines', 'High and low lines', true), check('labels', 'Labels', true)] },
  opens: { name: 'Key opens', group: 'ICT and price levels', pane: 'main', note: 'Which opens are shown, their names and times are edited in Settings', params: [num('days', 'Days shown', 1, 1, 20), check('axis', 'Price on the axis', true), check('mark', 'Vertical line at the open', false)] },
  liquidity: { name: 'Buy-side / sell-side liquidity', group: 'ICT and price levels', pane: 'main', params: [num('len', 'Swing strength (candles)', 5, 2, 50), num('max', 'Levels per side', 3, 1, 20), num('eq', 'Equal highs/lows within (pips)', 0.5, 0, 20, 0.1), check('swept', 'Show swept levels', false), color('up', 'Buy-side', '#1f5eff'), color('down', 'Sell-side', '#e5484d')] },
  structure: { name: 'Market structure (BOS / MSS)', group: 'ICT and price levels', pane: 'main', params: [num('len', 'Swing strength (candles)', 5, 2, 50), check('bos', 'Breaks of structure', true), check('mss', 'Market structure shifts', true), color('up', 'Bullish', '#089981'), color('down', 'Bearish', '#e5484d')] },
  blocks: { name: 'Order blocks', group: 'ICT and price levels', pane: 'main', params: [num('len', 'Swing strength (candles)', 5, 2, 50), num('max', 'Blocks per side', 2, 1, 20), check('brk', 'Show breakers', false), check('mid', 'Midpoint line', true), color('up', 'Bullish', '#089981'), color('down', 'Bearish', '#e5484d')] },
  range: { name: 'Premium / discount', group: 'ICT and price levels', pane: 'main', params: [{ k: 'src2', label: 'Range', type: 'select', def: 'Today', opts: ['Today', 'Previous day', 'This week'] }, color('up', 'Discount', '#089981'), color('down', 'Premium', '#e5484d')] },
  htf: { name: 'Higher timeframe candles', group: 'ICT and price levels', pane: 'main', params: HTF_PARAMS },
  windows: { name: 'Silver bullet / macro times', group: 'ICT and price levels', pane: 'main', params: [{ k: 'times', label: 'New York times', type: 'text', def: '03:00-04:00, 10:00-11:00, 14:00-15:00' }, color('color', 'Color', '#d9730d'), check('labels', 'Labels', true)] },
  daysep: { name: 'Day separators', group: 'ICT and price levels', pane: 'main', params: [{ k: 'at', label: 'New day starts at', type: 'select', def: '00:00', opts: ['00:00', '17:00', '18:00'] }, check('labels', 'Weekday names', true)] },
  levels: { name: 'Previous day / week high and low', group: 'ICT and price levels', pane: 'main', params: [check('day', 'Previous day', true), check('week', 'Previous week', true), color('color', 'Day', '#1f5eff'), color('color2', 'Week', '#b45309')] },
  fvg: { name: 'Fair value gaps + IFVG', group: 'ICT and price levels', pane: 'main', params: [num('min', 'Minimum size (pips)', 1, 0, 100, 0.1), num('max', 'Gaps shown (nearest to price)', 6, 1, 100), check('inv', 'Show inverted (IFVG)', true), check('filled', 'Keep filled gaps', false), check('mid', 'Midpoint line', true), color('up', 'Bullish', '#089981'), color('down', 'Bearish', '#e5484d'), color('ic', 'Inverted', '#8b5cf6')] },
  ema: { name: 'EMA', group: 'Averages', pane: 'main', params: [num('len', 'Length', 20), src, color('color', 'Color', '#1f5eff'), num('w', 'Width', 1, 1, 4)] },
  sma: { name: 'SMA', group: 'Averages', pane: 'main', params: [num('len', 'Length', 50), src, color('color', 'Color', '#e8590c'), num('w', 'Width', 1, 1, 4)] },
  vwap: { name: 'VWAP (daily)', group: 'Averages', pane: 'main', params: [color('color', 'Color', '#7c3aed'), num('w', 'Width', 1, 1, 4)] },
  bb: { name: 'Bollinger Bands', group: 'Averages', pane: 'main', params: [num('len', 'Length', 20), num('mult', 'Deviations', 2, 0.1, 10, 0.1), src, color('color', 'Color', '#2563eb')] },
  volume: { name: 'Volume', group: 'Oscillators and volume', pane: 'main', params: [color('up', 'Up', '#089981'), color('down', 'Down', '#e5484d')] },
  rsi: { name: 'RSI', group: 'Oscillators and volume', pane: 'sub', params: [num('len', 'Length', 14), num('hi', 'Upper level', 70, 50, 100), num('lo', 'Lower level', 30, 0, 50), color('color', 'Color', '#7c3aed')] },
  macd: { name: 'MACD', group: 'Oscillators and volume', pane: 'sub', params: [num('fast', 'Fast', 12), num('slow', 'Slow', 26), num('sig', 'Signal', 9), color('color', 'MACD', '#1f5eff'), color('color2', 'Signal line', '#e8590c')] },
  atr: { name: 'ATR', group: 'Oscillators and volume', pane: 'sub', params: [num('len', 'Length', 14), color('color', 'Color', '#b91c1c')] },
};
export const makeIndicator = type => ({ id: Math.random().toString(36).slice(2, 9), type, hidden: false, p: Object.fromEntries(DEFS[type].params.map(x => [x.k, structuredClone(x.def)])) });
export const indLabel = ind => { const p = ind.p; const x = { ema: p.len, sma: p.len, bb: `${p.len} ${p.mult}`, rsi: p.len, atr: p.len, macd: `${p.fast} ${p.slow} ${p.sig}` }[ind.type]; return DEFS[ind.type].name + (x ? ' ' + x : ''); };

const val = (S, s, tk) => ({ close: i => S.c[i] * tk, open: i => S.o[i] * tk, high: i => S.h[i] * tk, low: i => S.l[i] * tk, hl2: i => (S.h[i] + S.l[i]) / 2 * tk, hlc3: i => (S.h[i] + S.l[i] + S.c[i]) / 3 * tk })[s || 'close'];
export function ema(f, len, a, b) { const out = new Float64Array(b - a + 1).fill(NaN), s = Math.max(0, a - len * 10), k = 2 / (len + 1); let e = NaN; for (let i = s; i <= b; i++) { e = i === s ? f(i) : e + k * (f(i) - e); if (i >= a && i >= len - 1) out[i - a] = e; } return out; }
export function sma(f, len, a, b, sd) { const out = new Float64Array(b - a + 1).fill(NaN), dev = sd && new Float64Array(b - a + 1).fill(NaN); let s = 0, q = 0, base = f(Math.max(0, a - len + 1)); for (let i = Math.max(0, a - len + 1), st = i; i <= b; i++) { const x = f(i) - base; s += x; q += x * x; if (i - st >= len) { const y = f(i - len) - base; s -= y; q -= y * y; } if (i >= a && i - st >= len - 1) { out[i - a] = s / len + base; if (dev) dev[i - a] = Math.sqrt(Math.max(0, q / len - (s / len) ** 2)); } } return sd ? [out, dev] : out; }
export function rsi(f, len, a, b) { const out = new Float64Array(b - a + 1).fill(NaN), s = Math.max(1, a - len * 20); let g = 0, l = 0; for (let i = s; i <= b; i++) { const d = f(i) - f(i - 1), k = i - s + 1; if (k <= len) { g += Math.max(d, 0) / len; l += Math.max(-d, 0) / len; } else { g = (g * (len - 1) + Math.max(d, 0)) / len; l = (l * (len - 1) + Math.max(-d, 0)) / len; } if (i >= a && k >= len) out[i - a] = l === 0 ? (g === 0 ? 50 : 100) : 100 - 100 / (1 + g / l); } return out; }
export function atr(S, tk, len, a, b) { const out = new Float64Array(b - a + 1).fill(NaN), s = Math.max(1, a - len * 20); let v = 0; for (let i = s; i <= b; i++) { const tr = Math.max(S.h[i] - S.l[i], Math.abs(S.h[i] - S.c[i - 1]), Math.abs(S.l[i] - S.c[i - 1])) * tk, k = i - s + 1; v = k <= len ? v + tr / len : (v * (len - 1) + tr) / len; if (i >= a && k >= len) out[i - a] = v; } return out; }

// Values for a sub-pane, with the range they need.
export function subData(ind, S, tk, a, b) {
  const p = ind.p, f = val(S, 'close', tk);
  if (ind.type === 'rsi') return { lines: [[rsi(f, p.len, a, b), p.color]], min: 0, max: 100, refs: [p.hi, p.lo], fmt: x => x.toFixed(1) };
  if (ind.type === 'atr') return { lines: [[atr(S, tk, p.len, a, b), p.color]], fmt: x => x.toFixed(5) };
  const s0 = Math.max(0, a - p.sig * 10), A = ema(f, p.fast, s0, b), B = ema(f, p.slow, s0, b), M = A.map((x, i) => x - B[i]);
  const st = Math.max(0, p.slow - 1 - s0), sg = ema(i => M[i], p.sig, 0, M.length - 1); // seed after both averages exist
  if (st > 0) { let e = NaN; const k = 2 / (p.sig + 1); for (let i = 0; i < M.length; i++) { if (i < st) sg[i] = NaN; else { e = i === st ? M[i] : e + k * (M[i] - e); sg[i] = i >= st + p.sig - 1 ? e : NaN; } } }
  const o = a - s0, m = M.subarray(o), g = sg.subarray(o);
  return { hist: m.map((x, i) => x - g[i]), lines: [[m, p.color], [g, p.color2]], zero: true, fmt: x => x.toFixed(5) };
}

function poly(ctx, c, arr, a, col, w = 1, dash = 0) {
  ctx.strokeStyle = col; ctx.lineWidth = w; ctx.setLineDash(DASH[dash]); ctx.lineJoin = 'round'; ctx.beginPath(); let on = false;
  for (let i = 0; i < arr.length; i++) { if (Number.isNaN(arr[i])) { on = false; continue; } const x = c.xi(a + i), y = c.Y(arr[i]); on ? ctx.lineTo(x, y) : ctx.moveTo(x, y); on = true; }
  ctx.stroke(); ctx.setLineDash([]);
}
const FONT = '12px -apple-system,"Segoe UI",Roboto,sans-serif';
export function level(ctx, c, x0, x1, price, text, col, dash = 2, w = 1, below = false) {
  const y = Math.round(c.Y(price)) + 0.5;
  if (x1 < 0 || x0 > c.W || y < c.top || y > c.bottom) return;
  ctx.strokeStyle = col; ctx.lineWidth = w; ctx.setLineDash(DASH[dash]); ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke(); ctx.setLineDash([]);
  if (text) c.labels.push({ text, col, x: Math.min(x1, c.W) - 6, y: below ? y + 9 : y - 9, a: ctx.globalAlpha });
}
// ---- ICT detection. Everything here works on closed candles only, and a swing counts only once enough candles have closed after it.
const WINDOW = 5000;
export const closedCount = (S, now) => S.n && bucket(S.t[S.n - 1], S.tf)[1] <= now ? S.n : S.n - 1;
export function swings(S, len, n, lo = Math.max(0, n - WINDOW)) {
  const out = [];
  for (let i = lo + len; i < n - len; i++) {
    let H = true, L = true;
    for (let k = 1; k <= len && (H || L); k++) { if (S.h[i - k] >= S.h[i] || S.h[i + k] > S.h[i]) H = false; if (S.l[i - k] <= S.l[i] || S.l[i + k] < S.l[i]) L = false; }
    if (H) out.push({ i, hi: true, v: S.h[i] }); if (L) out.push({ i, hi: false, v: S.l[i] });
  }
  return out;
}
export function liquidity(S, len, tol, now) {
  const out = swings(S, len, closedCount(S, now));
  for (const q of out) { q.end = -1; for (let j = q.i + 1; j < S.n; j++) if (q.hi ? S.h[j] > q.v : S.l[j] < q.v) { q.end = j; break; } }
  if (tol >= 0) { const live = out.filter(q => q.end < 0); for (const q of live) q.eq = live.some(r => r !== q && r.hi === q.hi && Math.abs(r.v - q.v) <= tol); }
  return out;
}
export function structure(S, len, now) {
  const n = closedCount(S, now), sw = swings(S, len, n), out = []; let k = 0, H = null, L = null, dir = 0;
  for (let j = Math.max(0, n - WINDOW); j < n; j++) {
    while (k < sw.length && sw[k].i + len < j) { if (sw[k].hi) H = sw[k]; else L = sw[k]; k++; }
    if (H && S.c[j] > H.v) { out.push({ up: true, i: H.i, j, v: H.v, mss: dir < 0 }); dir = 1; H = null; }
    if (L && S.c[j] < L.v) { out.push({ up: false, i: L.i, j, v: L.v, mss: dir > 0 }); dir = -1; L = null; }
  }
  return out;
}
// The last opposite candle before the move that broke structure. It ends when a candle closes through it and is then a breaker.
export function orderBlocks(S, len, now) {
  const n = closedCount(S, now), out = [];
  for (const { up, i, j } of structure(S, len, now)) {
    let e = i; for (let k = i; k < j; k++) if (up ? S.l[k] <= S.l[e] : S.h[k] >= S.h[e]) e = k;
    let b = -1; for (let k = e; k >= Math.max(0, e - 12); k--) if (up ? S.c[k] < S.o[k] : S.c[k] > S.o[k]) { b = k; break; }
    if (b < 0 || out.some(q => q.i === b && q.up === up)) continue;
    const q = { up, i: b, from: j, top: S.h[b], bot: S.l[b], end: -1, dead: -1 };
    for (let k = j + 1; k < n; k++) { if (q.end < 0) { if (up ? S.c[k] < q.bot : S.c[k] > q.top) q.end = k; } else if (up ? S.c[k] > q.top : S.c[k] < q.bot) { q.dead = k; break; } }
    out.push(q);
  }
  return out;
}
const from = (S, t) => upper(S.t, t - 1, S.n);

export function gaps(S, tk, p, pip, lo) {
  const out = [], min = p.min * pip / tk, n = S.n;
  for (let i = Math.max(2, lo); i < n; i++) {
    const up = S.l[i] - S.h[i - 2], dn = S.l[i - 2] - S.h[i];
    if (up <= 0 && dn <= 0) continue;
    const bull = up > 0, bot = bull ? S.h[i - 2] : S.h[i], top = bull ? S.l[i] : S.l[i - 2];
    if (top - bot < min) continue;
    // The third candle must be closed, otherwise the gap could still disappear.
    if (i === n - 1 && !S.lastClosed) continue;
    let end = -1, inv = -1, invEnd = -1;
    for (let j = i + 1; j < n; j++) {
      if (inv < 0) {
        if (bull ? S.c[j] < bot : S.c[j] > top) { if (j === n - 1 && !S.lastClosed) break; if (end < 0) end = j; inv = j; }
        else if (end < 0 && (bull ? S.l[j] <= bot : S.h[j] >= top)) { end = j; }
      } else if (bull ? S.c[j] > top : S.c[j] < bot) { invEnd = j; break; }
    }
    out.push({ i: i - 1, bull, top: top * tk, bot: bot * tk, end, inv, invEnd });
  }
  return out;
}

export function drawMain(ctx, c, ind, a, b) {
  const S = c.series, tk = c.tick, p = ind.p, ink = k => k === '#0a0a0a' ? c.ink : k;
  if (b < a) return;
  switch (ind.type) {
    case 'ema': return poly(ctx, c, ema(val(S, p.src, tk), p.len, a, b), a, p.color, p.w);
    case 'sma': return poly(ctx, c, sma(val(S, p.src, tk), p.len, a, b), a, p.color, p.w);
    case 'bb': {
      const [m, d] = sma(val(S, p.src, tk), p.len, a, b, true), U = m.map((x, i) => x + d[i] * p.mult), L = m.map((x, i) => x - d[i] * p.mult);
      ctx.fillStyle = rgba(p.color, 0.06); ctx.beginPath(); let k = 0; while (k < m.length && Number.isNaN(m[k])) k++;
      for (let i = k; i < m.length; i++) ctx.lineTo(c.xi(a + i), c.Y(U[i])); for (let i = m.length - 1; i >= k; i--) ctx.lineTo(c.xi(a + i), c.Y(L[i])); ctx.fill();
      poly(ctx, c, U, a, p.color); poly(ctx, c, L, a, p.color); return poly(ctx, c, m, a, '#e8590c');
    }
    case 'vwap': {
      if (isDaily(S.tf)) return;
      const D = parseTf('D'), out = new Float64Array(b - a + 1).fill(NaN), q = [0, 0]; let end = 0, pv = 0, v = 0;
      for (let i = from(S, bucket(S.t[a], D)[0]); i <= b; i++) { if (S.t[i] >= end) { end = bucket(S.t[i], D, q)[1]; pv = v = 0; if (i > a) out[i - a - 1] = NaN; } const w = S.v[i] || 1e-6; pv += (S.h[i] + S.l[i] + S.c[i]) / 3 * tk * w; v += w; if (i >= a) out[i - a] = pv / v; }
      return poly(ctx, c, out, a, p.color, p.w);
    }
    case 'volume': {
      let m = 0; for (let i = a; i <= b; i++) m = Math.max(m, S.v[i]);
      const H = (c.bottom - c.top) * 0.18, w = Math.max(1, Math.round(c.barW * 0.7));
      for (let i = a; i <= b; i++) { ctx.fillStyle = rgba(S.c[i] >= S.o[i] ? p.up : p.down, 0.4); const h = m ? S.v[i] / m * H : 0; ctx.fillRect(Math.round(c.xi(i) - w / 2), c.bottom - h, w, h); }
      return;
    }
    case 'killzones': {
      if (S.tf.sec > 3600 || isDaily(S.tf) || c.W / c.barW * S.tf.sec > 45 * 86400) return;
      const d0 = tradingDay(S.t[a]) - 1, d1 = tradingDay(S.t[S.n - 1]);
      ctx.font = FONT;
      const recent = {};
      for (let d = d0; d <= d1; d++) { const wd = mod(d + 4, 7); if (wd === 0 || wd === 6) continue;
        for (const s of c.app.settings.sessions) { if (!s.on) continue;
          const f = hm(s.from), e = hm(s.to), base = dayStart(d), off = mod(f - 61200, 86400), t0 = base + off, t1 = t0 + mod(e - f, 86400);
          const i0 = from(S, t0), i1 = from(S, t1) - 1; if (i1 < i0) continue;
          let hi = i0, lo = i0; for (let i = i0; i <= i1; i++) { if (S.h[i] > S.h[hi]) hi = i; if (S.l[i] < S.l[lo]) lo = i; }
          recent[s.name] = { s, hi, lo, i1, done: c.app.market.now >= t1 };
          const x0 = c.xi(i0) - c.barW / 2, x1 = c.xi(i1) + c.barW / 2, y0 = c.Y(S.h[hi] * tk), y1 = c.Y(S.l[lo] * tk);
          if (p.box && x1 > 0 && x0 < c.W) { ctx.fillStyle = rgba(s.color, 0.1); ctx.fillRect(x0, y0, x1 - x0, y1 - y0); if (p.labels && x1 - x0 > 30) c.labels.push({ text: s.name, col: c.ink, x: x0 + 2, y: y0 - 9, a: 0.65, left: true }); }
        } }
      if (p.lines) for (const { s, hi, lo, i1, done } of Object.values(recent)) if (done) for (const [i, H] of [[hi, true], [lo, false]]) {
        const v = H ? S.h[i] : S.l[i]; let j = i1 + 1; while (j < S.n && (H ? S.h[j] <= v : S.l[j] >= v)) j++;
        level(ctx, c, c.xi(i), j < S.n ? c.xi(j) : c.W, v * tk, p.labels ? `${s.short}.${H ? 'H' : 'L'}` : '', c.ink, 0, 1, !H);
      }
      return;
    }
    case 'opens': {
      if (S.tf.sec > 3600 || isDaily(S.tf)) return;
      const m = c.app.market, M = m.m1, list = c.app.settings.opens.filter(x => x.on);
      let d = tradingDay(m.now - 60), n = 0;
      for (let g = 0; g < 40 && n < p.days; g++, d--) { const wd = mod(d + 4, 7); if (wd === 0 || wd === 6) continue; n++;
        for (const q of list) {
          const s0 = dayStart(d) + mod(hm(q.time) - 61200, 86400), i = upper(M.t, s0 - 1, m.cur); if (i >= m.cur || M.t[i] > s0 + 900) continue;
          const end = dayStart(d) + 86400, x0 = c.X(s0), pr = M.o[i] * tk, col = ink(q.color); level(ctx, c, x0, m.now >= end ? c.X(end) : c.W, pr, `${q.name} ${q.time}`, col);
          if (p.axis && n === 1) c.axisTags.push({ p: pr, color: col });
          if (p.mark && x0 > 0 && x0 < c.W) { ctx.strokeStyle = rgba(col, 0.4); ctx.lineWidth = 1; ctx.setLineDash([2, 4]); ctx.beginPath(); ctx.moveTo(Math.round(x0) + 0.5, c.top); ctx.lineTo(Math.round(x0) + 0.5, c.bottom); ctx.stroke(); ctx.setLineDash([]); }
        } }
      return;
    }
    case 'liquidity': {
      const L = c.memo('liq' + p.len + ',' + p.eq, () => liquidity(S, p.len, p.eq * c.pip / tk, c.app.market.now)), last = S.c[S.n - 1];
      for (const [hi, col, name] of [[true, p.up, 'BSL'], [false, p.down, 'SSL']]) {
        const live = L.filter(q => q.hi === hi && q.end < 0).sort((x, y) => Math.abs(x.v - last) - Math.abs(y.v - last)).slice(0, p.max);
        for (const q of live) level(ctx, c, c.xi(q.i), c.W, q.v * tk, q.eq ? (hi ? 'EQH' : 'EQL') : name, col, 0, q.eq ? 2 : 1, !hi);
        if (p.swept) for (const q of L) if (q.hi === hi && q.end >= 0 && q.end >= a && q.i <= b) { ctx.globalAlpha = 0.55; level(ctx, c, c.xi(q.i), c.xi(q.end), q.v * tk, c.xi(q.end) - c.xi(q.i) > 40 ? 'swept' : '', col, 2, 1, !hi); ctx.globalAlpha = 1; }
      }
      return;
    }
    case 'structure': {
      ctx.font = FONT;
      for (const q of c.memo('str' + p.len, () => structure(S, p.len, c.app.market.now))) { if (q.j < a || q.i > b || !(q.mss ? p.mss : p.bos)) continue; const y = Math.round(c.Y(q.v * tk)) + 0.5, x0 = c.xi(q.i), x1 = c.xi(q.j), col = q.up ? p.up : p.down; ctx.strokeStyle = ctx.fillStyle = col; ctx.lineWidth = 1; ctx.setLineDash(q.mss ? [] : [4, 3]); ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke(); ctx.setLineDash([]); if (x1 - x0 > 24) { ctx.textAlign = 'center'; ctx.textBaseline = q.up ? 'bottom' : 'top'; ctx.fillText(q.mss ? 'MSS' : 'BOS', (x0 + x1) / 2, q.up ? y - 2 : y + 3); } }
      return;
    }
    case 'blocks': {
      ctx.font = FONT; const all = c.memo('obs' + p.len, () => orderBlocks(S, p.len, c.app.market.now));
      for (const up of [true, false]) for (const [list, brk] of [[all.filter(q => q.up === up && q.end < 0).slice(-p.max), false], [p.brk ? all.filter(q => q.up === up && q.end >= 0 && q.dead < 0).slice(-p.max) : [], true]]) for (const q of list) {
        const x0 = c.xi(brk ? q.end : q.i) - c.barW / 2, x1 = c.W, y0 = c.Y(q.top * tk), y1 = c.Y(q.bot * tk), col = up !== brk ? p.up : p.down; if (x0 > c.W || y1 < c.top || y0 > c.bottom) continue;
        ctx.fillStyle = rgba(col, brk ? 0.1 : 0.17); ctx.fillRect(x0, y0, x1 - x0, y1 - y0); ctx.strokeStyle = rgba(col, 0.7); ctx.lineWidth = 1; if (brk) ctx.setLineDash([4, 3]); ctx.strokeRect(x0 + 0.5, y0 + 0.5, x1 - x0, y1 - y0); const t = (up !== brk ? '+' : '-') + (brk ? 'BRK' : 'OB'), tw = ctx.measureText(t).width, tx = c.place(c.W - 6, (y0 + y1) / 2, tw); ctx.fillStyle = col; ctx.textAlign = 'right'; ctx.textBaseline = 'middle'; ctx.fillText(t, tx, (y0 + y1) / 2);
        if (p.mid) { ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.moveTo(x0, (y0 + y1) / 2); ctx.lineTo(Math.max(x0, tx - tw - 5), (y0 + y1) / 2); ctx.stroke(); } ctx.setLineDash([]);
      }
      return;
    }
    case 'range': {
      if (isDaily(S.tf)) return; const q = c.app.market.series(p.src2 === 'This week' ? 'W' : 'D'), k = q.n - (p.src2 === 'Previous day' ? 2 : 1); if (k < 0) return;
      const hi = c.Y(q.h[k] * tk), lo = c.Y(q.l[k] * tk), m = (hi + lo) / 2, x = Math.max(0, c.X(q.t[k]));
      ctx.fillStyle = rgba(p.down, 0.07); ctx.fillRect(x, hi, c.W - x, m - hi); ctx.fillStyle = rgba(p.up, 0.07); ctx.fillRect(x, m, c.W - x, lo - m);
      level(ctx, c, x, c.W, (q.h[k] + q.l[k]) / 2 * tk, 'Equilibrium', c.ink, 1); ctx.font = FONT; ctx.textAlign = 'left'; ctx.fillStyle = p.down; ctx.textBaseline = 'top'; ctx.fillText('Premium', x + 6, hi + 4); ctx.fillStyle = p.up; ctx.textBaseline = 'bottom'; ctx.fillText('Discount', x + 6, lo - 4); return;
    }
    case 'htf': return drawHtf(ctx, c, ind);
    case 'windows': case 'daysep': {
      if (S.tf.sec > 3600 || isDaily(S.tf) || c.W / c.barW * S.tf.sec > 45 * 86400) return; ctx.font = FONT;
      const w = ind.type === 'windows' ? p.times.split(',').map(x => /^\s*(\d{1,2}:\d{2})\s*-\s*(\d{1,2}:\d{2})\s*$/.exec(x)).filter(Boolean).map(x => [hm(x[1]), hm(x[2]), x[1]]) : [[hm(p.at), hm(p.at)]];
      for (let d = tradingDay(S.t[a]) - 1, e = tradingDay(S.time(Math.min(b + 1, S.n + 400))) + 1; d <= e; d++) { const wd = mod(d + 4, 7); if (wd === 0 || wd === 6) continue;
        for (const [f, g, nm] of w) { const t0 = dayStart(d) + mod(f - 61200, 86400), x0 = c.X(t0) - (ind.type === 'daysep' ? c.barW / 2 : 0); if (x0 > c.W + 5) continue;
          if (ind.type === 'daysep') { if (x0 < 0) continue; ctx.strokeStyle = rgba(c.ink, 0.28); ctx.lineWidth = 1; ctx.setLineDash([2, 4]); ctx.beginPath(); ctx.moveTo(Math.round(x0) + 0.5, c.top); ctx.lineTo(Math.round(x0) + 0.5, c.bottom); ctx.stroke(); ctx.setLineDash([]); if (p.labels) { ctx.globalAlpha = 0.6; ctx.fillStyle = c.ink; ctx.textAlign = 'left'; ctx.textBaseline = 'bottom'; ctx.fillText(['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][wd], x0 + 6, c.bottom - 6); ctx.globalAlpha = 1; } }
          else { const x1 = c.X(t0 + mod(g - f, 86400)); if (x1 < 0) continue; ctx.fillStyle = rgba(p.color, 0.09); ctx.fillRect(x0, c.top, x1 - x0, c.bottom - c.top); if (p.labels && x1 - x0 > 34) { ctx.fillStyle = p.color; ctx.textAlign = 'left'; ctx.textBaseline = 'bottom'; ctx.fillText(nm, x0 + 4, c.bottom - 6); } } } }
      return;
    }
    case 'levels': {
      if (isDaily(S.tf)) return;
      for (const [on, id, col, k] of [[p.day, 'D', p.color, 'PD'], [p.week, 'W', p.color2, 'PW']]) { if (!on) continue; const q = c.app.market.series(id), i = q.n - 2; if (i < 0) continue; const x = Math.max(0, c.X(q.t[i + 1])); level(ctx, c, x, c.W, q.h[i] * tk, k + 'H', ink(col), 1); level(ctx, c, x, c.W, q.l[i] * tk, k + 'L', ink(col), 1, 1, true); }
      return;
    }
    case 'fvg': {
      S.lastClosed = bucket(S.t[S.n - 1], S.tf)[1] <= c.app.market.now;
      const key = [S.tf.id, S.n, c.app.market.cur, Math.floor(a / 200), p.min].join();
      if (c.fvgKey !== key) { c.fvgKey = key; c.fvgs = gaps(S, tk, p, c.pip, Math.max(0, Math.floor(a / 200) * 200 - 400, S.n - 6000)); }
      ctx.font = FONT;
      const box = (g, i0, i1, col, dash) => { const x0 = c.xi(i0), x1 = i1 < 0 ? Math.min(c.W, c.xi(S.n - 1) + 40) : c.xi(i1); if (x1 < 0 || x0 > c.W) return; const y0 = c.Y(g.top), y1 = c.Y(g.bot); ctx.fillStyle = rgba(col, 0.2); ctx.fillRect(x0, y0, x1 - x0, y1 - y0); if (p.mid) { ctx.strokeStyle = rgba(col, 0.8); ctx.lineWidth = 1; ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.moveTo(x0, (y0 + y1) / 2); ctx.lineTo(dash && x1 - x0 > 34 ? x1 - 32 : x1, (y0 + y1) / 2); ctx.stroke(); ctx.setLineDash([]); } if (dash && x1 - x0 > 34) { ctx.fillStyle = col; ctx.textAlign = 'right'; ctx.textBaseline = 'middle'; ctx.fillText('IFVG', x1 - 3, (y0 + y1) / 2); } };
      const last = S.c[S.n - 1] * tk, open = g => g.end < 0 || (p.inv && g.inv >= 0 && g.invEnd < 0), near = new Set(c.fvgs.filter(open).sort((x, y) => Math.abs((x.top + x.bot) / 2 - last) - Math.abs((y.top + y.bot) / 2 - last)).slice(0, p.max ?? 6));
      for (const g of c.fvgs) { if (open(g) ? !near.has(g) : !p.filled) continue; if (g.end < 0 || p.filled || (g.inv >= 0 && g.invEnd < 0 && p.inv)) box(g, g.i, g.end, g.bull ? p.up : p.down); if (p.inv && g.inv >= 0 && (g.invEnd < 0 || p.filled)) box(g, g.inv, g.invEnd, p.ic, true); }
    }
  }
}
