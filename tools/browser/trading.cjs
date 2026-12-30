// Orders, stops, rewind, history, analytics, export.
require('./lib.cjs').run('trade',5193,async({pg,ok,shot,mk,port})=>{
 await mk('2025-04-21');await pg.keyboard.press('n');const E=()=>pg.evaluate(()=>({b:app.engine.balance,p:app.engine.positions,o:app.engine.orders,c:app.engine.closed}));
 await pg.getByRole('button',{name:'Order',exact:true}).click();await pg.locator('.wside .big').click();let e=await E();ok(e.p.length===1&&Math.abs(e.p[0].risk-500)<6,'market buy risks 1%: '+e.p[0]?.risk+' lots '+e.p[0]?.lots);
 await pg.waitForTimeout(300);await pg.getByRole('tab',{name:/Positions/}).click();await pg.waitForTimeout(300);await shot('pos');
 const g=await pg.locator('.chart').boundingBox();const z=await pg.evaluate(()=>app.active.zones.find(z=>z.line.k==='sl'&&!z.btn&&!z.thin));const sl=e.p[0].sl;
 await pg.mouse.move(g.x+z.x0+15,g.y+z.y);await pg.mouse.down();await pg.mouse.move(g.x+z.x0+15,g.y+z.y+15);await pg.mouse.move(g.x+z.x0+15,g.y+z.y+30);await pg.mouse.up();ok((await E()).p[0].sl<sl,'drag stop loss');
 await pg.getByRole('button',{name:'Close half'}).click();e=await E();ok(e.p[0].lots<e.p[0].size,'close half');
 for(let i=0;i<120&&(await E()).c.length<1;i++)await pg.keyboard.press('ArrowRight');e=await E();ok(e.c.length===1,'trade closed: '+e.c[0]?.reason+' '+e.c[0]?.pnl);ok(Math.abs(e.b-50000-e.c[0].pnl)<.02,'balance matches');
 await pg.keyboard.press('ArrowLeft');await pg.waitForTimeout(100);ok(await pg.getByText('Go back in time?').isVisible(),'rewind warns');await pg.getByRole('button',{name:'Go back',exact:true}).click();e=await E();ok(e.c.length===0&&e.p.length===1,'rewind restores position');
 await pg.locator('.acts').getByRole('button',{name:'Close',exact:true}).click();ok((await E()).c.length===1,'manual close');
 await pg.locator('.chart').click({button:'right',position:{x:400,y:g.height-90}});await pg.waitForTimeout(80);await shot('menu');await pg.getByRole('menuitem',{name:/Buy limit/}).click();ok((await E()).o.length===1,'limit from chart');
 await pg.waitForTimeout(300);const zx=await pg.evaluate(()=>app.active.zones.find(z=>z.btn?.act==='cancel'));if(zx){await pg.mouse.click(g.x+zx.x0+8,g.y+zx.y)}else await pg.getByRole('button',{name:'Cancel',exact:true}).click();ok((await E()).o.length===0,'cancel on chart');
 await pg.keyboard.press('Alt+s');await pg.mouse.click(g.x+700,g.y+250);await pg.getByRole('button',{name:'Place order'}).click();e=await E();ok(e.o.length+e.p.length===1,'order from short tool: '+JSON.stringify(e.o[0]||e.p[0]).slice(0,120));
 await pg.evaluate(()=>{app.settings.pauseOnFill=false;const tags=['IFVG','OTE','PO3',''];let k=0;for(let d=0;d<45;d++){for(const s of app.settings.sessions.slice(0,3)){app.jump(s,1);const m=app.market.series('1h'),n=m.n-1,side=m.c[n]>m.c[n-6]?'buy':'sell';app.otag=tags[k%4];app.settings.risk.sl=8+k%5*3;app.settings.risk.tp=16+k%4*6;if(!app.engine.positions.length&&k%2===0)app.submit(app.draft(side));k++}}app.settings.pauseOnFill=true});
 e=await E();console.log('trades',e.c.length,'bal',e.b);const sum=e.c.reduce((a,t)=>a+t.pnl,0),of=e.p.reduce((a,p)=>a+p.realized-p.fees,0);ok(Math.abs(50000+sum+of-e.b)<.05,'ledger adds up');
 await pg.waitForTimeout(4400);await pg.getByRole('tab',{name:/History/}).click();await pg.getByRole('button',{name:'Journal'}).click();await pg.waitForTimeout(100);await shot('hist');
 await pg.getByRole('button',{name:'Notes'}).first().click();await pg.locator('.modal textarea').fill('Good patience');await shot('note');await pg.locator('.modal .primary').click();
 await pg.locator('.wtop a',{hasText:'Analytics'}).click();await pg.waitForSelector('.tiles');await pg.waitForTimeout(300);await shot('an');await pg.evaluate(()=>document.querySelector('main').scrollTo(0,650));await pg.waitForTimeout(150);await shot('an2');await pg.evaluate(()=>document.querySelector('main').scrollTo(0,9999));await pg.waitForTimeout(150);await shot('an3');
 await pg.locator('nav a',{hasText:'Trades'}).click();await pg.waitForTimeout(150);await shot('trades');const [dl]=await Promise.all([pg.waitForEvent('download'),pg.getByRole('button',{name:'Export CSV'}).click()]);const csv=require('fs').readFileSync(await dl.path(),'utf8').split('\n');ok(csv.length===e.c.length+1&&csv.some(x=>x.includes('Good patience')),'csv rows '+csv.length);
 await pg.getByRole('button',{name:'View on chart'}).first().click();await pg.waitForSelector('.replay');ok(true,'view on chart');
 await pg.locator('.wtop a').first().click();await pg.waitForTimeout(400);await shot('sess');
 await pg.getByRole('button',{name:'Delete session'}).click();await pg.locator('.modal .danger').click();await pg.waitForTimeout(200);ok(await pg.getByText('Start your first backtest').isVisible(),'delete session');
});
