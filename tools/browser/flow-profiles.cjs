// Profiles, zones, alerts, drawings and the Bias workspace. The setup F05 is done by hand here, from the swing to the alert.
(async () => {
  const { fakeExchange } = await import('../flow/fake-exchange.mjs'), X = await fakeExchange({ every: 200 }); process.env.BT_FLOW_EXCHANGE = X.url;
  await require('./lib.cjs').run('flow-profiles', 5333, async ({ pg, ok, shot, port }) => {
    pg.setDefaultTimeout(8000);
    const post = (p, b) => pg.evaluate(([p, b]) => fetch('/api/flow/' + p, { method: 'POST', body: JSON.stringify(b) }).then(r => r.json()), [p, b]), wait = ms => pg.waitForTimeout(ms);
    await pg.goto('http://localhost:' + port + '/#/flow'); await pg.waitForSelector('.flow');
    await post('downloads', { do: 'add', symbol: 'BTCUSDT', days: ['2026-01-08', '2026-01-07', '2026-01-06', '2026-01-05'] });
    for (let i = 0; i < 100; i++) { const l = await pg.evaluate(() => fetch('/api/flow/downloads').then(r => r.json())); if (l.jobs.length && l.jobs.every(j => j.state === 'done')) break; await wait(200); }
    const T = Date.parse('2026-01-08T17:30:00Z');
    await pg.evaluate(T => { app.flow.chart.bw = 6; app.flow.replayDay('BTCUSDT', '2026-01-08', T); }, T);
    await pg.waitForFunction(() => /8 Jan '26  12:30/.test(document.querySelector('.fclock').textContent) && app.flow.levels().length > 5); await wait(500);
    const at = t => pg.evaluate(t => { const c = app.flow.chart, r = c.top.getBoundingClientRect(); return { x: r.left + c.X(c.iAt(t)), y: r.top + 160 }; }, t);

    // session profile against the raw trades
    const same = await pg.evaluate(async () => {
      const { open } = await import('/js/flow/calc/format.js'), { Tape } = await import('/js/flow/calc/tape.js'), { profileOf, valueArea } = await import('/js/flow/calc/profile.js');
      const f = open(await (await fetch('/api/flow/trades/BTCUSDT/2026-01-08')).arrayBuffer()), t = new Tape(); t.add(f, 0, f.n);
      const s = app.flow.chartPanel.prof.by.get('session'), v = valueArea(profileOf(t, t.find(Date.parse('2026-01-08T14:30:00Z')), t.find(app.flow.T + 1)).rows(s.group));
      return [[s.val, s.poc, s.vah, s.total].join(), [v.val, v.poc, v.vah, v.total].join()];
    });
    ok(same[0] === same[1], 'session profile matches the raw trades: ' + same[0]); await shot('session');

    // F05 by hand: find the last swing, drag the profile over it, make the zone, wait for the first return
    const sw = await pg.evaluate(() => { const S = app.flow.chart.s, n = S.n; let best = null; for (let a = n - 150; a < n - 20; a++) for (let b = a + 15; b < Math.min(n - 5, a + 60); b++) { const d = S.c[b] - S.o[a]; if (!best || Math.abs(d) > Math.abs(best[2])) best = [S.t[a], S.t[b], d]; } return best; });
    await pg.keyboard.press('v'); const a = await at(sw[0]), b = await at(sw[1]);
    await pg.mouse.move(a.x, a.y); await pg.mouse.down(); await pg.mouse.move(b.x, b.y, { steps: 6 }); await pg.mouse.up(); await wait(500);
    const pf = await pg.evaluate(() => { const d = app.flow.marks.draw.find(x => x.type === 'prof'), f = app.flow.chartPanel.prof.by.get(d.id); return f && [f.from, f.to, f.group]; });
    ok(pf && Math.abs(pf[0] - sw[0]) <= 60000 && Math.abs(pf[1] - sw[1]) <= 120000, 'the profile covers the swing');
    await pg.keyboard.press('c'); await wait(300); ok(await pg.evaluate(() => app.flow.chart.hideCandles), 'candles hidden'); await shot('f05-1-profile'); await pg.keyboard.press('c');
    await pg.locator('.fstyle').getByRole('button', { name: sw[2] > 0 ? 'Buy delta peak' : 'Sell delta peak' }).click(); await wait(300);
    await pg.getByRole('button', { name: 'Make zone' }).click(); await wait(400);
    const z = await pg.evaluate(() => app.flow.marks.zones[0]); ok(z && z.setup === 'F05' && z.hi >= z.lo, `zone ${z.lo} to ${z.hi}, ${z.kind}`);
    await pg.getByRole('button', { name: 'Zones', exact: true }).click(); await wait(400); await shot('f05-2-zone');
    // when does price return? Look it up in the raw trades, then let the replay run there
    const back = await pg.evaluate(async ([lo, hi, t]) => {
      const { open, at } = await import('/js/flow/calc/format.js'), f = open(await (await fetch('/api/flow/trades/BTCUSDT/2026-01-08')).arrayBuffer()); let out = 0;
      for (let i = 0; i < f.n; i++) { const x = at(f, i); if (x.t < t) continue; const s = x.price > hi ? 1 : x.price < lo ? -1 : 0; if ((s === 0 && out) || (out && s && s !== out)) return x.t; if (s) out = s; } return null;
    }, [z.lo, z.hi, z.t]);
    ok(back, 'price comes back at ' + (back && new Date(back).toISOString().slice(11, 19)));
    await pg.evaluate(t => { app.flow.S.pauseOnAlert = true; return app.flow.jump(t); }, back - 90000); await wait(300);
    ok(await pg.evaluate(id => app.flow.zoneState(id), z.id) === 'new', 'zone still new shortly before');
    await pg.getByRole('button', { name: 'x40', exact: true }).click(); await pg.keyboard.press(' '); await pg.waitForSelector('.toast.alarm');
    const hit = await pg.evaluate(() => [app.flow.alarms[0].text, app.flow.alarms[0].t]); ok(hit[1] === back && /F05 First return/.test(hit[0]), 'alert at exactly the first return: ' + hit[0]);
    await wait(400); await shot('f05-3-return'); ok(await pg.evaluate(id => app.flow.zoneState(id), z.id) === 'touched', 'zone touched'); ok(!await pg.evaluate(() => app.flow.playing), 'replay paused at the alert');

    // position tool
    await pg.getByRole('button', { name: 'Long position' }).click(); const q = await at(back - 40 * 60000); await pg.mouse.click(q.x, q.y); await wait(200);
    const pos = await pg.evaluate(() => { const d = app.flow.marks.draw.at(-1), p = app.flow.chartPanel.draw.plan(d), m = app.flow.market; return [d.risk, p.loss, p.rr, m.step * p.stop * m.tick]; });
    ok(pos[1] <= pos[0] && pos[0] - pos[1] <= pos[3] + 1e-9 && Math.abs(pos[2] - 2) < 0.02, `position: risk $${pos[1].toFixed(2)} of $${pos[0]}, reward 1:${pos[2].toFixed(2)}`);

    // drawings survive timeframe, reload, live and replay
    const before = await pg.evaluate(() => JSON.stringify(app.flow.marks.d));
    await pg.locator('.fkinds').getByRole('button', { name: '5m', exact: true }).click(); await wait(800); await shot('5m');
    await pg.reload(); await pg.waitForFunction(() => app.flow?.marks?.zones.length === 1 && app.flow.chart?.s.n > 50); ok(await pg.evaluate(() => JSON.stringify(app.flow.marks.d)) === before, 'drawings are back after a reload');
    await pg.getByRole('button', { name: 'Live', exact: true }).click(); await pg.waitForFunction(() => app.flow.status.mode === 'live'); await wait(600); ok(await pg.evaluate(() => app.flow.marks.draw.length) === 2, 'and in live');
    await pg.getByRole('button', { name: 'Replay', exact: true }).click(); await pg.waitForFunction(() => app.flow.status.light === 'replay'); await wait(400);
    await pg.evaluate(() => { app.flow.marks.sel = app.flow.marks.draw[1]; }); await pg.keyboard.press('Delete'); ok(await pg.evaluate(() => app.flow.marks.draw.length) === 1, 'drawing taken away');
    await pg.keyboard.press('Control+z'); ok(await pg.evaluate(() => app.flow.marks.draw.length) === 2, 'undone');

    // level menu
    const lv = await pg.evaluate(() => { const c = app.flow.chart, r = c.top.getBoundingClientRect(), l = app.flow.levels().filter(x => x.price > c.lo && x.price < c.hi)[0]; return { x: r.left + 90, y: r.top + c.Y(l.price), n: l.name }; });
    await pg.mouse.click(lv.x, lv.y, { button: 'right' }); await wait(150); await pg.getByRole('menuitem', { name: 'Make a zone of it' }).click(); ok(await pg.evaluate(() => app.flow.marks.zones.length) === 2, `one click makes a zone of "${lv.n}"`);

    // bias
    await pg.keyboard.press('1'); await pg.waitForFunction(() => app.flow.daysPanel?.list.length === 4); await wait(400); await shot('bias');
    await pg.evaluate(() => app.flow.daysPanel.joins([app.flow.daysPanel.list[1].from])); await pg.waitForFunction(() => app.flow.daysPanel.list.length === 3); ok(await pg.evaluate(() => app.flow.daysPanel.list[0].count) === 2, 'two days merged');
    await pg.getByRole('button', { name: 'Split all days' }).click(); await pg.waitForFunction(() => app.flow.daysPanel.list.length === 4);
    await pg.locator('.fbias').getByRole('button', { name: 'Long' }).click(); await pg.locator('.fbias textarea').fill('Buy above the value area'); await wait(900);
    await pg.reload(); await pg.waitForFunction(() => document.querySelector('.fbias textarea')?.value === 'Buy above the value area'); ok(await pg.locator('.fbias .seg .on').textContent() === 'Long', 'bias and note are kept');
  });
  X.close(); process.exit();
})();
