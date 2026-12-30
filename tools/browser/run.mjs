// Runs the browser suites a few at a time. Usage: npm run test:browser [name ...]   JOBS=3 runs three at once instead of five.
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const dir = path.dirname(fileURLToPath(import.meta.url)), only = process.argv.slice(2);
const jobs = [['candles', '1', '5301'], ['candles', '1.25', '5302'], ['replay'], ['drawing'], ['trendline'], ['trading'], ['ict'], ['htf'], ['pages'], ['touch'], ['panels'], ['motion'], ['live'], ['markets'], ['flow-frame'], ['flow-data'], ['flow-chart'], ['flow-profiles'], ['flow-tools'], ['flow-trading'], ['flow-heat'], ['flow-setups'], ['flow-backtest'], ['flow-finish']].filter(j => !only.length || only.includes(j[0]));
let bad = 0; const t0 = Date.now();
const work = async () => { for (let j; (j = jobs.shift());) await new Promise(done => { let out = ''; const p = spawn(process.execPath, [path.join(dir, j[0] + '.cjs'), ...j.slice(1)], { timeout: 90000 }); p.stdout.on('data', d => out += d); p.stderr.on('data', d => out += d); p.on('close', c => { const f = out.split('\n').filter(l => /FAIL|Error/.test(l)); if (c !== 0 || f.length) { bad++; console.log(`FAIL ${j.join(' ')}\n${out}`); } else console.log(`pass ${j.join(' ')} (${(out.match(/^ok/gm) || []).length} checks)`); done(); }); }); };
await Promise.all(Array.from({ length: +process.env.JOBS || 5 }, work));
console.log(bad ? `${bad} suite(s) failed` : `All browser suites passed in ${Math.round((Date.now() - t0) / 1000)}s`); process.exitCode = bad ? 1 : 0;
