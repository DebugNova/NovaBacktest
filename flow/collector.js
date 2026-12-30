// Listens to one market: trades and order book. Repairs itself, records everything, and passes it on to the browser.
import { EventEmitter } from 'node:events';
import { WS, OFFLINE, HASTE } from './config.js';
import { rest } from './rest.js';
import { toTicks, toLots } from './markets.js';
import { TradeLog, patient, readMeta, writeMeta, tradeFile, readDay } from './tradelog.js';
import { BookLog } from './booklog.js';
import { BookSync } from '../public/js/flow/calc/book.js';
import { sideOf, dayOf, dayName, gaps, at, DAY } from '../public/js/flow/calc/format.js';
import fs from 'node:fs';

// QUIET: silence after which the exchange is asked whether something was missed. CALM: the longest pause between two such questions.
const RENEW = 23 * 3600e3, QUIET = { trades: 20000 / HASTE, book: 6000 / HASTE }, CALM = { trades: 60000 / HASTE, book: 30000 / HASTE }, PAGE = 1000, CLOSE_NOW = 60; // pages of 1000 trades that are loaded before going on
export class Collector extends EventEmitter {
  // deps: replaced in tests
  constructor(mk, { Socket = globalThis.WebSocket, ask = rest, now = Date.now, record = () => true, settle = 1500 / HASTE, patience = 4000 } = {}) {
    super(); this.setMaxListeners(100); Object.assign(this, { mk, Socket, ask, now, record, settle, patience }); this.log = new TradeLog(mk); this.log.onday = d => { this.emit('day', dayName(d)); }; this.books = new BookLog(mk.symbol);
    this.sync = new BookSync(why => this.loadBook(why)); this.socks = {}; this.held = null; this.state = { trades: 'off', book: 'off' }; this.lag = 0; this.skew = 0; this.running = false; this.gapCount = 0; this.filling = null; this.reconnects = 0;
  }
  start() {
    if (this.running) return; this.running = true; if (OFFLINE) { this.set('trades', 'offline'); this.set('book', 'offline'); return; }
    this.connect('trades'); this.connect('book'); this.timer = setInterval(() => this.watch(), 1000); this.saver = setInterval(() => this.log.flush(), 1000);
    this.ask('time').then(x => { this.skew = x.serverTime - this.now(); }).catch(() => {});
  }
  stop() { this.running = false; clearTimeout(this.again); clearInterval(this.timer); clearInterval(this.saver); for (const k of ['trades', 'book']) this.drop(k); this.log.flush(); this.log.close(); this.books.close(); }
  set(k, v) { if (this.state[k] === v) return; this.state[k] = v; this.emit('status', this.status()); }
  status() { const s = this.state, w = s.trades === 'offline' ? 'offline' : s.trades !== 'live' || s.book !== 'live' ? 'reconnecting' : this.lag > 2000 ? 'delayed' : 'live'; return { light: w, trades: s.trades, book: s.book, lag: Math.round(this.lag), lastId: this.log.lastId, lastT: this.log.lastT, gap: this.gap || null, filling: this.filling, reconnects: this.reconnects }; }

  // ---- connections
  connect(kind) {
    if (!this.running) return; const old = this.socks[kind], s = this.mk.symbol.toLowerCase(), w = new this.Socket(kind === 'trades' ? `${WS}/market/ws/${s}@aggTrade` : `${WS}/public/ws/${s}@depth@100ms`), c = { w, born: this.now(), heard: this.now(), tries: old?.dead ? old.tries : 0, asked: 0 }; this.socks[kind] = c;
    if (kind === 'book') { this.sync.reset(); }
    w.onopen = () => { c.heard = this.now(); kind === 'book' ? this.loadBook('New connection') : this.greet(c); };
    w.onmessage = m => { c.heard = this.now(); c.tries = c.asked = c.mute = 0; if (this.socks[kind] !== c && kind === 'book') return; const x = JSON.parse(m.data); kind === 'trades' ? this.onTrade(x) : this.onBook(x); };
    w.onclose = w.onerror = () => this.lost(kind, c);
    // Before the 24 hour limit a new connection takes over. Trades overlap and are told apart by their ID.
    if (old && !old.dead) { old.dead = true; setTimeout(() => { old.w.onclose = old.w.onerror = null; try { old.w.close(); } catch {} }, kind === 'trades' ? 3000 : 0); }
  }
  lost(kind, c) { if (c.dead || this.socks[kind] !== c || !this.running) return; c.dead = true; try { c.w.close(); } catch {} this.reconnects++; this.set(kind, 'reconnecting'); if (kind === 'book') { this.hole(); this.sync.reset(); } const ms = Math.min(20000, 400 * 2 ** c.tries++); c.retry = setTimeout(() => this.connect(kind), ms); c.retry.unref?.(); }
  drop(kind) { const c = this.socks[kind]; if (!c) return; c.dead = true; clearTimeout(c.retry); c.w.onclose = c.w.onerror = c.w.onmessage = null; try { c.w.close(); } catch {} }
  watch() { const t = this.now(); for (const k of ['trades', 'book']) { const c = this.socks[k]; if (!c || c.dead) continue; if (t - c.heard > Math.min(CALM[k], QUIET[k] * (1 + c.asked))) this.pulse(k, c); else if (t - c.born > RENEW) this.connect(k); } }

