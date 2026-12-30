// ICT presets, price path, colors, text, own presets, focus mode.
require('./lib.cjs').run('ict',5205,async({pg,ok,shot,mk})=>{
 await mk('2025-04-21');await pg.keyboard.press('n');await pg.waitForTimeout(300);
 const g=await pg.locator('.chart').boundingBox(),L=()=>pg.evaluate(()=>app.drawings.list.map(d=>({type:d.type,text:d.text,preset:d.preset,n:d.pts.length,p:d.pts.map(q=>q.p),t:d.pts.map(q=>q.t),c:d.style.color})));
 ok(await pg.evaluate(()=>app.active.axisTags.length)>=1,'midnight open shown automatically');
 await pg.keyboard.press('n');await pg.evaluate(()=>app.go(app.market.now+3*3600));await pg.waitForTimeout(300);ok(await pg.evaluate(()=>app.active.axisTags.length)===2,'New York open shown automatically');
 const bar=(k,f)=>pg.evaluate(([k,f])=>{const c=app.active,s=c.series,i=s.n-k;return{x:c.xi(i),y:c.Y((f==='h'?s.h[i]:f==='l'?s.l[i]:(s.h[i]+s.l[i])/2)*1e-5),h:s.h[i]/1e5,l:s.l[i]/1e5}},[k,f]);
 // presets from the ICT menu
 await pg.getByRole('button',{name:'ICT presets'}).click();await shot('menu');await pg.locator('.ictmenu .pre',{hasText:'Buy-side liquidity'}).locator('button').first().click();
 let b=await bar(30,'h');await pg.mouse.move(g.x+b.x,g.y+b.y);await pg.waitForTimeout(200);await shot('hint');await pg.mouse.click(g.x+b.x,g.y+b.y-4);let l=await L();ok(l[0]?.text==='BSL'&&l[0].type==='hray'&&l[0].p[0]>=b.h,'BSL snaps to the high');
 await pg.locator('.favs .fp',{hasText:'+OB'}).click();b=await bar(50);await pg.mouse.click(g.x+b.x,g.y+b.y);l=await L();ok(l[1]?.text==='+OB'&&Math.abs(l[1].p[0]-b.h)<1e-9&&Math.abs(l[1].p[1]-b.l)<1e-9,'order block boxes the candle');
 const gap=await pg.evaluate(()=>{const c=app.active,s=c.series;for(let i=s.n-15;i>s.n-120;i--){if(s.h[i+1]<s.l[i-1]-8)return{x:c.xi(i),y:c.Y((s.h[i+1]+s.l[i-1])/2*1e-5),hi:s.l[i-1]/1e5,lo:s.h[i+1]/1e5}}});await pg.keyboard.press('Alt+4');await pg.mouse.click(g.x+gap.x,g.y+gap.y);l=await L();ok(l[2]?.text==='-FVG'&&Math.abs(l[2].p[0]-gap.hi)<1e-9&&Math.abs(l[2].p[1]-gap.lo)<1e-9,'bearish FVG fits the gap (Alt+4)');
 // path of expected price
 await pg.keyboard.press('Alt+p');b=await bar(1);const q=[[0,0],[40,-60],[65,-25],[110,-120]];for(const[x,y]of q){await pg.mouse.click(g.x+b.x+x,g.y+b.y+y);await pg.waitForTimeout(30)}await pg.mouse.dblclick(g.x+b.x+140,g.y+b.y-90);l=await L();ok(l[3]?.type==='path'&&l[3].n===5,'price path with '+l[3]?.n+' points into the future');ok(!await pg.locator('.modal').count(),'double-click only finishes the path');
 await pg.keyboard.press('Alt+g');for(const[x,y]of[[10,30],[60,80],[120,20]]){await pg.mouse.click(g.x+b.x+x,g.y+b.y+y);await pg.waitForTimeout(30)}await pg.keyboard.press('Enter');l=await L();ok(l[4]?.type==='ghost'&&l[4].n===3,'ghost candles');await pg.keyboard.press('Escape');await pg.waitForTimeout(100);await shot('drawn');
 // rectangle, then colour and text from the toolbar
 await pg.keyboard.press('Alt+r');await pg.mouse.move(g.x+160,g.y+420);await pg.mouse.down();await pg.mouse.move(g.x+330,g.y+490,{steps:4});await pg.mouse.up();
 await pg.locator('.stylebar').getByRole('button',{name:'Fill color'}).click();await pg.waitForTimeout(200);await shot('picker');await pg.locator('.pal button[aria-label="#8b5cf6"]').click();await pg.locator('.stylebar').getByRole('button',{name:'Add text'}).click();await pg.waitForTimeout(60);await pg.keyboard.type('Bearish breaker');await shot('typing');await pg.keyboard.press('Enter');
 ok(await pg.evaluate(()=>{const d=app.drawings.sel;return d.text==='Bearish breaker'&&d.style.fill==='#8b5cf6'}),'rectangle coloured and labelled');
 // edit dialog: live preview and cancel
 await pg.locator('.stylebar').getByRole('button',{name:'All settings'}).click();await pg.locator('.modal textarea').fill('Changed');await pg.waitForTimeout(250);await shot('edit');ok(await pg.evaluate(()=>app.drawings.sel.text)==='Changed','live preview');await pg.getByRole('button',{name:'Cancel'}).click();ok(await pg.evaluate(()=>app.drawings.sel.text)==='Bearish breaker','cancel restores');
 // own preset
 await pg.locator('.stylebar').getByRole('button',{name:'Presets'}).click();await pg.getByRole('menuitem',{name:/Save as my preset/}).click();await pg.locator('.modal input').fill('My zone');await pg.keyboard.press('Enter');ok(await pg.locator('.favs .fp',{hasText:'My zone'}).count()===1,'own preset on favorites bar');
 await pg.keyboard.press('Control+c');const n=(await L()).length;await pg.keyboard.press('Control+v');ok((await L()).length===n+1,'copy and paste');await pg.keyboard.press('Control+z');
 await pg.keyboard.press('Escape');const share=()=>pg.evaluate(()=>{const c=document.querySelector('.chart').getBoundingClientRect();return Math.round(c.width*c.height/innerWidth/innerHeight*100)});const s0=await share();await pg.keyboard.press('f');await pg.waitForTimeout(250);ok(await share()>s0,'chart area '+s0+'%, focus mode '+await share()+'%');await shot('focus');await pg.keyboard.press('f');
 await pg.keyboard.press('i');await pg.waitForTimeout(250);await shot('indics');await pg.locator('.tpls button',{hasText:'ICT full'}).click();await pg.keyboard.press('Escape');await pg.waitForTimeout(400);await shot('full');const ms=await pg.evaluate(()=>{const c=app.active,t=performance.now();for(let i=0;i<40;i++)c.render();return(performance.now()-t)/40});ok(ms<6,'all ICT indicators draw in '+ms.toFixed(2)+' ms');
 const mem=await pg.evaluate(async()=>{const t=[];for(let i=0;i<30;i++){const a=performance.now();app.step(1);app.active.render();t.push(performance.now()-a)}t.sort((a,b)=>a-b);return t[28]});ok(mem<30,'replay step with everything on: '+mem.toFixed(1)+' ms');
 await pg.evaluate(()=>app.flush());await pg.reload();await pg.waitForSelector('.replay',{timeout:15000});ok((await L()).length===n,'drawings saved');
});
