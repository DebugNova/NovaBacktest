// Higher timeframe candles drawn beside the chart: any number of groups, each with its own timeframe, candle count and size.
import { parseTf, bucket } from './time.js';

const FONT = '-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif', PAD = 8, BETWEEN = 30;
// 'auto' picks the usual next timeframes up: a 1m chart gets 15m and 1h, 5m gets 1h and 4h, 15m gets 4h and D.
const STEPS = [[30, ['1m', '5m', '15m', '1h']], [120, ['15m', '1h', '4h', 'D']], [180, ['30m', '4h', 'D', 'W']], [600, ['1h', '4h', 'D', 'W']], [1800, ['4h', 'D', 'W', 'M']], [7200, ['D', 'W', 'M', 'M']], [Infinity, ['W', 'M', 'M', 'M']]];
export const autoTf = (sec, k) => STEPS.find(s => sec <= s[0])[1][Math.min(3, k)];
export const HTF_PARAMS = [
  { k: 'groups', def: [{ tf: 'auto', count: 4, w: 16, on: true }, { tf: 'auto', count: 1, w: 34, on: true }] },
  ...Object.entries({ place: 'price', offset: 50, fit: true, labels: true, clock: true, gaps: true, open: true, prev: false, div: false, own: false, up: '#8dbb8f', down: '#0a0a0a' }).map(([k, def]) => ({ k, def })),
];
export const MAX_GROUPS = 4;
export const groupTfs = (ind, sec) => ind.p.groups.map((g, i) => g.tf === 'auto' ? autoTf(sec, ind.p.groups.slice(0, i).filter(q => q.tf === 'auto' && q.on).length) : g.tf);
// Candles shrink on narrow charts so price keeps most of the room.
export const htfScale = W => Math.max(0.45, Math.min(1, W / 1000));
export const MIN_W = 300; // narrower charts show price only
export const htfWidth = (ind, W) => W < MIN_W ? 0 : ind.p.groups.filter(g => g.on).reduce((s, g) => s + g.count * (g.w + PAD) + BETWEEN, 0) * htfScale(W);

function layout(c, ind) {
  const p = ind.p, S = c.series, tfs = groupTfs(ind, S.tf.sec), out = [], tot = htfWidth(ind, c.W), k = htfScale(c.W);
  let x = p.place === 'edge' ? c.W - tot : c.xi(S.n - 1) + c.barW / 2 + p.offset * k;
  const x0 = x;
  p.groups.forEach((g, i) => {
    if (!g.on) return; const q = c.market.series(tfs[i]), n = Math.min(g.count, q.n), w = Math.max(3, Math.round(g.w * k) | 1), step = (g.w + PAD) * k;
    out.push({ i, g, q, n, w, tf: tfs[i], x, xs: Array.from({ length: n }, (_, j) => Math.round(x + j * step)) }); x += g.count * step + BETWEEN * k;
  });
  return { out, x0 };
}
// Highest and lowest price of the candles on screen, so the price scale can make room for them.
export function htfRange(c, ind) {
  if (!ind.p.fit || c.W < MIN_W) return null; let hi = -1e9, lo = 1e9;
  for (const g of layout(c, ind).out) for (let k = 0; k < g.n; k++) { if (g.xs[k] > c.W || g.xs[k] < 0) continue; const i = g.q.n - g.n + k; hi = Math.max(hi, g.q.h[i]); lo = Math.min(lo, g.q.l[i]); }
  return hi > lo ? [hi, lo] : null;
}
const left = s => { const d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60); return d ? `${d}d ${h}h` : h ? `${h}h ${String(m).padStart(2, '0')}m` : m ? `${m}m` : `${Math.ceil(s)}s`; };

