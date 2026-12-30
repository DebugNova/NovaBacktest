// Server part of the order flow view. Everything under /api/flow/ ends up here.
import fs from 'node:fs';
import path from 'node:path';

export const VERSION = 1;
const send = (res, code, body) => { res.writeHead(code, { 'content-type': 'application/json', 'cache-control': 'no-store' }); res.end(JSON.stringify(body)); };

// user: folder of the owner's settings. tools: helpers of server.js, so files are written the same safe way.
export function flowApi({ user, saveAtomic, loadJson, readBody }) {
  const dir = path.join(user, 'flow'), settings = path.join(dir, 'settings.json');
  return async function handle(req, res, url, p) {
    const name = p.slice('/api/flow/'.length);
    if (name === 'status') return send(res, 200, { ok: true, version: VERSION });
    if (name === 'settings') {
      if (req.method === 'PUT') {
        const text = await readBody(req), v = JSON.parse(text);
        if (!v || typeof v !== 'object' || !Number.isInteger(v.v)) return send(res, 400, { error: 'Settings without a version' });
        fs.mkdirSync(dir, { recursive: true }); saveAtomic(settings, text); return send(res, 200, { ok: true });
      }
      return send(res, 200, fs.existsSync(settings) ? loadJson(settings) : {});
    }
    return send(res, 404, { error: 'Not found' });
  };
}
