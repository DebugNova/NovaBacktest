// Small, quick movement for the interface. Everything here does nothing when the system asks for reduced motion.
export const CALM = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const EASE = 'cubic-bezier(.2,.8,.2,1)';
export const anim = (el, frames, ms = 170, opt = {}) => CALM || !el?.isConnected ? null : el.animate(frames, { duration: ms, easing: EASE, ...opt });
// Animate, then run done. Runs done at once when motion is off.
export function leave(el, frames, ms, done) { const a = anim(el, frames, ms, { fill: 'forwards' }); if (!a) return done(); a.onfinish = a.oncancel = done; return a; }
export const appear = (el, y = 6, ms = 170) => anim(el, [{ opacity: 0, transform: `translateY(${y}px)` }, { opacity: 1, transform: 'none' }], ms);
export function tween(ms, step, done) { if (CALM) { step(1); done?.(); return; } const t0 = performance.now(), f = t => { const k = Math.min(1, (t - t0) / ms); step(1 - (1 - Math.max(0, k)) ** 3); k < 1 ? requestAnimationFrame(f) : done?.(); }; requestAnimationFrame(f); }

const ids = new WeakMap(); let n = 0;
export const keyOf = o => { if (!ids.has(o)) ids.set(o, 'k' + ++n); return ids.get(o); };
// Rebuild a list and let every row travel from where it was. Rows carry data-k. alias maps a new key to the old key it came from.
export function flip(box, change, alias = {}) {
  if (CALM || !box.isConnected) return change();
  const old = new Map([...box.querySelectorAll('[data-k]')].map(e => [e.dataset.k, e.getBoundingClientRect()])); change();
  for (const e of box.querySelectorAll('[data-k]')) {
    const a = old.get(e.dataset.k) || old.get(alias[e.dataset.k]), b = e.getBoundingClientRect();
    if (!a) anim(e, [{ opacity: 0, transform: 'scale(.98)' }, { opacity: 1, transform: 'none' }], 200);
    else if (Math.abs(a.top - b.top) > 1 || Math.abs(a.left - b.left) > 1) { const from = !old.has(e.dataset.k); if (from) { e.style.position = 'relative'; e.style.zIndex = 2; } const m = anim(e, [{ transform: `translate(${a.left - b.left}px,${a.top - b.top}px)` }, { transform: 'none' }], from ? 260 : 200); if (m && from) m.onfinish = () => { e.style.position = e.style.zIndex = ''; }; }
  }
}
// The highlight behind the chosen button slides to the next one, even though the bar itself is rebuilt.
const named = new Map(), byBox = new WeakMap(), store = k => typeof k === 'string' ? named : byBox;
export function slideMark(box, key, sel = '.on') {
  const on = box.querySelector(sel); if (!on) { store(key).delete(key); return; }
  const mark = document.createElement('i'); mark.className = 'mark'; mark.setAttribute('aria-hidden', 'true'); box.prepend(mark);
  const place = () => { const x = on.offsetLeft, w = on.offsetWidth; if (!w) return false; mark.style.left = x + 'px'; mark.style.width = w + 'px'; mark.style.top = on.offsetTop + 'px'; mark.style.height = on.offsetHeight + 'px'; const o = store(key).get(key); store(key).set(key, { x, w }); if (o && (o.x !== x || o.w !== w)) anim(mark, [{ left: o.x + 'px', width: o.w + 'px' }, { left: x + 'px', width: w + 'px' }], 210); return true; };
  // Follow the button when the bar changes size; stop once this bar has been rebuilt.
  let first = place(); new ResizeObserver((_, ro) => { if (!mark.isConnected) return ro.disconnect(); const o = store(key).get(key); if (first && o) { const x = on.offsetLeft, w = on.offsetWidth; if (w && (o.x !== x || o.w !== w)) store(key).set(key, { x, w }); } first = place() || first; }).observe(on);
}
// Rebuild a toolbar and fade each button between its off and on look.
export function fadeState(box, change) {
  if (CALM || !box.isConnected) return change();
  const name = e => e.getAttribute('aria-label') || e.textContent, was = new Map([...box.querySelectorAll('button')].map(e => { const c = getComputedStyle(e); return [name(e), [e.classList.contains('on'), c.backgroundColor, c.color]]; })); change();
  for (const e of box.querySelectorAll('button')) { const o = was.get(name(e)); if (o && o[0] !== e.classList.contains('on')) { const c = getComputedStyle(e); anim(e, [{ backgroundColor: o[1], color: o[2] }, { backgroundColor: c.backgroundColor, color: c.color }], 160); } }
}
