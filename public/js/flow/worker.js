// Everything heavy happens here, away from the page: the event stream and the calculations.
import { Feed } from './feed.js';
import { SELL } from './calc/format.js';

const say = (k, d = {}, t) => postMessage({ k, ...d }, t || []);
const sum = { n: 0, buy: 0, sell: 0, price: null, dayN: 0 }; let t = 0, dirty = false, info = null;
const sink = {
  reset(i) { info = i; Object.assign(sum, { n: 0, buy: 0, sell: 0, price: null }); say('reset', i); }, market: m => say('market', { market: m }),
  trades(f, a, b) { const R = f.rows; for (let i = a, k = a * 4; i < b; i++, k += 4) { if (R[k + 1] >= SELL) sum.sell += R[k + 3]; else sum.buy += R[k + 3]; } sum.n += b - a; sum.price = R[(b - 1) * 4 + 2]; dirty = true; },
  book() {}, time(x) { t = x; dirty = true; }, status(s) { say('status', s); }, play(on) { say('play', { on }); },
};
const feed = new Feed(sink);
setInterval(() => { if (dirty) { dirty = false; say('now', { t, ...sum }); } }, 33);
const DO = {
  live: d => feed.live(d.symbol, d.back), replay: d => feed.replay(d.symbol, d.day, d.t, d.back), close: () => feed.close(),
  play: d => feed.play(d.on), speed: d => { feed.speed = d.x; }, jump: d => feed.jump(d.t), step: d => { feed.play(false); feed.advance(d.t); }, sums: () => ({ ...sum, t }),
};
onmessage = async ({ data }) => { try { const v = await DO[data.k](data); if (data.id) postMessage({ re: data.id, v }); } catch (e) { if (data.id) postMessage({ re: data.id, error: e.message }); else { say('status', { light: 'bad', note: e.message }); console.error(e); } } };