  // Silence is normal on a small market. So the exchange is asked for the newest trade, or for the best prices. Only when it knows something that never arrived here, or does not answer twice in a row, the connection counts as lost. A home line can stall for some seconds.
  async pulse(kind, c) {
    if (c.asking) return; c.asking = true; const t0 = c.heard, mine = () => this.running && !c.dead && this.socks[kind] === c, late = new Promise((_, bad) => { setTimeout(() => bad(new Error('No answer')), this.patience).unref?.(); }), ask = p => Promise.race([this.ask(p, kind === 'trades' ? 20 : 2, true), late]), rest = () => new Promise(r => setTimeout(r, this.settle));
    try {
      let good; if (kind === 'trades') { const r = (await ask(`aggTrades?symbol=${this.mk.symbol}&limit=1`)).at(-1), id = r?.a ?? -1; good = () => c.heard !== t0 || this.log.lastId == null || id <= this.log.lastId; }
      else { const s = await ask(`depth?symbol=${this.mk.symbol}&limit=5`), B = this.sync.book, best = [s.bids[0] && toTicks(s.bids[0][0], this.mk, -1), s.asks[0] && toTicks(s.asks[0][0], this.mk, 1)]; good = () => c.heard !== t0 || this.state.book === 'live' && best[0] === B.best()[0] && best[1] === B.best()[1]; }
      // What is on its way right now gets a moment to arrive.
      if (!good()) { await rest(); if (mine() && !good()) return this.lost(kind, c); } c.mute = 0; if (mine() && c.heard === t0) { c.heard = this.now(); c.asked++; c.tries = 0; if (kind === 'trades' && this.state.trades !== 'live') this.greet(c); }
    } catch { if (mine() && c.heard === t0 && (c.mute = (c.mute || 0) + 1) > 1) this.lost(kind, c); } finally { c.asking = false; }
  }
  // A new connection asks at once what the newest trade is. So a quiet market is live without waiting for the next trade, and a hole is closed right away.
  async greet(c) {
    let r; try { r = (await this.ask(`aggTrades?symbol=${this.mk.symbol}&limit=1`, 20, true)).at(-1); } catch { return; } if (!this.running || c.dead || this.socks.trades !== c || this.held) return; c.tries = 0; const last = this.log.lastId, tr = r && Number.isInteger(r.a) ? this.parse(r) : null;
    if (tr && last == null) { if (dayOf(tr.t) === dayOf(this.now() + this.skew)) this.take(tr); } else if (tr && tr.id > last) { this.held = [tr]; if (tr.id > last + 1) return this.closeGap(last + 1, tr.id - 1); this.held = null; this.take(tr); } this.ready();
  }
  ready() { this.set('trades', 'live'); if (!this.met) { this.met = true; this.emit('ready'); } }

