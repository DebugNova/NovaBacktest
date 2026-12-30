// Started by hand: watches the live heatmap for a long time and writes memory and pictures per second every five minutes.
// node tools/flow/long-run.cjs <port> <minutes> <log file>
const { chromium } = require('playwright-core'), fs = require('fs');
const [port = 5178, minutes = 120, file = 'long-run.log'] = process.argv.slice(2);
(async () => {
  const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--enable-precise-memory-info', '--js-flags=--expose-gc'] }), p = await b.newPage({ viewport: { width: 1600, height: 900 } }), errors = []; p.on('pageerror', e => errors.push(e.message));
  const say = s => { fs.appendFileSync(file, s + '\n'); console.log(s); }; await p.goto(`http://localhost:${port}/#/flow`); await p.waitForSelector('.flow'); await p.waitForTimeout(1500); await p.locator('.ftop .seg').getByRole('button', { name: 'Live' }).click(); await p.keyboard.press('3'); await p.waitForTimeout(20000); const cdp = await b.newBrowserCDPSession(), t0 = Date.now(); say('minute  page MB  all of Chrome MB  pictures/s  ms per picture (middle, 95%)  columns  gaps  light');
  for (;;) {
    const m = await p.evaluate(async () => { globalThis.gc?.(); const H = app.flow.heatPanel; let n = 0; const t = performance.now(); await new Promise(r => { const f = () => { n++; H.draw(); performance.now() - t < 5000 ? requestAnimationFrame(f) : r(); }; requestAnimationFrame(f); }); const fr = [...H.frames].sort((a, b) => a - b); let c = 0, g = 0; for (const s of H.st.L[0].state) if (s === 1) c++; else if (s === 2) g++; return [performance.memory.usedJSHeapSize / 1e6, n / 5, fr[fr.length >> 1], fr[Math.floor(fr.length * 0.95)], c, g, app.flow.status.light]; });
    const { processInfo } = await cdp.send('SystemInfo.getProcessInfo'), ids = processInfo.map(x => x.id).join(','), rss = require('child_process').execFileSync('powershell', ['-NoProfile', '-Command', `(Get-Process -Id ${ids} -ErrorAction SilentlyContinue | Measure-Object WorkingSet64 -Sum).Sum`]).toString().trim(); const min = Math.round((Date.now() - t0) / 60000);
    say(`${String(min).padStart(5)}  ${m[0].toFixed(0)}  ${(rss / 1e6).toFixed(0)}  ${m[1].toFixed(0)}  ${m[2].toFixed(1)}, ${m[3].toFixed(1)}  ${m[4]}  ${m[5]}  ${m[6]}${errors.length ? '  ' + errors.length + ' errors: ' + errors[0] : ''}`); if (min >= minutes) break; await p.waitForTimeout(300000 - 6000);
  }
  await b.close();
})();
