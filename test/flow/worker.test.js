// The worker behind the page, with the real server and a pretend exchange, but without a browser.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { fakeExchange } from '../../tools/flow/fake-exchange.mjs';
import { nodeWorker } from '../../tools/flow/node-worker.mjs';
import { SETDEF } from '../../public/js/flow/calc/setups/index.js';
const root = fileURLToPath(new URL('../..', import.meta.url)), PORT = 21000 + process.pid % 20000, ud = fs.mkdtempSync(path.join(os.tmpdir(), 'flow-worker-')), X = await fakeExchange({ every: 1000 }), wait = ms => new Promise(r => setTimeout(r, ms));
const srv = spawn(process.execPath, ['server.js'], { cwd: root, env: { ...process.env, PORT: String(PORT), BT_USERDATA: ud, BT_FLOWDATA: '', BT_FLOW_EXCHANGE: X.url } }); await new Promise(r => srv.stdout.on('data', d => /app running/.test(d) && r()));
const w = await nodeWorker('http://localhost:' + PORT), T = Date.parse('2026-01-08T19:00:00Z');
test.after(() => { w.close(); srv.kill(); X.close(); fs.rmSync(ud, { recursive: true, force: true }); setTimeout(() => process.exit(), 200).unref(); });
// What the page knows, collected the same way as in setupview.js.
const P = { t: null, v: null, sigs: new Map() }; w.on('now', d => { P.t = d.t; P.onnow?.(); }); w.on('setups', d => { if (d.first) { P.v = null; P.sigs.clear(); } if (d.v) P.v = d.v; for (const e of d.events) if (e.kind === 'signal') P.sigs.set(e.sig.id, e.sig); });
const until = async (f, ms = 20000) => { const t0 = Date.now(); while (!f()) { if (Date.now() - t0 > ms) throw new Error('Waited too long: ' + f); await wait(5); } };

test('a new day never shows the setups of the day before', async () => {
  await fetch('/api/flow/downloads', { method: 'POST', body: JSON.stringify({ do: 'add', symbol: 'BTCUSDT', days: ['2026-01-08', '2026-01-07', '2026-01-06', '2026-01-05'] }) }); let l; do { await wait(50); l = await (await fetch('/api/flow/downloads')).json(); } while (!l.jobs.every(j => j.state === 'done'));
  w.send('setups', { cfg: { set: SETDEF, bias: {}, zones: [] } }); w.send('live', { symbol: 'BTCUSDT', back: 0 }); await until(() => P.v && !P.v.busy); // live is read to its end, its panel is complete
  const stale = []; P.onnow = () => { if (P.t === T && P.v && Math.abs(P.v.t - T) > 1000 && !P.v.busy) stale.push(P.v.t); };
  await w.ask('replay', { symbol: 'BTCUSDT', day: '2026-01-08', t: T, back: 1 }); await until(() => P.t === T && P.v && !P.v.busy && P.v.t >= T - 1000); P.onnow = null; assert.deepEqual(stale, []); assert.equal(P.v.t, T);
});

// Three days of one-second candles once stopped all calculations for seven seconds when the heatmap was opened.
test('the second candles below the heatmap do not cost candle tools', async () => {
  const seen = { bars: new Set(), tools: new Set() }, offs = ['bars', 'tools'].map(k => w.on(k, d => seen[k].add(d.id)));
  w.send('chart', { id: 'main', cfg: { kind: 'time', size: 60000, cvd: { start: 'utc' }, vwap: [] } }); w.send('chart', { id: 'sec', cfg: { kind: 'time', size: 1000, cvd: { start: 'utc' }, vwap: [] } });
  await until(() => seen.bars.has('sec') && seen.tools.has('main')); await wait(150); for (const f of offs) f?.(); assert.deepEqual([...seen.tools], ['main']);
});
