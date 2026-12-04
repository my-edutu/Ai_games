'use strict';
// Real-time evidence capture. Encoded video frame rate is never reported as rendering FPS.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {execFileSync}=require('node:child_process');
const {once}=require('node:events');
const os=require('node:os');
const {finished:streamFinished}=require('node:stream/promises');
const {chromium}=require('@playwright/test');
const root=path.resolve(__dirname,'..');
const option=(key,fallback)=>process.argv.find(a=>a.startsWith(`--${key}=`))?.slice(key.length+3)||fallback;
const out=path.resolve(option('out','artifacts/battle-royale-session'));
const matches=Number(option('matches','2')),maxSeconds=Number(option('max-seconds','600')),agents=Number(option('agents','12'));
if(!Number.isInteger(matches)||matches<1||matches>24||!Number.isFinite(maxSeconds)||maxSeconds<10||maxSeconds>14400)throw new Error('Invalid capture bounds');
fs.mkdirSync(out,{recursive:true});
if(fs.readdirSync(out).length)throw new Error('Choose a fresh empty capture directory; existing evidence must not be overwritten');
const seed=option('seed','last-light-outpost-06'),quality=option('quality','auto');
const files=['package.json','package-lock.json','scripts/record-battle-royale-session.cjs','scripts/serve-battle-royale-stream.cjs','scripts/lib/royale-durability.cjs','public/ai-battle-royale/app.js','public/ai-battle-royale/broadcast.js','public/ai-battle-royale/characters.js','public/ai-battle-royale/world.js','public/ai-battle-royale/audio.js','public/ai-battle-royale/index.html','public/ai-battle-royale/styles.css','games/ai-battle-royale/src/runtime.ts','games/ai-battle-royale/src/policy.ts','games/ai-battle-royale/src/competition.ts','games/ai-battle-royale/src/world.ts','dist/games/ai-battle-royale/src/runtime.js','dist/games/ai-battle-royale/src/policy.js','dist/games/ai-battle-royale/src/competition.js','dist/games/ai-battle-royale/src/world.js','dist/packages/seeded-rng/src/index.js','dist/packages/replay/src/index.js','node_modules/three/build/three.module.js','node_modules/three/build/three.core.js','public/ai-battle-royale/fonts/DejaVuSans.ttf','public/ai-battle-royale/fonts/DejaVuSans-Bold.ttf','public/ai-battle-royale/fonts/LICENSE.txt'];
const digest=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
const sourceHashes=Object.fromEntries(files.map(file=>{const bytes=fs.readFileSync(path.join(root,file)),target=path.join(out,'candidate',file);fs.mkdirSync(path.dirname(target),{recursive:true});fs.writeFileSync(target,bytes);return[file,digest(bytes)];}));
const manifest={baseCommit:execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim(),sourceHashes,candidateDirectory:'candidate',executionEnvironment:{node:process.version,platform:process.platform,architecture:process.arch,osRelease:os.release(),cpuModel:os.cpus()[0]?.model,logicalCPUs:os.cpus().length,totalMemoryBytes:os.totalmem()},audioCaptured:false,provenanceLimit:'Source and compiled bytes are preserved before loading authority. Assets are served from the worktree; start/end hash agreement cannot exclude transient edits. Run from an otherwise idle frozen checkout.',seed,agents,quality,startedAt:new Date().toISOString(),viewport:{width:1280,height:720},method:'Actual WebGL presentation and real-time 20Hz authority. Authority held at tick zero only until first rendered frame. One continuous browser video; no clock acceleration. Software-renderer evidence is not deployment-GPU capacity.',results:[],samples:[],errors:[]};
const {BattleRoyaleRuntime}=require('../dist/games/ai-battle-royale/src/runtime.js');
const {serve}=require('./serve-battle-royale-stream.cjs');
const runtime=new BattleRoyaleRuntime(seed,{agentCount:agents});let armed=false;
const adapter={step(){if(armed)runtime.step();},snapshot(){return runtime.snapshot();},checkpoint(){return runtime.checkpoint();}};
const server=serve({port:0,runtime:adapter});
const journal=fs.createWriteStream(path.join(out,'authority.ndjson')),renderLog=fs.createWriteStream(path.join(out,'render.ndjson'));
let browser,context,page,poll,video,finished=false;
const save=()=>fs.writeFileSync(path.join(out,'manifest-live.json'),JSON.stringify(manifest,null,2));
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function cleanup(){
 if(finished)return;finished=true;armed=false;if(poll)clearInterval(poll);
 if(context){try{await context.close();if(video)manifest.video=await video.path();}catch(e){manifest.errors.push(`video close: ${e.message}`);}}
 if(browser)await browser.close().catch(()=>{});
 journal.end();renderLog.end();
 await Promise.all([streamFinished(journal),streamFinished(renderLog)]).catch(e=>manifest.errors.push(`journal flush: ${e.message}`));
 await server.shutdown().catch(e=>manifest.errors.push(`host shutdown: ${e.message}`));
 manifest.changedCandidateFiles=files.filter(file=>{try{return digest(fs.readFileSync(path.join(root,file)))!==sourceHashes[file];}catch{return true;}});
 if(manifest.changedCandidateFiles.length)manifest.errors.push('Candidate changed during capture; do not use this recording as exact-source verification');
 manifest.endedAt=new Date().toISOString();
 manifest.captureStatus=manifest.errors.length||manifest.results.length<matches||!manifest.video?'failed':'recorded';
 manifest.visualAcceptance='unverified; independent inspection is required';
 manifest.logHashes=Object.fromEntries(['authority.ndjson','render.ndjson'].map(file=>[file,digest(fs.readFileSync(path.join(out,file)))]));
 fs.writeFileSync(path.join(out,'manifest.json'),JSON.stringify(manifest,null,2));
 if(manifest.captureStatus==='failed')process.exitCode=1;
 console.log('CAPTURE_FINISHED',JSON.stringify({status:manifest.captureStatus,results:manifest.results,renderer:manifest.renderer,video:manifest.video,errors:manifest.errors}));
}
(async()=>{
 if(!server.listening)await once(server,'listening');const base=`http://127.0.0.1:${server.address().port}`;
 browser=await chromium.launch({headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-background-timer-throttling','--disable-renderer-backgrounding']});
 context=await browser.newContext({viewport:manifest.viewport,recordVideo:{dir:out,size:manifest.viewport},deviceScaleFactor:1});
 await context.exposeBinding('__recordRender',(_source,sample)=>{renderLog.write(JSON.stringify(sample)+'\n');manifest.samples.push(sample);if(manifest.samples.length>3000)manifest.samples.shift();save();});
 await context.addInitScript(()=>{
  let previous=null,lastReport=0,intervals=[];const original=requestAnimationFrame.bind(window);
  window.requestAnimationFrame=callback=>original(timestamp=>{
   const now=performance.now();if(previous!==null)intervals.push(now-previous);previous=now;
   callback(timestamp);
   if(performance.now()-lastReport>=2000&&window.royaleInspection){
    lastReport=performance.now();const view=window.royaleInspection.snapshot,camera=window.royaleInspection.camera;
    window.__recordRender({wallTime:Date.now(),browserMs:performance.now(),intervals,metrics:window.royaleInspection.metrics,matchId:view?.matchId,tick:view?.tick,phase:view?.phase,remaining:view?.remaining,heap:performance.memory?.usedJSHeapSize,focus:document.getElementById('focus-name')?.textContent,director:document.getElementById('director-cue')?.textContent,camera:camera?{position:camera.position.toArray(),rotation:camera.rotation.toArray()}:null}).catch(()=>{});intervals=[];
   }
  });
 });
 page=await context.newPage();video=page.video();
 page.on('pageerror',e=>{manifest.errors.push(e.message);save();});
 page.on('console',msg=>{if(msg.type()==='error'){manifest.errors.push(msg.text().slice(0,500));save();}});
 await page.goto(`${base}/royale/?inspect=1${quality==='auto'?'':`&quality=${encodeURIComponent(quality)}`}`,{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.royaleInspection?.metrics.renderedTick===0,null,{timeout:90000});
 manifest.renderer=await page.evaluate(()=>{const gl=document.getElementById('arena').getContext('webgl2'),e=gl.getExtension('WEBGL_debug_renderer_info');return{renderer:e?gl.getParameter(e.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER),attributes:gl.getContextAttributes(),userAgent:navigator.userAgent,logicalCPUs:navigator.hardwareConcurrency,fontReady:document.fonts.check('700 20px "Last Light Sans"'),title:document.querySelector('h1')?.textContent};});
 // Only take stills while authority is held; screenshot synchronization must not stall the live capture.
 await page.screenshot({path:path.join(out,'opening.png'),timeout:30000});
 armed=true;const began=Date.now();manifest.authorityStartedAt=new Date(began).toISOString();const seen=new Set();let lastReport=0;
 poll=setInterval(()=>{
  const state=runtime.snapshot();journal.write(JSON.stringify({wallTime:Date.now(),hostMemory:process.memoryUsage(),state})+'\n');
  if(state.phase==='intermission'&&!seen.has(state.matchId)){seen.add(state.matchId);const result={matchId:state.matchId,winner:state.winner,tick:state.tick,time:state.time,kills:state.agents.map(a=>({id:a.id,kills:a.kills})),checksum:state.checksum};manifest.results.push(result);console.log('MATCH_RESULT',JSON.stringify(result));save();}
  if(Date.now()-lastReport>=20000){lastReport=Date.now();console.log('LIVE',JSON.stringify({elapsedSeconds:(Date.now()-began)/1000,serverTick:state.tick,matchId:state.matchId,remaining:state.remaining,render:manifest.samples.at(-1)?.metrics}));}
 },1000);
 while(manifest.results.length<matches&&Date.now()-began<maxSeconds*1000)await delay(1000);
 if(manifest.results.length<matches)manifest.errors.push(`Capture reached ${maxSeconds}s bound before ${matches} outcomes`);
 await delay(2500);armed=false;clearInterval(poll);poll=null;
 manifest.competition=await fetch(`${base}/royale/competition`).then(r=>r.json());
 await page.evaluate(()=>window.royaleInspection.freeze());
 await page.screenshot({path:path.join(out,'final.png'),timeout:30000}).catch(e=>manifest.errors.push(`final still: ${e.message}`));
 await cleanup();
})().catch(async error=>{manifest.errors.push(error.stack);save();console.error(error);await cleanup();process.exitCode=1;});
