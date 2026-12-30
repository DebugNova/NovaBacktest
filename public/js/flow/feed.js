// One stream of events for live and replay. The sink never learns which of the two it gets:
//   reset(info), trades(file, from, to, past), book(event), time(t), status(s)
// A file is { day, base, rows, n } in the stored form. Runs in the worker, and in Node for the tests.
import { open, DAY, dayOf, dayName, dayMs, put, find, TMASK } from './calc/format.js';
import { moments, readBlockHead, BHEAD } from './calc/bookformat.js';
import { kindOf } from './calc/kinds.js';

// A day that is still growing.
export class GrowDay {
  constructor(day, base, tick, step) { Object.assign(this, { day, base, tick, step, n: 0, rows: new Uint32Array(1 << 18) }); }
  static from(f) { const g = new GrowDay(f.day, f.base, f.tick, f.step); g.rows = new Uint32Array(Math.max(1 << 18, f.n * 4 + (1 << 18))); g.rows.set(f.rows); g.n = f.n; return g; }
  add(id, t, price, lots) { if (this.n * 4 === this.rows.length) { const r = new Uint32Array(this.rows.length * 2); r.set(this.rows); this.rows = r; } put(this.rows, this.n++, id, Math.max(this.day, Math.min(this.day + DAY - 1, t)), lots < 0 ? -1 : 1, price, Math.abs(lots), this.base, this.day); }
  get last() { return this.n ? this.base + this.rows[(this.n - 1) * 4] : -1; }
}
const inflate = async b => new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
export async function readBook(raw) {
  const out = []; for (let i = 0, h; (h = readBlockHead(raw, i)); i += BHEAD + h.bytes) { if (h.kind === 3) { out.push({ t: h.t, gap: true }); continue; } const c = await inflate(raw.subarray(i + BHEAD, i + BHEAD + h.bytes)); for (const m of moments(c, h.t)) { if (h.kind === 1) m.full = true; out.push(m); } } return out;
}
const pairs = a => { const o = new Array(a.length / 2); for (let i = 0; i < o.length; i++) o[i] = [a[i * 2], a[i * 2 + 1]]; return o; };
const CHUNK = 300000;

export class Feed {
  constructor(sink, { api = '/api/flow/', get = (...a) => fetch(...a), Source = globalThis.EventSource, now = Date.now } = {}) { Object.assign(this, { sink, api, get, Source, clock: now }); this.run = 0; this.skew = 0; this.speed = 1; this.playing = false; this.mode = null; }
  close() { this.run++; this.es?.close(); this.es = null; clearTimeout(this.reT); clearInterval(this.timer); this.playing = false; this.mode = null; this.bk = null; }
  async json(p) { const r = await this.get(this.api + p); const j = await r.json(); if (!r.ok) throw new Error(j.error || 'Request failed'); return j; }
  async load(symbol, day) { const r = await this.get(`${this.api}trades/${symbol}/${day}`); if (r.status === 404) return null; if (!r.ok) throw new Error('The day could not be read'); return open(await r.arrayBuffer()); }
  now() { return this.mode === 'replay' ? this.t : this.clock() + this.skew; }
  // Stored days directly before `day`, without a hole between them.
  before(list, day, back) { const have = new Set(list.filter(d => d.trades?.sum).map(d => d.day)), out = []; for (let t = dayMs(day) - DAY; out.length < back && have.has(dayName(t)); t -= DAY) out.unshift(dayName(t)); return out; }

