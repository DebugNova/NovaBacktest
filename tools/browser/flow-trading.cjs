// A whole session on paper in replay: orders by mouse and keyboard, lines on the chart, going back, loss limit, journal, reports, hidden day.
(async () => {
  const { fakeExchange } = await import('../flow/fake-exchange.mjs'), X = await fakeExchange({ every: 200 }); process.env.BT_FLOW_EXCHANGE = X.url;
  await require('./lib.cjs').run('flow-trading', 5335, async ({ pg, ok, shot, port }) => {
    pg.setDefaultTimeout(8000);
    const wait = ms => pg.waitForTimeout(ms), acc = () => pg.evaluate(() => app.flow.acc);
    const post = (p, b) => pg.evaluate(([p, b]) => fetch('/api/flow/' + p, { method: 'POST', body: JSON.stringify(b) }).then(r => r.json()), [p, b]);
    await pg.goto('http://localhost:' + port + '/#/flow'); await pg.waitForSelector('.flow');
    await post('downloads', { do: 'add', symbol: 'BTCUSDT', days: ['2026-01-08', '2026-01-07', '2026-01-06'] });
    for (let i = 0; i < 100; i++) { const l = await pg.evaluate(() => fetch('/api/flow/downloads').then(r => r.json())); if (l.jobs.length && l.jobs.every(j => j.state === 'done')) break; await wait(200); }
    const T0 = Date.parse('2026-01-07T14:45:00Z');
    await pg.evaluate(t => app.flow.replayDay('BTCUSDT', '2026-01-07', t), T0);
    await pg.waitForFunction(t => app.flow.T === t && app.flow.status.light === 'replay' && app.flow.acc?.last && app.flow.chart?.s.n > 100, T0); await wait(500); await shot('plan');
    const line = word => pg.evaluate(w => { const F = app.flow, c = F.chart, r = c.top.getBoundingClientRect(), l = F.chartPanel.orders.lines().find(x => x.t.startsWith(w)); return l && { x: r.left + 420, y: r.top + c.Y(l.p), p: l.p }; }, word);
    const drag = async (word, px) => { const l = await line(word); await pg.mouse.move(l.x, l.y); await pg.mouse.down(); await pg.mouse.move(l.x, l.y + px, { steps: 4 }); await pg.mouse.up(); await wait(250); };

    // planned order by mouse, then buy with the keyboard
    const p0 = await pg.evaluate(() => app.flow.plan()); await drag('Stop', 14); const p1 = await pg.evaluate(() => app.flow.plan());
    ok(p1.stop < p0.stop && p1.lots < p0.lots, 'pulling the planned stop further away makes the quantity smaller');
    ok(p1.risk + p1.fee <= 25.01, `risk with fees stays at 0.25%: $${(p1.risk + p1.fee).toFixed(2)}`);
    await pg.keyboard.press('Shift+B'); await pg.waitForFunction(() => app.flow.acc.pos); let a = await acc();
    ok(a.pos.side === 1 && a.pos.stop === p1.stop && a.pos.targets.length === 1, 'long with stop and target'); await shot('open');
    await pg.getByRole('button', { name: 'x40', exact: true }).click(); await pg.keyboard.press(' '); await wait(900); await pg.keyboard.press(' '); await wait(200);
    await drag('Stop', -5); a = await acc(); ok(a.pos ? a.pos.stop > p1.stop && a.pos.stops === 2 : a.trades === 1, 'the stop was moved on the chart');
    if (a.pos) { await pg.keyboard.press('Shift+H'); await wait(200); const half = await acc(); ok(Math.abs(half.pos.lots - a.pos.lots / 2) <= 1, 'half closed'); await pg.keyboard.press('Shift+X'); await wait(400); }
    a = await acc(); ok(!a.pos && a.trades === 1, 'closed'); const t1 = await pg.evaluate(() => app.flow.T); await wait(500);
    ok(await pg.evaluate(async () => { const r = await fetch('/api/flow/shot/' + (await app.flow.journal())[0].id + '-in'); return r.ok && (await r.blob()).size > 5000; }), 'picture of the entry is stored');

    // second trade by limit order from the right click menu
    const c = await pg.evaluate(() => { const c = app.flow.chart, r = c.top.getBoundingClientRect(); return { x: r.left + 500, y: r.top + c.Y(c.s.c[c.s.n - 1]) + 12 }; });
    await pg.mouse.click(c.x, c.y, { button: 'right' }); await wait(150); await pg.getByRole('menuitem', { name: 'Plan a buy limit here' }).click(); await wait(200); await pg.locator('.fgo').click(); await wait(300);
    a = await acc(); ok(a.orders.length === 1 && a.orders[0].type === 'limit', 'limit order waits'); await shot('limit');
    const lp = a.orders[0].price; await drag('Buy limit', 6); a = await acc(); ok(a.orders[0].price < lp && a.orders[0].stop < a.orders[0].price, 'order moved with its stop');
    await pg.keyboard.press('Shift+C'); await wait(200); ok((await acc()).orders.length === 0, 'cancelled');

    // going back undoes the trade, also in the journal
    await pg.evaluate(t => app.flow.jump(t), T0 - 1000); await pg.waitForFunction(() => app.flow.acc.trades === 0); await wait(400); a = await acc();
    ok(!a.pos && a.trades === 0, 'going back undoes it'); ok(await pg.evaluate(async () => (await app.flow.journal()).length) === 0, 'and takes it out of the journal'); ok(t1 > T0, 'time had moved on');

    // reload keeps the open position
    await pg.evaluate(() => { app.flow.S.order.type = 'market'; app.flow.setSide(-1); }); await pg.keyboard.press('Shift+S'); await pg.waitForFunction(() => app.flow.acc.pos?.side === -1); const before = await acc(); await wait(900);
    await pg.reload(); await pg.waitForFunction(() => app.flow?.acc?.pos && app.flow.T && app.flow.status.light === 'replay'); a = await acc(); ok(a.pos.avg === before.pos.avg && a.pos.lots === before.pos.lots && Math.abs(a.balance - before.balance) < 1e-6, 'the position is still there after a reload');

    // loss limit
    await pg.evaluate(async () => {
      const F = app.flow; await F.act('flat'); F.core.send('acfg', { cfg: { dayLimit: 1, limitUnit: 'money' } });
      await F.core.ask('trade', { do: 'place', args: [{ side: 1, type: 'market', lots: 400, stop: F.acc.last - 3000 }] }); F.play(true);
    }); await wait(700); await pg.evaluate(() => app.flow.play(false)); await wait(200); a = await acc();
    const r = await pg.evaluate(() => app.flow.core.ask('trade', { do: 'place', args: [{ side: 1, type: 'market', lots: 10, stop: app.flow.acc.last - 100 }] }));
    ok(a.day.locked && /loss limit/.test(r.error || ''), 'the loss limit locks new orders'); ok(await pg.locator('.flock').count() === 1, 'red banner'); await shot('locked'); await pg.keyboard.press('Shift+X'); await wait(500);

    // journal and report
    await pg.keyboard.press('j'); await wait(500); ok(await pg.locator('.ftile').count() >= 8 && /too few to judge/.test(await pg.locator('.frep').textContent()), 'report warns about too few trades'); await shot('report');
    await pg.getByRole('button', { name: 'Trades', exact: true }).click(); await wait(200); const n = await pg.locator('.fdata tbody tr').count(); ok(n === 2, n + ' trades filed by themselves');
    await pg.locator('.fdata tbody tr').first().click(); await wait(300); await pg.getByRole('button', { name: 'No', exact: true }).click(); await pg.getByLabel('Note').fill('Too early'); await pg.getByRole('button', { name: 'Done' }).click(); await wait(500);
    ok(await pg.evaluate(() => fetch('/api/flow/store/journal').then(r => r.json()).then(j => j.trades.some(t => t.note === 'Too early' && t.plan === false))), 'note and plan are stored'); await pg.keyboard.press('Escape'); await wait(300);

    // hidden day
    await pg.evaluate(() => app.flow.hiddenDay()); await pg.waitForFunction(() => /Hidden day/.test(document.querySelector('.fclock').textContent)); await wait(900);
    ok(!/Jan|2026/.test(await pg.locator('.flow').innerText()), 'no date anywhere on a hidden day'); await shot('hidden');
    await pg.getByRole('button', { name: 'Show the date' }).click(); await wait(200); ok(/Jan/.test(await pg.locator('.fclock').textContent()), 'the date can be shown');

    // live paper trading survives a reload
    await pg.getByRole('button', { name: 'Live', exact: true }).click(); await pg.waitForFunction(() => app.flow.status.mode === 'live' && app.flow.acc?.hasBook && app.flow.chart?.s.n > 20); await wait(500);
    await pg.keyboard.press('Shift+B'); await pg.waitForFunction(() => app.flow.acc.pos); const L = await acc(); ok(L.pos.entries >= 1, 'live order fills against the book'); await wait(800);
    await pg.reload(); await pg.waitForFunction(() => app.flow?.status?.mode === 'live' && app.flow.acc?.pos && app.flow.chart?.s.n > 20); ok((await acc()).pos.avg === L.pos.avg, 'live paper position is back after a reload');
    await pg.evaluate(() => app.flow.act('flat')); await wait(400); ok(await pg.evaluate(() => app.flow.journal().then(j => j.some(t => t.mode === 'live'))), 'live trade in the journal'); await shot('live');
    // Funds, metals and currencies have other fees. The estimate in the order panel has to use them too.
    await pg.evaluate(() => { app.flow.S.mode = 'live'; app.flow.setMarket('QQQUSDT'); }); await pg.waitForFunction(() => app.flow.market?.symbol === 'QQQUSDT' && app.flow.plan()?.lots > 0 && app.flow.plan().fee > 0, null, { timeout: 15000 }); const other = await pg.evaluate(() => { const p = app.flow.plan(); return p.fee / p.value; }); ok(Math.abs(other - 0.0008) < 0.00001, 'a fund costs ' + (other * 100).toFixed(3) + '% for in and out');
  });
  X.close(); process.exit();
})();
