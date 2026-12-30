// Numbers as text. Prices are ticks, sizes are lots; the market knows how large both are.
const dec = x => { const s = x.toFixed(10).replace(/0+$/, ''); return s.length - s.indexOf('.') - 1; };
export const price = (ticks, m) => ticks == null || !isFinite(ticks) ? '' : (ticks * m.tick).toLocaleString('en-US', { minimumFractionDigits: dec(m.tick), maximumFractionDigits: dec(m.tick) });
export function short(v) { const a = Math.abs(v), s = v < 0 ? '-' : ''; return a >= 1e9 ? s + (a / 1e9).toFixed(2) + 'B' : a >= 1e6 ? s + (a / 1e6).toFixed(2) + 'M' : a >= 1e4 ? s + (a / 1e3).toFixed(1) + 'K' : a >= 1000 ? s + (a / 1e3).toFixed(2) + 'K' : a >= 100 ? s + a.toFixed(0) : a >= 10 ? s + +a.toFixed(1) : s + +a.toFixed(2); }
export const size = (lots, m) => short(lots * m.step);
export const bytes = n => n == null ? '' : n >= 1e9 ? (n / 1e9).toFixed(1) + ' GB' : n >= 1e6 ? Math.round(n / 1e6) + ' MB' : Math.max(1, Math.round(n / 1e3)) + ' KB';
export const count = n => n.toLocaleString('en-US');
