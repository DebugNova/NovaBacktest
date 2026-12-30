// Every setup on invented days: a valid long, the same mirrored as a short, the look-alike that is not valid, and a cancelled one.
import test from 'node:test';
import assert from 'node:assert/strict';
import { walk, big, play, at, M } from './invent.mjs';
import { CODES, INFO, META, SETDEF } from '../../public/js/flow/calc/setups/index.js';

const night = p => walk([[at(-4), p], [at(9, 30), p]]), fat = p => p >= 100230 && p <= 100270 ? 100 : p >= 100170 && p <= 100320 ? 55 : 12;
// Opening range 100,000 to 100,400 with its value around 100,250.
const range = [...night(100200), ...walk([[at(9, 30), 100200], [at(9, 34), 100000], [at(9, 40), 100300], [at(9, 44), 100200], [at(9, 50), 100400], [at(9, 56), 100210], [at(10), 100290]], { vol: fat })];
const drive = () => [...walk([[at(9, 30), 99700], [at(9, 45), 100700]]), big(at(9, 34, 20), 99995, 1, 1500), big(at(9, 34, 40), 100005, 1, 1500)];
const quiet = sell => { const p = [[at(-4), 100000]]; for (let m = 0; m <= 58; m++) p.push([at(-3, 15 * m), 100000 + [0, 30, 5, -30, -5, 42, 8, -42][m % 8]]); return walk(p.filter(x => x[0] <= at(10, 30)), { sell, vol: p => Math.abs(p - 100000) <= 12 ? 120 : 40 }); };
const busy = () => { const p = []; for (let m = 0; m <= 162; m++) p.push([at(-4, m * 5), 99700 + (m % 2 ? 60 : 0)]); return walk(p); };
// A book with one full picture per second. A sell wall at 100,100 is eaten at 9:40, fresh bids appear at 100,080, the next wall stands at 100,400.
const BOOK = (fresh, gone) => { const L = [...night(100000), ...walk([[at(9, 30), 100000], [at(9, 39), 100085], [at(9, 40), 100095], [at(9, 41), 100130], [at(9, 43), 100130], [at(9, 45), 100093], [at(9, 50), 100250], [at(10), 100500], [at(12), 100500]]), big(at(9, 40, 9), 100101, 1, 700), big(at(9, 40, 10), 100102, 1, 700)], P = [...L].sort((a, b) => a[0] - b[0]), book = []; let i = 0, last = 100000;
  for (let t = at(9, 31); t < at(9, 52); t += 1000) { while (i < P.length && P[i][0] <= t) last = P[i++][1]; const ate = t >= at(9, 40, 11), hold = fresh && ate && !(gone && t >= at(9, 43)), row = Math.floor(last / 10), bids = [], asks = []; for (let k = 1; k <= 60; k++) { const b = row - k, a = row + k; if (b !== 10008) bids.push([b * 10 + 5, 60 + k % 7]); if (a !== 10010 && a !== 10040) asks.push([a * 10 + 5, 60 + k % 7]); } if (hold) bids.push([100085, 1100]); else if (row > 10008) bids.push([100085, 63]); if (!ate) asks.push([100105, 1200]); asks.push([100405, 1200]); book.push({ t, full: true, bids: bids.filter(x => ate || x[0] < 100105), asks: asks.filter(x => !hold || x[0] > 100085) }); } return { L, book }; };
