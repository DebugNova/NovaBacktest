// Where things are. Tests set BT_USERDATA and get a throwaway folder and no internet, unless they name a pretend exchange.
import path from 'node:path';
import os from 'node:os';
const E = process.env, test = !!E.BT_USERDATA, base = E.BT_FLOW_EXCHANGE; // for example http://127.0.0.1:6001
export const DIR = E.BT_FLOWDATA || (test ? path.join(E.BT_USERDATA, 'flowdata') : path.join(E.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local'), 'BacktestReplay', 'flow'));
export const OFFLINE = test && !base && !E.BT_FLOW_ONLINE;
export const HASTE = test && +E.BT_FLOW_HASTE || 1; // only tests wait less than the real times
export const REST = base ? base + '/fapi/v1/' : 'https://fapi.binance.com/fapi/v1/';
export const WS = base ? base.replace('http', 'ws') : 'wss://fstream.binance.com';
export const FILES = base ? base + '/files/' : 'https://data.binance.vision/data/futures/um/daily/aggTrades/';
