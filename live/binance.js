// Bitcoin prices from the public Binance market data addresses. No account and no key.
const REST = 'https://data-api.binance.vision/api/v3/klines', WS = 'wss://data-stream.binance.vision/stream?streams=';
const MS = { S1: ['1s', 1e3], M1: ['1m', 60e3], H1: ['1h', 3600e3], D1: ['1d', 864e5] };

async function page(symbol, tf, end, limit = 1000) {
  const r = await fetch(`${REST}?symbol=${symbol}&interval=${MS[tf][0]}&limit=${limit}${end ? '&endTime=' + end : ''}`, { signal: AbortSignal.timeout(15000) });
  if (!r.ok) throw new Error(`Binance answered ${r.status}`); return (await r.json()).map(k => [k[0] / 1000, +k[1], +k[2], +k[3], +k[4], +k[5]]);
}
export const serverTime = async () => (await (await fetch(REST.replace('klines', 'time'), { signal: AbortSignal.timeout(5000) })).json()).serverTime;
// The last n candles, five requests at a time.
export async function klines(symbol, tf, n) {
  const pages = Array.from({ length: Math.ceil(n / 1000) }, (_, k) => k), out = [], now = Date.now();
  const work = async () => { for (let k; (k = pages.shift()) != null;) out[k] = await page(symbol, tf, k ? now - k * 1000 * MS[tf][1] : 0); };
  await Promise.all(Array.from({ length: 5 }, work));
  const seen = new Map(); for (const p of out.reverse()) for (const r of p) seen.set(r[0], r); return [...seen.values()].sort((a, b) => a[0] - b[0]);
}
// on: { ticks(rows), quote(bid, ask), bars(rows), up(isConnected) }. Trades of 25 ms go out together with their high and low.
export function stream(symbol, on) {
  let ws, dead = false, wait = 1000, last = Date.now(), pend = null, bid = 0, ask = 0, shown = '', opened = 0; const s = symbol.toLowerCase();
  const flush = () => { if (!pend) return; const p = pend; pend = null; on.ticks([[p.t, p.p, bid || p.p, ask || p.p, p.h, p.l, p.v, p.o]]); };
  const beat = setInterval(() => { flush(); if (Date.now() - last > 20000 && ws) { last = Date.now(); ws.close(); } }, 25);
  const quotes = setInterval(() => { const k = bid + ':' + ask; if (bid && k !== shown) { shown = k; on.quote(bid, ask); } }, 250);
  const again = () => { if (dead) return; on.up(false); setTimeout(open, wait); wait = Math.min(30000, wait * 2); };
  function open() {
    if (dead) return; last = Date.now(); const me = ws = new WebSocket(WS + `${s}@trade/${s}@bookTicker/${s}@kline_1m`); let over = false; const end = () => { if (!over) { over = true; if (me === ws) again(); } };
    me.onopen = async () => {
      on.up(true); wait = 1000; if (opened) { const gap = Math.ceil((Date.now() - opened) / 60e3) + 3; try { on.bars(await klines(symbol, 'M1', Math.min(5000, gap))); } catch { /* the next candles close the gap from now on */ } } opened = Date.now();
    };
    me.onmessage = e => {
      last = Date.now(); const { data: d } = JSON.parse(e.data);
      if (d.e === 'trade') { opened = last; const p = +d.p, v = +d.q; if (pend && Math.floor(pend.t / 1000) !== Math.floor(d.T / 1000)) flush(); if (!pend) pend = { t: d.T, p, h: p, l: p, v, o: p }; else { pend.t = d.T; pend.p = p; pend.v += v; if (p > pend.h) pend.h = p; if (p < pend.l) pend.l = p; } }
      else if (d.e === 'kline') { flush(); const k = d.k; on.bars([[k.t / 1000, +k.o, +k.h, +k.l, +k.c, +k.v]]); }
      else if (d.b) { bid = +d.b; ask = +d.a; }
    };
    me.onerror = me.onclose = end;
  }
  open(); return () => { dead = true; clearInterval(beat); clearInterval(quotes); ws?.close(); };
}