const B1 = BOOK(true), B2 = BOOK(false), B3 = BOOK(true, true);
const DAYS = {
  F01: {
    long: [...range, ...walk([[at(10), 100290], [at(10, 6), 100560], [at(10, 14), 100255], [at(10, 20), 100420], [at(10, 40), 100800], [at(12), 100700]])],
    bad: [...range, ...walk([[at(10), 100290], [at(10, 6), 100560], [at(10, 24), 99900], [at(12), 99800]])], word: /value area/,
    cancelled: [...range, ...walk([[at(10), 100290], [at(10, 6), 100560], [at(10, 30), 100760], [at(11), 100300], [at(12), 100300]])],
  },
  F02: {
    long: [...range, ...walk([[at(10), 100290], [at(10, 6), 100560], [at(10, 13), 100270], [at(10, 20), 100300], [at(10, 26), 100500], [at(10, 40), 100900], [at(12), 100800]]), big(at(10, 13, 40), 100274, -1), big(at(10, 15, 20), 100262, -1)],
    bad: [...range, ...walk([[at(10), 100290], [at(10, 6), 100560], [at(10, 20), 100000], [at(12), 99900]]), big(at(10, 13, 20), 100278, -1), big(at(10, 14, 20), 100255, -1)], word: /value area/,
    cancelled: [...range, ...walk([[at(10), 100290], [at(10, 5), 99800], [at(12), 99700]])],
  },
  // Yesterday's value is about 99,800 to 100,200, its high 100,500. The long of F03 is the failed break of the lower edge.
  F03: {
    long: [...night(100000), ...walk([[at(9, 30), 100000], [at(9, 50), 99560], [at(9, 56), 99300], [at(10, 1), 99420], [at(10, 4), 99700], [at(10, 9), 99620], [at(10, 16), 99480], [at(10, 24), 99700], [at(11, 30), 100600], [at(12), 100500]]), big(at(9, 56, 20), 99300, -1), big(at(10, 2, 20), 99475, 1)],
    bad: [...night(100000), ...walk([[at(9, 30), 100000], [at(9, 50), 99400], [at(10, 40), 99300], [at(12), 99200]]), big(at(9, 55, 20), 99380, -1), big(at(11, 2, 20), 99290, 1)],
    cancelled: [...night(100000), ...walk([[at(9, 30), 100000], [at(9, 50), 99560], [at(9, 56), 99300], [at(10, 4), 99560], [at(10, 9), 99540], [at(10, 14), 99330], [at(11), 99200], [at(12), 99100]]), big(at(9, 56, 20), 99300, -1)],
  },
  // A swing up from 99,700 to 100,700, driven by big buyers around 100,000. The first return to that price is the trade.
  F05: {
    long: [...night(99700), ...drive(), ...walk([[at(9, 45), 100700], [at(10, 15), 100010], [at(10, 22), 100120], [at(10, 50), 100760], [at(12), 100700]]), big(at(10, 15, 20), 100015, 1)],
    bad: [...night(99700), ...drive(), ...walk([[at(9, 45), 100700], [at(10, 15), 100010], [at(10, 30), 99500], [at(12), 99400]]), big(at(10, 16, 20), 99990, -1), big(at(10, 17, 20), 99950, -1)], word: /used up/, cancelled: 'bad',
  },
  // Four quiet hours with rising CVD, then a candle with a big buyer leaves the range.
  F06: {
    long: [...quiet(0.42), ...walk([[at(10, 30), 100040], [at(10, 32), 100130], [at(11), 100700], [at(12), 100900]]), big(at(10, 30, 30), 100062, 1), big(at(10, 45, 20), 100390, 1)],
    bad: [...quiet(0.5), ...walk([[at(10, 30), 100040], [at(10, 32), 100130], [at(10, 40), 100000], [at(12), 100000]])], cancelled: [...quiet(0.42), ...walk([[at(10, 30), 100040], [at(10, 32), 100130], [at(10, 40), 100000], [at(12), 100000]])],
  },
  // Range candles of 60 ticks: a strong swing up, a pullback into its zone, then the POC turns.
  F07: {
    opt: { set: { F07: { size: 20 } } },
    long: [...busy(), ...walk([[at(9, 30), 99700], [at(9, 36), 100000]], { vol: 1, sell: 0.3, fine: true }), ...walk([[at(9, 36), 100000], [at(9, 45), 100060], [at(10, 3), 99958]], { vol: 60 }), ...walk([[at(10, 3), 99958], [at(11), 100500], [at(12), 100450]])],
    bad: [...busy(), ...walk([[at(9, 30), 99700], [at(9, 36), 100000]], { vol: 1, sell: 0.3, fine: true }), ...walk([[at(9, 36), 100000], [at(9, 44), 99600]], { vol: 1, sell: 0.7, fine: true }), ...walk([[at(9, 44), 99600], [at(12), 99500]])], cancelled: 'bad',
  },
  F08: {
    long: [...night(99700), ...drive(), ...walk([[at(9, 45), 100700], [at(10, 15), 100000], [at(10, 30), 100420], [at(11), 100900], [at(12), 100850]])],
    bad: [...night(99700), ...drive(), ...walk([[at(9, 45), 100700], [at(10, 14), 100010], [at(10, 16), 100050], [at(10, 40), 99400], [at(12), 99400]])], cancelled: 'bad',
  },
  F09: { opt: { book: B1.book }, long: B1.L, bad: B2.L, badOpt: { book: B2.book }, word: /no fresh/, cancelled: B3.L, cancelOpt: { book: B3.book } },
  F04: {
    long: [...night(100400), ...walk([[at(9, 30), 100400], [at(9, 50), 99700], [at(9, 54), 99650], [at(9, 58), 99720], [at(10, 10), 99900], [at(10, 40), 100600], [at(12), 100500]]), big(at(9, 52, 40), 99670, -1), big(at(9, 54, 40), 99655, -1), big(at(10, 5, 20), 99830, 1)],
    bad: [...night(100400), ...walk([[at(9, 30), 100400], [at(9, 50), 99700], [at(10, 5), 99200], [at(12), 99000]]), big(at(9, 52, 40), 99640, -1), big(at(9, 55, 40), 99550, -1)], word: /closed below the zone|closed above the zone/,
    cancelled: [...night(100400), ...walk([[at(9, 30), 100400], [at(9, 45), 99200], [at(12), 99100]])],
  },
};
for (const code of Object.keys(DAYS)) {
  const d = DAYS[code], opt = { only: [code], bias: 'long', ...d.opt };
  test(`${code}: valid long, and the same mirrored as a short`, () => {
    const a = play(d.long, opt), b = play(d.long, { ...opt, flip: true }); const L = a.sig.filter(s => s.side > 0), S = b.sig.filter(s => s.side < 0); if (process.env.SHOW) console.log(code, a.sig.map(s => s.text), a.after, a.E.filter(e => !e.quiet && e.kind !== 'signal' && e.kind !== 'after').map(e => `${new Date(e.t).toISOString().slice(11, 19)} ${e.side} ${e.kind} ${e.rule} ${e.text}`), a.A.view().list.map(m => [m.side, m.state, m.why]));
    assert.ok(L.length >= 1, 'long'); assert.ok(S.length >= 1, 'short'); const g = L[0]; assert.ok(g.stop < g.entry && g.targets[0].p > g.entry); assert.ok(S[0].stop > S[0].entry && S[0].targets[0].p < S[0].entry); assert.equal(g.against, false);
  });
  if (d.bad) test(`${code}: the look-alike gives no signal`, () => { for (const flip of [false, true]) { const r = play(d.bad, { ...opt, ...d.badOpt, flip }); if (process.env.SHOW) console.log(code, 'bad', r.sig.map(s => s.text), r.E.filter(e => !e.quiet).map(e => `${e.kind} ${e.text}`)); assert.deepEqual(r.sig.filter(s => s.side === (flip ? -1 : 1)).map(s => s.text), []); if (d.word) assert.ok(r.E.some(e => d.word.test(e.text)), 'the reason is said'); } });
  if (d.cancelled) test(`${code}: cancelled`, () => { for (const flip of [false, true]) { const r = play(d.cancelled === 'bad' ? d.bad : d.cancelled, { ...opt, ...d.cancelOpt, flip }), s = flip ? -1 : 1; if (process.env.SHOW) console.log(code, 'cancelled', r.E.map(e => `${e.kind} ${e.side} ${e.text}`)); assert.ok(r.E.some(e => e.kind === 'cancelled' && e.side === s), 'cancelled'); assert.equal(r.sig.filter(x => x.side === s).length, 0); } });
}
// No signal may know the future: the same day, cut off at the second of the signal, gives exactly the same signal. The size of the clock steps does not matter either.
test('no signal uses an open candle or later trades', () => {
  for (const code of CODES) { const d = DAYS[code], opt = { only: [code], bias: 'long', ...d.opt }, full = play(d.long, opt).sig, g = full.find(s => s.side > 0), cut = d.long.filter(x => x[0] < g.t), near = play(cut, { ...opt, until: g.t }).sig.at(-1), fine = play(d.long, { ...opt, chunk: 700, until: g.t + 5000 }).sig; assert.deepEqual(near, g, code + ' cut at the signal'); assert.deepEqual(fine.at(-1), g, code + ' in small steps'); assert.equal(play(cut, { ...opt, until: g.t - 1 }).sig.filter(s => s.t >= g.t).length, 0); if (d.opt?.book) continue; const wild = [...cut, ...walk([[Math.ceil(g.t / M) * M, 90000], [at(12), 130000]])]; assert.deepEqual(play(wild, opt).sig.find(s => s.id === g.id), g, code + ' with another future'); }
});
test('the bias decides who is silent, and the hours are kept', () => {
  const r = play(DAYS.F01.long, { only: ['F01'], bias: 'short' }); assert.equal(r.sig[0].against, true); assert.equal(play(DAYS.F01.long, { only: ['F01'], set: { to: 10 } }).sig.length, 0); assert.equal(play(DAYS.F04.long, { only: ['F04'], bias: 'short' }).sig.filter(s => s.side > 0).length, 0, 'F04 needs the bias');
});
test('every rule a setup ticks is explained, every setting has a name', () => { for (const c of CODES) { const known = new Set(INFO[c].rules.map(r => r[0]).concat('RR')), d = DAYS[c], r = play(d.long, { only: [c], bias: 'long', ...d.opt }); for (const s of r.sig) { assert.ok(known.has(s.rule), c + ' ' + s.rule); for (const m of s.marks) assert.ok(known.has(m.r), c + ' ' + m.r); } for (const k of Object.keys(SETDEF[c])) assert.ok(META[c][k], c + '.' + k); } });
test('what became of a signal: the stop counts first, exits follow the rules', () => {
  const a = play(DAYS.F04.long, { only: ['F04'], bias: 'long' }); assert.ok(a.of('manage').some(e => e.do === 'breakeven' && e.rule === 'R7')); assert.equal(a.after[0].plain, a.sig[0].rr > 3 ? a.after[0].plain : a.after[0].r);
  const l = DAYS.F01.long.filter(x => x[0] < at(10, 16)).concat(walk([[at(10, 16), 100300], [at(10, 25), 100000], [at(12), 100000]])), b = play(l, { only: ['F01'], bias: 'long' }); if (b.sig.length) { assert.equal(b.after[0].r, -1); assert.equal(b.after[0].why, 'Stop'); }
});
test('F05 is never too thin and F08 never too large, and both limits can be switched off', () => {
  const zone = (code, set) => { const r = play(DAYS[code].long, { only: [code], bias: 'long', set: { [code]: set } }), g = r.sig.find(s => s.side > 0) || r.A.view().list.find(m => m.side > 0), z = g.zone; return { h: z.hi - z.lo + 1, R: r.A.ctx.R, z, peak: r.A.legs.find(l => l.side > 0)?.zone?.peak }; };
  const a = zone('F05', { thin: 0 }), b = zone('F05', { thin: 0.2 }); assert.ok(a.h < 0.2 * a.R); assert.equal(b.h, Math.round(0.2 * b.R)); assert.ok(b.z.lo <= a.z.lo && b.z.hi >= a.z.hi);
  const c = zone('F08', { most: 0 }), d = zone('F08', { most: 0.1 }); assert.ok(d.h <= Math.max(c.h, 1)); assert.ok(d.z.lo >= c.z.lo && d.z.hi <= c.z.hi); if (c.h > 0.1 * c.R) assert.ok(d.peak >= d.z.lo && d.peak <= d.z.hi, 'the delta peak stays inside');
});
test('F06: a range that slowly drifts is no balance', () => { const drift = DAYS.F06.long.map(([t, p, s, side]) => [t, t < at(10, 30) ? Math.round(p + (t - at(-4)) / (at(10, 30) - at(-4)) * 1000) : p + 1000, s, side]), opt = { only: ['F06'], bias: 'long' }; assert.ok(play(DAYS.F06.long, opt).sig.length); const r = play(drift, { ...opt, until: at(10, 30) }); assert.match(r.A.view().list.find(m => m.side > 0).why, /drifts up/); assert.equal(play(drift, opt).sig.length, 0); });
