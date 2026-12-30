// Sessions, trades and analytics pages.
import { h, put, icon, ibtn, modal, confirmBox, field, select, usd, pn, api, toast, download, seg, menu } from './ui.js';
import { entryTime, compute, groupBy, rBins, dayKey, sessionOf } from './stats.js';
import { faceSwitch } from './flow/switch.js';
import { modeSwitch } from './live.js';
import { openPicker, logo } from './picker.js';
import { marketById } from './markets.js';
import { NY, DAYS, MONTHS, fmtDate, fmtTime, fmtDur, isoDate } from './time.js';

const UP = '#089981', DN = '#e5484d', BLUE = '#3987e5';
const NS = 'http://www.w3.org/2000/svg';
const s = (tag, at, ...kids) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(at)) if (v != null) e.setAttribute(k, v); e.append(...kids); return e; };
const short = v => { const a = Math.abs(v), g = v < 0 ? '-' : ''; return g + (a >= 1e6 ? (a / 1e6).toFixed(1) + 'M' : a >= 1e4 ? (a / 1e3).toFixed(a >= 1e5 ? 0 : 1).replace(/\.0$/, '') + 'k' : Math.abs(a - Math.round(a)) < 0.001 ? Math.round(a).toLocaleString('en-US') : a.toFixed(1)); };
const niceTicks = (lo, hi, n = 5) => { if (hi === lo) { hi += 1; lo -= 1; } const r = (hi - lo) / n, e = 10 ** Math.floor(Math.log10(r)), f = r / e, st = (f < 1.5 ? 1 : f < 3 ? 2 : f < 7 ? 5 : 10) * e, a = Math.floor(lo / st) * st, out = []; for (let v = a; v < hi + st * 0.999; v += st) out.push(+v.toFixed(8)); return out; };

let tipEl; const tip = (e, value, label) => { tipEl ??= document.body.appendChild(h('div', { class: 'tip' })); tipEl.replaceChildren(h('b', {}, value), ...[].concat(label).map(l => h('span', {}, l))); tipEl.style.display = 'block'; const w = tipEl.offsetWidth; tipEl.style.left = Math.min(innerWidth - w - 8, e.clientX + 14) + 'px'; tipEl.style.top = Math.max(6, e.clientY - 48) + 'px'; }; export const noTip = () => { if (tipEl) tipEl.style.display = 'none'; };

// A card holding a chart that redraws to its width and can switch to a table.
function card(title, draw, table, cls = '') {
  let asTable = false; const body = h('div', { class: 'plot' });
  const go = () => { noTip(); body.replaceChildren(); if (asTable) { const [head, rows] = table(); body.append(h('div', { class: 'tablewrap small' }, h('table', {}, h('thead', {}, h('tr', {}, head.map(x => h('th', {}, x)))), h('tbody', {}, rows.map(r => h('tr', {}, r.map(x => h('td', {}, String(x))))))))); } else draw(body, Math.max(220, body.clientWidth || 300)); };
  const c = h('section', { class: 'card ' + cls }, h('header', {}, h('h3', {}, title), table ? ibtn('list', 'Show as table', e => { asTable = !asTable; e.currentTarget.classList.toggle('on', asTable); go(); }, '', 16) : null), body);
  let w = 0; new ResizeObserver(() => { if (Math.abs(body.clientWidth - w) > 4) { w = body.clientWidth; go(); } }).observe(body);
  return c;
}
const nothing = body => body.append(h('p', { class: 'none' }, 'No closed trades yet'));

