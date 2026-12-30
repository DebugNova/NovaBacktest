import test from 'node:test';
import assert from 'node:assert/strict';
import { WORKSPACES, leaves, swap, visible, drag, repair } from '../../public/js/flow/layout.js';
import { upgrade, DEFAULTS, V } from '../../public/js/flow/store.js';

test('swapping two panels keeps every panel exactly once', () => {
  const t = WORKSPACES.liquidity.tree, s = swap(t, 'heatmap', 'tape');
  assert.deepEqual(leaves(s).sort(), leaves(t).sort()); assert.equal(leaves(s)[0], 'tape'); assert.equal(leaves(t)[0], 'heatmap');
});
test('hidden panels leave no empty box behind', () => {
  const v = visible(WORKSPACES.execution.tree, x => x === 'chart'); assert.deepEqual(v.kids, ['chart']);
  assert.equal(visible(WORKSPACES.execution.tree, () => false), null);
});
test('a border keeps the sum and never closes a panel', () => {
  assert.deepEqual(drag([0.5, 0.3, 0.2], 1, 0.05).map(x => +x.toFixed(3)), [0.5, 0.35, 0.15]);
  const w = drag([0.5, 0.5], 0, 9); assert.ok(w[1] >= 0.079); assert.ok(Math.abs(w[0] + w[1] - 1) < 1e-9);
});
test('a broken or foreign layout falls back to the standard one', () => {
  for (const bad of [null, {}, { tree: 'chart' }, { tree: { dir: 'row', w: [1], kids: ['chart', 'order'] } }, { tree: { dir: 'row', w: [1, -1], kids: ['chart', 'x'] } }]) assert.deepEqual(repair('execution', bad).tree, WORKSPACES.execution.tree);
  assert.equal(repair('bias', { max: 'chart' }).max, null);
});
test('settings: defaults for a new user, own choices stay', () => {
  const a = upgrade({}); assert.equal(a.v, V); assert.equal(a.market, DEFAULTS.market); assert.deepEqual(Object.keys(a.layouts), Object.keys(WORKSPACES));
  const b = upgrade({ v: 1, ws: 'liquidity', tz: 'UTC', side: 'zones', layouts: { liquidity: { tree: swap(WORKSPACES.liquidity.tree, 'heatmap', 'tape'), hidden: ['vola'], max: null } } });
  assert.equal(b.ws, 'liquidity'); assert.equal(b.tz, 'UTC'); assert.equal(leaves(b.layouts.liquidity.tree)[0], 'tape'); assert.deepEqual(b.layouts.liquidity.hidden, ['vola']);
});
