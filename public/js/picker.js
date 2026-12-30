// Symbol search, used by Live and by the backtest: logos, groups, prices, favorites, keyboard.
import { h, put, icon, ibtn, modal } from './ui.js';
import { slideMark } from './motion.js';
import { MARKETS, GROUPS, marketById, searchMarkets } from './markets.js';

// ---- logos: small round flags and signs, drawn here so nothing has to be loaded
const dots = (n, r, c, s) => Array.from({ length: n }, (_, i) => { const a = i / n * 6.2832; return `<circle cx="${(10 + r * Math.sin(a)).toFixed(1)}" cy="${(10 - r * Math.cos(a)).toFixed(1)}" r="${s}" fill="${c}"/>`; }).join('');
const jack = (w = 20) => `<svg width="${w}" height="${w}" viewBox="0 0 20 20"><rect width="20" height="20" fill="#1b3a8c"/><path d="M0 0L20 20M20 0L0 20" stroke="#fff" stroke-width="4"/><path d="M0 0L20 20M20 0L0 20" stroke="#d4213d" stroke-width="1.6"/><path d="M10 0V20M0 10H20" stroke="#fff" stroke-width="6.4"/><path d="M10 0V20M0 10H20" stroke="#d4213d" stroke-width="3.6"/></svg>`;
const word = (t, bg, fg = '#fff', s = 8) => `<rect width="20" height="20" fill="${bg}"/><text x="10" y="${10 + s * 0.36}" font-size="${s}" font-weight="700" text-anchor="middle" fill="${fg}" font-family="Segoe UI,Roboto,sans-serif">${t}</text>`;
const US = `<rect width="20" height="20" fill="#fff"/><path d="M0 1.5H20M0 5.700H20M0 9.900H20M0 14.100H20M0 18.300H20" stroke="#d03a43" stroke-width="2.1"/><rect width="10.500" height="10.900" fill="#27407f"/>${[[3, 3], [7.500, 3], [5.200, 5.500], [3, 8], [7.500, 8]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r=".9" fill="#fff"/>`).join('')}`;
const SIGN = {
  US, USD: US, EUR: `<rect width="20" height="20" fill="#1f46a5"/>${dots(10, 6, '#ffd43b', 1)}`, GBP: jack(), JPY: '<rect width="20" height="20" fill="#f4f4f5"/><circle cx="10" cy="10" r="5" fill="#d4213d"/>', CHF: '<rect width="20" height="20" fill="#d4213d"/><path d="M10 5V15M5 10H15" stroke="#fff" stroke-width="3.4"/>',
  CAD: '<rect width="20" height="20" fill="#f4f4f5"/><path d="M0 0H5V20H0zM15 0H20V20H15z" fill="#d4213d"/><path d="M10 5l1.200 2.200 1.600-.6-.4 2.700 1.500.2-2.600 2.700h-2.600L6.100 9.500l1.500-.2-.4-2.700 1.600.6zM9.600 12h.8v3h-.8z" fill="#d4213d"/>',
  AUD: `<rect width="20" height="20" fill="#1b3a8c"/><g transform="scale(.5)">${jack()}</g>${[[14.500, 5], [12.500, 9.500], [16.700, 9], [14.500, 14.500], [5.500, 14.500]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.200" fill="#fff"/>`).join('')}`,
  NZD: `<rect width="20" height="20" fill="#14245f"/><g transform="scale(.5)">${jack()}</g>${[[14.500, 5], [12, 9.500], [17, 9], [14.500, 14.500]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.600" fill="#fff"/><circle cx="${x}" cy="${y}" r="1" fill="#d4213d"/>`).join('')}`,
  DE: '<rect width="20" height="6.700" fill="#1a1a1a"/><rect y="6.700" width="20" height="6.600" fill="#d4213d"/><rect y="13.300" width="20" height="6.700" fill="#f2c230"/>',
  100: word('100', '#1f5eff'), 500: word('500', '#d4213d'), 30: word('30', '#0f8f9e', '#fff', 10), '2K': word('2K', '#7a4bd8', '#fff', 9.500), 40: word('40', '#14161c', '#fff', 10), 225: word('225', '#2b3f8f'),
  Au: word('Au', '#d9a514', '#3b2a00', 9.500), Ag: word('Ag', '#aeb4bf', '#22252d', 9.500), Pt: word('Pt', '#7f93a8', '#fff', 9.500), btc: word('₿', '#f7931a', '#fff', 14), eth: '<rect width="20" height="20" fill="#5b6cd9"/><path d="M10 3l4.500 7.300L10 13 5.500 10.300z" fill="#fff"/><path d="M10 14.300l4.500-2.800L10 17.500 5.500 11.500z" fill="#fff" opacity=".75"/>',
  oil: '<rect width="20" height="20" fill="#22252d"/><path d="M10 4c3 3.800 4.300 5.700 4.300 7.700a4.300 4.300 0 01-8.600 0C5.700 9.700 7 7.800 10 4z" fill="#fff"/>', gas: '<rect width="20" height="20" fill="#0f8f9e"/><path d="M10.500 3.500c.5 3 3.800 4 3.800 7.700a4.300 4.300 0 01-8.600 0c0-1.700.8-2.900 1.900-3.700.1 1.200.6 1.900 1.200 2.200-.3-2.500.3-4.700 1.700-6.200z" fill="#fff"/>',
};
export function logo(id) { const [a, b] = marketById(id)?.logo || ['USD', 'USD'], one = k => h('i', { html: `<svg viewBox="0 0 20 20" aria-hidden="true">${SIGN[k] || word(String(k).slice(0, 2), '#5b6070')}</svg>` }); return h('span', { class: 'logo2', 'aria-hidden': 'true' }, one(a), one(b)); }

// opts: title, q (first letters), current, list (markets that can be chosen), side(id) -> {price, change, off}, favs() and star(id, on) for favorites, pick(id)
let lastTab = 'All';
export function openPicker({ title = 'Symbol search', q = '', current, list = MARKETS, side, favs, star, pick }) {
  let tab = lastTab, at = 0, shown = [], live = []; const tabs = ['All', ...(favs ? ['Watchlist'] : []), ...GROUPS.filter(g => list.some(m => m.group === g))]; if (!tabs.includes(tab)) tab = 'All';
  const L = h('div', { class: 'psyms', role: 'listbox', 'aria-label': 'Markets' }), T = h('div', { class: 'ptabs', role: 'tablist' });
  const I = h('input', { type: 'text', class: 'psearch', placeholder: 'Search: NQ, gold, EURUSD ...', 'aria-label': 'Search markets', value: q, autofocus: true, spellcheck: false, autocomplete: 'off', oninput: () => { q = I.value; if (q && tab !== 'All') { tab = 'All'; bar(); } at = 0; fill(); L.scrollTop = 0; } });
  const choose = m => { const s = side?.(m.id); if (s?.off) return; box.close(); lastTab = tab; if (m.id !== current) pick(m.id); };
  const onkey = e => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { at = Math.max(0, Math.min(shown.length - 1, at + (e.key === 'ArrowDown' ? 1 : -1))); mark(true); return true; } if (e.key === 'Enter' && e.target === I) { if (shown[at]) choose(shown[at]); return true; } return false; };
  const mark = scroll => { [...L.querySelectorAll('.psym')].forEach((e, i) => { e.classList.toggle('at', i === at); e.setAttribute('aria-selected', String(i === at)); if (scroll && i === at) e.scrollIntoView({ block: 'nearest' }); }); };
  const bar = () => { put(T, tabs.map(t => h('button', { role: 'tab', 'aria-selected': String(t === tab), class: t === tab ? 'on' : '', onclick: () => { tab = t; at = 0; bar(); fill(); L.scrollTop = 0; I.focus(); } }, t))); slideMark(T, 'ptabs'); };
  const row = m => {
    const P = h('b'), C = h('em'), N = h('small'), r = { P, C, N, m, was: '' }; live.push(r); const F = favs?.() || [], isOn = F.includes(m.id);
    return h('div', { class: 'psym' + (m.id === current ? ' cur' : ''), role: 'option', 'data-id': m.id, onclick: () => choose(m) }, logo(m.id), h('span', { class: 'pname' }, h('b', {}, m.id), m.fut ? h('kbd', { title: `Follows the ${m.fut} future` }, m.fut) : null, h('small', {}, m.description)), h('span', { class: 'pval' }, P, C, N),
      star ? ibtn('star', isOn ? 'Remove from the watchlist' : 'Add to the watchlist', e => { e.stopPropagation(); const v = !favs().includes(m.id); star(m.id, v); e.currentTarget.classList.toggle('on', v); if (tab === 'Watchlist') fill(); }, 'star' + (isOn ? ' on' : ''), 16) : null);
  };
  // Prices keep moving while the window is open.
  const paint = () => { if (side) for (const r of live) { const s = side(r.m.id) || {}, k = [s.price, s.change, s.off, s.note].join(); if (k === r.was) continue; r.was = k; r.P.textContent = s.price || ''; r.C.textContent = s.change || ''; r.C.className = s.change?.startsWith('-') ? 'dn' : 'up'; r.N.textContent = s.off || s.note || ''; r.P.closest('.psym')?.classList.toggle('off', !!s.off); } };
  const fill = () => {
    live = []; const F = favs?.() || [], pool = q.trim() ? searchMarkets(q, list) : tab === 'Watchlist' ? F.map(id => list.find(m => m.id === id)).filter(Boolean) : tab === 'All' ? list : list.filter(m => m.group === tab); shown = pool;
    const out = []; let g = ''; for (const m of pool) { const head = m.group === 'Forex' ? (m.major ? 'Major pairs' : 'Cross pairs') : m.group; if (!q.trim() && tab !== 'Watchlist' && head !== g) out.push(h('h4', {}, g = head)); out.push(row(m)); }
    put(L, out.length ? out : h('p', { class: 'none' }, tab === 'Watchlist' && !q.trim() ? 'Press the star next to a market to keep it here' : `Nothing matches "${q.trim()}"`), pool.some(m => m.group === 'Indices') && (q.trim() || tab === 'Indices') ? h('p', { class: 'pnote' }, 'These are the versions you trade at a broker or prop firm. They move with the futures in the small box (NQ, ES, YM), at slightly different prices. Real futures prices need a paid data plan.') : null); paint(); mark();
  };
  const timer = setInterval(paint, 250), box = modal(title, h('div', { class: 'picker2' }, h('div', { class: 'pbox' }, icon('zoom', 18), I), T, L), { width: 620, onkey, onclose: () => clearInterval(timer) }); box.box.classList.add('psize'); bar(); fill(); I.setSelectionRange(9, 9); if (!q) { const i = shown.findIndex(m => m.id === current); if (i >= 0) { at = i; mark(true); } } return box;
}
