// Replay controls, sessions, timeframes, layouts, reload.
require('./lib.cjs').run('replay',5191,async({pg,ok,shot,mk})=>{
 await mk('2025-04-21');const now=()=>pg.evaluate(()=>app.market.now),iso=async()=>new Date(await now()*1000).toISOString();
 console.log('start',await iso());
 await pg.keyboard.press('l');console.log('london',await iso());ok((await iso()).startsWith('2025-04-21T06:00'),'London jump = 02:00 NY');
 await pg.keyboard.press('n');ok((await iso()).startsWith('2025-04-21T11:00'),'New York jump = 07:00 NY');
 await pg.keyboard.press('ArrowRight');ok((await iso()).startsWith('2025-04-21T11:05'),'step 5m');
 await pg.keyboard.press('ArrowLeft');ok((await iso()).startsWith('2025-04-21T11:00'),'step back');
 await pg.keyboard.press('Shift+L');ok((await iso()).startsWith('2025-04-21T06:00'),'previous London');
 await pg.getByRole('button',{name:'New York',exact:true}).click();await pg.getByRole('button',{name:'New York',exact:true}).click();ok((await iso()).startsWith('2025-04-22T11:00'),'NY button twice = next day');
 await shot('main');
 for(const t of ['1m','3m','15m','30m','1h','4h','D','W','5m']){await pg.locator('.tfs button',{hasText:new RegExp('^'+t+'$')}).click();await pg.waitForTimeout(60);const r=await pg.evaluate(()=>{const c=app.active,s=c.series,n=s.n-1;return{tf:c.cfg.tf,close:s.c[n]===app.market.m1.c[app.market.cur-1],last:s.t[n]<app.market.now}});ok(r.tf===t&&r.close&&r.last,'timeframe '+t);if(t==='4h'||t==='D')await shot('tf'+t)}
 await pg.keyboard.press('4');await pg.waitForSelector('.modal');await pg.keyboard.type('5');await pg.keyboard.press('Enter');ok(await pg.evaluate(()=>app.active.cfg.tf)==='45m','typed 45m');
 await pg.locator('.tfs button',{hasText:/^5m$/}).click();
 const a=await now();await pg.locator('.replay .drop').first().click();await pg.getByRole('menuitem',{name:/^30/}).click();await pg.keyboard.press('Space');await pg.waitForTimeout(2000);await pg.keyboard.press('Space');const b=await now();ok((b-a)/300>35,'play 2s at 30/s moved '+(b-a)/300);const c1=await now();await pg.waitForTimeout(200);ok(await now()===c1,'pause holds');
 await pg.keyboard.press('g');await pg.locator('.modal input[type=date]').fill('2025-04-24');await pg.locator('.modal input[type=time]').fill('09:30');await pg.locator('.modal .primary').click();ok((await iso()).startsWith('2025-04-24T13:30'),'go to date '+await iso());
 await pg.keyboard.press('g');await pg.locator('.modal input[type=date]').fill('2020-04-24');await pg.locator('.modal .primary').click();ok((await iso()).startsWith('2025-04-24'),'outside session refused');
 await pg.getByRole('button',{name:/Random date/}).click();ok(await now()!==c1,'random '+await iso());
 for(const l of ['Two side by side','Four charts','One large, two small']){await pg.getByRole('button',{name:'Chart layout'}).click();await pg.getByRole('menuitem',{name:l}).click();await pg.waitForTimeout(150);if(l!=='Four charts')await shot('lay'+l[4])}
 ok(await pg.evaluate(()=>app.charts.length)===3,'layouts');
 await pg.evaluate(()=>app.flush());const n=await now();await pg.reload();await pg.waitForSelector('.replay',{timeout:20000});ok(await now()===n&&await pg.evaluate(()=>app.charts.length)===3,'reload keeps place');
 const ms=await pg.evaluate(()=>{const c=app.charts[0];const t=performance.now();for(let i=0;i<50;i++)c.render();const r=(performance.now()-t)/50;c.barW=.4;const u=performance.now();for(let i=0;i<20;i++)c.render();return[r,(performance.now()-u)/20,performance.memory.usedJSHeapSize/1e6]});console.log('render ms normal, zoomed out, heap MB',ms);
});