export function drawHtf(ctx, c, ind) {
  const p = ind.p, L = layout(c, ind), tk = c.tick, st = c.app.settings.chart, now = c.market.now, S = c.series, y = v => c.Y(v * tk), col = p.own ? { up: p.up, down: p.down, upB: '#0a0a0a', downB: p.down, upW: '#0a0a0a', downW: p.down } : { up: st.up, down: st.down, upB: st.upBorder, downB: st.downBorder, upW: st.upWick, downW: st.downWick };
  if (!L.out.length || c.W < MIN_W) return;
  const seg = (a, b, yy, dash, al = 0.6) => { if (b < 0 || a > c.W) return; ctx.globalAlpha = al; ctx.strokeStyle = c.ink; ctx.lineWidth = 1; ctx.setLineDash(dash); ctx.beginPath(); ctx.moveTo(a, Math.round(yy) + 0.5); ctx.lineTo(b, Math.round(yy) + 0.5); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1; };
  if (p.div) { // where each candle of the first group begins on the chart
    const g = L.out[0], q = g.q; if (g.q.tf.sec > S.tf.sec) { ctx.strokeStyle = c.ink; ctx.globalAlpha = 0.16; ctx.lineWidth = 1; ctx.beginPath(); for (let i = q.n - 1, k = 0; i >= 0 && k < 600; i--, k++) { const x = Math.round(c.X(q.t[i]) - c.barW / 2) + 0.5; if (x < 0) break; if (x <= c.W) { ctx.moveTo(x, c.top); ctx.lineTo(x, c.bottom); } } ctx.stroke(); ctx.globalAlpha = 1; }
  }
  if (p.place === 'edge') { ctx.globalAlpha = 0.86; ctx.fillStyle = st.bg; ctx.fillRect(L.x0 - 14, c.top, c.W - L.x0 + 14, c.bottom - c.top); ctx.globalAlpha = 1; }
  for (const g of L.out) {
    const { q, n, xs, w } = g, a = q.n - n; if (xs[0] > c.W || !n) continue;
    const mid = k => xs[k] + (w - 1) / 2, end = bucket(q.t[q.n - 1], q.tf)[1], closed = k => k < n - 1 || end <= now;
    if (p.gaps) for (let k = 1; k < n - 1; k++) { if (!closed(k + 1)) continue; const i = a + k, up = q.l[i + 1] > q.h[i - 1], dn = q.h[i + 1] < q.l[i - 1]; if (!up && !dn) continue; const t = y(up ? q.l[i + 1] : q.l[i - 1]), b = y(up ? q.h[i - 1] : q.h[i + 1]); ctx.fillStyle = 'rgba(125,130,143,.3)'; ctx.fillRect(mid(k - 1), t, mid(k + 1) - mid(k - 1), Math.max(1, b - t)); }
    if (q.tf.sec > S.tf.sec) {
      if (p.open) seg(c.X(q.t[q.n - 1]) - c.barW / 2, xs[n - 1], y(q.o[q.n - 1]), [2, 3]);
      if (p.prev && q.n > 1) { const x0 = c.X(q.t[q.n - 2]) - c.barW / 2; seg(x0, xs[0] - 4, y(q.h[q.n - 2]), []); seg(x0, xs[0] - 4, y(q.l[q.n - 2]), []); }
    }
    let top = Infinity;
    for (let k = 0; k < n; k++) {
      const i = a + k, x = xs[k], up = q.c[i] >= q.o[i], yh = Math.round(y(q.h[i])), yl = Math.round(y(q.l[i])), t = Math.round(Math.min(y(q.o[i]), y(q.c[i]))), h = Math.max(1, Math.round(Math.abs(y(q.o[i]) - y(q.c[i])))); top = Math.min(top, yh);
      ctx.fillStyle = up ? col.upW : col.downW; ctx.fillRect(Math.floor(mid(k)), yh, 1, Math.max(1, t - yh)); ctx.fillRect(Math.floor(mid(k)), t + h, 1, Math.max(0, yl - t - h));
      ctx.fillStyle = up ? col.upB : col.downB; ctx.fillRect(x, t, w, h); if (h > 2) { ctx.fillStyle = up ? col.up : col.down; ctx.fillRect(x + 1, t + 1, w - 2, h - 2); }
      c.hotspots.push({ x0: x - PAD / 2, x1: x + w + PAD / 2, y0: yh - 3, y1: yl + 3, bar: { s: q, i } });
    }
    if (p.labels) {
      const m = (xs[0] + xs[n - 1] + w) / 2, clock = p.clock && end > now ? left(end - now) : ''; let yy = Math.max(c.top + 18, top - (clock ? 21 : 8));
      ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = c.ink; ctx.font = `600 13px ${FONT}`; ctx.fillText(g.tf + ' ▾', m, yy); const tw = ctx.measureText(g.tf + ' ▾').width;
      c.hotspots.unshift({ x0: m - tw / 2 - 7, x1: m + tw / 2 + 7, y0: yy - 15, y1: yy + 5, menu: g.i, ind }); if (clock) { ctx.globalAlpha = 0.7; ctx.font = `11px ${FONT}`; ctx.fillText(clock, m, yy + 14); ctx.globalAlpha = 1; }
    }
  }
}
export const validTf = id => id === 'auto' || !!parseTf(id);
