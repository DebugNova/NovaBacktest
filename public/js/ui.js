// Small DOM helpers: elements, icons, dialogs, menus, toasts.
import { anim, leave, slideMark } from './motion.js';
export function h(tag, props, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === 'title') e.dataset.tip = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'class') e.className = v; else if (k === 'style' && typeof v === 'object') Object.assign(e.style, v); else if (k === 'html') e.innerHTML = v;
    else if (k in e && k !== 'list' && k !== 'form') e[k] = v; else e.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kids.flat(3)) if (k != null && k !== false) e.append(k);
  if (e.dataset.tip && !e.textContent.trim() && !e.hasAttribute('aria-label')) e.setAttribute('aria-label', e.dataset.tip);
  return e;
}
// Replace an element's content, skipping empty entries.
export const put = (el, ...kids) => el.replaceChildren(...kids.flat(3).filter(k => k != null && k !== false));
const I = {
  back: 'M19 12H5M11 6l-6 6 6 6', play: '!M7 4.5v15l12.5-7.5z', pause: '!M6.5 5h4v14h-4zM13.5 5h4v14h-4z', next: '!M5 5v14l10-7zM16.5 5h2.5v14h-2.5z', prev: '!M19 5v14L9 12zM5 5h2.5v14H5z',
  cursor: 'M12 3v7M12 14v7M3 12h7M14 12h7', trend: 'M5 19L19 5M3.5 19a1.5 1.5 0 103 0 1.5 1.5 0 10-3 0M17.500 5a1.500 1.500 0 103 0 1.500 1.500 0 10-3 0', ray: 'M5 19L21 3M3.5 19a1.5 1.5 0 103 0 1.5 1.5 0 10-3 0M10.500 12a1.500 1.500 0 103 0 1.500 1.500 0 10-3 0', extended: 'M2 22L22 2M7 15.500a1.500 1.500 0 103 0 1.500 1.500 0 10-3 0M14 8.500a1.500 1.500 0 103 0 1.500 1.500 0 10-3 0',
  arrow: 'M5 19L19 5M11 5h8v8', hline: 'M2 12h8M14 12h8M10.500 12a1.500 1.500 0 103 0 1.500 1.500 0 10-3 0', hray: 'M7 12h15M3.500 12a1.500 1.500 0 103 0 1.500 1.500 0 10-3 0', vline: 'M12 2v8M12 14v8M10.500 12a1.500 1.500 0 103 0 1.500 1.500 0 10-3 0', cross: 'M12 2v20M2 12h20', channel: 'M3 15L15 3M9 21L21 9M6 18L18 6',
  fib: 'M3 5h18M3 10h18M3 14h18M3 19h18M5 19L19 5', long: 'M4 4h16v9H4zM4 13h16v6H4zM12 11V6.500M9.500 8.500L12 6l2.500 2.500', short: 'M4 5h16v6H4zM4 11h16v9H4zM12 13v4.500M9.500 15.500L12 18l2.500-2.500', rect: 'M4 6h16v12H4z', ellipse: 'M3 12a9 6 0 1018 0 9 6 0 10-18 0', brush: 'M4 20c3 0 5-1 5-4l9-11 2 2-11 9M9 16l-1-1', text: 'M5 6V4h14v2M12 4v16M9 20h6',
  path: 'M3 18l5-7 4 4 8-10M15 5h5v5', ghost: 'M6 8v9M4 10h4v5H4zM12 5v10M10 7h4v5h-4zM18 9v11M16 12h4v5h-4z', curve: 'M4 19C4 9 10 6 19 7M15 3l4 4-4 4', triangle: 'M12 5l8 14H4z', marker: 'M4 20h7M14 4l6 6-8 8H8l-2-2v-4z', note: 'M4 5h16v10h-9l-5 4v-4H4z', tag: 'M3 12l5-6h13v12H8z', prange: 'M5 4h14M5 20h14M12 7v10M9 9l3-3 3 3M9 15l3 3 3-3',
  focus: 'M4 9V5h4M20 9V5h-4M4 15v4h4M20 15v4h-4M8 9h8v6H8z', more: '*M5 12h.01M12 12h.01M19 12h.01', cut: 'M12 3v18M12 7l5 5-5 5M4 5v14', big: 'M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7', check: 'M5 12l5 5 9-11', save: 'M5 4h11l3 3v13H5zM8 4v5h7V4M8 20v-6h8v6',
  measure: 'M3 16L16 3l5 5L8 21zM7 12l2 2M10 9l2 2M13 6l2 2', zoom: 'M4 10.500a6.500 6.500 0 1013 0 6.500 6.500 0 10-13 0M15.500 15.500L21 21M10.500 8v5M8 10.500h5', magnet: 'M5 4v8a7 7 0 0014 0V4h-4v8a3 3 0 01-6 0V4zM5 8h4M15 8h4', lock: 'M6 11h12v9H6zM8.500 11V7.500a3.500 3.500 0 017 0V11', unlock: 'M6 11h12v9H6zM8.500 11V7.500a3.500 3.500 0 016.800-1', eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12M9 12a3 3 0 106 0 3 3 0 10-6 0', eyeoff: 'M3 3l18 18M6 7c-2.500 1.800-4 5-4 5s4 7 10 7c2 0 3.700-.7 5-1.600M10 5.200c.6-.1 1.300-.2 2-.2 6 0 10 7 10 7s-.8 1.500-2.300 3.200',
  trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5', star: 'M12 3.500l2.600 5.400 5.900.8-4.300 4.100 1 5.900L12 16.900l-5.200 2.800 1-5.900L3.500 9.700l5.900-.8z', undo: 'M8 5L4 9l4 4M4 9h10a6 6 0 010 12h-3', redo: 'M16 5l4 4-4 4M20 9H10a6 6 0 000 12h3', candles: 'M8 3v4M8 15v6M16 2v5M16 13v6M5.500 7h5v8h-5zM13.500 7h5v6h-5z', indicators: 'M3 17l5-7 4 4 8-10M3 21h18', chart: 'M4 20V10M10 20V4M16 20v-7M21 20H3',
  layout: 'M3 4h18v16H3zM12 4v16', settings: 'M9 12a3 3 0 106 0 3 3 0 10-6 0M12 2.500l1.300 2.900 3.100-.7 1 3 3 1-.7 3.100 2.300 2.200-2.300 2 .7 3.200-3 1-1 3-3.100-.7L12 21.500l-1.300-2.900-3.100.7-1-3-3-1 .7-3.100L2 12l2.300-2.200-.7-3.100 3-1 1-3 3.100.7z', camera: 'M3 7h4l2-3h6l2 3h4v13H3zM8.500 13a3.500 3.500 0 107 0 3.500 3.500 0 10-7 0', keyboard: 'M2 6h20v12H2zM6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10', full: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5', moon: 'M20 14A8.500 8.500 0 0110 4a8.500 8.500 0 1010 10z', order: 'M12 7v10M7 12h10M3 12a9 9 0 1018 0 9 9 0 10-18 0', layers: 'M12 3l9 5-9 5-9-5zM3 12.500l9 5 9-5M3 17l9 5 9-5', journal: 'M5 3h14v18H5zM9 3v18M12 8h4M12 12h4',
  bell: 'M6 16V11a6 6 0 0112 0v5l2 2H4zM10 20.500h4',
  calendar: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4', dice: 'M4 4h16v16H4z*M8.5 8.5h.01M15.5 8.5h.01M12 12h.01M8.5 15.5h.01M15.5 15.5h.01', down: 'M6 9l6 6 6-6', close: 'M6 6l12 12M18 6L6 18', plus: 'M12 5v14M5 12h14', edit: 'M4 20h4L20 8l-4-4L4 16z', copy: 'M8 8h12v12H8zM16 8V4H4v12h4', list: 'M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01', export: 'M12 4v11M7 10l5 5 5-5M4 20h16', grip: '*M9 5h.01M15 5h.01M9 12h.01M15 12h.01M9 19h.01M15 19h.01',
};
export const icon = (n, s = 20) => { const p = I[n] || I.rect, f = p[0] === '!'; return h('span', { class: 'ic', 'aria-hidden': 'true', html: `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="${f ? 'currentColor' : 'none'}" stroke="${f ? 'none' : 'currentColor'}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${(f ? p.slice(1) : p).split('*').map((d, i) => d ? `<path d="${d}"${i ? ' stroke-width="2.8"' : ''}/>` : '').join('')}</svg>` }); };
export const ibtn = (n, title, onclick, cls = '', size) => h('button', { class: 'ibtn ' + cls, title, 'aria-label': title, onclick }, icon(n, size));

