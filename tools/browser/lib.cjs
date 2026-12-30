// PORTS=400 moves all ports, so two people can test at the same time.
// Starts the app on its own port with empty throwaway user data and opens it in Chrome. Never touches userdata/.
const {chromium}=require('playwright-core');const {spawn}=require('child_process');const fs=require('fs');const path=require('path');
const os=require('os');const P=path.resolve(__dirname,'../..');const TMP=path.join(os.tmpdir(),'backtest-shots');fs.mkdirSync(TMP,{recursive:true});
exports.run=async(name,port,fn,vp={width:1600,height:900},opts={})=>{
 port=+port+(+process.env.PORTS||0);
 const ud=path.join(TMP,'ud_'+name+'_'+Date.now());fs.mkdirSync(ud);
 const srv=spawn('node',['server.js'],{cwd:P,env:{...process.env,PORT:String(port),BT_USERDATA:ud}});srv.stderr.on('data',d=>console.log('SRV',String(d)));
 await new Promise(r=>srv.stdout.on('data',d=>/running/.test(d)&&r()));
 const b=await chromium.launch({channel:'chrome',headless:true});
 const ctx=await b.newContext({viewport:vp,...opts});const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push('PAGEERR '+e.stack));pg.on('console',m=>m.type()==='error'&&errs.push('CONSOLE '+m.text()+' '+(m.location()?.url||'')));pg.setDefaultTimeout(4000);
 const ok=(c,m)=>{if(!c)process.exitCode=1;console.log((c?'ok   ':'FAIL ')+name+': '+m)};const shot=n=>pg.screenshot({path:path.join(TMP,name+'_'+n+'.png')});
 const mk=async(s,e)=>{await pg.goto('http://localhost:'+port);await pg.getByRole('button',{name:'New session'}).first().click();if(s)await pg.getByLabel('Start date').fill(s);if(e)await pg.getByLabel('End date').fill(e);await pg.getByRole('button',{name:'Create and open'}).click();await pg.waitForSelector('.replay',{timeout:20000});await pg.waitForTimeout(400)};
 try{await fn({pg,ok,shot,mk,port,ctx})}catch(e){process.exitCode=1;console.log('FAIL '+name+': threw '+e.message.slice(0,600));await shot('fail').catch(()=>{})}
 ok(!errs.length,'no browser errors '+errs.slice(0,5).join('\n'));await b.close();srv.kill();await new Promise(r=>setTimeout(r,200));fs.rmSync(ud,{recursive:true,force:true});
};
