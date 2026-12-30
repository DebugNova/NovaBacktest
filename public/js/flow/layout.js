// The arrangement of panels as a tree. Pure functions without the page, so they can be tested.
// A tree is a panel name, or { dir: 'row' | 'col', w: [shares], kids: [trees] }.
export const WORKSPACES = {
  bias: { name: 'Bias', tree: { dir: 'col', w: [0.68, 0.32], kids: [{ dir: 'row', w: [0.8, 0.2], kids: ['days', 'composite'] }, { dir: 'row', w: [0.5, 0.5], kids: ['zones', 'bias'] }] } },
  execution: { name: 'Execution', tree: { dir: 'row', w: [0.8, 0.2], kids: ['chart', { dir: 'col', w: [0.68, 0.32], kids: ['order', 'checklist'] }] } },
  liquidity: { name: 'Liquidity', tree: { dir: 'row', w: [0.8, 0.2], kids: [{ dir: 'col', w: [0.78, 0.22], kids: ['heatmap', 'pressure'] }, { dir: 'col', w: [0.56, 0.28, 0.16], kids: ['ladder', 'tape', 'vola'] }] } },
};
export const leaves = t => typeof t === 'string' ? [t] : t.kids.flatMap(leaves);
export const mapLeaves = (t, fn) => typeof t === 'string' ? fn(t) : { ...t, w: [...t.w], kids: t.kids.map(k => mapLeaves(k, fn)) };
export const swap = (t, a, b) => mapLeaves(t, x => x === a ? b : x === b ? a : x);
// Only the panels in `show`. Empty boxes disappear, the others keep their shares.
export function visible(t, show) {
  if (typeof t === 'string') return show(t) ? t : null;
  const kids = [], from = [];
  t.kids.forEach((k, i) => { const v = visible(k, show); if (v) { kids.push(v); from.push(i); } });
  return !kids.length ? null : { dir: t.dir, kids, from, src: t };
}
export function drag(w, i, by, min = 0.08) {
  const sum = w[i] + w[i + 1], lo = Math.min(min, sum / 2), a = Math.max(lo, Math.min(sum - lo, w[i] + by));
  const out = [...w]; out[i] = a; out[i + 1] = sum - a; return out;
}
const sound = t => typeof t === 'string' || !!t && (t.dir === 'row' || t.dir === 'col') && Array.isArray(t.kids) && t.kids.length > 0 && Array.isArray(t.w) && t.w.length === t.kids.length && t.w.every(x => x > 0 && isFinite(x)) && t.kids.every(sound);
// A stored layout is used only if it is whole and holds exactly the panels this version knows.
export function repair(ws, saved) {
  const def = WORKSPACES[ws].tree, a = leaves(def).sort().join();
  return { tree: sound(saved?.tree) && leaves(saved.tree).sort().join() === a ? saved.tree : structuredClone(def), hidden: (saved?.hidden || []).filter(x => leaves(def).includes(x)), max: leaves(def).includes(saved?.max) ? saved.max : null };
}
