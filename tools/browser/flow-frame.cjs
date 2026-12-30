// The frame of the order flow view: switch, workspaces, panels, saved layout.
require('./lib.cjs').run('flow-frame', 5330, async ({ pg, ok, shot, mk, port }) => {
  const names = () => pg.$$eval('.fmain .panel', a => a.map(x => x.dataset.panel)), box = s => pg.locator(s).boundingBox();
  await mk('2024-03-04'); const chart = await pg.evaluate(() => location.hash); await shot('candles');
  await pg.locator('.face').getByRole('button', { name: 'Order flow' }).click(); await pg.waitForSelector('.flow'); await pg.waitForTimeout(350);
  ok(await pg.evaluate(() => !app.ses && !app.charts.length && !app.playing), 'the candle view is closed behind it'); ok((await names()).join() === 'chart,order,checklist', 'execution workspace: ' + await names()); await shot('execution');
  await pg.keyboard.press('Alt+o'); await pg.waitForSelector('.replay'); ok(await pg.evaluate(() => location.hash) === chart, 'back to the same session'); ok(await pg.evaluate(() => !app.flow && !document.documentElement.dataset.face), 'order flow is closed behind it');
  await pg.keyboard.press('Alt+o'); await pg.waitForSelector('.flow');
  await pg.keyboard.press('3'); await pg.waitForTimeout(260); ok((await names()).join() === 'heatmap,pressure,ladder,tape,vola', 'liquidity workspace'); ok(/\d\d:\d\d:\d\d/.test(await pg.locator('.fclock').textContent()), 'the clock stays'); await shot('liquidity');
  await pg.keyboard.press('1'); await pg.waitForTimeout(260); await shot('bias');
  // resize, swap, enlarge, hide
  await pg.keyboard.press('2'); await pg.waitForTimeout(260); const b = await box('.fmain .bord.lrow'), w0 = (await box('.p-chart')).width; await pg.mouse.move(b.x + 2, b.y + 200); await pg.mouse.down(); await pg.mouse.move(b.x - 118, b.y + 200, { steps: 4 }); await pg.mouse.up();
  const w1 = (await box('.p-chart')).width; ok(Math.abs(w0 - w1 - 120) < 6, `border follows the mouse, ${Math.round(w0 - w1)} px`);
  const share1 = w1 / (await box('.fmain')).width;
  const c = await box('.p-checklist .phead'), o = await box('.p-order'); await pg.mouse.move(c.x + 20, c.y + 12); await pg.mouse.down(); await pg.mouse.move(o.x + 60, o.y + 60, { steps: 5 }); ok(await pg.locator('.panel.target').count() === 1, 'target lights up'); await pg.mouse.up(); await pg.waitForTimeout(300);
  ok((await names()).join() === 'chart,checklist,order', 'swapped: ' + await names());
  await pg.locator('.p-chart .phead h2').dblclick(); await pg.waitForTimeout(260); ok((await names()).join() === 'chart', 'enlarged'); await pg.keyboard.press('Escape'); await pg.waitForTimeout(260);
  await pg.locator('.p-order .pmore').click(); await pg.getByRole('menuitem', { name: 'Hide' }).click(); await pg.waitForTimeout(260); ok((await names()).join() === 'chart,checklist', 'hidden');
  await pg.getByRole('button', { name: 'Zones' }).click(); await pg.waitForTimeout(700); ok((await box('.fside')).width > 200, 'side panel opens');
  await pg.goto('http://localhost:' + port); await pg.waitForSelector('.flow'); await pg.waitForTimeout(400);
  ok((await names()).join() === 'chart,checklist', 'layout and view are back after a reload'); const share = async () => (await box('.p-chart')).width / (await box('.fmain')).width; ok(Math.abs(await share() - share1) < 0.01 && (await box('.fside')).width > 200, 'sizes are back'); await shot('reloaded');
  await pg.getByRole('button', { name: 'Panels' }).click(); await pg.getByRole('menuitem', { name: 'Standard layout' }).click(); await pg.waitForTimeout(300); ok((await names()).join() === 'chart,order,checklist', 'standard layout');
  await pg.getByRole('button', { name: 'Zones' }).click();
  for (const [w, ht] of [[1366, 768], [1920, 1080], [3440, 1440]]) { await pg.setViewportSize({ width: w, height: ht }); await pg.waitForTimeout(250); ok(await pg.evaluate(() => { const t = document.querySelector('.ftop'); return t.scrollWidth <= t.clientWidth && document.documentElement.scrollWidth <= innerWidth; }), `nothing is cut off at ${w}`); await shot('w' + w); }
  await pg.setViewportSize({ width: 1366, height: 768 }); await pg.locator('.face').getByRole('button', { name: 'Candles' }).click(); await pg.waitForSelector('.replay'); await pg.waitForTimeout(500); ok(await pg.evaluate(() => { const t = document.querySelector('.wtop'); return t.scrollWidth <= t.clientWidth; }), 'old top bar still fits at 1366'); await shot('back');
  await pg.goto('http://localhost:' + port + '/#/sessions'); await pg.reload(); await pg.waitForSelector('.shell'); await pg.waitForTimeout(700); await shot('pages');
});
