// Pinch, swipe and drawing on a touch screen.
require('./lib.cjs').run('touch',5292,async({pg,ok,mk,ctx})=>{await mk('2025-04-21');await pg.waitForTimeout(400);
 const g=await pg.locator('.chart').boundingBox(),c=await ctx.newCDPSession(pg),T=(type,pts)=>c.send('Input.dispatchTouchEvent',{type,touchPoints:pts.map(([x,y],id)=>({x:g.x+x,y:g.y+y,id}))}),st=()=>pg.evaluate(()=>[app.active.barW,app.active.right]);
 const a=await st();await T('touchStart',[[300,400],[400,400]]);for(let i=1;i<=8;i++)await T('touchMove',[[300-i*10,400],[400+i*10,400]]);await T('touchEnd',[]);await pg.waitForTimeout(100);const z=await st();ok(z[0]>a[0]*2,'pinch zoom '+a[0].toFixed(1)+' to '+z[0].toFixed(1));
 await T('touchStart',[[300,400]]);for(let i=1;i<=8;i++){await T('touchMove',[[300+i*15,400]]);await pg.waitForTimeout(12)}await T('touchEnd',[]);const m=await st();await pg.waitForTimeout(400);const n=await st();ok(m[1]<z[1]&&n[1]<m[1],'swipe pans and glides on');
 await pg.getByRole('button',{name:'Rectangle',exact:true}).tap();await T('touchStart',[[200,300]]);for(let i=1;i<=5;i++)await T('touchMove',[[200+i*30,300+i*15]]);await T('touchEnd',[]);ok(await pg.evaluate(()=>app.drawings.list.length)===1,'draw a box by touch');

},{width:820,height:1100},{hasTouch:true});
