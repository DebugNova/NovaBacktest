// Settings of the order flow view, kept in userdata/flow/settings.json. Raise V and add a step to upgrade() when the shape changes.
import { WORKSPACES, repair } from './layout.js';
import { toolDefaults } from './tooldefs.js';
import { SETDEF } from './calc/setups/index.js';
export const V = 1;
export const DEFAULTS = { v: V, face: 'flow', candlesAt: '#/sessions', ws: 'execution', side: '', sideW: 290, market: 'BTCUSDT', mode: 'live', tz: 'America/New_York', back: 1, speed: 8, replayDay: null, replayT: null, magnet: true, keepTool: false, drawStyle: {}, layouts: {},
  chart: { kind: 'time', size: 60000, favs: [['time', 60000], ['time', 300000], ['time', 900000], ['range', 200], ['range', 400]].map(([kind, size]) => ({ kind, size })), foot: false, style: 1, group: 0, imb: { on: true, ratio: 3, min: 0 }, bw: 9,
    panes: [{ k: 'volume', on: true, h: 0.12 }, { k: 'delta', on: true, h: 0.14 }, { k: 'cvd', on: true, h: 0.18 }, { k: 'table', on: true, h: 0.1 }], rows: ['volume', 'delta', 'pct'], cvd: { start: 'utc', min: 0, max: 0, view: 'line' }, deltaPct: false, effort: true, vwap: [] },
  prof: { edge: true, lines: true, visible: false, session: 'cash', type: 'volume', fixedType: 'both', share: 0.7, group: 0, periods: 'none', lvn: true, peak: true, hideCandles: false }, tools: toolDefaults(), templates: [], risk: { money: 100 }, order: { mode: 'pct', pct: 0.25, money: 25, coins: 0.01, type: 'market', dist: 0, targets: [{ r: 2, share: 100 }], setup: '', fees: true }, account: { balance: 10000, taker: 0.05, maker: 0.02, taker2: 0.04, maker2: 0, funding: 0.01, slip: 5, dayLimit: 1, limitUnit: 'pct', closeAtLimit: false }, shots: true, heat: { contrast: 70, top: 80, size: 45, join: 35, bubbles: true, vwap: false, group: 0, rows: 260, pps: 5, back: 20, watch: { wall: 4 }, marks: { wall: false, reload: true, spoof: true, eaten: false, flip: true, iceberg: true } }, dom: { mult: 5, secs: 10, press: 10 }, tape: { value: 10000 }, bias: { n: 15, joins: {} }, sound: true, look: 'dark', eyes: 'usual', tour: 0, setups: structuredClone(SETDEF), backtest: { page: 'run', market: '', code: 'F01', days: 'all', last: 30, from: '', to: '', own: false, against: false, one: true, limit: 1, balance: 10000, risk: 0.25, by: 'month', cost: { taker: 0.05, maker: 0.02, taker2: 0.04, maker2: 0, funding: 0.01, slip: 5 }, vals: {}, axes: null, openVals: false, openCost: false }, setupView: { chart: 'active', signal: true, ready: true, manage: true, system: false, perHour: 20, quiet: false, quietFrom: '22:00', quietTo: '08:00', pause: false } };
// Missing parts are filled with defaults, own choices stay. Lists are taken as they are.
export const fill = (def, own) => own === undefined ? structuredClone(def) : def && typeof def === 'object' && !Array.isArray(def) && own && typeof own === 'object' ? { ...Object.fromEntries(Object.keys(def).map(k => [k, fill(def[k], own[k])])), ...Object.fromEntries(Object.entries(own).filter(([k]) => !(k in def))) } : own;
export function upgrade(saved) {
  const s = fill(DEFAULTS, saved || {});
  if (!WORKSPACES[s.ws]) s.ws = 'execution';
  s.layouts = Object.fromEntries(Object.keys(WORKSPACES).map(k => [k, repair(k, s.layouts?.[k])]));
  s.v = V; return s;
}
