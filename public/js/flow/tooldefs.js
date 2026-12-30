// Names and start values of the order flow tools. No page needed, so the settings can be tested.
export const HINTS = { absorption: ['Absorption', 'A', 'Large trades at the end of the candle without result'], initiative: ['Initiative', 'I', 'Strong one-sided candle with a close at its end'], exhaustion: ['Exhaustion', 'E', 'Three candles with less volume each, then the other side'], cvdAbsorption: ['CVD absorption', 'C', 'Same price as the last swing, CVD further, and a turn'], hidden: ['Hidden pressure', 'H', 'Price stands still while CVD runs'] };
export const TOOLDEF = {
  big: { name: 'Big trades', about: 'Large orders as bubbles. The size of the area is the size of the trade.', def: { on: true, pct: 0.999, sizes: {}, scale: 1, labels: true, result: true, alarm: false } },
  imb: { name: 'Imbalance zones', about: 'Three or more prices in a row where one side was much stronger.', def: { on: false, ratio: 3, min: 0, count: 3, group: 0, len: 15 } },
  vwap: { name: 'VWAP', about: 'The average price of the day by volume, with three bands.', def: { on: false, start: 'utc', bands: [true, true, true] } },
  ivb: { name: 'Opening range (IVB)', about: 'High, low and middle of the first 30 minutes, targets after a break.', def: { on: true, minutes: 30, hour: 9.5, protection: 0.63, ext: 1.59, days: 1 } },
  framing: { name: 'Candle framing', about: 'Profile, POC and value area of every candle. Made for range candles.', def: { on: false, group: 0, line: true, numbers: true, marks: true, back: 2 } },
  hints: { name: 'Pattern hints', about: 'Small letters for absorption, exhaustion and hidden pressure. Only hints.', def: { on: false, absorption: true, initiative: true, exhaustion: true, cvdAbsorption: true, hidden: true, dominant: true, factor: 2 } },
  effort: { name: 'Effort zones (experiment)', about: 'Experiment, not the original formula. Works on range candles.', def: { on: false, n: 50, run: 3 } },
};
export const toolDefaults = () => ({ order: Object.keys(TOOLDEF), ...Object.fromEntries(Object.entries(TOOLDEF).map(([k, t]) => [k, structuredClone(t.def)])) });
