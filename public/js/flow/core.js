// The page side of the worker: send() a command, ask() for an answer, on() for what the worker reports by itself.
export class Core {
  constructor() { this.w = new Worker('/js/flow/worker.js', { type: 'module' }); this.n = 0; this.open = new Map(); this.subs = new Map(); this.w.onmessage = ({ data }) => { if (data.re) { const q = this.open.get(data.re); this.open.delete(data.re); data.error ? q?.bad(new Error(data.error)) : q?.ok(data.v); } else for (const f of this.subs.get(data.k) || []) f(data); }; this.w.onerror = e => console.error('Order flow worker:', e.message, e.filename, e.lineno); }
  send(k, d = {}) { this.w.postMessage({ k, ...d }); }
  ask(k, d = {}) { return new Promise((ok, bad) => { const id = ++this.n; this.open.set(id, { ok, bad }); this.w.postMessage({ k, id0: id, ...d }); }); }
  on(k, f) { if (!this.subs.has(k)) this.subs.set(k, new Set()); this.subs.get(k).add(f); return () => this.subs.get(k).delete(f); }
  close() { this.w.terminate(); this.open.clear(); this.subs.clear(); }
}
