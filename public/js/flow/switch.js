// The switch between the two faces of the app: "Candles" and "Order flow". Used by the pages, the chart workspace and the order flow view.
import { h, api } from '../ui.js';
import { slideMark } from '../motion.js';

const isFlow = () => location.hash.startsWith('#/flow');
let lastCandles = '#/sessions', wait;

// The last choice is kept with the order flow settings, never with the old ones.
export async function startFace() {
  const s = await api('flow/settings').catch(() => ({}));
  if (/^#\/(sessions|trades|analytics|live|chart\/)/.test(s.candlesAt || '')) lastCandles = s.candlesAt;
  if (!location.hash && s.face === 'flow') history.replaceState(null, '', '#/flow');
}
// The order flow view stores its own side of this, so here only the way back to the candles is written.
export function rememberFace(app) {
  clearTimeout(wait); if (isFlow()) { app.lastCandles = lastCandles; return; } if (location.hash) lastCandles = location.hash;
  wait = setTimeout(async () => {
    try { const s = await api('flow/settings'); if (!isFlow() && s.v && (s.face !== 'candles' || s.candlesAt !== lastCandles)) await api('flow/settings', 'PUT', { ...s, face: 'candles', candlesAt: lastCandles }); } catch { /* not important enough to disturb */ }
  }, 400);
}
export const flipFace = () => { location.hash = isFlow() ? lastCandles : '#/flow'; };

export function faceSwitch() {
  const on = isFlow(), b = (t, me, tip) => h('button', { type: 'button', class: me ? 'on' : '', 'aria-pressed': String(me), title: tip, 'aria-label': t, onclick: () => { if (!me) flipFace(); } }, t);
  const box = h('div', { class: 'face', role: 'group', 'aria-label': 'View' }, b('Candles', !on, 'Candle replay (Alt+O)'), b('Order flow', on, 'Order flow (Alt+O)'));
  requestAnimationFrame(() => box.isConnected && slideMark(box, 'face')); return box;
}
addEventListener('keydown', e => {
  if (!e.altKey || e.ctrlKey || e.metaKey || e.code !== 'KeyO' || document.querySelector('.scrim')) return;
  e.preventDefault(); flipFace();
});
