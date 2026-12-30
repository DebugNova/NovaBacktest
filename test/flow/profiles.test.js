import test from 'node:test';
import assert from 'node:assert/strict';
import { Desk } from '../../public/js/flow/calc/desk.js';
import { digest, readDigest, addDigest, digestRange, QS } from '../../public/js/flow/calc/digest.js';
import { Profile, profileOf, valueArea } from '../../public/js/flow/calc/profile.js';
import { Tape } from '../../public/js/flow/calc/tape.js';
import { ZoneWatch } from '../../public/js/flow/calc/zonewatch.js';
import { BigTrades, percentile } from '../../public/js/flow/calc/lines.js';
import { autoGroup } from '../../public/js/flow/calc/profiles.js';
import { weekAt } from '../../public/js/flow/calc/sessions.js';
import { put, DAY } from '../../public/js/flow/calc/format.js';

const D = Date.parse('2026-07-14T00:00:00Z'), H = 36e5, M = 60000;
function day(d, n, base, mid, seed) { let r = seed, p = mid; const rnd = () => (r = r * 48271 % 2147483647) / 2147483647, rows = new Uint32Array(n * 4); for (let i = 0; i < n; i++) { if (rnd() < 0.6) p += Math.floor(rnd() * 9) - 4; put(rows, i, base + i, d + Math.floor(i * (DAY - 1) / n), rnd() < 0.5 ? 1 : -1, p, 1 + Math.floor(rnd() * 50), base, d); } return { day: d, base, tick: 0.1, step: 0.001, rows, n }; }
const F = [day(D - 2 * DAY, 20000, 0, 480000, 3), day(D - DAY, 20000, 20000, 480200, 5), day(D, 20000, 40000, 479900, 9)], share = { group: 5, share: 0.7 };

test('the short form of a day holds the same volume, prices and sizes', () => {
  const d = readDigest(digest(F[0]).buffer), t = new Tape(); t.add(F[0], 0, F[0].n); assert.deepEqual(addDigest(new Profile(), d, d.day, d.day + DAY).rows(1), profileOf(t, 0, t.n).rows(1)); const a = D - 2 * DAY + 13.5 * H, z = D - 2 * DAY + 20 * H; assert.deepEqual(addDigest(new Profile(), d, a, z).rows(3), profileOf(t, t.find(a), t.find(z)).rows(3));
  const r = digestRange(d, a, z), i = t.find(a), j = t.find(z); assert.equal(r.o, t.price(i)); assert.equal(r.c, t.price(j - 1)); const b = new BigTrades(); b.sizes = []; b.update(t).settle(9e15); assert.equal(d.q[QS.indexOf(0.999)], percentile(b.sizes, 0.999));
});
const deskAt = (T, all) => { const k = new Desk(); k.reset({ days: ['x'] }); for (const f of F.slice(0, 2)) k.profiles.dig.set(f.day, readDigest(digest(f).buffer)); const n = all ? F[2].n : (() => { let i = 0; while (i < F[2].n && F[2].day + (F[2].rows[i * 4 + 1] & 0x7fffffff) <= T) i++; return i; })(); k.trades(F[2], 0, n, true); k.time(T); return k; };
test('days side by side: cash sessions, merging two days equals one profile over both', () => {
  const k = deskAt(D + 18 * H), l = k.profiles.days({ session: 'cash', n: 10 }, share); assert.deepEqual(l.map(x => x.name), ['2026-07-12', '2026-07-13', '2026-07-14']); assert.equal(l[2].live, true); assert.equal(l[0].cmp, null); assert.ok(['long', 'short', 'same', 'undecided'].includes(l[1].cmp));
  const m = k.profiles.days({ session: 'cash', n: 10, joins: [l[1].from] }, share); assert.equal(m.length, 2); const t = [0, 1].map(i => { const x = new Tape(); x.add(F[i], 0, F[i].n); return profileOf(x, x.find(l[i].from), x.find(l[i].to)); }), both = valueArea(t[0].join(t[1]).rows(5)); assert.deepEqual([m[0].val, m[0].poc, m[0].vah, m[0].total], [both.val, both.poc, both.vah, both.total]); assert.equal(m[0].count, 2);
});
test('profiles never know what comes later', () => { const T = D + 17 * H + 12345, a = deskAt(T), one = k => ['session', 'previous', 'composite'].map(kind => { const f = k.profiles.one({ id: kind, kind, session: 'cash', n: 3 }, share); return [f.val, f.poc, f.vah, f.total]; }); const k = new Desk(); k.reset({ days: ['x'] }); for (const f of F.slice(0, 2)) k.profiles.dig.set(f.day, readDigest(digest(f).buffer)); let i = 0; const got = []; for (const t of [T - 3 * H, T, T + H]) { let j = i; while (j < F[2].n && D + (F[2].rows[j * 4 + 1] & 0x7fffffff) <= t) j++; k.trades(F[2], i, j, false); i = j; k.time(t); got.push(one(k)); } assert.deepEqual(got[1], one(a)); assert.notDeepEqual(got[2][0], got[1][0]); assert.deepEqual(got[2][1], got[1][1]); });
test('a fixed profile holds exactly the trades from A to B', () => { const k = deskAt(D + 18 * H), f = k.profiles.one({ id: 'x', kind: 'fixed', from: D + 14 * H, to: D + 15 * H }, share), t = k.tape, r = profileOf(t, t.find(D + 14 * H), t.find(D + 15 * H)).rows(5), v = valueArea(r); assert.deepEqual([f.val, f.poc, f.vah, f.total], [v.val, v.poc, v.vah, v.total]); });
test('row height fits the market', () => { assert.equal(autoGroup(486000), 50); assert.equal(autoGroup(102611), 10); assert.equal(autoGroup(1200), 1); });