const layer = () => document.getElementById('layer');
export function toast(msg, kind = '') { const t = h('div', { class: 'toast ' + kind }, msg), box = document.getElementById('toasts'); box.append(t); while (box.children.length > 3) box.firstChild.remove(); setTimeout(() => { if (t.isConnected) leave(t, [{ opacity: 1, transform: 'none', height: t.offsetHeight + 'px', marginTop: 0 }, { opacity: 0, transform: 'translateX(14px)', height: t.offsetHeight + 'px', marginTop: 0, offset: 0.6 }, { opacity: 0, height: 0, padding: 0, marginTop: '-7px' }], 260, () => t.remove()); }, 3400); }

export function modal(title, body, { width = 460, actions = [], onclose, onkey } = {}) {
  const last = document.activeElement;
  let gone = false;
  const close = () => {
    if (gone) return; gone = true; removeEventListener('keydown', key, true); const clear = wrap.classList.contains('clear'); wrap.className = 'xscrim' + (clear ? ' clear' : ''); box.className = 'xmodal'; wrap.inert = true; wrap.setAttribute('aria-hidden', 'true');
    onclose?.(); last?.focus?.(); anim(box, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(6px) scale(.98)' }], 130, { fill: 'forwards' }); leave(wrap, [{ opacity: 1 }, { opacity: 0 }], 140, () => wrap.remove());
  };
  const box = h('div', { class: 'modal', role: 'dialog', 'aria-modal': 'true', 'aria-label': title, style: { width: width + 'px' } }, h('header', {}, h('h2', {}, title), ibtn('close', 'Close', () => close())), h('div', { class: 'modal-body' }, body), actions.length ? h('footer', {}, actions.map(([t, fn, cls]) => h('button', { class: 'btn ' + (cls || ''), onclick: async () => { if (await fn?.() !== false) close(); } }, t))) : null);
  const wrap = h('div', { class: 'scrim', onpointerdown: e => { if (e.target === wrap) close(); } }, box);
  const key = e => {
    if (gone || [...layer().children].filter(x => !x.inert).at(-1) !== wrap) return;
    e.stopPropagation(); // chart shortcuts must not fire behind a dialog
    if (onkey?.(e)) { e.preventDefault(); return; }
    if (e.key === 'Escape') { e.preventDefault(); close(); }
    else if (e.key === 'Enter' && actions.length && !/TEXTAREA|BUTTON|SELECT/.test(e.target.tagName)) { e.preventDefault(); box.querySelector('footer .primary, footer .danger')?.click(); }
    else if (e.key === 'Tab') { const f = [...box.querySelectorAll('button,input,select,textarea')].filter(x => !x.disabled && x.offsetParent); if (!f.length) return; const i = f.indexOf(document.activeElement); if (e.shiftKey ? i <= 0 : i === f.length - 1) { e.preventDefault(); f[e.shiftKey ? f.length - 1 : 0].focus(); } }
  };
  addEventListener('keydown', key, true); layer().append(wrap);
  (box.querySelector('[autofocus]') || box.querySelector('.modal-body input,.modal-body select,.modal-body textarea') || box.querySelector('footer .primary') || box.querySelector('button')).focus();
  return { close, box };
}
export const confirmBox = (title, text, ok = 'Continue', danger = false) => new Promise(res => { let v = false; modal(title, h('p', { class: 'say' }, text), { width: 420, onclose: () => res(v), actions: [['Cancel', null], [ok, () => { v = true; }, danger ? 'danger' : 'primary']] }); });

let openMenu = null;
export function closeMenu() { const m = openMenu; if (!m) return; openMenu = null; m.className = m.className.replace(/\bmenu\b/, 'xmenu'); m.inert = true; m.setAttribute('aria-hidden', 'true'); leave(m, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(.98)' }], 100, () => m.remove()); }
// items: {label, icon, key, on, act} | {head} | '-' | DOM node
export function menu(at, items, cls = '') {
  closeMenu();
  const m = h('div', { class: 'menu ' + cls, role: 'menu' }, items.filter(Boolean).map(i => i === '-' ? h('hr') : i instanceof Node ? i : i.head ? h('div', { class: 'menu-head' }, i.head) :
    h('div', { class: 'mi' + (i.on ? ' on' : '') + (i.danger ? ' bad' : '') }, h('button', { role: 'menuitem', onclick: () => { closeMenu(); i.act(); } }, i.icon ? icon(i.icon, 18) : null, i.node || null, h('span', {}, i.label), i.key ? h('kbd', {}, i.key) : null), i.star != null ? ibtn('star', i.star ? 'Remove from favorites' : 'Add to favorites', e => { i.star = !i.star; e.currentTarget.classList.toggle('on', i.star); i.onStar(i.star); }, 'star' + (i.star ? ' on' : ''), 15) : null)));
  document.body.append(m); openMenu = m;
  const r = at instanceof Element ? at.getBoundingClientRect() : { left: at.clientX, right: at.clientX, top: at.clientY, bottom: at.clientY }, w = m.offsetWidth, ht = m.offsetHeight, side = cls.includes('side');
  m.style.left = Math.max(6, Math.min(innerWidth - w - 6, side ? r.right + 4 : r.left)) + 'px'; m.style.top = Math.max(6, side ? Math.min(innerHeight - ht - 6, r.top) : r.bottom + 4 + ht > innerHeight ? r.top - ht - 4 : r.bottom + 4) + 'px';
  m.style.transformOrigin = side ? 'left top' : parseFloat(m.style.top) < r.top ? 'left bottom' : 'left top';
  return m;
}
addEventListener('pointerdown', e => { if (openMenu && !openMenu.contains(e.target)) closeMenu(); }, true);

export const field = (label, input, hint) => h('label', { class: 'field' }, h('span', {}, label), input, hint ? h('small', {}, hint) : null);
export const select = (opts, value, onchange, props) => h('select', { ...props, onchange: e => onchange?.(e.target.value) }, opts.map(o => { const [v, t] = Array.isArray(o) ? o : [o, o]; return h('option', { value: v, selected: String(v) === String(value) }, t); }));
export const seg = (opts, value, onchange, label) => { const box = h('div', { class: 'seg', role: 'group', 'aria-label': label }); const draw = () => { box.replaceChildren(...opts.map(([v, t]) => h('button', { type: 'button', class: v === value ? 'on' : '', 'aria-pressed': String(v === value), onclick: () => { value = v; draw(); onchange(v); } }, t))); if (box.isConnected) slideMark(box, box); else requestAnimationFrame(() => box.isConnected && !box.querySelector('.mark') && slideMark(box, box)); }; draw(); return box; };
export const toggle = (label, value, onchange) => h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: value, onchange: e => onchange(e.target.checked) }), h('span', {}, label));
export const usd = (v, sign) => (v < 0 ? '-' : sign && v > 0 ? '+' : '') + '$' + Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const pn = v => v > 0 ? 'up' : v < 0 ? 'dn' : '';
export const api = async (path, method = 'GET', body) => { const r = await fetch('/api/' + path, { method, headers: body ? { 'content-type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined }); const j = await r.json(); if (!r.ok) throw new Error(j.error || 'Request failed'); return j; };
export function download(name, blob) { const a = h('a', { href: URL.createObjectURL(blob), download: name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }

// ---- tooltips: styled, quick, and with the shortcut shown as a key
let tt, ttT, ttOn = 0;
const hideTip = () => { clearTimeout(ttT); if (tt?.classList.contains('show')) { tt.classList.remove('show'); ttOn = performance.now(); } };
addEventListener('pointerover', e => {
  const t = e.target.closest?.('[data-tip]'); if (!t || e.pointerType === 'touch') return hideTip(); if (t.contains(e.relatedTarget) && tt?.classList.contains('show')) return; clearTimeout(ttT);
  ttT = setTimeout(() => {
    if (!t.isConnected) return; tt ??= document.body.appendChild(h('div', { class: 'tooltip', role: 'tooltip' })); const m = /^(.*?)(?: \(([^)]+)\))?$/.exec(t.dataset.tip); put(tt, m[1], m[2] ? h('kbd', {}, m[2]) : null); tt.classList.add('show');
    const r = t.getBoundingClientRect(), w = tt.offsetWidth, ht = tt.offsetHeight, left = r.left < 60 && r.height > 24, right = innerWidth - r.right < 60 && !left && r.top > 50; let x = left ? r.right + 8 : right ? r.left - w - 8 : r.left + r.width / 2 - w / 2, y = left || right ? r.top + r.height / 2 - ht / 2 : r.bottom + 7; if (y + ht > innerHeight - 4) y = r.top - ht - 7;
    tt.style.left = Math.max(4, Math.min(innerWidth - w - 4, x)) + 'px'; tt.style.top = Math.max(4, y) + 'px';
  }, performance.now() - ttOn < 300 ? 0 : 420);
});
addEventListener('pointerdown', hideTip, true); addEventListener('keydown', hideTip, true); addEventListener('pointerout', e => { if (!e.relatedTarget) hideTip(); });

// ---- dropdown button. opts: [value, label] or [value, label, node shown instead of the label]
export function drop(opts, value, onchange, { title, cls = '' } = {}) {
  const b = h('button', { class: 'drop ' + cls, type: 'button', title, 'aria-haspopup': 'menu' }), show = () => { const o = opts.find(q => String(q[0]) === String(value)) || opts[0]; put(b, o[2] ? o[2]() : h('span', {}, o[1]), icon('down', 13)); }; show();
  b.addEventListener('click', () => menu(b, opts.map(o => ({ label: o[1], node: o[2]?.(), on: String(o[0]) === String(value), act: () => { value = o[0]; show(); onchange(value); } })))); return b;
}
export const lineSample = (w, d) => h('span', { class: 'ls', html: `<svg width="26" height="12"><line x1="1" x2="25" y1="6" y2="6" stroke="currentColor" stroke-width="${w}" stroke-dasharray="${d === 1 ? '6 4' : d === 2 ? '2 3' : ''}"/></svg>` });

// ---- colour picker
const mix = (a, b, k) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - k) + parseInt(b.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('');
const HUES = ['#e5484d', '#d9730d', '#e6b800', '#46a758', '#089981', '#0891b2', '#1f5eff', '#6d4aff', '#8b5cf6', '#d6409f'], GREYS = ['#ffffff', '#e2e4e9', '#caced6', '#9398a1', '#7d828f', '#5b6070', '#3a3e48', '#22252d', '#14161c', '#000000'];
const PAL = [GREYS, HUES, ...[0.7, 0.45, 0.2].map(k => HUES.map(c => mix(c, '#ffffff', k))), ...[0.25, 0.5].map(k => HUES.map(c => mix(c, '#000000', k)))];
// auto: colour used when the value is 'auto' (follows the chart text).
export function swatch(value, onpick, { title = 'Color', alpha, onalpha, auto, cls = '', glyph } = {}) {
  const real = () => value === 'auto' || !value ? auto || '#14161c' : value, dot = h('i', {}), b = h('button', { type: 'button', class: 'swatch ' + cls, title, 'aria-label': title }, glyph ? h('span', {}, glyph) : null, dot);
  const show = () => { dot.style.background = real(); if (alpha != null) dot.style.opacity = Math.max(0.15, alpha); }; show(); b.setColor = v => { value = v; show(); };
  b.addEventListener('click', () => {
    const hex = h('input', { value: real(), maxLength: 7, 'aria-label': 'Hex color', spellcheck: false, oninput: e => { if (/^#[0-9a-f]{6}$/i.test(e.target.value)) set(e.target.value.toLowerCase(), true); } }), nat = h('input', { type: 'color', value: real(), 'aria-label': 'Custom color', oninput: e => { hex.value = e.target.value; set(e.target.value, true); } });
    const cells = PAL.flat().map(c => h('button', { type: 'button', class: c === real() ? 'on' : '', style: { background: c }, 'aria-label': c, onclick: () => { set(c); } })), set = (c, stay) => { value = c; show(); onpick(c); if (!stay) closeMenu(); };
    menu(b, [h('div', { class: 'picker' }, h('div', { class: 'pal' }, cells), h('div', { class: 'row' }, nat, hex, auto ? h('button', { type: 'button', class: 'chip', onclick: () => set('auto') }, 'Auto') : null), alpha != null ? h('label', { class: 'op' }, h('span', {}, 'Opacity'), h('input', { type: 'range', min: 0, max: 1, step: 0.05, value: alpha, oninput: e => { alpha = +e.target.value; show(); pc.textContent = Math.round(alpha * 100) + '%'; onalpha(alpha); } })) : null, alpha != null ? (pc = h('b', { class: 'pc' }, Math.round(alpha * 100) + '%')) : null)], 'pickmenu');
  });
  let pc; return b;
}
