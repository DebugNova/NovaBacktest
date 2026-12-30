// What all setups share: the chain of states, rule ticks, marks for the chart, the signal and what happens to it.
// waiting -> ready -> signal -> running -> done, or cancelled. `rule` names the rule that brought it there.
export const STATES = ['waiting', 'ready', 'signal', 'running', 'done', 'cancelled'];
const SHOW = 60000; // a signal is called a signal for one minute, after that it runs
export class Setup {
  constructor(A, side) { this.A = A; this.side = side; this.count = 0; this.last = null; this.fresh(); }
  get code() { return this.constructor.code; }
  get set() { return this.A.set[this.code]; }
  // Back to the start, for the next chance of the day.
  fresh() { this.state = 'waiting'; this.rule = null; this.why = ''; this.t = this.A.t || 0; this.zone = null; this.entry = this.stop = null; this.targets = []; this.ok = {}; this.marks = []; this.sig = null; this.levels = []; this.init?.(); }
  // Not there yet: names the rule that is missing. No event.
  wait(rule, why) { if (this.state !== 'ready') this.state = 'waiting'; this.rule = rule; this.why = why; }
  drop(rule, why) { this.state = 'waiting'; this.wait(rule, why); }
  tick(r, v = true, p = null, t = this.A.t) { if (this.ok[r] === v) return; this.ok[r] = v; if (v === true && p !== null && !this.marks.some(m => m.r === r)) this.marks.push({ r, t, p }); }
  to(state, rule, why, extra) { this.state = state; this.rule = rule; this.why = why; this.t = this.A.t; this.A.emit(this, state, { rule, text: why, ...extra }); }
  // Reported as an event, but quiet outside the hours and when the same thing was said in the last 20 minutes.
  ready(rule, text) { if (this.state !== 'waiting') { this.rule = rule; this.why = text; return; } const quiet = !this.A.open || this.told !== undefined && this.A.t - this.told < 12e5; if (!quiet) this.told = this.A.t; this.to('ready', rule, text, { quiet }); }
  cancel(rule, text) { this.to('cancelled', rule, text); this.again = this.A.t + this.A.set.rest * 60000; }
  // Is price in the zone in this second, or has it gone through?
  inZone(z = this.zone) { const q = this.A.sec; return q.n > 0 && q.l <= z.hi && q.h >= z.lo; }
  // (a - b) in the direction of the trade.
  way(a, b) { return (a - b) * this.side; }
  // The signal. Without room to the target, outside the hours or with the day used up there is none, and the reason is shown.
  fire(rule, { stop, targets, text, rr = 0, vals = {}, zone = this.zone }) {
    const A = this.A, s = this.side, entry = A.last; stop = s > 0 ? Math.floor(stop) : Math.ceil(stop); const risk = this.way(entry, stop); if (!(risk > 0)) { this.why = 'Price is already behind the stop'; return false; } if (risk < A.pad * A.set.least) { this.why = `The stop would be only ${A.P(risk)} away. That is noise`; return false; }
    targets = targets.map(x => ({ p: Math.round(x.p), share: x.share, name: x.name })).filter(x => this.way(x.p, entry) > 0); if (!targets.length) { this.why = 'No room to the target'; return false; }
    const have = this.way(targets[0].p, entry) / risk; if (have < rr) { this.why = `Target only 1:${have.toFixed(1)} away, needs 1:${rr}`; this.tick('RR', false); return false; } this.tick('RR', true);
    if (!A.open) { this.why = 'Outside the trading hours of the setups'; return false; } if (this.count >= (this.set.max || 1)) { this.why = 'Already used today'; return false; }
    this.count++; this.entry = entry; this.stop = stop; this.targets = targets; const bias = A.bias; this.sig = { id: `${A.symbol}-${this.code}${s > 0 ? 'L' : 'S'}-${A.t}`, market: A.symbol, code: this.code, side: s, n: this.count, t: A.t, day: A.day, rule, entry, stop, targets, risk, rr: +have.toFixed(2), zone: zone && { ...zone }, bias, suggested: A.ctx?.hint || null, against: this.against, exp: !!this.constructor.exp, regime: A.regime(), text, vals, marks: this.marks.map(m => ({ ...m })) };
    this.last = this.sig; this.to('signal', rule, text, { sig: this.sig }); A.follow(this.sig, this); return true;
  }
  get against() { const b = this.A.bias; return (b === 'long' || b === 'short') && (b === 'long') !== (this.side > 0); }
  tell(kind, rule, text, extra) { this.A.emit(this, 'manage', { do: kind, rule, text, sig: this.sig, ...extra }); this.why = text; this.rule = rule; }
  // Called by the assistant when the followed signal is over.
  over(why, r) { if (this.state !== 'signal' && this.state !== 'running') return; this.to('done', this.rule, `${why}, ${r > 0 ? '+' : ''}${r.toFixed(1)}R`, { sig: this.sig }); this.again = this.A.t + this.A.set.rest * 60000; }
  run() {
    if (this.state === 'signal' && this.A.t - this.t >= SHOW) { this.state = 'running'; this.why = 'Running since the signal'; } if (this.state === 'signal' || this.state === 'running') return this.manage?.();
    if (this.state === 'done' || this.state === 'cancelled') { if (this.A.t >= this.again && (this.count < (this.set.max || 1) || this.state === 'cancelled') && this.renew !== false) this.fresh(); else return; } this.step();
  }
  // Big trades of the own side with a result since the signal, newest last. Every one is reported once.
  pushes() { const A = this.A, out = []; for (let i = this.seen ?? A.bigs.length; i < A.bigs.length; i++) { const x = A.bigs[i], r = A.result(x); if (r === null) { this.seen = i; return out; } if (x.side === this.side && x.t >= this.sig.t) out.push([x, r]); } this.seen = A.bigs.length; return out; }
  view() { return { code: this.code, side: this.side, state: this.state, rule: this.rule, why: this.why, t: this.t, zone: this.zone, entry: this.entry, stop: this.stop, targets: this.targets, ok: this.ok, marks: this.marks, levels: this.levels, against: this.against, n: this.count, id: this.sig?.id || null, exp: !!this.constructor.exp }; }
}
// Trigger A of several setups: at least `count` big trades run against the zone, no candle closes beyond it, and price now closes on the good side of them.
// A big trade that still has price behind it was rewarded, not absorbed.
export function absorbed(A, zone, side, { count, minutes }) {
  const from = A.t - minutes * 60000, hits = [], now = A.m1.c[A.closed - 1]; for (let i = A.bigs.length - 1; i >= 0 && A.bigs[i].t >= from; i--) { const x = A.bigs[i]; if (x.side === -side && x.price >= zone.lo && x.price <= zone.hi) { if (A.result(x) === null) return null; if ((now - x.price) * side > 0) hits.push(x); } } if (hits.length < count) return null;
  const B = A.m1; for (let b = A.closed - 1; b >= 0 && B.t1[b] >= hits.at(-1).t; b--) if (side > 0 ? B.c[b] < zone.lo : B.c[b] > zone.hi) return null; return hits.reverse();
}
export const lots = (A, hits) => A.size(hits.reduce((a, x) => a + x.size, 0));