  // ---- live
  async live(symbol, back = 1) {
    this.close(); const run = this.run; this.mode = 'live'; this.symbol = symbol; this.back = back; this.wait = []; this.pre = []; this.today = null; this.note = null; this.took = this.clock(); this.timer = setInterval(() => this.quiet(), 500); const es = this.es = new this.Source(`${this.api}live/${symbol}`), on = (k, f) => es.addEventListener(k, e => { if (run === this.run) f(JSON.parse(e.data)); });
    on('hello', d => { this.skew = d.now - this.clock(); this.mk = d.market; this.sink.market?.(d.market); this.reload(run); }); on('status', s => { this.note = s; this.sink.status({ ...s, mode: 'live' }); });
    on('trades', a => { if (this.wait) this.wait.push(a); else this.take(a); }); on('book', d => { if (d.full) return this.page({ t: d.t, full: true, bids: pairs(d.b), asks: pairs(d.a) }); for (const [t, b, a] of d.ev) this.page(b === null ? { t, gap: true } : { t, bids: pairs(b), asks: pairs(a) }); });
    on('filled', d => { if (d.done) this.prior = null; clearTimeout(this.reT); const ms = d.done ? 300 : Math.max(500, (this.fills = Math.min(20000, (this.fills || 500) * 2)) - (this.clock() - (this.loaded || 0))); this.reT = setTimeout(() => run === this.run && this.reload(run), ms); });
    es.onerror = () => { if (run === this.run) this.sink.status({ light: 'reconnecting', mode: 'live', note: 'The server window does not answer' }); };
  }
  // On a quiet market the clock must go on without trades, or a candle would stay open until the next one. Only while the connection is good, and a little behind, so a trade that is on its way still comes in time.
  quiet() { if (this.wait || !this.today || this.note?.trades !== 'live' || this.note.book !== 'live' || this.clock() - this.took < 1000) return; const t = this.now() - 700; if (t > (this.told || 0)) this.sink.time(this.told = t, false); }
  // The whole book comes only once, often before the stored trades are read. It waits for them, or the reset would throw it away.
  page(e) { if (this.pre) this.pre.push(e); else this.sink.book(e); }
  async reload(run) {
    if (this.busy) { this.more = true; return; } this.busy = true; this.wait ??= [];
    try {
      const today = dayName(dayOf(this.now())), list = await this.json('days/' + this.symbol), names = this.before(list, today, this.back), old = []; for (const n of names) old.push(this.prior?.name === n ? this.prior.f : await this.load(this.symbol, n)); if (names.length) this.prior = { name: names.at(-1), f: old.at(-1) };
      const f = await this.load(this.symbol, today); if (run !== this.run) return; this.sink.reset({ symbol: this.symbol, mode: 'live', market: this.mk, days: [...names, today] });
      for (const o of old) if (o) this.sink.trades(o, 0, o.n, true); this.today = f ? GrowDay.from(f) : null; if (f) this.sink.trades(this.today, 0, this.today.n, true); const w = this.wait, pre = this.pre || []; this.wait = this.pre = null; for (const a of w) this.take(a); for (const e of pre) this.sink.book(e); this.loaded = this.took = this.clock(); this.sink.time(this.told = this.now(), true);
    } catch (e) { if (run === this.run) { this.sink.status({ light: 'reconnecting', mode: 'live', note: e.message }); this.reT = setTimeout(() => run === this.run && this.reload(run), 3000); } } finally { this.busy = false; if (this.more && run === this.run) { this.more = false; this.reload(run); } }
  }
  take(a) {
    this.took = this.clock(); let g = this.today, i0 = g?.n ?? 0; const early = g ? g.day : dayOf(this.now());
    for (let k = 0; k < a.length; k += 4) {
      const id = a[k], t = a[k + 1]; if (g && id <= g.last) continue; const d = dayOf(t); if (d < early && !(g && t > g.day - 2000)) continue; // trades of the days before belong to their own files
      if (!g || d > g.day) { if (g && g.n > i0) this.sink.trades(g, i0, g.n, false); g = this.today = new GrowDay(d, id, this.mk.tick, this.mk.step); i0 = 0; }
      g.add(id, t, a[k + 2], a[k + 3]);
    }
    if (g && g.n > i0) this.sink.trades(g, i0, g.n, false); this.sink.time(this.told = Math.max(this.told || 0, this.now()), false);
  }

