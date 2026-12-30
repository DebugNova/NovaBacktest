// What Live shows and where its files are. Tests set BT_USERDATA and get a throwaway folder, and BT_LIVE=fake for pretend prices.
import path from 'node:path';
import os from 'node:os';
import { readConfig } from '../scripts/build-data.js';
import { MARKETS } from '../public/js/markets.js';
const E = process.env, test = !!E.BT_USERDATA, base = path.join(E.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local'), 'BacktestReplay');
export const FAKE = E.BT_LIVE === 'fake', OFFLINE = test && !FAKE && E.BT_LIVE !== 'real';
// Prices are kept outside the project, because OneDrive would upload them all day long.
export const DIR = E.BT_LIVEDATA || (test ? path.join(E.BT_USERDATA, 'livedata') : path.join(base, 'live'));
export const PYDIR = path.join(base, 'python');
export const settings = () => { const c = { python: '', mt5: '', names: {}, ...readConfig().live }; return { ...c, markets: MARKETS.map(m => ({ ...m, names: [...[].concat(c.names?.[m.id] || []), ...m.mt5] })) }; };