const zw = (zones, alerts, prices, t0 = D) => { const w = new ZoneWatch(); w.set(zones, alerts); const rows = new Uint32Array(prices.length * 4); prices.forEach((p, i) => put(rows, i, i, t0 + i * 20000, 1, p, 1, 0, D)); w.trades({ day: D, rows, base: 0 }, 0, prices.length, false); return w; };
test('a zone: new, first return, used up after a minute closed beyond it', () => {
  const z = { id: 'z', lo: 100, hi: 105, t: D }, a = zw([z], [], [103, 104, 110, 112, 108]); assert.equal(a.get('z').state, 'new'); const b = zw([z], [], [103, 110, 112, 108, 105, 103, 110, 111]); assert.equal(b.get('z').state, 'touched'); assert.deepEqual(b.take().map(e => [e.kind, e.price, e.t - D]), [['zone', 105, 80000]]);
  const c = zw([z], [], [110, 110, 104, 98, 99, 98, 97, 96, 95]); assert.equal(c.get('z').state, 'used'); const d = zw([z], [], [110, 98, 104, 107, 108, 109, 110]); assert.equal(d.get('z').state, 'touched'); assert.equal(zw([{ ...z, t: D + 60000 }], [], [110, 103, 110, 111]).get('z').state, 'new'); assert.equal(zw([z], [], [110, 95, 94]).get('z').state, 'touched');
});
test('an alert fires once, on a touch from either side', () => { const w = zw([], [{ id: 'a', price: 100, t: D }], [105, 103, 100, 105, 99, 101]); assert.deepEqual(w.take().map(e => [e.id, e.price]), [['a', 100]]); assert.equal(zw([], [{ id: 'a', price: 100, t: D }], [98, 102]).take().length, 1); assert.equal(zw([], [{ id: 'a', price: 100, t: D }], [101, 102]).take().length, 0); });
test('VWAP of the week: stored days before the tape count as if every trade had been read', () => {
  const T = D + 15 * H, k = deskAt(T), cfg = { kind: 'time', size: M, vwap: [{ start: 'week' }] }, v = k.chart('a', cfg).packet(T, true).vwap[0], sunday = D - 2 * DAY + 22 * H; let w = 0, a = 0, q = 0;
  for (const f of F) for (let i = 0; i < f.n; i++) { const t = f.day + (f.rows[i * 4 + 1] & 0x7fffffff); if (t < sunday || t > T) continue; const e = f.rows[i * 4 + 2] - 480000, s = f.rows[i * 4 + 3]; w += s; a += e * s; q += e * e * s; } assert.ok(Math.abs(v[0].at(-1) - (480000 + a / w)) < 1e-6); assert.ok(Math.abs(v[1].at(-1) - Math.sqrt(q / w - (a / w) ** 2)) < 1e-6);
  const h = new Desk(); h.reset({ days: ['x'] }); h.profiles.dig.set(F[0].day, readDigest(digest(F[0]).buffer)); h.trades(F[2], 0, 9000, true); h.time(T); const c = h.chart('a', cfg); assert.ok(isNaN(c.packet(T, true).vwap[0][0].at(-1)), 'a day is missing: no line instead of a wrong one'); h.profiles.dig.set(F[1].day, readDigest(digest(F[1]).buffer)); c.older(); const p = c.packet(T); assert.ok(p.first && isFinite(p.vwap[0][0].at(-1)), 'the line appears once the day is there');
});
test('the trading week starts on Sunday at 18:00 New York, also around the change of clocks', () => { for (const [t, from] of [['2026-07-14T12:00Z', '2026-07-12T22:00Z'], ['2026-07-12T21:59Z', '2026-07-05T22:00Z'], ['2026-03-07T12:00Z', '2026-03-01T23:00Z'], ['2026-03-09T12:00Z', '2026-03-08T22:00Z']]) assert.equal(weekAt(Date.parse(t)).from, Date.parse(from), t); });
