// Listens to one market: trades and order book. Repairs itself, records everything, and passes it on to the browser.
import { EventEmitter } from 'node:events';
import { WS, OFFLINE } from './config.js';
import { rest } from './rest.js';
import { toTicks, toLots } from './markets.js';
import { TradeLog, readMeta, writeMeta, tradeFile, readDay } from './tradelog.js';
import { BookLog } from './booklog.js';
import { BookSync } from '../public/js/flow/calc/book.js';
import { sideOf, dayOf, dayName, gaps, DAY } from '../public/js/flow/calc/format.js';
import fs from 'node:fs';

const RENEW = 23 * 3600e3, QUIET = { trades: 20000, book: 6000 }, PAGE = 1000, CLOSE_NOW = 60; // pages of 1000 trades that are loaded before going on
export class Collector extends EventEmitter {
  // deps: replaced in tests
  constructor(mk, { Socket = globalThis.WebSocket, ask = rest, now = Date.now, record = () => true } = {}) {
    super(); this.setMaxListeners(100); Object.assign(this, { mk, Socket, ask, now, record }); this.log = new TradeLog(mk); this.log.onday = d => { this.emit('day', dayName(d)); }; this.books = new BookLog(mk.symbol);
    this.sync = new BookSync(why => this.loadBook(why)); this.socks = {}; this.held = null; this.recent = []; this.state = { trades: 'off', book: 'off' }; this.lag = 0; this.skew = 0; this.running = false; this.gapCount = 0; this.filling = null; this.reconnects = 0;
  }
  start() {
    if (this.running) return; this.running = true; if (OFFLINE) { this.set('trades', 'offline'); this.set('book', 'offline'); return; }
    this.connect('trades'); this.connect('book'); this.timer = setInterval(() => this.watch(), 1000); this.saver = setInterval(() => this.log.flush(), 1000);
    this.ask('time').then(x => { this.skew = x.serverTime - this.now(); }).catch(() => {});
  }
  stop() { this.running = false; clearInterval(this.timer); clearInterval(this.saver); for (const k of ['trades', 'book']) this.drop(k); this.log.flush(); this.log.close(); this.books.close(); }
  set(k, v) { if (this.state[k] === v) return; this.state[k] = v; this.emit('status', this.status()); }
  status() { const s = this.state, w = s.trades === 'offline' ? 'offline' : s.trades !== 'live' || s.book !== 'live' ? 'reconnecting' : this.lag > 2000 ? 'delayed' : 'live'; return { light: w, trades: s.trades, book: s.book, lag: Math.round(this.lag), lastId: this.log.lastId, lastT: this.log.lastT, gap: this.gap || null, filling: this.filling, reconnects: this.reconnects }; }

  // ---- connections
  connect(kind) {
    if (!this.running) return; const old = this.socks[kind], s = this.mk.symbol.toLowerCase(), w = new this.Socket(kind === 'trades' ? `${WS}/market/ws/${s}@aggTrade` : `${WS}/public/ws/${s}@depth@100ms`), c = { w, born: this.now(), heard: this.now(), tries: old?.dead ? old.tries : 0 }; this.socks[kind] = c;
    if (kind === 'book') { this.sync.reset(); }
    w.onopen = () => { c.heard = this.now(); if (kind === 'book') this.loadBook('New connection'); };
    w.onmessage = m => { c.heard = this.now(); c.tries = 0; if (this.socks[kind] !== c && kind === 'book') return; const x = JSON.parse(m.data); kind === 'trades' ? this.onTrade(x) : this.onBook(x); };
    w.onclose = w.onerror = () => this.lost(kind, c);
    // Before the 24 hour limit a new connection takes over. Trades overlap and are told apart by their ID.
    if (old && !old.dead) { old.dead = true; setTimeout(() => { old.w.onclose = old.w.onerror = null; try { old.w.close(); } catch {} }, kind === 'trades' ? 3000 : 0); }
  }
  lost(kind, c) { if (c.dead || this.socks[kind] !== c || !this.running) return; c.dead = true; try { c.w.close(); } catch {} this.reconnects++; this.set(kind, 'reconnecting'); if (kind === 'book') { this.hole(); this.sync.reset(); } const ms = Math.min(20000, 400 * 2 ** c.tries++); c.retry = setTimeout(() => this.connect(kind), ms); c.retry.unref?.(); }
  drop(kind) { const c = this.socks[kind]; if (!c) return; c.dead = true; clearTimeout(c.retry); c.w.onclose = c.w.onerror = c.w.onmessage = null; try { c.w.close(); } catch {} }
  watch() { const t = this.now(); for (const k of ['trades', 'book']) { const c = this.socks[k]; if (!c || c.dead) continue; if (t - c.heard > QUIET[k]) this.lost(k, c); else if (t - c.born > RENEW) this.connect(k); } }

