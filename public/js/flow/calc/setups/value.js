// F03 and F04: trades around the value area of the day before.
import { Setup, absorbed, lots } from './base.js';
export class F03 extends Setup {
  static code = 'F03';
  init() { this.tr = null; }
  // Old edges that matter, on the side where this trade is taken. far: where the trade wants to go.
  edges() {
    const { A, side: s } = this, y = A.ctx?.last, v = A.ivb, out = []; if (y) { out.push({ id: 'va', p: s < 0 ? y.vah : y.val, far: s < 0 ? y.val : y.vah, name: s < 0 ? 'last VAH' : 'last VAL' }, { id: 'hl', p: s < 0 ? y.high : y.low, far: s < 0 ? y.val : y.vah, name: s < 0 ? 'session high' : 'session low' }); } if (v) out.push({ id: 'ivb', p: s < 0 ? v.high : v.low, far: s < 0 ? v.low : v.high, name: s < 0 ? 'IVB high' : 'IVB low' }); return out;
  }
  step() {
    const { A, side: s, set } = this, E = this.edges(); if (!E.length) return this.wait('R1', 'Needs the session before, or the opening range'); this.tr ??= new Map(); const q = A.sec, o = -s, bar = A.bar(set.tf); let top = null;
    for (const e of E) {
      let x = this.tr.get(e.id); if (!x) this.tr.set(e.id, x = { st: 0, since: this.way(A.last, e.p) > 0 ? A.t : null, e }); x.e = e; const p = !q.n ? A.last : o > 0 ? q.h : q.l, beyond = v => (v - e.p) * o;
      // Price must have been accepted inside before leaving can be an attempt: no candle closed outside for the same time.
      if (bar) { if (beyond(bar.c) >= 0) x.since = null; else x.since ??= A.t; } if (x.st === 9) { if (x.since === null || A.t - x.since < set.accept * 60000) continue; x.st = 0; }
      if (x.st === 0) { if (x.since !== null && A.t - x.since >= set.accept * 60000 && beyond(p) >= set.ticks * A.pad) { Object.assign(x, { st: 1, t0: A.t, ext: p, tx: A.t }); } else continue; }
      if (x.st <= 3 && beyond(p) > beyond(x.ext)) { if (x.st === 1) { x.ext = p; x.tx = A.t; } else { x.st = 1; x.ext = p; x.t0 = x.tx = A.t; } }
      if (x.st === 1) {
        if (bar && beyond(bar.c) < 0) { const hits = A.bigs.filter(b => b.side === o && b.t >= x.t0 - 60000 && beyond(b.price) > 0 && A.result(b) !== 'rewarded'); if (hits.length >= set.count) { x.st = 2; x.back = A.t; x.hits = hits; } else { x.st = 9; } }
        else if (A.t - x.t0 > set.accept * 60000) { x.st = 9; if (top === null && this.state === 'ready') this.state = 'waiting'; continue; }
      }
      if (x.st >= 2 && x.st < 9 && bar) { x.out = beyond(bar.c) > 0 ? (x.out || 0) + 1 : 0; if (x.out >= 2) { x.st = 9; x.t0 = A.t; continue; } if (A.t - x.back > set.wait * 60000) { x.st = 9; continue; } }
      if (x.st === 2 && A.min) { const c = A.bigs.findLast(b => b.side === s && b.t > x.tx && A.result(b) === 'rewarded'); if (c) { x.st = 3; x.conf = c; } }
      if (x.st && x.st < 9 && (!top || x.st > top.st)) top = x;
    }
    if (!top || top.st === 9) { if (this.state === 'ready') return this.cancel('R4', 'Price was accepted beyond the edge, or nothing followed in time'); const near = E.reduce((a, b) => Math.abs(b.p - A.last) < Math.abs(a.p - A.last) ? b : a); this.zone = null; this.levels = [{ p: near.p, name: near.name }]; return this.wait('R2', `No attempt beyond an old edge. Next one: ${near.name} ${A.P(near.p)}`); }
    const e = top.e, w = Math.max(A.pad, Math.abs(top.ext - e.p) * 0.15); if (this.cur !== e.id + top.t0) { this.cur = e.id + top.t0; this.ok = {}; this.marks = []; } this.levels = [{ p: e.p, name: e.name }, { p: top.ext, name: 'Failed extreme' }]; this.zone = { lo: Math.round(Math.min(e.p, e.p + s * w)), hi: Math.round(Math.max(e.p, e.p + s * w)), from: top.t0 }; this.tick('R1', true, e.p, top.t0); this.tick('R2', true, top.ext, top.tx);
    const word = s < 0 ? 'buyers' : 'sellers'; if (top.st === 1) return this.wait('R3', `Beyond the ${e.name} ${A.P(e.p)}. Do the ${word} get a result?`); this.tick('R3', true, top.hits.at(-1).price, top.hits.at(-1).t); this.tick('R4', true, e.p, top.back); if (top.st === 2) return this.ready('R5', `F03 ${s > 0 ? 'long' : 'short'} ready: failed auction at the ${e.name} ${A.P(e.p)}, ${word} absorbed. Waits for the other side`);
    this.tick('R5', true, top.conf.price, top.conf.t); if (this.state === 'waiting') this.ready('R5', `F03 ${s > 0 ? 'long' : 'short'} ready: failed auction at the ${e.name} ${A.P(e.p)}, ${word} absorbed`); this.rule = 'R6'; this.why = `Confirmed. Waits for the return to ${A.P(e.p)}`; if (this.way(A.last, e.far) >= 0) { top.st = 9; return; } if (!q.n || !(this.way(s < 0 ? q.h : q.l, e.p + s * w) <= 0)) return;
    this.tick('R6', true, A.last); const stop = top.ext - s * A.pad, y = A.ctx?.last; const goal = set.target === 'poc' && y && e.id !== 'ivb' ? y.poc : e.far; this.tick('R7', true, stop);
    if (this.fire('R6', { stop, targets: [{ p: goal, share: 1, name: set.target === 'poc' ? 'POC' : 'Other side of the value area' }], rr: set.rr, text: `F03 ${s > 0 ? 'long' : 'short'}: failed auction at the ${e.name} ${A.P(e.p)}, ${word} absorbed (${top.hits.length} bubble${top.hits.length > 1 ? 's' : ''}), stop ${s < 0 ? 'above' : 'below'} ${A.P(top.ext)}`, vals: { level: e.name, price: e.p, extreme: top.ext, bubbles: top.hits.length } })) top.st = 9; else if (!/Target only/.test(this.why)) top.st = 9;
  }
}
export class F04 extends Setup {
  static code = 'F04';
  init() { this.out = false; this.vis ??= 0; }
  step() {
    const { A, side: s, set } = this, y = A.ctx?.last, own = A.zones.find(z => z.setup === 'F04' && z.side === s && z.t <= A.t); if (!y) return this.wait('R1', 'Needs at least two stored days before this one'); const b = A.bias; if (b !== (s > 0 ? 'long' : 'short')) { this.zone = null; return this.wait('R1', b === 'undecided' || !b ? 'No bias for the day' : 'Against the bias of the day'); } this.tick('R1', true);
    const near = s > 0 ? y.val : y.vah, far = s > 0 ? y.low : y.high; let z = own ? { lo: own.lo, hi: own.hi } : { lo: Math.min(near, far), hi: Math.max(near, far) }; if (z.hi - z.lo < 2 * A.pad) z = s > 0 ? { lo: z.hi - 2 * A.pad, hi: z.hi } : { lo: z.lo, hi: z.lo + 2 * A.pad }; this.zone = { ...z, from: A.dayFrom, own: !!own }; this.levels = [{ p: s > 0 ? y.vah : y.val, name: s > 0 ? 'VAH' : 'VAL' }]; this.tick('R2', true, near, A.dayFrom); this.tick('R3', y.lvn != null && y.lvn >= z.lo && y.lvn <= z.hi);
    if (!A.open) return this.wait('R4', 'Judged from the start of the trading hours on, like the cash session in the videos'); const c = A.bar(set.tf); if (c && this.way(c.c, s > 0 ? z.lo : z.hi) < 0) { this.cancel('R5', `A candle closed ${s > 0 ? 'below' : 'above'} the zone. Value moves the other way`); this.renew = false; return; } const inside = this.inZone(), H = z.hi - z.lo;
    if (!this.out) { if (A.sec.n && this.way(A.last, s > 0 ? z.hi : z.lo) > 0) this.out = true; else return this.wait('R4', 'Price has to come from outside the zone'); }
    if (this.state === 'waiting') { if (!inside) return this.wait('R4', `Waits for the return to ${A.P(near)}`); if (++this.vis > set.visits) return this.wait('R4', 'The first return is over'); this.ready('R4', `F04 ${s > 0 ? 'long' : 'short'} ready: bias ${s > 0 ? 'long' : 'short'}, price in zone ${A.P(z.lo)} to ${A.P(z.hi)}`); }
    if (A.min && this.way(A.last, s > 0 ? z.hi : z.lo) > H + 2 * A.pad) { this.state = 'waiting'; this.wait('R4', 'Left the zone without a trigger'); return; } if (!A.min) return; const a = absorbed(A, z, s, set), who = s > 0 ? 'sellers' : 'buyers'; if (!a) { this.why = `In the zone. Waits for absorbed ${who}`; return; }
    this.tick('R4', true, a.at(-1).price, a.at(-1).t); const stop = (s > 0 ? z.lo : z.hi) - s * A.pad; this.tick('R5', true, stop); this.fire('R4', { stop, rr: set.rr, targets: [{ p: s > 0 ? y.vah : y.val, share: 1, name: s > 0 ? 'VAH' : 'VAL' }], text: `F04 ${s > 0 ? 'long' : 'short'}: bias ${s > 0 ? 'long' : 'short'}, price in zone ${A.P(z.lo)} to ${A.P(z.hi)}, ${who} absorbed (${a.length} bubbles, ${lots(A, a)})`, vals: { bubbles: a.length, lvn: this.ok.R3, own: !!own } });
  }
  manage() { if (this.free) return; for (const [x, r] of this.pushes()) if (r === 'rewarded' && this.way(this.A.last, this.sig.entry) > 0) { this.free = true; this.tick('R7', true, x.price, x.t); this.tell('breakeven', 'R7', `${this.side > 0 ? 'Buyers' : 'Sellers'} add with a result. Stop to break even`); return; } }
  fresh() { this.free = false; this.seen = undefined; super.fresh(); }
}
