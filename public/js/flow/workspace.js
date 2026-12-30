// Draws a layout tree: panels, borders between them, dragging a panel onto another one to swap them.
import { h, put, ibtn, menu } from '../ui.js';
import { anim, tween, flip } from '../motion.js';
import { visible, drag, swap, leaves, WORKSPACES } from './layout.js';
import { PANELS } from './panels.js';
import { OWN } from './link.js';

export class Workspace {
  constructor(flow, host) { this.flow = flow; this.host = host; this.live = new Map(); this.id = null; }
  get L() { return this.flow.S.layouts[this.id]; }
  open(id) { this.clear(); this.id = id; this.render(); anim(this.host, [{ opacity: 0.15 }, { opacity: 1 }], 200); }
  clear() { for (const p of this.live.values()) p.view?.destroy?.(); this.live.clear(); put(this.host); }
  panel(id) {
    let p = this.live.get(id); if (p) return p;
    const d = PANELS[id], tools = h('div', { class: 'ptools' }), body = h('div', { class: 'pbody' });
    const head = h('header', { class: 'phead', title: null }, h('h2', {}, d.title), tools, h('span', { class: 'sp' }), ibtn('more', `${d.title}, options`, e => this.options(id, e.currentTarget), 'pmore', 16));
    const el = h('section', { class: 'panel p-' + id, 'aria-label': d.title, 'data-k': id, 'data-panel': id }, head, body);
    this.live.set(id, p = { el, body, tools, head }); this.grab(id, head); head.ondblclick = e => { if (!e.target.closest('button,input,select')) this.enlarge(id); };
    p.view = d.build ? d.build(this.flow, p) : null; if (!p.view) body.append(h('p', { class: 'soon' }, d.hint)); return p;
  }
  render() {
    const { tree, hidden, max } = this.L, show = max ? x => x === max : x => !hidden.includes(x), t = visible(tree, show);
    const make = n => {
      if (typeof n === 'string') return this.panel(n).el;
      const box = h('div', { class: 'lay l' + n.dir }), sum = n.from.reduce((a, i) => a + n.src.w[i], 0) || 1;
      n.kids.forEach((k, i) => { const el = make(k), c = h('div', { class: 'fcell', style: { flexGrow: n.src.w[n.from[i]] / sum } }, el); if (i) box.append(this.border(n, i - 1, box)); box.append(c); }); return box;
    };
    const next = t ? make(t) : h('div', { class: 'empty' }, h('p', {}, 'All panels are hidden.'), h('button', { class: 'btn', onclick: () => this.reset() }, 'Show them again'));
    const keep = new Set(t ? leaves(t) : []); put(this.host, next);
    for (const [id, p] of this.live) if (!keep.has(id)) { p.view?.destroy?.(); this.live.delete(id); }
  }
  border(n, i, box) {
    const row = n.dir === 'row', a = n.from[i], b = n.from[i + 1], W = n.src, cells = () => [...box.children].filter(x => x.classList.contains('fcell'));
    const apply = () => { const sum = n.from.reduce((s, k) => s + W.w[k], 0); cells().forEach((c, k) => { c.style.flexGrow = W.w[n.from[k]] / sum; }); };
    // a and b are neighbours on the screen, but a hidden panel may lie between them in the stored shares.
    const move = (from, by) => { const [x, y] = drag([from[a], from[b]], 0, by); W.w[a] = x; W.w[b] = y; apply(); };
    const e = h('div', { class: 'bord l' + n.dir, role: 'separator', tabindex: 0, 'aria-label': 'Resize panels', 'aria-orientation': row ? 'vertical' : 'horizontal' });
    e.onpointerdown = d => {
      if (d.button) return; d.preventDefault(); e.setPointerCapture(d.pointerId); const from = [...W.w], sum = n.from.reduce((s, k) => s + from[k], 0), len = (row ? box.clientWidth : box.clientHeight) || 1, at = row ? d.clientX : d.clientY; e.classList.add('held'); document.body.classList.add('resizing');
      e.onpointermove = m => move(from, ((row ? m.clientX : m.clientY) - at) / len * sum);
      e.onpointerup = e.onpointercancel = () => { e.onpointermove = null; e.classList.remove('held'); document.body.classList.remove('resizing'); this.flow.save(); };
    };
    e.ondblclick = () => { const from = [...W.w], half = (from[a] + from[b]) / 2 - from[a]; tween(200, k => move(from, half * k), () => this.flow.save()); };
    e.onkeydown = v => { const q = row ? { ArrowLeft: -1, ArrowRight: 1 }[v.key] : { ArrowUp: -1, ArrowDown: 1 }[v.key]; if (!q) return; v.preventDefault(); v.stopPropagation(); move([...W.w], q * 0.02); this.flow.save(); }; return e;
  }
  change(fn) { flip(this.host, () => { fn(); this.render(); }); this.flow.save(); }
  swap(a, b) { if (a !== b) this.change(() => { this.L.tree = swap(this.L.tree, a, b); }); }
  enlarge(id) { this.change(() => { this.L.max = this.L.max ? null : id; }); }
  hide(id) { this.change(() => { this.L.max = null; this.L.hidden.push(id); }); }
  show(id) { this.change(() => { this.L.max = null; this.L.hidden = this.L.hidden.filter(x => x !== id); }); }
  reset() { this.change(() => { this.flow.S.layouts[this.id] = { tree: structuredClone(WORKSPACES[this.id].tree), hidden: [], max: null }; }); }
  options(id, at) {
    if (this.flow.win) { const m = this.live.get(id)?.view?.menu?.() || []; return menu(at, [...m, m.length ? '-' : null, { label: 'Back to the main window', icon: 'back', act: () => close() }]); }
    const L = this.L, others = leaves(L.tree).filter(x => x !== id && !L.hidden.includes(x)), extra = this.live.get(id)?.view?.menu?.() || [];
    menu(at, [...extra, extra.length ? '-' : null, { label: L.max ? 'Back to all panels' : 'Enlarge', icon: 'big', key: 'Double-click', act: () => this.enlarge(id) }, OWN[id] && !this.flow.win ? { label: 'In its own window', icon: 'copy', act: () => this.flow.popOut(id) } : null, { label: 'Hide', icon: 'eyeoff', act: () => this.hide(id) }, ...(L.max ? [] : [{ head: 'Swap places with' }, ...others.map(x => ({ label: PANELS[x].title, act: () => this.swap(id, x) }))])]);
  }
  panelsMenu(at) {
    const L = this.L; menu(at, [{ head: 'Panels' }, ...leaves(L.tree).map(x => ({ label: PANELS[x].title, on: !L.hidden.includes(x), act: () => L.hidden.includes(x) ? this.show(x) : this.hide(x) })), '-', { label: 'Standard layout', icon: 'undo', act: () => this.reset() }]);
  }
  // Drag the head of a panel onto another panel.
  grab(id, head) {
    head.addEventListener('pointerdown', d => {
      if (d.button || this.L.max || d.target.closest('button,input,select,.ptools')) return; head.setPointerCapture(d.pointerId); let ghost = null, over = null; const src = this.live.get(id).el;
      const move = m => {
        if (!ghost) { if (Math.hypot(m.clientX - d.clientX, m.clientY - d.clientY) < 6) return; ghost = h('div', { class: 'pghost' }, PANELS[id].title); document.body.append(ghost); src.classList.add('lifted'); }
        ghost.style.transform = `translate(${m.clientX + 10}px,${m.clientY + 10}px)`;
        const t = document.elementsFromPoint(m.clientX, m.clientY).map(x => x.closest?.('[data-panel]')).find(Boolean), k = t?.dataset.panel; const n = k && k !== id && this.live.has(k) ? t : null;
        if (n !== over) { over?.classList.remove('target'); over = n; over?.classList.add('target'); }
      };
      const end = u => { head.removeEventListener('pointermove', move); head.removeEventListener('pointerup', end); head.removeEventListener('pointercancel', end); ghost?.remove(); src.classList.remove('lifted'); over?.classList.remove('target'); if (over && u.type === 'pointerup') this.swap(id, over.dataset.panel); };
      head.addEventListener('pointermove', move); head.addEventListener('pointerup', end); head.addEventListener('pointercancel', end);
    });
  }
}
