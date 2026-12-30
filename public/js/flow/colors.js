// One colour for buyers and one for sellers, in every panel.
export const DARK = { bg: '#131823', pane: '#131823', line: '#232c3d', grid: '#1b2333', ink: '#e4e9f2', dim: '#8c99b0', up: '#26a69a', dn: '#ef5350', buy: '#1b8f3a', sell: '#7a3fe0', buyInk: '#4fd675', sellInk: '#b08bff', cell: '#1c2433', cellInk: '#b9c4d6', poc: '#ffd60a', pocLine: '#e040fb', va: '#e0763a', out: '#6d7078', vol: '#5c667c', cvd: '#d6bd4a', vwap: '#ffd60a', zone: '#5b8def', last: '#35b1e0', gap: '#e9b23c', imbB: '#5dfc8d', imbS: '#ff7bff' };
export let C = DARK;
export const setColors = c => { C = c; shades.clear(); };
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
export const mix = (a, b, k) => { const x = rgb(a), y = rgb(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * k).toString(16).padStart(2, '0')).join(''); };
export const alpha = (h, a) => { const [r, g, b] = rgb(h); return `rgba(${r},${g},${b},${a})`; };
const shades = new Map();
// Ten steps from a quiet cell to the full colour.
export function ramp(from, to) { const k = from + to; let r = shades.get(k); if (!r) shades.set(k, r = Array.from({ length: 10 }, (_, i) => mix(from, to, 0.1 + 0.9 * i / 9))); return r; }
export const step = s => Math.max(0, Math.min(9, Math.round(s * 9)));
