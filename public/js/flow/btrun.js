// A running backtest: hands out the days to a few workers and collects the answers. It goes on when the page of the backtest is closed.
import { DAY, dayMs, dayName } from './calc/format.js';
export class Run {
  // stored: the list of stored days. days: the days to test. jobs: [{ key, set, only }].
  constructor({ symbol, market, stored, days, jobs, cost, money, balance, bias = {}, zones = [], workers }) {
    const have = new Map(stored.filter(d => d.trades?.sum).map(d => [d.day, d])); this.days = days; this.out = new Map(jobs.map(j => [j.key, []])); this.done = 0; this.total = days.length; this.trades = 0; this.ms = 0; this.t0 = performance.now(); this.failed = []; this.phase = 'Reading older days'; this.jobs = jobs;
    const first = dayMs(days[0]) - 34 * DAY, last = dayMs(days.at(-1)), digs = [...have.keys()].filter(d => dayMs(d) >= first && dayMs(d) < last).sort(); this.base = { k: 'start', symbol, market, digs, jobs, cost, money, balance, bias, zones };
    // Four days in a row for the same worker, so most days are read only once.
    this.queue = []; for (let i = 0; i < days.length; i += 4) this.queue.push(days.slice(i, i + 4).map(day => ({ k: 'day', day, before: have.has(dayName(dayMs(day) - DAY)), book: !!have.get(day)?.book }))); this.count = Math.max(1, Math.min(workers || Math.min(3, Math.floor((navigator.hardwareConcurrency || 2) / 2)), this.queue.length)); this.wait = new Promise((ok, bad) => { this.ok = ok; this.bad = bad; });
  }
  start(onstep) { this.onstep = onstep; this.pool = Array.from({ length: this.count }, () => { const w = new Worker('/js/flow/btworker.js', { type: 'module' }); w.mine = []; w.onmessage = ({ data }) => this.hear(w, data); w.onerror = e => this.end(new Error(e.message || 'The backtest stopped')); w.postMessage(this.base); return w; }); return this.wait; }
  hear(w, d) {
    if (this.over) return; if (d.k === 'day') { this.done++; this.trades += d.n; this.ms += d.ms; for (const { key, res } of d.out) this.out.get(key).push(res); this.phase = ''; this.onstep?.(this); } else if (d.k === 'error') { if (!d.day) return this.end(new Error(d.error)); this.done++; this.failed.push(d.day); this.onstep?.(this); d.k = 'free'; }
    if (d.k !== 'free') return; if (!w.mine.length) w.mine = this.queue.shift() || []; const n = w.mine.shift(); if (n) w.postMessage(n); else if (this.done >= this.total) this.end();
  }
  // Rest of the time from the days so far, in seconds.
  get left() { return this.done ? (performance.now() - this.t0) / this.done * (this.total - this.done) / 1000 : null; }
  stop() { this.stopped = true; this.end(); }
  end(e) { if (this.over) return; this.over = true; this.took = (performance.now() - this.t0) / 1000; for (const w of this.pool || []) w.terminate(); for (const l of this.out.values()) l.sort((a, b) => a.day < b.day ? -1 : 1); if (e) this.bad(e); else this.ok(this); }
}
