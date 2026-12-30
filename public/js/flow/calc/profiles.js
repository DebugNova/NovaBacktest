// All profiles the view asks for: session, week, composite, visible range, from A to B. Old days come from their short form, the rest from the tape.
import { Profile, valueArea, lowVolumeNode, deltaPeak, shape, compareDays, ledges, autoGroup, NICE } from './profile.js';
import { addDigest, digestRange, HALF } from './digest.js';
import { sessionAt, openSession, label } from './sessions.js';
import { closedDay } from './kinds.js';
// Suggestion for the day from finished sessions: the last one against the one before. Equal value keeps the older direction.
export function hintOf(list) { const l = list.filter(d => !d.live); if (l.length < 2) return null; const d = l.at(-1); let bias = d.cmp === 'long' || d.cmp === 'short' ? d.cmp : 'undecided'; if (d.cmp === 'same') bias = l.findLast(x => x.cmp === 'long' || x.cmp === 'short')?.cmp || 'undecided'; return { bias, cmp: d.cmp, day: d }; }
export function facts(prof, { group = 1, share = 0.7, bars } = {}) {
  const rows = prof.rows(group), va = valueArea(rows, share); if (!va) return null; const all = Math.max(1, Math.ceil(rows.p.length / 600)), g2 = group * all, show = all > 1 ? prof.rows(g2) : rows; void bars;
  return { rows: { p: Int32Array.from(show.p), v: Float64Array.from(show.v), d: Float64Array.from(show.d), g: g2 }, group, val: va.val, poc: va.poc, vah: va.vah, total: va.total, lvn: lowVolumeNode(rows, share), peakBuy: deltaPeak(rows, 1), peakSell: deltaPeak(rows, -1), shape: shape(rows, share), low: rows.p[0], high: rows.p.at(-1) + group - 1, ledges: ledges(rows).slice(0, 6) };
}
export class Profiles {
  constructor(desk) { this.desk = desk; this.dig = new Map(); this.reset(); }
  reset() { this.run = new Map(); this.done = new Map(); }
  group(set) { return set.group > 0 ? set.group : this.desk.tape.n ? autoGroup(this.desk.tape.price(0)) : 1; }
  // Weekends and holidays count for crypto only.
  closed(day) { return closedDay(day, this.desk.market || this.desk.mk); }
  last(kind, t) { return openSession(kind, t, d => this.closed(d)); }
  tapeFrom() { return this.desk.tape.n ? this.desk.tape.parts[0].f.day : Infinity; }
  // Profile of from..to, never later than the current moment. Growing ones only read what is new.
  range(key, from, to) {
    const D = this.desk, T = D.tape, now = D.t, t0 = this.tapeFrom(), end = Math.min(to, now + 1); let r = this.run.get(key); if (!r || r.from !== from || r.to !== to || r.tape !== T) { r = { from, to, tape: T, prof: new Profile(), i: null, hi: -Infinity, lo: Infinity, c: 0, o: 0, buy: 0, sell: 0 }; this.run.set(key, r); if (from < t0) for (const d of this.dig.values()) if (d && d.day + 864e5 > from && d.day < Math.min(to, t0)) { addDigest(r.prof, d, from, Math.min(to, t0)); const q = digestRange(d, from, Math.min(to, t0)); if (q.o && !r.o) r.o = q.o; if (q.c) r.c = q.c; } if (r.prof.n) r.days = true; }
    if (end > t0 && T.n) { r.i ??= T.find(Math.max(from, t0)); const j = to > now ? T.n : T.find(to); if (j > r.i) { if (!r.o) r.o = T.price(r.i); r.prof.tape(T, r.i, j); r.i = j; r.c = T.price(j - 1); r.new = true; } } return r;
  }
  one(q, set) {
    const now = this.desk.t; let from = q.from, to = q.to, name = '';
    if (q.kind === 'session') { const s = this.last(q.session, now); if (!s) return null; ({ from, to } = s); name = label(s); } else if (q.kind === 'previous') { const s = this.last(q.session, now), p = s && this.last(q.session, s.from - 1); if (!p) return null; ({ from, to } = p); name = label(p); }
    else if (q.kind === 'composite') { const l = this.list(q.session, q.n || 10); if (!l.length) return null; const key = `c${q.n}${q.session}${l[0].from}`; let c = this.run.get(key); if (!c || c.tape !== this.desk.tape || c.end !== l.at(-1).from) { c = { tape: this.desk.tape, end: l.at(-1).from, base: new Profile() }; for (const s of l.slice(0, -1)) c.base.join(this.range('s' + q.session + s.from, s.from, s.to).prof); this.run.set(key, c); } const r = this.range('s' + q.session + l.at(-1).from, l.at(-1).from, l.at(-1).to), f = facts(new Profile().join(c.base).join(r.prof), { group: this.group(set), share: set.share }); return f && { ...f, id: q.id, kind: q.kind, from: l[0].from, to: l.at(-1).to, days: l.length }; }
    if (!(to > from) || from > now) return null; const r = this.range(q.id + q.kind, from, to); if (!r.prof.n) return null; const g = q.group > 0 ? q.group : this.group(set), k = `${r.i}:${g}:${set.share}:${from}:${to}`; if (r.k === k) return r.f; const f = facts(r.prof, { group: g, share: q.share || set.share }); r.k = k; return r.f = f && { ...f, id: q.id, kind: q.kind, from, to, name, open: r.o, close: r.c };
  }
  // The last n sessions up to now, oldest first. Days that are not stored are left out.
  list(kind, n) {
    const out = [], now = this.desk.t, have = t => { const d = Math.floor(t / 864e5) * 864e5; return d >= this.tapeFrom() ? true : !!this.dig.get(d); }; let s = now && (this.desk.tape.n || this.dig.size) ? this.last(kind, now) : null; for (let k = 0; s && out.length < n && k < n * 2 + 8; k++) { if (have(s.from) && have(Math.min(now, s.to - HALF))) out.unshift(s); s = this.last(kind, s.from - 1); if (s && s.from < this.oldest()) break; } return out;
  }
  oldest() { let o = this.tapeFrom(); for (const d of this.dig.keys()) o = Math.min(o, d); return o; }
  // Sessions side by side for the bias. joins: starts of sessions that belong to the one before.
  days({ session = 'cash', n = 20, joins = [], week = false }, set) {
    const L = this.list(session, n), groups = []; for (const s of L) { const wk = Math.floor((s.day + 3) / 7); if (groups.length && (week ? groups.at(-1).wk === wk : joins.includes(s.from))) groups.at(-1).l.push(s); else groups.push({ l: [s], wk }); } const out = []; let prev = null;
    for (const { l } of groups) { const now = this.desk.t, live = l.at(-1).to > now, key = `g${session}${l[0].from}-${l.at(-1).to}:${this.group(set)}:${set.share}`; let f = !live && this.done.get(key); if (!f) { const parts = l.map(s => this.range('s' + session + s.from, s.from, s.to)).filter(r => r.prof.n); if (!parts.length) continue; const P = parts.length > 1 ? parts.reduce((a, r) => a.join(r.prof), new Profile()) : parts[0].prof; f = facts(P, { group: this.group(set), share: set.share }); if (!f) continue; f = { ...f, from: l[0].from, to: l.at(-1).to, count: l.length, name: label(l[0]), last: label(l.at(-1)), open: parts[0].o, close: parts.at(-1).c, live, starts: l.map(s => s.from) }; if (!live) this.done.set(key, f); }
      f = { ...f, cmp: prev ? compareDays(prev, f, f.close) : null }; prev = f; out.push(f); } return out;
  }
}
export { sessionAt, autoGroup, NICE };
