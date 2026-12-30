import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { exec, execFile } from 'node:child_process';
import { buildSymbol, cacheDir, dollarRates, listSymbols, readConfig } from './scripts/build-data.js';
import { flowApi } from './flow/index.js';
import { liveApi } from './live/index.js';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PUB = path.join(ROOT, 'public');
const USER = process.env.BT_USERDATA || path.join(ROOT, 'userdata');
const SESS = path.join(USER, 'sessions');
const cfg = readConfig();
const PORT = +process.env.PORT || cfg.port || 5178;
fs.mkdirSync(SESS, { recursive: true });

// EURUSD is ready at the start. The other markets are prepared the first time they are opened, in their own process so live prices keep running.
const meta = {}, preparing = {}; let known = null;
try { meta.EURUSD = buildSymbol('EURUSD'); } catch (e) { console.error(e.message); }
const symbols = () => known ??= listSymbols();
async function symbol(id) {
  if (meta[id]) return meta[id]; if (!symbols().some(s => s.symbol === id)) return null;
  preparing[id] ??= new Promise((ok, bad) => execFile(process.execPath, [path.join(ROOT, 'scripts', 'build-data.js'), id], { windowsHide: true, maxBuffer: 1e7 }, (e, out, err) => e ? bad(new Error((err || e.message).trim().split('\n').at(-1))) : ok())).finally(() => { delete preparing[id]; });
  await preparing[id]; return meta[id] ??= buildSymbol(id);
}

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.json': 'application/json' };
const json = (res, code, body) => { res.writeHead(code, { 'content-type': 'application/json', 'cache-control': 'no-store' }); res.end(JSON.stringify(body)); };
const okId = id => /^[a-z0-9]{6,40}$/.test(id);
const sessFile = id => path.join(SESS, id + '.json');

// Write to a temp file, keep the previous version as .bak, then swap, so a crash never leaves a half-written session.
function saveAtomic(file, text) {
  const tmp = file + '.tmp';
  fs.writeFileSync(tmp, text);
  if (fs.existsSync(file)) fs.copyFileSync(file, file + '.bak');
  fs.renameSync(tmp, file);
}
function loadJson(file) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); }
  catch (e) { if (fs.existsSync(file + '.bak')) return JSON.parse(fs.readFileSync(file + '.bak', 'utf8')); throw e; }
}
const readBody = req => new Promise((ok, bad) => {
  const chunks = []; let n = 0;
  req.on('data', c => { n += c.length; if (n > 64e6) { bad(new Error('Too large')); req.destroy(); } else chunks.push(c); });
  req.on('end', () => ok(Buffer.concat(chunks).toString('utf8'))); req.on('error', bad);
});

const flow = flowApi({ user: USER, saveAtomic, loadJson, readBody });
const live = liveApi({ user: USER, saveAtomic, loadJson, readBody });

const server = http.createServer(async (req, res) => {
  try {
    const host = (req.headers.host || '').split(':')[0];
    if (host !== 'localhost' && host !== '127.0.0.1') return json(res, 403, { error: 'Local access only' });
    if (req.method !== 'GET' && req.headers.origin && !/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(req.headers.origin)) return json(res, 403, { error: 'Bad origin' });
    const url = new URL(req.url, 'http://localhost');
    const p = decodeURIComponent(url.pathname);

    if (p.startsWith('/api/flow/')) return await flow(req, res, url, p);
    if (p === '/api/symbols') return json(res, 200, symbols().map(s => { const { stamp, ...m } = meta[s.symbol] || {}; return { ...s, ...m }; }));
    if (p.startsWith('/api/symbols/')) { const m = await symbol(p.slice(13)); if (!m) return json(res, 404, { error: 'No price files for this market' }); const { stamp, ...x } = m; return json(res, 200, x); }
    if (p.startsWith('/api/rates/')) { const c = p.slice(11); return /^[A-Z]{3}$/.test(c) ? json(res, 200, dollarRates(c)) : json(res, 400, { error: 'Bad currency' }); }
    if (p.startsWith('/api/data/')) {
      const m = meta[p.slice(10)];
      if (!m) return json(res, 404, { error: 'Unknown symbol' });
      const tag = `"${m.version}"`;
      if (req.headers['if-none-match'] === tag) { res.writeHead(304, { etag: tag }); return res.end(); }
      res.writeHead(200, { 'content-type': 'application/octet-stream', 'content-length': m.bytes, etag: tag, 'cache-control': 'no-cache' });
      return fs.createReadStream(path.join(cacheDir(m.symbol), m.symbol + '.bin')).pipe(res);
    }
    if (p === '/api/live' || p.startsWith('/api/live/')) return await live(req, res, url, p);
    if (p === '/api/settings') {
      const f = path.join(USER, 'settings.json');
      if (req.method === 'PUT') { const b = await readBody(req); JSON.parse(b); saveAtomic(f, b); return json(res, 200, { ok: true }); }
      return json(res, 200, fs.existsSync(f) ? loadJson(f) : {});
    }
    if (p === '/api/sessions') {
      const list = [];
      for (const f of fs.readdirSync(SESS)) if (f.endsWith('.json')) {
        try { const { drawings, snaps, ...s } = loadJson(path.join(SESS, f)); list.push(s); } catch (e) { console.error('Unreadable session', f, e.message); }
      }
      return json(res, 200, list.sort((a, b) => (b.updated || 0) - (a.updated || 0)));
    }
    if (p.startsWith('/api/sessions/')) {
      const id = p.slice(14);
      if (!okId(id)) return json(res, 400, { error: 'Bad id' });
      const f = sessFile(id);
      if (req.method === 'PUT' || req.method === 'POST') { const b = await readBody(req); if (JSON.parse(b).id !== id) return json(res, 400, { error: 'Id mismatch' }); saveAtomic(f, b); return json(res, 200, { ok: true }); }
      if (!fs.existsSync(f)) return json(res, 404, { error: 'Session not found' });
      if (req.method === 'DELETE') { for (const x of [f, f + '.bak']) if (fs.existsSync(x)) fs.unlinkSync(x); return json(res, 200, { ok: true }); }
      return json(res, 200, loadJson(f));
    }
    if (p.startsWith('/api/')) return json(res, 404, { error: 'Not found' });

    const file = path.normalize(path.join(PUB, p === '/' ? 'index.html' : p));
    if (!file.startsWith(PUB + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) { res.writeHead(404); return res.end('Not found'); }
    res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-cache' });
    fs.createReadStream(file).pipe(res);
  } catch (e) { console.error(e); if (!res.headersSent) json(res, 500, { error: e.message }); else res.end(); }
});
const link = `http://localhost:${PORT}`;
const open = () => { if (process.argv.includes('--open')) exec(`start "" "${link}"`); };
server.on('error', e => {
  if (e.code === 'EADDRINUSE') { console.log(`Already running at ${link}`); open(); setTimeout(() => process.exit(0), 500); }
  else throw e;
});
server.listen(PORT, '127.0.0.1', () => { flow.start(); console.log(`Backtest app running at ${link}  (close this window to stop it)`); open(); });
for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(sig, () => { flow.stop(); live.stop(); process.exit(0); });
