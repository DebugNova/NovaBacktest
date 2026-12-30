// Settings of the order flow view, kept in userdata/flow/settings.json. Raise V and add a step to upgrade() when the shape changes.
import { WORKSPACES, repair } from './layout.js';
export const V = 1;
export const DEFAULTS = { v: V, face: 'flow', candlesAt: '#/sessions', ws: 'execution', side: '', sideW: 290, market: 'BTCUSDT', mode: 'live', tz: 'America/New_York', back: 1, speed: 8, replayDay: null, replayT: null, layouts: {} };
export function upgrade(saved) {
  const s = { ...structuredClone(DEFAULTS), ...saved };
  if (!WORKSPACES[s.ws]) s.ws = 'execution';
  s.layouts = Object.fromEntries(Object.keys(WORKSPACES).map(k => [k, repair(k, s.layouts?.[k])]));
  s.v = V; return s;
}
