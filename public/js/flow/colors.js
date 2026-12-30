// One colour for buyers and one for sellers, in every panel.
export const DARK = { bg: '#131823', pane: '#131823', line: '#232c3d', grid: '#1b2333', ink: '#e4e9f2', dim: '#8c99b0', up: '#26a69a', dn: '#ef5350', buy: '#1b8f3a', sell: '#7a3fe0', buyInk: '#4fd675', sellInk: '#b08bff', cell: '#1c2433', cellInk: '#b9c4d6', poc: '#ffd60a', pocLine: '#e040fb', va: '#e0763a', out: '#6d7078', vol: '#5c667c', cvd: '#d6bd4a', vwap: '#ffd60a', zone: '#5b8def', last: '#35b1e0', gap: '#e9b23c', imbB: '#5dfc8d', imbS: '#ff7bff', bright: '#ffffff', bidC: '#d8dde6', askC: '#e0453f', warm: '#e9a23c', bubB: '#23b14d', bubS: '#8f55ff' };
export const LIGHT = { bg: '#ffffff', pane: '#ffffff', line: '#d5dbe5', grid: '#edf0f5', ink: '#1a2233', dim: '#5d6a80', up: '#0f8f80', dn: '#d63b3f', buy: '#1b8f3a', sell: '#7a3fe0', buyInk: '#12702b', sellInk: '#6a2fd0', cell: '#eef1f6', cellInk: '#39445a', poc: '#c79a00', pocLine: '#b01fc4', va: '#c45a16', out: '#a5abb8', vol: '#98a3b8', cvd: '#9a7f00', vwap: '#b38900', zone: '#3767d6', last: '#0b84b5', gap: '#b57a00', imbB: '#0a7a2f', imbS: '#a01fb0', bright: '#1a2233', bidC: '#8d98ab', askC: '#e0453f', warm: '#b56a00', bubB: '#1b8f3a', bubS: '#7a3fe0' };
// Red-green weakness: buyers blue, sellers orange. The two differ in brightness too.
const SAFE = { dark: { up: '#4aa3ff', dn: '#ff9a3d', buy: '#1f6fd1', sell: '#c65f00', buyInk: '#7fbcff', sellInk: '#ffb872', imbB: '#8fd0ff', imbS: '#ffd19a', va: '#b9a6e8', zone: '#7f8cff', bubB: '#3b8dff', bubS: '#ff8a24' }, light: { up: '#0b63c4', dn: '#c25700', buy: '#1a62bd', sell: '#c25700', buyInk: '#0b4c97', sellInk: '#9a4500', imbB: '#0b4c97', imbS: '#9a4500', va: '#6a4fb5', zone: '#4a55c8', bubB: '#1a62bd', bubS: '#c25700' } };
export const palette = (look, eyes) => ({ ...(look === 'light' ? LIGHT : DARK), ...(eyes === 'safe' ? SAFE[look === 'light' ? 'light' : 'dark'] : {}) });
// The heatmap is always dark, because it shows light on black.
export let C = DARK, N = DARK;
export const setColors = (c, night = DARK) => { C = c; N = night; shades.clear(); };
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
export const mix = (a, b, k) => { const x = rgb(a), y = rgb(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * k).toString(16).padStart(2, '0')).join(''); };
// Text on a coloured tag: dark on light colours, white on strong ones.
export const on = h => { const [r, g, b] = rgb(h).map(v => (v / 255) ** 2.2); return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.22 ? '#07131d' : '#ffffff'; };
export const alpha = (h, a) => { const [r, g, b] = rgb(h); return `rgba(${r},${g},${b},${a})`; };
const shades = new Map();
// Ten steps from a quiet cell to the full colour.
export function ramp(from, to) { const k = from + to; let r = shades.get(k); if (!r) shades.set(k, r = Array.from({ length: 10 }, (_, i) => mix(from, to, 0.1 + 0.9 * i / 9))); return r; }
export const step = s => Math.max(0, Math.min(9, Math.round(s * 9)));