  // ---- trades
  parse(x) { const side = sideOf(x.m); return { id: x.a, t: x.T, side, price: toTicks(x.p, this.mk, side), lots: toLots(x.q, this.mk) }; }
  onTrade(x) {
    if (x.e && x.e !== 'aggTrade') return; this.lag = this.lag * 0.95 + Math.max(0, this.now() + this.skew - x.T) * 0.05; const tr = this.parse(x);
    if (this.held) { this.held.push(tr); return; } const last = this.log.lastId;
    if (last != null && tr.id > last + 1) { this.held = [tr]; this.closeGap(last + 1, tr.id - 1); return; } this.take(tr); if (this.state.trades !== 'live') this.ready();
  }
  take(tr) { if (!this.log.add(tr)) return; this.emit('trade', tr); }
  // Trades that were missed are loaded by their ID before the new ones go on. A hole that is too large is filled later, step by step.
  async closeGap(from, to) {
    if (to - from + 1 > CLOSE_NOW * PAGE) { this.gap = { from, to, at: this.now() }; }
    else {
      try { for (let id = from; id <= to;) { const rows = await this.ask(`aggTrades?symbol=${this.mk.symbol}&fromId=${id}&limit=${PAGE}`, 20, true), use = rows.map(r => this.parse(r)).filter(r => r.id >= id && r.id <= to); if (!use.length || !this.running) throw new Error('empty'); for (const r of use) this.take(r); id = use.at(-1).id + 1; } this.gap = null; }
      catch { this.gap = { from: this.log.lastId + 1, to, at: this.now() }; }
    }
    const h = this.held || []; this.held = null; for (const r of h) this.take(r); this.ready(); this.emit('status', this.status()); if (this.gap) this.fillToday();
  }
  // The ID of the first trade of today. The exchange answers for one hour at a time, and a quiet market can start its day hours after midnight.
  async firstOf(day, name) {
    this.log.flush(); const file = tradeFile(this.mk.symbol, name), f = fs.existsSync(file) ? readDay(this.mk.symbol, name) : null, own = f?.n ? at(f, 0) : null, end = own ? own.t : this.now() + this.skew;
    for (let t = day; t <= end && this.running; t += 3600e3) { const r = await this.ask(`aggTrades?symbol=${this.mk.symbol}&startTime=${t}&endTime=${t + 3600e3 - 1}&limit=1`, 20); if (Number.isInteger(r[0]?.a)) return own ? Math.min(own.id, r[0].a) : r[0].a; } return own?.id ?? null;
  }
  // Loads what is missing today, newest part first, and merges it into the file.
  async fillToday() {
    if (this.filling || OFFLINE || !this.running) return; const day = dayOf(this.now() + this.skew), name = dayName(day); this.filling = { day: name, left: 0 };
    try {
      let meta = readMeta(this.mk.symbol, name) || {}; if (meta.firstId == null) { const id = await this.firstOf(day, name); if (id != null) { meta = { ...meta, firstId: id }; writeMeta(this.mk.symbol, name, meta); } }
      for (let guard = 0; guard < 200 && this.running; guard++) {
        this.log.flush(); if (!fs.existsSync(tradeFile(this.mk.symbol, name))) break; const g = gaps(readDay(this.mk.symbol, name), meta.firstId ?? null); if (!g.length) { this.gap = null; break; }
        const last = g.at(-1), from = Math.max(last.from, last.to - 20 * PAGE + 1), got = []; this.filling = { day: name, left: g.reduce((a, x) => a + x.to - x.from + 1, 0) }; this.emit('status', this.status());
        for (let id = from; id <= last.to && this.running;) { const rows = await this.ask(`aggTrades?symbol=${this.mk.symbol}&fromId=${id}&limit=${PAGE}`, 20), use = rows.map(r => this.parse(r)).filter(r => r.id >= id && r.id <= last.to); if (!use.length) break; got.push(...use); id = use.at(-1).id + 1; }
        const mine = got.filter(x => dayOf(x.t) === day); if (!mine.length) break; await patient(() => this.log.merge(day, mine)); this.emit('filled', { day: name, from: mine[0].id, to: mine.at(-1).id });
      }
    } catch (e) { this.gap ??= { at: this.now() }; clearTimeout(this.again); this.again = setTimeout(() => this.fillToday(), 60000 / HASTE); this.again.unref?.(); } finally { this.filling = null; this.emit('status', this.status()); this.emit('filled', { day: name, done: true }); }
  }

  // ---- order book
  // A price between two ticks keeps its text, see Fold in calc/book.js.
  rows(a, side) { const m = this.mk; return a.map(([p, q]) => { const k = toTicks(p, m, side); return Math.abs(+p / m.tick - k) < 1e-3 ? [k, toLots(q, m)] : [k, toLots(q, m), +p]; }); }
  // Never before the last change that arrived: the two clocks differ a little, and a gap in the past would be lost when the book is read again.
  hole() { const t = Math.max(Math.round(this.now() + this.skew), this.bookT || 0); this.holeT = t; this.books.gap(t); this.emit('bookgap', t); }
  async loadBook(why) {
    if (this.loading) return; this.loading = true; if (this.state.book === 'live') this.hole(); this.set('book', 'reconnecting'); this.why = why;
    try {
      for (let i = 0; i < 30 && !this.sync.buf.length && this.running; i++) await new Promise(r => setTimeout(r, 50)); // the changes must already be flowing
      const s = await this.ask(`depth?symbol=${this.mk.symbol}&limit=1000`, 20, true); if (!this.running) return; this.loading = false; if (this.sync.snapshot({ id: s.lastUpdateId, bids: this.rows(s.bids, -1), asks: this.rows(s.asks, 1) })) { this.set('book', 'live'); this.books.minute = 0; if (this.record()) this.books.picture(this.sync.book, this.pictureT()); this.emit('bookreset'); }
    } catch { setTimeout(() => this.running && this.state.book !== 'live' && this.loadBook('Try again'), 3000).unref?.(); } finally { this.loading = false; }
  }
  // A whole book carries the time of the last change it holds. The page and the recording use the same, so a replay starts after a gap in the same moment as live did.
  pictureT() { return Math.max(this.bookT || Math.round(this.now() + this.skew), this.holeT || 0); }
  onBook(x) {
    if (x.e && x.e !== 'depthUpdate') return; const e = { U: x.U, u: x.u, pu: x.pu, t: x.T || x.E, bids: this.rows(x.b, -1), asks: this.rows(x.a, 1) };
    this.bookT = Math.max(this.bookT || 0, e.t); if (!this.sync.event(e)) return; const [b, a] = this.sync.book.best(); if (b >= a) return this.sync.lost('Bid above ask'); if (this.record()) this.books.change(this.sync.book, e); this.emit('book', e);
  }
}
