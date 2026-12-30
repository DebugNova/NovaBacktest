// Every panel of the order flow view. build(flow, panel) fills it and returns { destroy, menu }. Without build the hint is shown.
import { ChartPanel } from './chartpanel.js';
import { ZoneList, LevelList, BiasPanel, DaysPanel, CompositePanel } from './bias.js';
import { VolaPanel } from './toolwin.js';
import { OrderPanel, OrdersView } from './trading.js';
import { HeatPanel } from './heatview.js';
import { LadderPanel, TapePanel, PressurePanel } from './bookpanels.js';
import { SetupsPanel } from './setupview.js';
export const PANELS = {
  days: { title: 'Daily profiles', build: (f, p) => new DaysPanel(f, p), hint: 'One volume profile per day will stand here, so you can see where value moves.' },
  composite: { title: 'Composite', build: (f, p) => new CompositePanel(f, p), hint: 'The profile of several days together will stand here.' },
  zones: { title: 'Zones', build: (f, p) => new ZoneList(f, p), hint: 'Your support, resistance and warning zones will be listed here.' },
  bias: { title: 'Bias of the day', build: (f, p) => new BiasPanel(f, p), hint: 'Long, short or undecided, with your notes for the day.' },
  chart: { title: 'Chart', build: (f, p) => new ChartPanel(f, p), hint: 'Candles and footprint will run here, with volume, delta and CVD below.' },
  order: { title: 'Paper order', build: (f, p) => new OrderPanel(f, p), hint: 'Paper orders with risk in money and a daily loss limit will be placed here.' },
  checklist: { title: 'Setups', build: (f, p) => new SetupsPanel(f, p), hint: 'The setups that are possible now, with their rules.' },
  heatmap: { title: 'Heatmap', build: (f, p) => new HeatPanel(f, p), hint: 'Waiting orders over time will glow here, with the trades as bubbles.' },
  pressure: { title: 'CVD and volume', build: (f, p) => new PressurePanel(f, p), hint: 'Buying and selling pressure below the heatmap.' },
  ladder: { title: 'Order book', build: (f, p) => new LadderPanel(f, p), hint: 'The waiting orders at every price will stand here.' },
  tape: { title: 'Trades', build: (f, p) => new TapePanel(f, p), hint: 'Every trade as it happens, with a filter for size.' },
  vola: { title: 'Volatility', build: (f, p) => new VolaPanel(f, p), hint: 'High, mid or low, with the number behind it.' },
};
// Tabs of the panel at the right edge.
export const SIDE = {
  levels: { title: 'Levels', icon: 'fib', build: (f, p) => new LevelList(f, p), hint: 'Every level with its distance to price will be listed here.' },
  zones: { title: 'Zones', icon: 'rect', build: (f, p) => new ZoneList(f, p), hint: PANELS.zones.hint },
  checklist: { title: 'Setups', icon: 'check', build: (f, p) => new SetupsPanel(f, p), hint: PANELS.checklist.hint },
  orders: { title: 'Orders', icon: 'order', build: (f, p) => new OrdersView(f, p), hint: 'Open paper orders and positions will be listed here.' },
};
