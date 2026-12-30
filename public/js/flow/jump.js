// Between the two views: the same market at the same moment, when both have it. Reads the candle side, changes nothing in it.
import { toast } from '../ui.js';
import { MARKETS } from '../markets.js';
import { takeSeen } from './switch.js';
import { dayName, dayOf } from './calc/format.js';
const wait = ms => new Promise(r => setTimeout(r, ms));
export const candleOf = sym => MARKETS.find(m => m.binance === sym)?.id || null, flowOf = id => MARKETS.find(m => m.id === id)?.binance || null;
export const jumpMethods = {
  inCandles() { return !!candleOf(this.S.market); },
  // Opens the live charts of the candle view at this market and scrolls to the moment.
  async toCandles(t = this.T) {
    const id = candleOf(this.S.market), app = this.app; if (!id) return toast(`${this.S.market} does not exist in Candles`, 'bad'); this.keepTime(); await this.flush(); location.hash = '#/live'; for (let i = 0; i < 60 && !(app.live && app.active?.series); i++) await wait(100); const L = app.live; if (!L) return; if (app.active.cfg.sym !== id) L.setSym(id);
    for (let i = 0; i < 80; i++) { await wait(100); const c = app.active, S = c?.series; if (app.live !== L || !c) return; if (c.cfg.sym !== id) continue; if (S?.n && S.time(0) * 1000 <= t && S.time(S.n - 1) * 1000 >= t - 36e5) { if (Date.now() - t > 36e5) c.scrollToTime(t / 1000); return; } } toast('The candles do not reach back to this moment', 'bad');
  },
  // The way back is offered, never forced.
  offerMoment() { const s = takeSeen(), sym = s && flowOf(s.id); if (!sym || this.win) return; const f = { sym, t: s.t }; const day = dayName(dayOf(f.t)); if (f.sym === this.S.market && this.T && Math.abs(this.T - f.t) < 6e4) return; this.moment = { ...f, day }; },
  momentLabel() { const d = this.zone.date(this.moment.t / 1000).toISOString(); return `As in Candles: ${this.moment.sym}, ${d.slice(8, 10)}.${d.slice(5, 7)}. ${d.slice(11, 16)}`; },
  async useMoment() { const m = this.moment; this.moment = null; this.leaveMarket(m.sym); if (Date.now() - m.t < 6e5) { this.S.market = m.sym; this.S.mode = 'live'; this.buildTop(); this.openFeed(); return this.save(); } try { const l = await (await fetch('/api/flow/days/' + m.sym)).json(); if (!l.some(d => d.day === m.day && d.trades?.sum)) { toast(`${m.day} is not stored in order flow. You can load it on the data page`, 'bad'); return this.buildBar(); } this.replayDay(m.sym, m.day, m.t); } catch (e) { toast(e.message, 'bad'); } },
};