  // ---- replay
  async replay(symbol, day, t, back = 1) {
    this.close(); const run = this.run; this.mode = 'replay'; this.symbol = symbol; this.back = back; this.t = t ?? dayMs(day); this.sink.status({ light: 'loading', mode: 'replay' });
    const list = this.list = await this.json('days/' + symbol), kind = (await this.json('market/' + symbol).catch(() => null))?.kind, names = this.before(list, day, back), files = []; if (!list.some(d => d.day === day && d.trades?.sum)) throw new Error('This day is not stored');
    for (const n of [...names, day]) files.push(await this.load(symbol, n)); if (run !== this.run) return; this.files = files; this.names = [...names, day]; this.mk = { symbol, tick: files.at(-1).tick, step: files.at(-1).step, kind: kindOf({ symbol, kind }) }; this.sink.market?.(this.mk);
    this.first = files[0].day; await this.jump(this.t); this.timer = setInterval(() => this.beat(), 25); this.sink.status({ light: 'replay', mode: 'replay' });
  }
  async jump(t) {
    const run = this.run, day = dayName(dayOf(t)); if (t < this.first || !this.names.includes(day)) return this.replay(this.symbol, day, t, this.back);
    this.t = this.first - 1; this.fi = 0; this.i = 0; this.bk = null; this.sink.reset({ symbol: this.symbol, mode: 'replay', market: this.mk, days: this.names, t }); this.pass(t, true); await this.openBook(t); if (run !== this.run) return; this.t = t; this.sink.time(t, true);
  }
  // Hands over all trades up to and including time t.
  pass(t, past) {
    while (this.fi < this.files.length) { const f = this.files[this.fi], j = t >= f.day + DAY - 1 ? f.n : t < f.day ? this.i : Math.max(this.i, find(f, t + 1)); if (j > this.i) this.sink.trades(f, this.i, j, past); this.i = j; if (j < f.n || t < f.day + DAY) break; this.fi++; this.i = 0; }
  }
  advance(t) {
    const b = this.bk; if (b) { if (t > b.to) { this.moreBook(); t = Math.max(this.t, b.to); } while (b.i < b.ev.length && b.ev[b.i].t <= t) { const e = b.ev[b.i++]; if (e.t >= this.t) this.pass(e.t, false); this.sink.book(e); } if (b.ev.length - b.i < 50 || t > b.to - 60000) this.moreBook(); }
    this.pass(t, false); this.t = t; this.sink.time(t, false); if (t >= this.files.at(-1).day + DAY - 1) this.nextDay();
  }
  async nextDay() {
    if (this.turning) return; this.turning = true; const run = this.run, name = dayName(this.files.at(-1).day + DAY), playing = this.playing; this.playing = false;
    try { const f = this.list.some(d => d.day === name && d.trades?.sum) ? await this.load(this.symbol, name) : null; if (run !== this.run) return; if (!f) { this.sink.status({ light: 'replay', mode: 'replay', end: true }); return; } this.files.push(f); this.names.push(name); this.t = f.day; await this.openBook(f.day); this.play(playing); } finally { this.turning = false; }
  }
  beat() { const n = performance.now(), dt = Math.min(250, n - (this.beatAt || n)); this.beatAt = n; if (this.playing && !this.turning) this.advance(this.t + dt * this.speed); }
  play(on) { this.playing = on; this.beatAt = performance.now(); this.sink.play?.(on); }
  // The recorded book is read in pieces of five minutes.
  async openBook(t) { const d = dayName(dayOf(t)), info = this.list.find(x => x.day === d)?.book; if (!info || t < info.from - CHUNK || t > info.to) { this.bk = null; this.sink.book({ t, none: true, from: info?.from, to: info?.to }); return; } const run = this.run, ev = await this.piece(d, t, t + CHUNK); if (run !== this.run) return; this.bk = { day: d, ev, i: 0, to: t + CHUNK, end: info.to }; const b = this.bk; while (b.i < b.ev.length && b.ev[b.i].t <= t) this.sink.book(b.ev[b.i++]); }
  async piece(d, a, z) { const r = await this.get(`${this.api}book/${this.symbol}/${d}?from=${a}&to=${z}`); return readBook(new Uint8Array(await r.arrayBuffer())); }
  // The recorded book of a past stretch, over midnight if needed. For the heatmap.
  async past(a, z) { const out = []; for (let d = dayOf(a); d <= z; d += DAY) { try { out.push(...await this.piece(dayName(d), a, z)); } catch { /* not recorded */ } } let k = 0; for (let i = 0; i < out.length; i++) if (out[i].full && out[i].t <= a) k = i; return out.slice(k).filter(e => e.t <= z); }
  async moreBook() {
    const b = this.bk; if (!b || b.busy) return; if (b.to >= b.end || b.to >= dayMs(b.day) + DAY) { b.to = Infinity; return; } b.busy = true;
    try { const ev = await this.piece(b.day, b.to, b.to + CHUNK), last = b.ev.at(-1)?.t ?? 0; if (this.bk !== b) return; b.ev = b.ev.slice(b.i).concat(ev.filter(e => e.t > last && e.t <= b.to + CHUNK)); b.i = 0; b.to += CHUNK; } finally { b.busy = false; }
  }
}
