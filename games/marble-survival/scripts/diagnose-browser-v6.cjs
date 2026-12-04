'use strict';

// Run only in a permitted native CI/device environment. This script never
// substitutes a renderer or result. Its instrumentation excludes acceptance.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {chromium}=require('@playwright/test');
const {createServer}=require('./serve-complete-runtime.cjs');
const {installGlAudit,installProfile}=require('../../../tests/browser/helpers/marble-browser-diagnostics.cjs');
const {graphicsState}=require('../../../tests/browser/helpers/marble-native.cjs');

async function run(){
  const mode=process.argv[2]||'main-gl';
  if(mode==='--help'){console.log('node games/marble-survival/scripts/diagnose-browser-v6.cjs <main-gl|portrait-gl|main-profile|portrait-profile> [output-directory]');return;}
  if(!['main-gl','portrait-gl','main-profile','portrait-profile'].includes(mode))throw Error('Unknown diagnostic mode '+mode);
  const out=path.resolve(process.argv[3]||'test-results/browser-v6-diagnostics');fs.mkdirSync(out,{recursive:true});
  const portrait=mode.startsWith('portrait'),audit=mode.endsWith('-gl'),rosterSize=portrait?64:32;
  const seed=portrait?'native-studio-v5':'native-stream-v5',token=crypto.randomBytes(24).toString('hex');
  const {server}=createServer({seed,checkpointPath:null,operatorToken:token,config:{rosterSize}});
  const report={mode,seed,rosterSize,recordedAt:new Date().toISOString(),instrumented:true,performanceAcceptance:false,
    gpuDisplayCompletionMeasured:false,failures:[],console:[],checkpoints:[],selectionDeadlineMs:10000};
  let browser,context,page,cdp,profilerStarted=false;
  const write=(name,value)=>fs.writeFileSync(path.join(out,name),JSON.stringify(value,null,2)+'\n');
  const watchdog=setTimeout(()=>{
    report.failures.push({type:'watchdog',limitMs:240000});write(mode+'.json',report);
    browser?.close().catch(()=>{});
  },240000);
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
  const url='http://127.0.0.1:'+server.address().port;
  const control=async command=>{
    const response=await fetch(url+'/api/operator',{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+token},
      body:JSON.stringify({command,actor:'browser-v6-diagnostic',at:Date.now()})});
    if(!response.ok)throw Error('Fixture command failed: '+response.status);
  };
  const frame=after=>page.waitForFunction(after=>document.querySelector('.broadcast-shell')?.classList.contains('webgl-ready')&&
    window.marbleRenderFrame?.renderedAt>after,after,{timeout:90000});
  try{
    await control('pause');report.initial=await(await fetch(url+'/api/snapshot')).json();
    browser=await chromium.launch({headless:true,args:process.env.MARBLE_NATIVE_SOFTWARE==='0'?[]:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
    context=await browser.newContext({viewport:portrait?{width:1440,height:900}:{width:1920,height:1080}});
    page=await context.newPage();page.setDefaultTimeout(30000);
    page.on('console',message=>{
      const text=message.text();if(report.console.length<256)report.console.push({type:message.type(),text,location:message.location()});
      if(message.type()==='error'||/^WebGL:\s*(?:INVALID_OPERATION|INVALID_VALUE|INVALID_ENUM|INVALID_FRAMEBUFFER_OPERATION|OUT_OF_MEMORY):/.test(text))report.failures.push({type:'console',text});
    });
    page.on('pageerror',error=>report.failures.push({type:'pageerror',message:error.message}));
    if(audit)await installGlAudit(page);else{
      await installProfile(page);cdp=await context.newCDPSession(page);
      await cdp.send('Profiler.enable');await cdp.send('Profiler.setSamplingInterval',{interval:1000});await cdp.send('Profiler.start');profilerStarted=true;
    }
    await page.goto(url,{waitUntil:'domcontentloaded'});await frame(-1);
    if(portrait){
      await page.getByRole('button',{name:'Explore all racers'}).click();
      await page.waitForFunction(()=>document.getElementById('studio-canvas').dataset.renderer==='three-pbr',null,{timeout:90000});
      await page.locator('#studio-spin').click();
    }else{
      await page.locator('#quality-select').selectOption('low');const previous=await page.evaluate(()=>window.marbleRenderFrame.renderedAt);await frame(previous);
    }
    const canvasId=portrait?'studio-canvas':'arena-webgl';report.before=await graphicsState(page,canvasId);
    if(report.before.error!==0)report.failures.push({type:'initial-gl-state',error:report.before.error});
    if(audit){
      await page.evaluate(id=>window.__marbleGlAudit.arm(id),canvasId);
      for(let cycle=1;cycle<=2;cycle++){
        const previous=await page.evaluate(()=>window.marbleRenderFrame.renderedAt);
        await page.evaluate(id=>{
          const gl=document.getElementById(id).getContext('webgl2'),extension=gl.getExtension('WEBGL_lose_context');
          if(!extension)throw Error('Required native WEBGL_lose_context unavailable');window.__diagnosticLoss=extension;extension.loseContext();
        },canvasId);
        await page.waitForFunction(id=>(id==='studio-canvas'?document.getElementById(id):document.querySelector('.broadcast-shell')).dataset.renderer==='context-lost',canvasId,{timeout:90000});
        await page.evaluate(()=>window.__diagnosticLoss.restoreContext());
        if(portrait)await page.waitForFunction(()=>document.getElementById('studio-canvas').dataset.renderer==='three-pbr',null,{timeout:90000});
        else await frame(previous);
        const state=await graphicsState(page,canvasId);report.checkpoints.push({cycle,state});
        if(state.error!==0)report.failures.push({type:'gl-state',cycle,error:state.error});
        const current=await page.evaluate(()=>window.__marbleGlAudit.report());
        if(current.contexts.some(state=>state.errors.length))break;
      }
    }else if(portrait){
      for(const number of [13,1,25,64,13,1]){
        const racer=report.initial.marbles.find(m=>m.number===number),started=performance.now();let deadlineMiss=false;
        await page.locator('#studio-roster button[data-id="'+racer.id+'"]').click({timeout:10000});
        try{await page.waitForFunction(id=>document.getElementById('studio-canvas').dataset.characterId===String(id),racer.id,
          {timeout:Math.max(1,10000-(performance.now()-started))});}
        catch(error){deadlineMiss=true;report.failures.push({type:'selection-deadline',number,id:racer.id,message:error.message});
          // Continue observation explicitly to distinguish lateness from a
          // permanently wrong ID; this does not erase the deadline failure.
          await page.waitForFunction(id=>document.getElementById('studio-canvas').dataset.characterId===String(id),racer.id,{timeout:30000});}
        const elapsedMs=performance.now()-started;
        if(elapsedMs>10000&&!deadlineMiss){deadlineMiss=true;report.failures.push({type:'selection-deadline',number,id:racer.id,elapsedMs});}
        report.checkpoints.push({number,id:racer.id,elapsedMs,deadlineMiss});
      }
    }else{
      await control('resume');
      await page.waitForFunction(()=>window.marbleRenderFrame?.snapshot.round.introRemaining===0,null,{timeout:90000});
      await page.evaluate(()=>{
        const records=window.__marbleDiagnosticSubmissions=[];let previous=null;
        function sample(){const frame=window.marbleRenderFrame;if(frame&&frame.renderedAt!==previous){
          if(previous!==null)records.push({intervalMs:frame.renderedAt-previous,tick:frame.snapshot.tick,arena:frame.arenaId});
          previous=frame.renderedAt;if(records.length===24)return;}
          requestAnimationFrame(sample);
        }requestAnimationFrame(sample);
      });
      await page.waitForFunction(()=>window.__marbleDiagnosticSubmissions.length===24,null,{timeout:90000});
      report.sample=await page.evaluate(()=>window.__marbleDiagnosticSubmissions);
    }
    report.after=await graphicsState(page,canvasId);
    if(report.after.error!==0)report.failures.push({type:'final-gl-state',error:report.after.error});
  }catch(error){report.failures.push({type:'runner',message:error.stack||String(error)});}
  finally{
    if(page&&!page.isClosed()){
      try{report.observation=await page.evaluate(audit=>audit?window.__marbleGlAudit?.report():window.__marbleBrowserProfile?.report(),audit);
        if(audit)for(const state of report.observation?.contexts||[])if(state.errors.length)report.failures.push({type:'first-gl-operation',canvasId:state.canvasId,firstError:state.errors[0]});}
      catch(error){report.failures.push({type:'report',message:String(error)});}
    }
    if(profilerStarted){try{const result=await cdp.send('Profiler.stop');write(mode+'.cpuprofile',result.profile);}catch(error){report.failures.push({type:'profiler',message:String(error)});}}
    await context?.close().catch(error=>report.failures.push({type:'context-close',message:String(error)}));
    await browser?.close().catch(error=>report.failures.push({type:'browser-close',message:String(error)}));
    await new Promise(resolve=>{server.close(error=>{if(error)report.failures.push({type:'server-close',message:String(error)});resolve();});server.closeAllConnections?.();});
    clearTimeout(watchdog);
    write(mode+'.json',report);console.log(JSON.stringify({mode,report:path.join(out,mode+'.json'),failures:report.failures.length,performanceAcceptance:false}));
  }
  if(report.failures.length)process.exitCode=1;
}
if(require.main===module)run().catch(error=>{console.error(error);process.exitCode=1;});
module.exports={run};
