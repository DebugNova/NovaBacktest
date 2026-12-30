// Every panel of the order flow view. build(flow, panel) fills it and returns { destroy, menu }. Without build the hint is shown.
import { ChartPanel } from './chartpanel.js';
export const PANELS = {
  days: { title: 'Daily profiles', hint: 'One volume profile per day will stand here, so you can see where value moves.' },
  composite: { title: 'Composite', hint: 'The profile of several days together will stand here.' },
  zones: { title: 'Zones', hint: 'Your support, resistance and warning zones will be listed here.' },
  bias: { title: 'Bias of the day', hint: 'Long, short or undecided, with your notes for the day.' },
  chart: { title: 'Chart', build: (f, p) => new ChartPanel(f, p), hint: 'Candles and footprint will run here, with volume, delta and CVD below.' },
  order: { title: 'Paper order', hint: 'Paper orders with risk in money and a daily loss limit will be placed here.' },
  checklist: { title: 'Checklist', hint: 'The rules of the active setup will be ticked off here.' },
  heatmap: { title: 'Heatmap', hint: 'Waiting orders over time will glow here, with the trades as bubbles.' },
  pressure: { title: 'CVD and volume', hint: 'Buying and selling pressure below the heatmap.' },
  ladder: { title: 'Order book', hint: 'The waiting orders at every price will stand here.' },
  tape: { title: 'Trades', hint: 'Every trade as it happens, with a filter for size.' },
  vola: { title: 'Volatility', hint: 'High, mid or low, with the number behind it.' },
};
// Tabs of the panel at the right edge.
export const SIDE = {
  levels: { title: 'Levels', icon: 'fib', hint: 'Every level with its distance to price will be listed here.' },
  zones: { title: 'Zones', icon: 'rect', hint: PANELS.zones.hint },
  checklist: { title: 'Checklist', icon: 'check', hint: PANELS.checklist.hint },
  orders: { title: 'Orders', icon: 'order', hint: 'Open paper orders and positions will be listed here.' },
};
