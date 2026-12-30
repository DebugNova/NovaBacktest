// Drawing tools, undo, pan and zoom, indicators.
require('./lib.cjs').run('draw',5192,async({pg,ok,shot,mk})=>{
 await mk('2025-04-21');await pg.keyboard.press('n');await pg.waitForTimeout(150);
 const g=await pg.locator('.chart').boundingBox(),X=x=>g.x+x,Y=y=>g.y+y,L=()=>pg.evaluate(()=>app.drawings.list.map(d=>({...d,style:0})));
 const drag=async(a,b,c,d)=>{await pg.mouse.move(X(a),Y(b));await pg.mouse.down();await pg.mouse.move(X((a+c)/2),Y((b+d)/2));await pg.mouse.move(X(c),Y(d));await pg.mouse.up()};
 const tool=n=>pg.locator('.wleft').getByRole('button',{name:n,exact:true}).click();
 await tool('Trend line');await pg.mouse.click(X(200),Y(200));await pg.mouse.move(X(350),Y(260));await pg.mouse.click(X(400),Y(300));ok((await L()).length===1,'trend by two clicks');
 await pg.keyboard.press('Alt+f');await drag(500,480,700,150);ok((await L()).length===2,'fib by drag');await shot('fib');
 await tool('Rectangle');await drag(300,450,450,520);await pg.keyboard.press('Alt+h');await pg.mouse.click(X(300),Y(170));ok((await L()).length===4,'rect + hline');
 await pg.keyboard.press('Alt+l');await pg.mouse.click(X(820),Y(300));let l=await L();ok(l[4]?.type==='long'&&l[4].tp>l[4].pts[0].p,'long tool');
 await pg.mouse.click(X(300),Y(170));let p0=(await L())[3].pts[0].p;await drag(250,170,250,215);ok((await L())[3].pts[0].p<p0,'move hline');
 const n=(await L()).length;await pg.keyboard.press('Delete');ok((await L()).length===n-1,'delete');await pg.keyboard.press('Control+z');ok((await L()).length===n,'undo');await pg.keyboard.press('Control+y');ok((await L()).length===n-1,'redo');await pg.keyboard.press('Control+z');
 await tool('Text');await pg.mouse.click(X(150),Y(420));await pg.waitForTimeout(60);await pg.keyboard.type('Sweep here');await pg.keyboard.press('Enter');ok((await L()).some(d=>d.text==='Sweep here'),'text');
 await pg.evaluate(()=>app.setTool('brush'));await drag(100,300,160,350);ok((await L()).some(d=>d.type==='brush'),'brush');
 await pg.evaluate(()=>app.setTool('channel'));await pg.mouse.click(X(560),Y(380));await pg.mouse.click(X(700),Y(350));await pg.mouse.click(X(700),Y(400));ok((await L()).some(d=>d.type==='channel'&&d.pts.length===3),'channel');
 await pg.mouse.move(X(100),Y(200));await pg.keyboard.down('Shift');await drag(120,450,260,380);await pg.keyboard.up('Shift');ok(await pg.evaluate(()=>!!app.active.temp),'shift measure');await shot('all');
 await pg.keyboard.press('Escape');const before=JSON.stringify((await L()).map(d=>d.pts));await pg.locator('.tfs button',{hasText:/^15m$/}).click();await pg.locator('.tfs button',{hasText:/^5m$/}).click();ok(JSON.stringify((await L()).map(d=>d.pts))===before,'drawings survive timeframe change');
 const r0=await pg.evaluate(()=>[app.active.right,app.active.barW]);await drag(600,30,700,30);ok(await pg.evaluate(()=>app.active.right)<r0[0],'pan');await pg.mouse.wheel(0,-300);await pg.waitForTimeout(400);ok(await pg.evaluate(()=>app.active.barW)>r0[1],'zoom');
 await drag(g.width-30,200,g.width-30,300);ok(!await pg.evaluate(()=>app.active.auto),'price axis drag');await pg.mouse.dblclick(X(g.width-30),Y(200));ok(await pg.evaluate(()=>app.active.auto),'price axis reset');
 await pg.getByRole('button',{name:'Indicators'}).click();for(const k of ['EMA','VWAP (daily)','Bollinger Bands','Fair value gaps + IFVG','Previous day / week high and low','Order blocks','Volume','RSI','MACD','ATR'])await pg.locator('.indrow',{hasText:k}).last().getByRole('button',{name:/^Add/}).click();await pg.keyboard.press('Escape');await pg.waitForTimeout(200);await shot('inds');ok(await pg.evaluate(()=>app.active.cfg.indicators.length)===13,'indicators');
 await pg.evaluate(()=>app.editDrawing(app.drawings.list.find(d=>d.type==='fib')));await shot('fibset');await pg.keyboard.press('Escape');
 await pg.getByRole('button',{name:'Settings',exact:true}).click();await shot('settings');await pg.getByRole('button',{name:'TradingView dark'}).click();await pg.locator('.modal .primary').click();await pg.evaluate(()=>{app.active.cfg.indicators=app.active.cfg.indicators.slice(0,2);app.active.buildLegend()});await pg.waitForTimeout(100);await shot('dark');
});