function lineChart(body, W, pts, { fmt = usd, H = 230, color = BLUE, area = true, zero } = {}) {
  if (pts.length < 2) return nothing(body);
  const L = 58, R = 14, T = 12, B = 26, vs = pts.map(p => p.v), tk = niceTicks(Math.min(...vs, zero ?? Infinity), Math.max(...vs, zero ?? -Infinity)), lo = tk[0], hi = tk[tk.length - 1];
  const X = i => L + i / (pts.length - 1) * (W - L - R), Y = v => T + (hi - v) / (hi - lo) * (H - T - B), svg = s('svg', { width: W, height: H, role: 'img', 'aria-label': 'Line chart' });
  for (const v of tk) svg.append(s('line', { x1: L, x2: W - R, y1: Y(v), y2: Y(v), class: 'grid' }), s('text', { x: L - 8, y: Y(v) + 4, 'text-anchor': 'end' }, short(v)));
  const n = Math.min(6, pts.length - 1, Math.floor(W / 90)); for (let k = 0; k <= n; k++) { const i = Math.round(k / n * (pts.length - 1)); svg.append(s('text', { x: X(i), y: H - 7, 'text-anchor': k === 0 ? 'start' : k === n ? 'end' : 'middle' }, i === 0 ? 'Start' : fmtDate(NY.date(pts[i].t)))); }
  const d = pts.map((p, i) => (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(p.v).toFixed(1)).join('');
  if (area) svg.append(s('path', { d: d + `L${X(pts.length - 1)} ${Y(zero ?? lo)}L${X(0)} ${Y(zero ?? lo)}Z`, fill: color, opacity: 0.1 }));
  svg.append(s('path', { d, pathLength: 1, class: 'trace', fill: 'none', stroke: color, 'stroke-width': 2, 'stroke-linejoin': 'round' }));
  const hair = s('line', { y1: T, y2: H - B, class: 'hair', visibility: 'hidden' }), dot = s('circle', { r: 4.5, fill: color, class: 'ring', visibility: 'hidden' }); svg.append(hair, dot);
  svg.addEventListener('pointermove', e => { const x = e.clientX - svg.getBoundingClientRect().left, i = Math.max(0, Math.min(pts.length - 1, Math.round((x - L) / (W - L - R) * (pts.length - 1)))), p = pts[i]; for (const [k, v] of [['x1', X(i)], ['x2', X(i)]]) hair.setAttribute(k, v); dot.setAttribute('cx', X(i)); dot.setAttribute('cy', Y(p.v)); hair.setAttribute('visibility', 'visible'); dot.setAttribute('visibility', 'visible'); tip(e, fmt(p.v), p.t ? [`Trade ${i}, ${fmtDate(NY.date(p.t))}`, p.trade ? `${usd(p.trade.pnl, true)} ${p.trade.side}` : ''] : 'Start'); });
  svg.addEventListener('pointerleave', () => { noTip(); hair.setAttribute('visibility', 'hidden'); dot.setAttribute('visibility', 'hidden'); });
  body.append(svg);
}
// Columns around a zero line. rows: {key, v, info, color?}
function columns(body, W, rows, { H = 230, fmt = v => usd(v, true) } = {}) {
  if (!rows.some(r => r.v)) return nothing(body);
  const L = 52, R = 8, T = 12, B = 28, vs = rows.map(r => r.v), tk = niceTicks(Math.min(0, ...vs), Math.max(0, ...vs), 4), lo = tk[0], hi = tk[tk.length - 1], bw = (W - L - R) / rows.length, w = Math.min(24, bw - 2), Y = v => T + (hi - v) / (hi - lo) * (H - T - B);
  const svg = s('svg', { width: W, height: H, role: 'img', 'aria-label': 'Column chart' });
  for (const v of tk) svg.append(s('line', { x1: L, x2: W - R, y1: Y(v), y2: Y(v), class: v === 0 ? 'zero' : 'grid' }), s('text', { x: L - 8, y: Y(v) + 4, 'text-anchor': 'end' }, short(v)));
  const every = Math.ceil((Math.max(...rows.map(r => r.key.length)) * 7.5 + 8) / bw);
  rows.forEach((r, i) => {
    const cx = L + bw * (i + 0.5), x = cx - w / 2, y0 = Y(0), y1 = Y(r.v), k = Math.min(4, Math.abs(y1 - y0), w / 2), g = r.v >= 0 ? 1 : -1, q = s('g', { class: 'bar', tabindex: r.v ? 0 : null });
    if (r.v) q.append(s('path', { d: `M${x} ${y0}V${y1 + k * g}Q${x} ${y1} ${x + k} ${y1}H${x + w - k}Q${x + w} ${y1} ${x + w} ${y1 + k * g}V${y0}Z`, fill: r.color || (r.v >= 0 ? UP : DN), class: r.v >= 0 ? 'rise' : 'fall', style: `animation-delay:${Math.min(i * 14, 260)}ms` }));
    q.append(s('rect', { x: L + bw * i, y: T, width: bw, height: H - T - B, fill: 'transparent' }));
    const show = e => { const b = q.getBoundingClientRect(); tip(e.clientX ? e : { clientX: b.x, clientY: b.y + 50 }, fmt(r.v), [r.key, r.info].filter(Boolean)); }; q.addEventListener('pointermove', show); q.addEventListener('focus', show); q.addEventListener('pointerleave', noTip); q.addEventListener('blur', noTip);
    svg.append(q); if (i % every === 0) svg.append(s('text', { x: cx, y: H - 9, 'text-anchor': 'middle' }, r.key));
  });
  body.append(svg);
}
// Monthly gross loss and gain on one line per month.
function months(body, W, trades) {
  const g = groupBy(trades, t => dayKey(t.closeT).slice(0, 7)).sort((a, b) => a.key < b.key ? -1 : 1).slice(-6); if (!g.length) return nothing(body);
  const rows = g.map(m => { const a = trades.filter(t => dayKey(t.closeT).startsWith(m.key)); return { key: MONTHS[+m.key.slice(5) - 1] + ' ' + m.key.slice(2, 4), up: a.filter(t => t.pnl > 0).reduce((x, t) => x + t.pnl, 0), dn: a.filter(t => t.pnl < 0).reduce((x, t) => x + t.pnl, 0), pnl: m.pnl, n: m.n }; });
  const H = 230, L = 56, R = 14, T = 10, B = 26, tk = niceTicks(Math.min(0, ...rows.map(r => r.dn)), Math.max(0, ...rows.map(r => r.up)), 4), lo = tk[0], hi = tk[tk.length - 1], X = v => L + (v - lo) / (hi - lo) * (W - L - R), rh = (H - T - B) / rows.length, bh = Math.min(24, rh * 0.7), svg = s('svg', { width: W, height: H, role: 'img', 'aria-label': 'Monthly gains and losses' });
  for (const v of tk) svg.append(s('line', { x1: X(v), x2: X(v), y1: T, y2: H - B, class: v === 0 ? 'zero' : 'grid' }), s('text', { x: X(v), y: H - 8, 'text-anchor': 'middle' }, short(v)));
  rows.forEach((r, i) => { const y = T + rh * (i + 0.5) - bh / 2, q = s('g', { class: 'bar' }); if (r.dn) q.append(s('rect', { x: X(r.dn), y, width: Math.max(1, X(0) - X(r.dn) - 1), height: bh, rx: 3, fill: DN })); if (r.up) q.append(s('rect', { x: X(0) + 1, y, width: Math.max(1, X(r.up) - X(0) - 1), height: bh, rx: 3, fill: UP })); q.append(s('rect', { x: L, y: T + rh * i, width: W - L - R, height: rh, fill: 'transparent' })); q.addEventListener('pointermove', e => tip(e, usd(r.pnl, true), [`${r.key}, ${r.n} trades`, `Gains ${usd(r.up)}, losses ${usd(r.dn)}`])); q.addEventListener('pointerleave', noTip); svg.append(s('text', { x: L - 10, y: y + bh / 2 + 4, 'text-anchor': 'end' }, r.key), q); });
  body.append(svg);
}
const tile = (label, value, sub, cls) => h('div', { class: 'tile' }, h('span', {}, label), h('b', { class: cls || '' }, value), sub ? h('small', {}, sub) : null);
const pct = v => v.toFixed(1).replace(/\.0$/, '') + '%', pf = v => v === Infinity ? '∞' : v.toFixed(2);
const wd = trades => { const g = groupBy(trades, t => DAYS[new Date(dayKey(t.closeT) + 'T00:00Z').getUTCDay()], ['Mon', 'Tue', 'Wed', 'Thu', 'Fri']); return g.map(r => ({ key: r.key, v: r.pnl, info: `${r.n} trades, ${pct(r.winRate)} won`, raw: r })); };
const grpTable = (rows, name) => [[name, 'Trades', 'Win rate', 'P&L'], rows.map(r => [r.key, r.raw.n, pct(r.raw.winRate), usd(r.raw.pnl)])];
const eqTable = st => [['Date', 'P&L', 'Balance'], st.equity.slice(1).map(p => [isoDate(NY.date(p.t)), usd(p.trade.pnl), usd(p.v)])];

export const shell = (app, tab, ...content) => h('div', { class: 'shell' }, h('nav', { class: 'top' }, h('a', { class: 'logo', href: '#/sessions' }, icon('candles', 22), 'Backtest Replay'), ...[['sessions', 'Sessions', 'list'], ['trades', 'Trades', 'journal'], ['analytics', 'Analytics', 'chart']].map(([k, t, i]) => h('a', { href: '#/' + k, class: 'tab' + (k === tab ? ' on' : ''), 'aria-current': k === tab ? 'page' : null }, icon(i, 17), t)), h('span', { class: 'sp' }), modeSwitch(app), faceSwitch(), ibtn('moon', 'Light or dark interface', () => app.toggleTheme()), ibtn('settings', 'Settings', () => app.openSettings())), h('main', {}, content));

// A usual spread to start with, in pips or points.
export const usualSpread = id => ({ EURUSD: 0.2, NAS100: 1.5, SPX500: 0.5, US30: 2.5, GER40: 1.5, UK100: 1.5, JP225: 8, XAUUSD: 2, XAGUSD: 2, XPTUSD: 20, XAUEUR: 4, WTI: 3, BRENT: 3, NATGAS: 4, BTCUSD: 15, ETHUSD: 15 })[id] ?? (marketById(id)?.major ? 0.4 : 1.2);
const span = m => m.sections ? m.sections.m1 : m;
export function sessionForm(app, ses, sym = 'EURUSD') {
  let m = app.metaOf(ses?.symbol || sym) || app.meta, a = span(m), d0 = isoDate(new Date((a.from + 7 * 86400) * 1000)), d1 = isoDate(new Date(a.to * 1000)), fresh = !ses;
  const v = ses ? { name: ses.name, balance: ses.balance, start: isoDate(NY.date(ses.start)), end: isoDate(NY.date(ses.end)), spread: ses.spread / m.pip, commission: ses.commission, leverage: ses.leverage } : { name: 'Session ' + (app.list.length + 1), balance: 50000, start: isoDate(new Date((a.to - 365 * 86400) * 1000)), end: d1, spread: usualSpread(m.symbol), commission: 0, leverage: 100 };
  const inp = (k, type, props) => h('input', { type, value: v[k], oninput: e => { v[k] = type === 'number' ? +e.target.value : e.target.value; }, ...props });
  const start = inp('start', 'date', { min: d0, max: d1 }), err = h('p', { class: 'err', role: 'alert' });
  const spread = inp('spread', 'number', { min: 0, step: 0.1 }), unit = h('span', {}, `Spread (${m.word})`), mk = h('button', { type: 'button', class: 'mkbtn', 'aria-label': 'Market', onclick: () => openPicker({ title: 'Choose a market', current: m.symbol, list: app.metas.map(x => marketById(x.symbol)), side: id => app.years(id), pick: id => { m = app.metaOf(id); a = span(m); v.spread = usualSpread(id); spread.value = v.spread; unit.textContent = `Spread (${m.word})`; show(); d0 = isoDate(new Date((a.from + 7 * 86400) * 1000)); d1 = isoDate(new Date(a.to * 1000)); start.min = d0; start.max = d1; if (v.start < d0) { v.start = d0; start.value = d0; } } }) }), show = () => put(mk, logo(m.symbol), h('b', {}, m.symbol), h('small', {}, m.description), icon('down', 14)); show();
  const setS = t => { v.start = isoDate(new Date(t * 1000)); start.value = v.start; };
  return new Promise(res => {
    let out = null;
    modal(fresh ? 'New session' : 'Session settings', h('div', { class: 'form' }, field('Name', inp('name', 'text', { autofocus: true, maxLength: 60 })), h('div', { class: 'field' }, h('span', {}, 'Market'), fresh ? mk : h('input', { value: `${m.symbol}, ${m.description}`, disabled: true })),
      field('Starting balance ($)', inp('balance', 'number', { min: 100, step: 1000, disabled: !fresh && ses.engine.closed.length + ses.engine.positions.length > 0 })), field('Leverage', select([30, 50, 100, 200, 500].map(x => [x, '1:' + x]), v.leverage, x => { v.leverage = +x; })),
      field('Start date', start), field('End date', inp('end', 'date', { min: d0, max: d1 })),
      fresh ? h('div', { class: 'row wide' }, h('span', { class: 'dim' }, 'Start from'), ...[['The beginning', () => a.from + 7 * 86400], ['3 years back', () => a.to - 3 * 365 * 86400], ['1 year back', () => a.to - 365 * 86400], ['3 months back', () => a.to - 91 * 86400]].map(([t, x]) => h('button', { type: 'button', class: 'chip', onclick: () => setS(Math.max(a.from + 7 * 86400, x())) }, t)), h('button', { type: 'button', class: 'chip', onclick: () => setS(a.from + 7 * 86400 + Math.random() * (a.to - a.from - 97 * 86400)) }, icon('dice', 15), 'Random')) : null,
      h('label', { class: 'field' }, unit, spread, h('small', {}, 'Paid on every trade. 0 for none')), field('Commission ($ per lot, round trip)', inp('commission', 'number', { min: 0, step: 0.5 })), err),
    { width: 560, onclose: () => res(out), actions: [['Cancel', null], [fresh ? 'Create and open' : 'Save', () => {
      const S = Date.parse(v.start + 'T00:00Z') / 1000, E = Date.parse(v.end + 'T00:00Z') / 1000;
      const bad = !v.name.trim() ? 'Give the session a name' : !(S >= 0 && E >= 0) ? 'Pick both dates' : S < Date.parse(d0 + 'T00:00Z') / 1000 || E > Date.parse(d1 + 'T00:00Z') / 1000 ? `Data covers ${d0} to ${d1}` : S >= E ? 'The end date must be after the start date' : !(v.balance >= 100) ? 'Balance must be at least $100' : !(v.spread >= 0 && v.commission >= 0) ? 'Spread and commission cannot be negative' : null;
      if (bad) { err.textContent = bad; return false; }
      out = { ...(ses ? {} : { symbol: m.symbol }), name: v.name.trim(), balance: v.balance, spread: +(v.spread * m.pip).toFixed(7), commission: v.commission, leverage: v.leverage, start: NY.toUtc(S), end: Math.min(NY.toUtc(E + 86400 - 7 * 3600), a.to + 60) };
    }, 'primary']] });
  });
}

export function sessionsPage(app) {
  const list = app.list; let cur = list.find(x => x.id === app.settings.lastSession) || list[0];
  const create = async () => { const f = await sessionForm(app); if (f) app.createSession(f); };
  if (!cur) return shell(app, 'sessions', h('div', { class: 'empty' }, icon('candles', 44), h('h1', {}, 'Start your first backtest'), h('p', {}, `${app.metas.length} markets are ready, with one-minute candles from ${fmtDate(new Date(span(app.meta).from * 1000))} to ${fmtDate(new Date(span(app.meta).to * 1000))}.`), h('button', { class: 'btn primary big', onclick: create }, icon('plus', 18), 'New session')));
  const st = compute(cur.engine.closed, cur.balance), N = t => fmtDate(NY.date(t)), prog = Math.max(0, Math.min(1, (cur.now - cur.start) / (cur.end - cur.start))), W = wd(st.trades);
  const note = h('textarea', { placeholder: 'What are you testing in this session?', value: cur.notes || '', onchange: async e => { cur.notes = e.target.value; await app.patchSession(cur.id, x => { x.notes = e.target.value; }); toast('Description saved'); } });
  return shell(app, 'sessions', h('div', { class: 'page' },
    h('div', { class: 'bar-row' }, field('Select session', select(list.map(x => [x.id, `${x.name}, ${x.symbol}  (${usd(x.engine.balance)})`]), cur.id, v => { app.settings.lastSession = v; app.saveSettings(); app.route(); })), h('span', { class: 'sp' }), h('button', { class: 'btn primary', onclick: create }, icon('plus', 17), 'New session'), h('a', { class: 'btn', href: '#/analytics' }, 'Analytics'), h('button', { class: 'btn ghost', onclick: async () => { const f = await sessionForm(app, cur); if (f) { await app.patchSession(cur.id, x => { Object.assign(x, f); if (!x.engine.closed.length && !x.engine.positions.length && !x.engine.orders.length) { x.engine.balance = f.balance; x.snaps = []; } x.now = Math.max(x.start, Math.min(x.end, x.now)); }); app.route(); } } }, 'Session settings'), h('button', { class: 'btn danger', onclick: async () => { if (await confirmBox('Delete session?', `"${cur.name}" with ${cur.engine.closed.length} trades and all its drawings will be deleted. This cannot be undone.`, 'Delete session', true)) { await api('sessions/' + cur.id, 'DELETE'); app.list = app.list.filter(x => x !== cur); app.route(); toast('Session deleted'); } } }, 'Delete session')),
    h('div', { class: 'cards hero' }, h('section', { class: 'card' }, h('div', { class: 'hero-row' }, h('div', {}, h('h1', {}, cur.name), h('p', { class: 'dim' }, `${cur.symbol}, 1:${cur.leverage}, spread ${+(cur.spread / (app.metaOf(cur.symbol)?.pip || 0.0001)).toFixed(2)} ${app.metaOf(cur.symbol)?.word || 'pips'}`)), h('div', { class: 'right' }, h('span', { class: 'dim' }, 'Account balance'), h('strong', {}, usd(cur.engine.balance)))), h('p', {}, `${N(cur.start)} to ${N(cur.end)}`, h('span', { class: 'badge' }, `Replay is at ${N(cur.now)}, ${Math.max(0, Math.round((cur.end - cur.now) / 86400))} days left`)), h('div', { class: 'meter' }, h('i', { style: { width: prog * 100 + '%' } })), h('a', { class: 'btn primary', href: '#/chart/' + cur.id }, 'Go to chart', icon('play', 15))), h('section', { class: 'card' }, h('header', {}, h('h3', {}, 'Description')), note)),
    h('div', { class: 'cards three' }, card('Equity', (b, w) => lineChart(b, w, st.equity), () => eqTable(st)), card('Monthly performance', (b, w) => months(b, w, st.trades)), card('Performance by weekday', (b, w) => columns(b, w, W), () => grpTable(W, 'Day'))),
    h('div', { class: 'tiles' }, tile('Total P&L', usd(st.net), pct(st.netPct), pn(st.net)), tile('Win rate', pct(st.winRate), `${st.wins} of ${st.n} trades`), tile('Risk/reward', st.rr.toFixed(2), 'Average win ÷ average loss'), tile('Average month', usd(st.perMonth), null, pn(st.perMonth)), tile('Average week', usd(st.perWeek), null, pn(st.perWeek)), tile('Average day', usd(st.perDay), null, pn(st.perDay)))));
}

const allTrades = app => app.list.flatMap(x => x.engine.closed.map(t => ({ ...t, ses: x })));
function filters(app, on, go) {
  const F = app.filters ??= { ses: 'all', side: 'all', tag: 'all', kz: 'all', range: 'all' }, all = allTrades(app); F.sym ??= 'all'; if (F.sym !== 'all' && !app.list.some(x => x.symbol === F.sym)) F.sym = 'all'; if (F.ses !== 'all' && !app.list.some(x => x.id === F.ses)) F.ses = 'all';
  const last = Math.max(0, ...all.map(t => t.closeT)), names = app.settings.sessions.map(x => x.name), set = k => v => { F[k] = v; go(); };
  const rows = all.filter(t => (F.sym === 'all' || t.ses.symbol === F.sym) && (F.ses === 'all' || t.ses.id === F.ses) && (F.side === 'all' || t.side === F.side) && (F.tag === 'all' || (t.tag || 'Untagged') === F.tag) && (F.kz === 'all' || sessionOf(entryTime(t), app.settings.sessions) === F.kz) && (F.range === 'all' || t.closeT > last - F.range * 86400));
  const S = (label, opts, k) => select(opts, F[k], set(k), { 'aria-label': label, title: label });
  return [rows, h('div', { class: 'bar-row' }, S('Period', [['all', 'All dates'], [7, 'Last 7 days'], [30, 'Last 30 days'], [90, 'Last 90 days'], [365, 'Last year']], 'range'), S('Market', [['all', 'All markets'], ...new Set(app.list.map(x => x.symbol))], 'sym'), S('Backtest', [['all', 'All backtests'], ...app.list.map(x => [x.id, x.name])], 'ses'), S('Direction', [['all', 'Long and short'], ['buy', 'Long'], ['sell', 'Short']], 'side'), S('Trading session', [['all', 'All trading sessions'], ...names, 'Other'], 'kz'), S('Setup', [['all', 'All setups'], ...new Set(all.map(t => t.tag || 'Untagged'))], 'tag'), h('span', { class: 'sp' }), on)];
}
export function editTrade(app, t, sesId, done) {
  const v = { tag: t.tag || '', note: t.note || '', rating: t.rating || 0 }, P = p => p == null ? 'None' : p.toFixed(app.digits(app.list.find(x => x.id === sesId)?.symbol)), D = x => `${fmtDate(NY.date(x))} ${fmtTime(NY.date(x))}`;
  modal(`Trade ${t.id}: ${t.side === 'buy' ? 'Long' : 'Short'} ${t.lots.toFixed(2)}`, h('div', { class: 'form' }, h('dl', { class: 'facts wide' }, [['P&L', h('b', { class: pn(t.pnl) }, usd(t.pnl, true))], ['Result', t.r == null ? 'No stop set' : t.r + ' R'], ['Entry', `${P(t.entry)}, ${D(t.openT)}`], ['Exit', `${P(t.exit)}, ${D(t.closeT)}`], ['Closed by', t.reason], ['Held', fmtDur(t.closeT - t.openT)], ['Stop loss', P(t.sl)], ['Take profit', P(t.tp)], ['Best open profit', usd(t.mfe)], ['Worst open loss', usd(-t.mae)]].map(([a, b]) => h('div', {}, h('dt', {}, a), h('dd', {}, b)))),
    field('Setup', select([['', 'Untagged'], ...new Set([...app.settings.tags, v.tag].filter(Boolean))], v.tag, x => { v.tag = x; })), field('Rating', seg([1, 2, 3, 4, 5].map(x => [x, String(x)]), v.rating, x => { v.rating = x; }, 'Rating')), h('div', { class: 'wide' }, field('Notes', h('textarea', { rows: 4, value: v.note, placeholder: 'What did you see? What would you do differently?', oninput: e => { v.note = e.target.value; } })))),
  { width: 560, actions: [['Cancel', null], ['Save', async () => { Object.assign(t, v); await app.patchTrade(sesId, t.id, v); done?.(); }, 'primary']] });
}
export function tradesPage(app) {
  const go = () => app.route(), D = t => { const d = NY.date(t); return `${isoDate(d)} ${fmtTime(d)}`; };
  const csv = () => { const q = x => { x = String(x ?? ''); if (/^[=+\-@\t]/.test(x) && isNaN(x)) x = "'" + x; return /[",\n]/.test(x) ? `"${x.replace(/"/g, '""')}"` : x; }, head = ['backtest', 'market', 'id', 'side', 'lots', 'open_ny', 'entry', 'close_ny', 'exit', 'stop', 'target', 'pnl', 'r', 'fees', 'mfe', 'mae', 'closed_by', 'trading_session', 'setup', 'rating', 'notes']; download('trades.csv', new Blob([[head, ...rows.map(t => [t.ses.name, t.ses.symbol, t.id, t.side, t.lots, D(t.openT), t.entry, D(t.closeT), t.exit, t.sl, t.tp, t.pnl, t.r, t.fees, t.mfe, t.mae, t.reason, sessionOf(entryTime(t), app.settings.sessions), t.tag, t.rating || '', t.note])].map(r => r.map(q).join(',')).join('\n')], { type: 'text/csv' })); };
  const [rows, bar] = filters(app, h('button', { class: 'btn', onclick: csv }, icon('export', 16), 'Export CSV'), go); rows.sort((a, b) => b.closeT - a.closeT);
  let shown = 200; const body = h('tbody'), more = h('button', { class: 'btn', onclick: () => { shown += 200; fill(); } }, 'Show more');
  const fill = () => { body.replaceChildren(...rows.slice(0, shown).map(t => h('tr', { class: 'click', tabindex: 0, onclick: () => editTrade(app, t, t.ses.id, go), onkeydown: e => { if (e.key === 'Enter') editTrade(app, t, t.ses.id, go); } }, h('td', {}, D(t.openT)), h('td', {}, t.ses.symbol), h('td', {}, t.ses.name), h('td', {}, h('span', { class: 'side ' + t.side }, t.side === 'buy' ? 'Long' : 'Short')), h('td', { class: 'num' }, t.lots.toFixed(2)), h('td', { class: 'num' }, t.entry.toFixed(app.digits(t.ses.symbol))), h('td', { class: 'num' }, t.exit.toFixed(app.digits(t.ses.symbol))), h('td', { class: 'num ' + pn(t.pnl) }, usd(t.pnl, true)), h('td', { class: 'num' }, t.r == null ? '' : t.r.toFixed(2)), h('td', {}, t.reason), h('td', {}, sessionOf(entryTime(t), app.settings.sessions)), h('td', {}, t.tag || ''), h('td', {}, h('button', { class: 'chip', onclick: e => { e.stopPropagation(); app.viewTrade = t.openT; location.hash = '#/chart/' + t.ses.id; } }, 'View on chart'))))); more.style.display = rows.length > shown ? '' : 'none'; };
  fill();
  return shell(app, 'trades', h('div', { class: 'page' }, bar, rows.length ? h('div', { class: 'card tablewrap' }, h('table', {}, h('thead', {}, h('tr', {}, ['Opened (New York)', 'Market', 'Backtest', 'Side', 'Lots', 'Entry', 'Exit', 'P&L', 'R', 'Closed by', 'Session', 'Setup', ''].map((x, i) => h('th', { class: i > 3 && i < 9 ? 'num' : '' }, x)))), body)) : h('div', { class: 'empty' }, h('h1', {}, 'No trades here'), h('p', {}, 'Closed trades show up on this page. Change the filters or place a trade on the chart.')), more));
}

export function analyticsPage(app) {
  const go = () => app.route(), [rows, bar] = filters(app, null, go), ses = app.filters.ses === 'all' ? app.list.filter(x => rows.some(t => t.ses === x)) : app.list.filter(x => x.id === app.filters.ses);
  const st = compute(rows, ses.reduce((a, x) => a + x.balance, 0) || 0); if (!rows.length) return shell(app, 'analytics', h('div', { class: 'page' }, bar, h('div', { class: 'empty' }, icon('chart', 44), h('h1', {}, 'Nothing to analyse yet'), h('p', {}, 'Close at least one trade, or loosen the filters.'))));
  const mk = (g, f = x => x) => g.map(r => ({ key: f(r.key), v: r.pnl, raw: r, info: `${r.n} trades, ${pct(r.winRate)} won` })), T = st.trades, kz = app.settings.sessions;
  const byKz = mk(groupBy(T, t => sessionOf(entryTime(t), kz), kz.map(x => x.name))), byDay = wd(T), byHour = mk(groupBy(T, t => NY.date(entryTime(t)).getUTCHours(), [...Array(24).keys()]), String), byMon = mk(groupBy(T, t => dayKey(t.closeT).slice(0, 7)).sort((a, b) => a.key < b.key ? -1 : 1), k => MONTHS[+k.slice(5) - 1] + " '" + k.slice(2, 4));
  const HB = [['< 15m', 900], ['15m-1h', 3600], ['1-4h', 14400], ['4-24h', 86400], ['> 1d', 1e12]], byHold = mk(groupBy(T, t => HB.find(b => t.closeT - t.openT < b[1])[0], HB.map(b => b[0])));
  const R = rBins(T).map(b => ({ key: b.key, v: b.n, color: b.neg ? DN : UP, info: 'R multiple', raw: b })), tags = groupBy(T, t => t.tag || 'Untagged').sort((a, b) => b.pnl - a.pnl), sides = groupBy(T, t => t.side === 'buy' ? 'Long' : 'Short', ['Long', 'Short']);
  const tbl = (title, g, name) => h('section', { class: 'card' }, h('header', {}, h('h3', {}, title)), h('div', { class: 'tablewrap small' }, h('table', {}, h('thead', {}, h('tr', {}, [name, 'Trades', 'Win rate', 'Avg R', 'P&L'].map((x, i) => h('th', { class: i ? 'num' : '' }, x)))), h('tbody', {}, g.map(r => h('tr', {}, h('td', {}, r.key), h('td', { class: 'num' }, r.n), h('td', { class: 'num' }, pct(r.winRate)), h('td', { class: 'num' }, r.avgR.toFixed(2)), h('td', { class: 'num ' + pn(r.pnl) }, usd(r.pnl, true))))))));
  const facts = [['Gross profit', usd(st.grossWin)], ['Gross loss', usd(-st.grossLoss)], ['Average win', usd(st.avgWin)], ['Average loss', usd(st.avgLoss)], ['Best trade', usd(st.best, true)], ['Worst trade', usd(st.worst, true)], ['Longest win streak', st.winStreak], ['Longest loss streak', st.lossStreak], ['Average hold, wins', fmtDur(st.holdWin)], ['Average hold, losses', fmtDur(st.holdLoss)], ['Green / red days', `${st.daysGreen} / ${st.daysRed}`], ['Breakeven trades', st.be], ['Commission paid', usd(st.fees)], ['Recovery factor', st.dd ? st.recovery.toFixed(2) : 'No drawdown'], ['Sharpe (daily, yearly scaled)', st.days.size > 1 ? st.sharpe.toFixed(2) : 'Needs 2+ days'], ['Total R', st.nR ? st.totalR.toFixed(2) + ' R' : 'No stops set']];
  return shell(app, 'analytics', h('div', { class: 'page' }, bar,
    h('div', { class: 'tiles eight' }, tile('Net P&L', usd(st.net), pct(st.netPct), pn(st.net)), tile('Win rate', pct(st.winRate), `${st.wins} won, ${st.losses} lost`), tile('Profit factor', pf(st.pf), 'Gross profit ÷ gross loss'), tile('Risk/reward', st.rr.toFixed(2), 'Average win ÷ average loss'), tile('Expectancy', usd(st.expectancy, true), 'Per trade', pn(st.expectancy)), tile('Average R', st.nR ? st.avgR.toFixed(2) : 'None', st.nR ? `${st.nR} trades with a stop` : 'No stops set'), tile('Max drawdown', pct(st.ddPct), usd(st.dd) + ', closed trades'), tile('Trades', String(st.n), `${(st.n / Math.max(1, st.days.size)).toFixed(1)} per trading day`)),
    st.n < 30 ? h('p', { class: 'hint' }, `Only ${st.n} trade${st.n === 1 ? '' : 's'} so far. Win rate and profit factor swing a lot below about 100 trades, so treat them as early signs.`) : null,
    h('div', { class: 'cards two-one' }, card('Equity curve', (b, w) => lineChart(b, w, st.equity, { H: 280 }), () => eqTable(st)), calendar(st)),
    h('div', { class: 'cards three' }, card('Drawdown from peak (%)', (b, w) => lineChart(b, w, st.equity.map(p => ({ ...p, v: p.dd })), { fmt: v => v.toFixed(2) + '%', color: DN, zero: 0 }), () => [['Date', 'Drawdown'], st.equity.slice(1).map(p => [isoDate(NY.date(p.t)), p.dd.toFixed(2) + '%'])]), card('P&L by trading session', (b, w) => columns(b, w, byKz), () => grpTable(byKz, 'Session')), card('P&L by weekday', (b, w) => columns(b, w, byDay), () => grpTable(byDay, 'Day')),
      card('P&L by entry hour (New York)', (b, w) => columns(b, w, byHour), () => grpTable(byHour.filter(r => r.raw.n), 'Hour')), card('P&L by month', (b, w) => columns(b, w, byMon), () => grpTable(byMon, 'Month')), card('P&L by holding time', (b, w) => columns(b, w, byHold), () => grpTable(byHold, 'Held')), card('Trades by R result', (b, w) => columns(b, w, R, { fmt: v => v + ' trades' }), () => [['R', 'Trades'], R.map(r => [r.key, r.v])]), tbl('Setups', tags, 'Setup'), tbl('Long and short', sides, 'Direction')),
    h('section', { class: 'card' }, h('header', {}, h('h3', {}, 'More numbers')), h('dl', { class: 'facts' }, facts.map(([a, b]) => h('div', {}, h('dt', {}, a), h('dd', {}, String(b))))))));
}
function calendar(st) {
  const keys = [...st.days.keys()].sort(); let [y, m] = keys[keys.length - 1].split('-').map(Number); m--;
  const c = h('section', { class: 'card' }), max = Math.max(...[...st.days.values()].map(d => Math.abs(d.pnl)));
  const draw = () => {
    const first = new Date(Date.UTC(y, m, 1)), pad = (first.getUTCDay() + 6) % 7, n = new Date(Date.UTC(y, m + 1, 0)).getUTCDate(), pre = `${y}-${String(m + 1).padStart(2, '0')}`; let sum = 0; const cells = [];
    for (let i = 0; i < pad; i++) cells.push(h('i')); for (let d = 1; d <= n; d++) { const q = st.days.get(`${pre}-${String(d).padStart(2, '0')}`); if (q) sum += q.pnl; cells.push(h('div', { class: 'day', style: q ? { background: `rgba(${q.pnl >= 0 ? '8,153,129' : '229,72,77'},${0.18 + 0.5 * Math.abs(q.pnl) / (max || 1)})` } : null, title: q ? `${usd(q.pnl, true)}, ${q.n} trades` : null }, h('span', {}, d), q ? h('b', {}, (q.pnl >= 0 ? '+' : '') + short(Math.round(q.pnl))) : null)); }
    const step = k => () => { m += k; if (m < 0) { m = 11; y--; } if (m > 11) { m = 0; y++; } draw(); };
    c.replaceChildren(h('header', {}, h('h3', {}, `${MONTHS[m]} ${y}`), h('span', { class: 'dim' }, usd(sum, true)), h('span', { class: 'sp' }), ibtn('back', 'Previous month', step(-1), '', 16), ibtn('back', 'Next month', step(1), 'flip', 16)), h('div', { class: 'cal' }, ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(x => h('em', {}, x)), cells));
  };
  draw(); return c;
}
