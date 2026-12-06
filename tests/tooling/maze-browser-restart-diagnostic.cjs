'use strict';
// Load-isolation diagnostic: ordinary authority and real enabled audio, with
// neither native MediaRecorder nor Playwright video recording. Never a visual
// quality, streaming-performance, or intended-hardware approval.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {spawn,execFileSync}=require('node:child_process');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'../..');
const out=path.join(root,'artifacts/maze-adventure/restart-without-video');
const port=4202,startedAt=Date.now(),events=[];
fs.mkdirSync(out); // A prior failure is never overwritten.
const trace=fs.openSync(path.join(out,'observations.jsonl'),'wx');
const write=value=>fs.writeSync(trace,JSON.stringify({hostElapsedMs:Date.now()-startedAt,...value})+'\n');
const hash=file=>crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const files=[];
function collect(directory){for(const entry of fs.readdirSync(path.join(root,directory),{withFileTypes:true})){
  const p=path.join(directory,entry.name);
  if(entry.isDirectory())collect(p);else if(/\.(js|mjs|html|css)$/.test(p))files.push(p);
}}
collect('public/ai-maze-escape');collect('dist/games/ai-maze-escape/src');
files.push('scripts/serve-maze-stream.cjs','scripts/maze-adventure-config.cjs');
const before=Object.fromEntries(files.map(file=>[file,hash(path.join(root,file))]));
const sourceSha=execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim();
fs.copyFileSync(__filename,path.join(out,'diagnostic-source.cjs'));
fs.writeFileSync(path.join(out,'preflight.json'),JSON.stringify({sourceSha,sourceSha256:before,
  mode:'Ordinary autonomous session with enabled audio; no video encoder or audio capture tap.',
  requestedMaximumSeconds:245,target:'Two natural run restarts'},null,2)+'\n');
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function deadline(promise,ms,label){let timer;try{return await Promise.race([promise,new Promise((_,reject)=>{
  timer=setTimeout(()=>reject(new Error(label+' timed out')),ms);})]);}finally{clearTimeout(timer);}}
let browser,context,server,closing=false,failed=null,samples=0,lastToken=null,restarts=0;
async function main(){
  try{
    server=spawn(process.execPath,['scripts/serve-maze-stream.cjs',`--port=${port}`,'--chapter=adventure'],
      {cwd:root,env:{...process.env,MAZE_SEED:'resonance-first-light'},stdio:['ignore','pipe','pipe']});
    server.stderr.on('data',data=>write({type:'server-stderr',text:String(data)}));
    await deadline(new Promise((resolve,reject)=>{server.stdout.once('data',resolve);server.once('error',reject);
      server.once('exit',code=>reject(new Error('Host exited '+code)));}),20000,'Host start');
    browser=await chromium.launch({headless:true,args:['--no-sandbox','--enable-unsafe-swiftshader'],ignoreDefaultArgs:['--mute-audio']});
    browser.on('disconnected',()=>{if(!closing){events.push('browser-disconnected');write({type:'browser-disconnected'});}});
    context=await browser.newContext({viewport:{width:1280,height:720}});
    const page=await context.newPage(),cdp=await browser.newBrowserCDPSession();
    page.on('crash',()=>{events.push('page-crash');write({type:'page-crash'});});
    page.on('pageerror',error=>{events.push('page-error');write({type:'page-error',message:error.message});});
    page.on('console',message=>{if(['error','warning'].includes(message.type()))write({type:'console',level:message.type(),text:message.text()});});
    await page.goto(`http://127.0.0.1:${port}/maze?camera=follow`,{waitUntil:'networkidle'});
    await page.waitForFunction(()=>window.__MAZE_3D__?.frames>3,null,{timeout:30000});
    await page.locator('#sound-toggle').click({timeout:30000});
    const observedAt=Date.now();
    while(Date.now()-observedAt<245000&&restarts<2){
      const observation=await deadline(page.evaluate(()=>{
        const s=window.__MAZE_PUBLIC_STATE__,r=window.__MAZE_3D__;
        return {performanceMs:performance.now(),runToken:s?.runToken,tick:s?.tick,lifecycle:s?.lifecycle,
          result:s?.result,cell:s?.currentCell,activity:s?.adventure?.activity,
          recoveries:s?.adventure?.recoveries,bridgeOpen:s?.adventure?.bridge?.open,
          readFacts:s?.adventure?.inscriptions?.filter(i=>i.read).length,
          frameId:r?.frames,renderedTick:r?.renderedTick,device:r?.device,frameMs:r?.frameMs,
          geometries:r?.geometries,textures:r?.textures,drawCalls:r?.drawCalls,
          queued:r?.queuedPresentationFrames,dropped:r?.droppedPresentationFrames,
          contextLost:r?.contextLost,world:r?.world&&{instances:r.world.instances,capacityDrops:r.world.capacityDrops},
          audio:window.__MAZE_AUDIO__,heap:performance.memory?{used:performance.memory.usedJSHeapSize,total:performance.memory.totalJSHeapSize}:null};
      }),20000,'Live observation');
      if(observation.runToken!==lastToken){if(lastToken)restarts++;lastToken=observation.runToken;}
      write({type:'observation',...observation});samples++;
      try{
        const info=await deadline(cdp.send('SystemInfo.getProcessInfo'),4000,'Process metrics');
        const memory=info.processInfo.map(process=>{
          const p={id:process.id,type:process.type,cpuTimeSeconds:process.cpuTime};
          try{const stat=fs.readFileSync(`/proc/${process.id}/smaps_rollup`,'utf8');
            p.rssKiB=Number(stat.match(/^Rss:\s+(\d+)/m)?.[1]);p.pssKiB=Number(stat.match(/^Pss:\s+(\d+)/m)?.[1]);
          }catch{p.memoryAvailable=false;}return p;
        });write({type:'owned-chromium-processes',processes:memory});
      }catch(error){write({type:'process-metric-unavailable',message:error.message});}
      if(samples%10===1)console.log(JSON.stringify({samples,restarts,tick:observation.tick,frame:observation.frameId,
        geometries:observation.geometries,textures:observation.textures,result:observation.result}));
      await wait(2000);
    }
  }catch(error){failed={message:error.message,stack:error.stack};write({type:'failure',...failed});}
  finally{
    closing=true;if(context)await context.close().catch(()=>{});if(browser)await browser.close().catch(()=>{});server?.kill('SIGTERM');
    const changed=files.filter(file=>hash(path.join(root,file))!==before[file]);
    const result={recordedAt:new Date().toISOString(),sourceSha,sourceSha256:before,elapsedSeconds:(Date.now()-startedAt)/1000,
      mode:'Ordinary sound-enabled autonomous browser, without video recording or capture tap',samples,restarts,events,failed,
      changedSourceFiles:changed,targetObserved:restarts>=2,scope:'Load-isolation diagnostic only. No streaming, native-rate animation, intended-GPU, or commercial-quality approval.'};
    fs.writeFileSync(path.join(out,'result.json'),JSON.stringify(result,null,2)+'\n');fs.fsyncSync(trace);fs.closeSync(trace);
    console.log(JSON.stringify({out,...result,sourceSha256:undefined}));if(failed||restarts<2||changed.length)process.exitCode=1;
  }
}
main().catch(error=>{console.error(error);process.exitCode=1;});
