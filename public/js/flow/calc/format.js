// The stored form of trades, shared by server, worker and tests.
// One file per market and day: 64 bytes head, then 16 bytes per trade as four whole numbers:
//   trade ID minus the base ID | milliseconds since the start of the UTC day, highest bit set = seller attacked | price in ticks | size in lots
// A lot is the smallest size step of the market, so every sum is exact.
export const HEAD = 64, ROW = 16, DAY = 86400000, SELL = 0x80000000, TMASK = 0x7fffffff;
const MAGIC = 0x54465442; // "BTFT"
export const dayOf = t => Math.floor(t / DAY) * DAY;
export const dayName = t => new Date(t).toISOString().slice(0, 10);
export const dayMs = name => Date.parse(name + 'T00:00:00Z');
// Binance: "buyer is maker" means the buyer was waiting, so the seller attacked.
export const sideOf = buyerIsMaker => buyerIsMaker ? -1 : 1;

export function head({ day, base, tick, step }) {
  const b = new ArrayBuffer(HEAD), v = new DataView(b); v.setUint32(0, MAGIC, true); v.setUint32(4, 1, true); v.setFloat64(8, day, true); v.setFloat64(16, base, true); v.setFloat64(24, tick, true); v.setFloat64(32, step, true); return new Uint8Array(b);
}
export function readHead(bytes) {
  const v = new DataView(bytes.buffer, bytes.byteOffset, HEAD); if (v.getUint32(0, true) !== MAGIC || v.getUint32(4, true) !== 1) throw new Error('Not a trade file');
  return { day: v.getFloat64(8, true), base: v.getFloat64(16, true), tick: v.getFloat64(24, true), step: v.getFloat64(32, true) };
}
// A torn last row, left by a crash, is ignored.
export function open(buffer) { const h = readHead(new Uint8Array(buffer, 0, HEAD)), n = Math.floor((buffer.byteLength - HEAD) / ROW); return { ...h, n, rows: new Uint32Array(buffer, HEAD, n * 4) }; }
export const put = (rows, i, id, t, side, price, lots, base, day) => { const k = i * 4; rows[k] = id - base; rows[k + 1] = (side < 0 ? SELL : 0) + (t - day); rows[k + 2] = price; rows[k + 3] = lots; };
export const at = (f, i) => { const k = i * 4, x = f.rows[k + 1]; return { id: f.base + f.rows[k], t: f.day + (x & TMASK), side: x >= SELL ? -1 : 1, price: f.rows[k + 2], lots: f.rows[k + 3] }; };
// IDs of one market have no holes, so every jump is a gap.
export function gaps(f, first = null) {
  const out = [], R = f.rows; if (first != null && f.n && f.base + R[0] > first) out.push({ from: first, to: f.base + R[0] - 1, t0: f.day, t1: f.day + (R[1] & TMASK) });
  for (let i = 1, k = 4; i < f.n; i++, k += 4) if (R[k] !== R[k - 4] + 1) out.push({ from: f.base + R[k - 4] + 1, to: f.base + R[k] - 1, t0: f.day + (R[k - 3] & TMASK), t1: f.day + (R[k + 1] & TMASK) }); return out;
}
export function sums(f) { let buy = 0, sell = 0; const R = f.rows; for (let k = 0, e = f.n * 4; k < e; k += 4) if (R[k + 1] >= SELL) sell += R[k + 3]; else buy += R[k + 3]; return { n: f.n, buy, sell }; }
// First trade at or after t.
export function find(f, t) { let lo = 0, hi = f.n; const x = t - f.day; while (lo < hi) { const m = (lo + hi) >> 1; if ((f.rows[m * 4 + 1] & TMASK) < x) lo = m + 1; else hi = m; } return lo; }
