// F01 and F02: the first 30 minutes of New York set a range, one side breaks it, the pullback into the value of the range is the trade.
import { Setup, absorbed, lots } from './base.js';
class Ivb extends Setup {
  // Levels seen from the side of the trade: edge = broken side of the range, near = value edge towards price, far = value edge that must hold.
  range() {
    const { A, side: s } = this, v = A.ivb; if (!v) { this.wait('R1', A.ivbNote); return null; } const L = this.L ??= { edge: s > 0 ? v.high : v.low, near: s > 0 ? v.vah : v.val, poc: v.poc, far: s > 0 ? v.val : v.vah, goal: s > 0 ? v.up : v.down, size: v.size };
    if (!v.brk) { this.wait(this.first, 'No candle has closed outside the range yet'); return null; } if (v.brk.side !== s) { if (this.state !== 'cancelled') this.cancel(this.first, `The range broke ${s > 0 ? 'down' : 'up'} first`); this.renew = false; return null; }
    this.levels = [{ p: L.edge, name: s > 0 ? 'Range high' : 'Range low' }, { p: L.far, name: s > 0 ? 'VAL' : 'VAH' }, { p: L.goal[0], name: 'Protection' }]; return L;
  }
  init() { this.L = null; }
  gone(L, rule, goalRule) {
    const c = this.A.bar(this.A.set.ivb.tf); if (c && this.way(c.c, L.far) < 0) { this.cancel(rule, `A candle closed ${this.side > 0 ? 'below the value area low' : 'above the value area high'}`); this.renew = false; return true; }
    if (this.A.sec.n && this.way(this.side > 0 ? this.A.sec.h : this.A.sec.l, L.goal[0]) >= 0) { this.cancel(goalRule, 'The first target was reached without an entry'); this.renew = false; return true; } return false;
  }
}
export class F01 extends Ivb {
  static code = 'F01'; first = 'R3';
  step() {
    const { A, side: s, set } = this, L = this.range(); if (A.ivb) { this.tick('R1', true, s > 0 ? A.ivb.low : A.ivb.high, A.ivb.from); this.tick('R2', true, A.ivb.poc, A.ivb.from); } if (!L) return;
    this.tick('R3', true, L.edge, A.ivb.brk.t); this.zone ??= { lo: Math.min(L.poc, L.near), hi: Math.max(L.poc, L.near), from: A.ivb.to }; if (this.gone(L, 'R6', 'R7')) return; const z = this.zone, touch = this.inZone();
    if (this.state === 'waiting') { if (!touch) return this.wait('R4', 'Broken. Waits for the pullback into the zone'); this.tick('R4', true, L.near); this.ready('R4', `F01 ${s > 0 ? 'long' : 'short'} ready: ${A.name} in zone ${A.P(z.lo)} to ${A.P(z.hi)}, cancel ${s > 0 ? 'below' : 'above'} ${s > 0 ? 'VAL' : 'VAH'} ${A.P(L.far)}, target ${A.P(L.goal[0])}`); }
    // Entry: at the touch, or once a candle has turned in the zone (start value, mine).
    if (set.entry === 'touch' ? !touch : true) { const c = A.bar(A.set.ivb.tf); if (set.entry === 'touch' || !c) return; if (!((s > 0 ? c.l <= z.hi : c.h >= z.lo) && this.way(c.c, L.poc) >= 0 && this.way(c.c, c.o) > 0)) { if (this.state === 'ready') { this.rule = 'R5'; this.why = 'In the zone. Waits for a candle that turns there'; } return; } }
    this.tick('R5', true, A.last); const t = [{ p: L.goal[0], share: set.second ? 0.5 : 1, name: 'Protection' }]; if (set.second) t.push({ p: L.goal[1], share: 0.5, name: 'Ext. Avg' });
    this.fire('R5', { stop: L.far - s * A.pad, targets: t, rr: set.rr, text: `F01 ${s > 0 ? 'long' : 'short'}: ${A.name} turned in the zone ${A.P(z.lo)} to ${A.P(z.hi)}, target ${A.P(L.goal[0])}`, vals: { range: L.size, high: A.ivb.high, low: A.ivb.low } });
  }
  manage() { const c = this.A.bar(this.A.set.ivb.tf), v = this.A.ivb; if (c && v && this.way(c.c, this.side > 0 ? v.val : v.vah) < 0) this.tell('exit', 'R6', 'A candle closed beyond the value area. The setup is cancelled'); }
}
export class F02 extends Ivb {
  static code = 'F02'; first = 'R1';
  step() {
    const { A, side: s, set } = this, L = this.range(); if (!L) return; this.zone ??= { lo: Math.min(L.poc, L.near), hi: Math.max(L.poc, L.near), from: A.ivb.to }; if (this.gone(L, 'R6', 'R7')) return;
    // Second place of his example: the broken edge of the range.
    const w = Math.max(A.pad, L.size * set.band), edge = { lo: Math.round(L.edge - w), hi: Math.round(L.edge + w), from: A.ivb.brk.t }, places = [[this.zone, 'the zone'], ...(set.edge ? [[edge, s > 0 ? 'the IVB high' : 'the IVB low']] : [])]; const at = places.find(([z]) => this.inZone(z)); if (at && (at[0] !== edge || this.left)) { this.at = at; this.seenT = A.t; }
    if (A.sec.n && this.way(s > 0 ? A.sec.l : A.sec.h, s > 0 ? edge.hi : edge.lo) > 0) this.left = true; if (!this.at) return this.wait('R1', 'Broken. Waits for the pullback'); if (this.state === 'waiting') { this.tick('R1', true, this.at[0] === this.zone ? L.near : L.edge); this.ready('R1', `F02 ${s > 0 ? 'long' : 'short'} ready: ${A.name} is back at ${this.at[1]}. Waits for a trigger`); }
    if (A.t - this.seenT > set.minutes * 60000) { this.state = 'waiting'; this.at = null; this.wait('R1', 'Left the zone without a trigger'); return; } if (!A.min) return; const [z, name] = this.at, a = absorbed(A, z, s, set), sellers = s > 0 ? 'sellers' : 'buyers';
    if (a && this.way(A.last, s > 0 ? z.hi : z.lo) > (z.hi - z.lo) / 2 + A.pad) { this.rule = 'R4'; this.why = 'Absorbed, but price has already left the zone. No entry'; return; }
    if (a) { this.tick('R2', true, a.at(-1).price, a.at(-1).t); if (z === edge) { this.tick('R5'); } return this.go(z, z === edge ? 'R5' : 'R2', L, `F02 ${s > 0 ? 'long' : 'short'}: ${sellers} absorbed at ${name} (${a.length} bubbles, ${lots(A, a)}, no close ${s > 0 ? 'below' : 'above'})`, { trigger: 'absorbed', bubbles: a.length }); }
    // Trigger B: the attackers dry up, then a big trade of the own side in the body of a candle that breaks the small high.
    const B = A.m1, b = A.closed - 1, q = i => s > 0 ? B.sell[i] : B.buy[i]; if (b > 4 && q(b - 1) < q(b - 2) && q(b - 2) < q(b - 3) && this.way(B.c[b], B.o[b]) > 0 && this.way(B.c[b], s > 0 ? Math.max(B.h[b - 1], B.h[b - 2]) : Math.min(B.l[b - 1], B.l[b - 2])) > 0) { const x = A.bigs.findLast(y => y.side === s && y.t >= B.t0[b] && y.t <= B.t1[b] && A.result(y) === 'rewarded'); if (x && this.way(s > 0 ? Math.min(B.l[b], B.l[b - 1], B.l[b - 2]) : Math.max(B.h[b], B.h[b - 1], B.h[b - 2]), s > 0 ? z.hi : z.lo) <= 0) { this.tick('R3', true, x.price, x.t); return this.go(z, 'R3', L, `F02 ${s > 0 ? 'long' : 'short'}: ${sellers} dried up at ${name}, then a big ${s > 0 ? 'buy' : 'sell'} of ${A.size(x.size)}`, { trigger: 'momentum', big: x.size }); } }
    this.rule = 'R2'; this.why = `At ${name}. No absorption and no momentum yet`;
  }
  init() { super.init(); this.at = null; this.left = false; }
  go(z, rule, L, text, vals) {
    const { A, side: s, set } = this, low = this.recent(set.minutes); let stop = z === this.zone ? (s > 0 ? z.lo : z.hi) : s > 0 ? z.lo : z.hi; if (set.stop === 'low') stop = low; stop -= s * A.pad; const risk = this.way(A.last, stop), t = [{ p: A.last + s * set.rr * risk, share: 1, name: `1:${set.rr}` }]; if (set.rest > 0 && this.way(L.goal[0], t[0].p) > 0) { t[0].share = 1 - set.rest; t.push({ p: L.goal[0], share: set.rest, name: 'Protection' }); } this.tick('R4', true, A.last); this.tick('R6', true, stop); return this.fire(rule, { stop, targets: t, text, vals, zone: z });
  }
  recent(m) { const B = this.A.m1; let x = this.A.last; for (let b = this.A.closed - 1; b >= 0 && B.t1[b] >= this.A.t - m * 60000; b--) x = this.side > 0 ? Math.min(x, B.l[b]) : Math.max(x, B.h[b]); return x; }
}
