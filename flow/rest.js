// Requests to the exchange, slow enough to stay far below its limit.
import { REST, OFFLINE } from './config.js';
const wait = ms => new Promise(r => setTimeout(r, ms)); let used = 0, windowStart = 0, blockedUntil = 0;
export const limits = { perMinute: 1800 }; // the exchange allows 2400
export async function rest(path, weight = 1, get = fetch) {
  if (OFFLINE) throw new Error('No connection in this mode');
  for (let i = 0; ; i++) {
    const now = Date.now(); if (now < blockedUntil) await wait(blockedUntil - now);
    if (Date.now() - windowStart > 60000) { windowStart = Date.now(); used = 0; } if (used + weight > limits.perMinute) { await wait(windowStart + 60000 - Date.now()); windowStart = Date.now(); used = 0; } used += weight;
    let r; try { r = await get(REST + path, { signal: AbortSignal.timeout(15000) }); } catch (e) { if (i >= 3) throw new Error('The exchange does not answer'); await wait(500 * 2 ** i); continue; }
    if (r.ok) return r.json();
    if (r.status === 429 || r.status === 418) { blockedUntil = Date.now() + 1000 * (+r.headers.get('retry-after') || 60); if (i < 3) continue; }
    if (r.status >= 500 && i < 3) { await wait(500 * 2 ** i); continue; } throw new Error(`The exchange answered ${r.status}`);
  }
}
