// F05 and F08: the return to the zone where the last strong swing was driven.
import { Setup, absorbed, lots } from './base.js';
export class F05 extends Setup {
  static code = 'F05';
  // What was used of a swing is kept with the swing, so a second chance never starts from zero.
  init() { this.g = null; }
  // A swing in this direction that ended beyond the value area of yesterday or beyond the opening range, with two closes out there.
  leg() { const { A, side: s } = this, g = A.legs.findLast(x => x.side === s); if (!g) return null; if (g.f05 === undefined) { const y = A.ctx?.last, L = []; if (y) L.push([s > 0 ? y.vah : y.val, s > 0 ? 'last VAH' : 'last VAL']); if (A.ivb && A.ivb.to <= g.b.t) L.push([s > 0 ? A.ivb.high : A.ivb.low, s > 0 ? 'IVB high' : 'IVB low']); g.f05 = L.find(([p]) => this.way(g.b.p, p) > 0 && A.closesBeyond(p, s, g.a.t, g.done) >= 2)?.[1] || null; } return g; }
  step() {
    const { A, side: s, set } = this, g = this.leg(); if (!g) return this.wait('R1', `No clear ${s > 0 ? 'up' : 'down'} swing yet`); if (!g.f05) return this.wait('R1', 'The last swing did not leave a value area or range');
    if (this.g !== g) { this.g = g; this.ok = {}; this.marks = []; g.used ??= 0; this.tick('R1', true, g.b.p, g.b.t); const z = A.legZone(g); this.tick('R2', true, g.a.p, g.a.t); this.zone = { lo: z.lo, hi: z.hi, from: g.done }; this.tick('R3', z.big > 0, z.peak, g.a.t); this.tick('R4', z.edge >= z.lo - A.pad && z.edge <= z.hi + A.pad); this.levels = [{ p: g.b.p, name: s > 0 ? 'Swing high' : 'Swing low' }]; if (this.state === 'ready') this.state = 'waiting'; this.far = false; }
    const z = this.zone, H = Math.max(2 * A.pad, z.hi - z.lo); if (set.big && !this.ok.R3) return this.wait('R3', 'No big trades of the own side at the delta peak'); const c = A.bar(set.tf); if (c && this.way(c.c, s > 0 ? z.lo : z.hi) < 0) { g.over = true; } if (g.over) { if (this.state === 'ready') return this.cancel('R6', 'Price closed through the zone. It is used up'); return this.wait('R3', 'The zone is used up. Waits for a new swing'); }
    if (!this.far) { if (A.sec.n && this.way(A.last, s > 0 ? z.hi : z.lo) > H) this.far = true; else return this.wait('R6', 'Price has not left the zone yet'); }
    if (this.state === 'waiting') { if (!this.inZone()) return this.wait('R6', `Waits for the return to ${A.P(z.lo)} to ${A.P(z.hi)}`); if (++g.used > set.visits) { g.over = true; return; } this.seenT = A.t; this.ready('R6', `F05 ${s > 0 ? 'long' : 'short'} ready: ${g.used === 1 ? 'first' : 'second'} return to delta zone ${A.P(z.lo)} to ${A.P(z.hi)}`); }
    if (A.min && this.way(A.last, s > 0 ? z.hi : z.lo) > 2 * H && A.t - this.seenT > 6e5) { this.state = 'waiting'; this.wait('R6', 'Turned without a trigger'); return; } if (!A.min) return;
    const wide = { lo: z.lo - H / 2, hi: z.hi + H / 2 }, a = absorbed(A, wide, s, { count: set.count, minutes: set.minutes }), x = A.bigs.findLast(b => b.side === s && b.t >= this.seenT && b.price >= wide.lo && b.price <= wide.hi && A.result(b) === 'rewarded'); if (!a && !x) { this.why = 'In the zone. Waits for a trigger'; return; }
    const hit = x || a.at(-1), who = s > 0 ? 'buyer' : 'seller'; this.tick('R6', true, hit.price, hit.t); this.tick('R7', true, A.last); const stop = (s > 0 ? z.lo : z.hi) - s * A.pad; this.tick('R8', true, stop);
    this.fire('R6', { stop, rr: set.rr, targets: [{ p: g.b.p, share: 1, name: s > 0 ? 'Last swing high' : 'Last swing low' }], text: `F05 ${s > 0 ? 'long' : 'short'}: ${g.used === 1 ? 'first' : 'second'} return to delta zone ${A.P(z.lo)} to ${A.P(z.hi)}, ${x ? `big ${who} ${A.P(Math.round(x.price))}` : `${s > 0 ? 'sellers' : 'buyers'} absorbed (${a.length} bubbles, ${lots(A, a)})`}`, vals: { visit: g.used, trigger: x ? 'own' : 'absorbed', big: this.ok.R3, edge: this.ok.R4, swing: Math.abs(g.b.p - g.a.p) } });
  }
}
export class F08 extends Setup {
  static code = 'F08';
  init() { this.g = null; }
  step() {
    const { A, side: s, set } = this, g = A.legs.findLast(x => x.side === s), R = A.range(set.size, 15); this.tick('R1', true); if (!g) return this.wait('R3', `No clear ${s > 0 ? 'up' : 'down'} swing yet`); this.tick('R2', !this.against);
    if (this.g !== g) { this.g = g; const z = A.legZone(g); this.zone = { lo: Math.min(z.peak, z.edge2), hi: Math.max(z.peak + z.g - 1, z.edge2), from: g.done }; const most = Math.max(z.g, Math.round(A.ctx.R * set.most)), q = this.zone; if (set.most > 0 && q.hi - q.lo + 1 > most) { if (z.peak + z.g - 1 >= q.hi) q.lo = q.hi - most + 1; else q.hi = q.lo + most - 1; } /* the part at the delta peak stays */ this.ok = { R1: true, R2: !this.against }; this.marks = []; this.tick('R3', true, z.peak, g.a.t); this.levels = [{ p: g.b.p, name: s > 0 ? 'Swing high' : 'Swing low' }]; if (this.state === 'ready') this.state = 'waiting'; this.bar = R.F.at; }
    const z = this.zone, H = R.size; if (g.dead) return this.wait('R3', 'Price went through the zone. Waits for a new swing'); if (this.state === 'waiting') { if (!this.inZone()) return this.wait('R3', `Waits for the pullback to ${A.P(z.lo)} to ${A.P(z.hi)}`); this.tick('R4', true, A.last); this.ready('R4', `F08 ${s > 0 ? 'long' : 'short'} ready: price in the zone ${A.P(z.lo)} to ${A.P(z.hi)}, ${s > 0 ? 'sellers' : 'buyers'} still in control`); }
    const F = R.F, B = R.B; for (; this.bar < F.at; this.bar++) {
      const b = this.bar; if (this.way(B.c[b], s > 0 ? z.lo : z.hi) < -H / 2) { g.dead = true; return this.cancel('R3', 'A candle closed through the zone'); } if (F.change(b) !== s) continue; let near = false; for (let i = Math.max(0, b - set.near); i <= b; i++) if (B.l[i] <= z.hi && B.h[i] >= z.lo) near = true; if (!near) continue;
      const edge = s > 0 ? F.vah[b - 1] : F.val[b - 1], stop = (s > 0 ? B.l[b] : B.h[b]) - s, risk = this.way(A.last, stop); this.tick('R5', true, F.poc[b], B.t0[b]); this.tick('R6', true, A.last); this.tick('R7', true, stop); this.bar++;
      return void this.fire('R5', { stop, targets: [{ p: A.last + s * set.rr * risk, share: 1, name: `1:${set.rr}` }], text: `F08 ${s > 0 ? 'long' : 'short'}: change of flow, POC ${s > 0 ? 'up' : 'down'}, close ${s > 0 ? 'above VAH' : 'below VAL'} ${A.P(edge)}, stop ${A.P(stop)}`, vals: { range: R.size, edge, poc: F.poc[b] } });
    }
    if (this.state === 'ready') { this.rule = 'R4'; this.why = 'In the zone. The POC has not turned yet'; if (this.way(A.last, s > 0 ? z.hi : z.lo) > 3 * H) { this.state = 'waiting'; this.wait('R3', 'Left the zone without a turn'); } }
  }
}