  // ---- trades
  parse(x) { return { id: x.a, t: x.T, side: sideOf(x.m), price: toTicks(x.p, this.mk), lots: toLots(x.q, this.mk) }; }
  onTrade(x) {
    if (x.e && x.e !== 'aggTrade') return; this.lag = this.lag * 0.95 + Math.max(0, this.now() + this.skew - x.T) * 0.05; const tr = this.parse(x);
    if (this.held) { this.held.push(tr); return; } const last = this.log.lastId;
    if (last != null && tr.id > last + 1) { this.held = [tr]; this.closeGap(last + 1, tr.id - 1); return; } this.take(tr); if (this.state.trades !== 'live') this.set('trades', 'live');
  }
  take(tr) { if (!this.log.add(tr)) return; this.recent.push(tr); if (this.recent.length > 60000) this.recent.splice(0, 20000); this.emit('trade', tr); }
  // Trades that were missed are loaded by their ID before the new ones go on. A hole that is too large is filled later, step by step.
  async closeGap(from, to) {
    if (to - from + 1 > CLOSE_NOW * PAGE) { this.gap = { from, to, at: this.now() }; }
    else {
      try { for (let id = from; id <= to;) { const rows = await this.ask(`aggTrades?symbol=${this.mk.symbol}&fromId=${id}&limit=${PAGE}`, 20, true), use = rows.map(r => this.parse(r)).filter(r => r.id >= id && r.id <= to); if (!use.length || !this.running) throw new Error('empty'); for (const r of use) this.take(r); id = use.at(-1).id + 1; } this.gap = null; }
      catch { this.gap = { from: this.log.lastId + 1, to, at: this.now() }; }
    }
    const h = this.held || []; this.held = null; for (const r of h) this.take(r); this.set('trades', 'live'); this.emit('status', this.status()); if (this.gap) this.fillToday();
  }
  // Loads what is missing today, newest part first, and merges it into the file.
  async fillToday() {
    if (this.filling || OFFLINE || !this.running) return; const day = dayOf(this.now() + this.skew), name = dayName(day); this.filling = { day: name, left: 0 };
    try {
      let meta = readMeta(this.mk.symbol, name) || {}; if (meta.firstId == null) { const r = await this.ask(`aggTrades?symbol=${this.mk.symbol}&startTime=${day}&endTime=${day + 3600e3 - 1}&limit=1`, 20); if (r[0]) { meta = { ...meta, firstId: r[0].a }; writeMeta(this.mk.symbol, name, meta); } }
      for (let guard = 0; guard < 200 && this.running; guard++) {
        this.log.flush(); if (!fs.existsSync(tradeFile(this.mk.symbol, name))) break; const g = gaps(readDay(this.mk.symbol, name), meta.firstId ?? null); if (!g.length) { this.gap = null; break; }
        const last = g.at(-1), from = Math.max(last.from, last.to - 20 * PAGE + 1), got = []; this.filling = { day: name, left: g.reduce((a, x) => a + x.to - x.from + 1, 0) }; this.emit('status', this.status());
        for (let id = from; id <= last.to && this.running;) { const rows = await this.ask(`aggTrades?symbol=${this.mk.symbol}&fromId=${id}&limit=${PAGE}`, 20), use = rows.map(r => this.parse(r)).filter(r => r.id >= id && r.id <= last.to); if (!use.length) break; got.push(...use); id = use.at(-1).id + 1; }
        const mine = got.filter(x => dayOf(x.t) === day); if (!mine.length) break; this.log.merge(day, mine); this.emit('filled', { day: name, from: mine[0].id, to: mine.at(-1).id });
      }
    } catch (e) { this.gap ??= { at: this.now() }; } finally { this.filling = null; this.emit('status', this.status()); this.emit('filled', { day: name, done: true }); }
  }

  // ---- order book
  hole() { const t = Math.round(this.now() + this.skew); this.holeT = t; this.books.gap(t); this.emit('bookgap', t); }
  async loadBook(why) {
    if (this.loading) return; this.loading = true; if (this.state.book === 'live') this.hole(); this.set('book', 'reconnecting'); this.why = why;
    try {
      for (let i = 0; i < 30 && !this.sync.buf.length && this.running; i++) await new Promise(r => setTimeout(r, 50)); // the changes must already be flowing
      const s = await this.ask(`depth?symbol=${this.mk.symbol}&limit=1000`, 20, true); if (!this.running) return; const side = a => a.map(([p, q]) => [toTicks(p, this.mk), toLots(q, this.mk)]);
      this.loading = false; if (this.sync.snapshot({ id: s.lastUpdateId, bids: side(s.bids), asks: side(s.asks) })) { this.set('book', 'live'); this.books.minute = 0; if (this.record()) this.books.picture(this.sync.book, this.pictureT()); this.emit('bookreset'); }
    } catch { setTimeout(() => this.running && this.state.book !== 'live' && this.loadBook('Try again'), 3000).unref?.(); } finally { this.loading = false; }
  }
  // A whole book carries the time of the last change it holds. The page and the recording use the same, so a replay starts after a gap in the same moment as live did.
  pictureT() { return Math.max(this.bookT || Math.round(this.now() + this.skew), this.holeT || 0); }
  onBook(x) {
    if (x.e && x.e !== 'depthUpdate') return; const side = a => a.map(([p, q]) => [toTicks(p, this.mk), toLots(q, this.mk)]), e = { U: x.U, u: x.u, pu: x.pu, t: x.T || x.E, bids: side(x.b), asks: side(x.a) };
    this.bookT = Math.max(this.bookT || 0, e.t); if (!this.sync.event(e)) return; const [b, a] = this.sync.book.best(); if (b >= a) return this.sync.lost('Bid above ask'); if (this.record()) this.books.change(this.sync.book, e); this.emit('book', e);
  }
}
