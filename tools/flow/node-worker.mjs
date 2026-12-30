// Runs the order flow worker (public/js/flow/worker.js) in Node against a running server, for tests without a browser. One per process.
// Usage: const w = await nodeWorker('http://localhost:5340'); w.on('now', f); w.send('replay', {...}); await w.ask('step', {...});
class Source { // the little of EventSource that feed.js needs
  constructor(url) { this.f = new Map(); this.stop = new AbortController(); this.run(url).catch(() => { if (!this.closed) this.onerror?.(); }); }
  addEventListener(k, f) { this.f.set(k, f); }
  close() { this.closed = true; this.stop.abort(); }
  async run(url) { const r = await fetch(url, { signal: this.stop.signal }), d = new TextDecoder(); let rest = ''; for await (const c of r.body) { rest += d.decode(c, { stream: true }); let i; while ((i = rest.indexOf('\n\n')) >= 0) { const m = /^event: (.*)\ndata: (.*)/s.exec(rest.slice(0, i)); rest = rest.slice(i + 2); if (m && !this.closed) this.f.get(m[1])?.({ data: m[2] }); } } }
}
export async function nodeWorker(base) {
  const real = globalThis.fetch, subs = new Map(), open = new Map(), every = globalThis.setInterval; let n = 0; globalThis.fetch = (u, o) => real(typeof u === 'string' && u[0] === '/' ? base + u : u, o); globalThis.EventSource = Source; globalThis.setInterval = (...a) => { const t = every(...a); t.unref(); return t; };
  // Messages arrive later and as copies, like between a page and a real worker.
  globalThis.postMessage = d => { const c = structuredClone(d); setImmediate(() => { if (c.re) { const q = open.get(c.re); open.delete(c.re); c.error ? q?.[1](new Error(c.error)) : q?.[0](c.v); } else for (const f of subs.get(c.k) || []) f(c); }); };
  globalThis.onmessage = null; await import('../../public/js/flow/worker.js'); const post = d => { const c = structuredClone(d); setImmediate(() => globalThis.onmessage({ data: c })); };
  return { on(k, f) { if (!subs.has(k)) subs.set(k, new Set()); subs.get(k).add(f); return () => subs.get(k).delete(f); }, send: (k, d = {}) => post({ k, ...d }), ask: (k, d = {}) => new Promise((ok, bad) => { const id = ++n; open.set(id, [ok, bad]); post({ k, id0: id, ...d }); }), close: () => post({ k: 'close' }) };
}
