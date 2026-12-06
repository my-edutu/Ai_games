'use strict';
// Native load-isolation diagnostic. No recording, capture tap, injected state,
// changed authority, or visual/performance approval. Every run gets its own
// frozen source tree and evidence directory; earlier failures are retained.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {spawn,execFileSync}=require('node:child_process');
const root=path.resolve(__dirname,'../..');
const option=(name,fallback)=>process.argv.find(value=>value.startsWith(`--${name}=`))?.slice(name.length+3)??fallback;
const label=option('out',`restart-crash-metrics-${new Date().toISOString().replace(/[:.]/g,'-')}`);
if(!/^[a-zA-Z0-9_-]+$/.test(label))throw new Error('--out must be a new simple directory name');
const out=path.join(root,'artifacts/maze-adventure',label),sourceRoot=path.join(out,'source');
const maximumSeconds=Number(option('seconds','260')),targetRestarts=Number(option('restarts','2'));
const port=Number(option('port','4203')),sharedMemoryMode=option('shm','playwright-default');
const sound=option('sound','enabled');
if(!Number.isFinite(maximumSeconds)||maximumSeconds<10||maximumSeconds>1800)throw new Error('Invalid duration');
if(!Number.isInteger(targetRestarts)||targetRestarts<1||targetRestarts>20)throw new Error('Invalid restart target');
if(!Number.isInteger(port)||port<1024||port>65535)throw new Error('Invalid port');
if(!['playwright-default','native-dev-shm'].includes(sharedMemoryMode))throw new Error('Invalid --shm mode');
if(!['enabled','disabled'].includes(sound))throw new Error('Invalid --sound mode');
const startedAt=Date.now(),events=[],crashReports=[],loggingErrors=[];
fs.mkdirSync(out); // Deliberately refuses to overwrite earlier evidence.
const trace=fs.openSync(path.join(out,'observations.jsonl'),'wx');
let traceOpen=true;
function write(value){
  if(!traceOpen)return;
  try{fs.writeSync(trace,JSON.stringify({hostElapsedMs:Date.now()-startedAt,...value})+'\n');}
  catch(error){loggingErrors.push(String(error.message));}
}
const hash=file=>crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const sourceSha=execFileSync('git',['rev-parse',option('ref','HEAD')],{cwd:root,encoding:'utf8'}).trim();
fs.mkdirSync(sourceRoot);
const frozenPaths=['public/ai-maze-escape','scripts/serve-maze-stream.cjs','scripts/maze-adventure-config.cjs','scripts/maze-flagship-chapter.cjs'];
const archive=execFileSync('git',['archive',sourceSha,...frozenPaths],{cwd:root,maxBuffer:8*1024*1024});
execFileSync('tar',['-x','-C',sourceRoot],{input:archive});
// dist is explicitly copied from the current build and hashed; a commit hash
// alone is not evidence that the generated runtime matches that commit.
fs.cpSync(path.join(root,'dist'),path.join(sourceRoot,'dist'),{recursive:true});
fs.symlinkSync(path.join(root,'node_modules'),path.join(sourceRoot,'node_modules'),'dir');
fs.copyFileSync(__filename,path.join(out,'diagnostic-source.cjs'));
const files=[];
function collect(directory){for(const entry of fs.readdirSync(path.join(sourceRoot,directory),{withFileTypes:true})){
  const file=path.join(directory,entry.name);
  if(entry.isDirectory())collect(file);else if(/\.(js|mjs|html|css|woff)$/.test(file))files.push(file);
}}
collect('public/ai-maze-escape');collect('dist');
files.push(...frozenPaths.filter(file=>file.endsWith('.cjs')),'node_modules/three/build/three.module.js','node_modules/three/build/three.core.js');
const before=Object.fromEntries(files.map(file=>[file,hash(path.join(sourceRoot,file))]));
const preflight={recordedAt:new Date().toISOString(),sourceSha,sourceSha256:before,
  distOrigin:'Copied existing generated runtime; hashes identify actual build bytes.',
  mode:`Ordinary autonomous session, sound ${sound}; no video encoder or audio capture tap.`,
  sharedMemoryMode,requestedMaximumSeconds:maximumSeconds,targetRestarts,sourceRoot};
fs.writeFileSync(path.join(out,'preflight.json'),JSON.stringify(preflight,null,2)+'\n');
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function deadline(promise,ms,label){let timer;try{return await Promise.race([promise,new Promise((_,reject)=>{
  timer=setTimeout(()=>reject(new Error(label+' timed out')),ms);})]);}finally{clearTimeout(timer);}}
function keyValues(text,keys){return Object.fromEntries(keys.map(key=>[key,Number(text.match(new RegExp(`^${key}:\\s+(\\d+)`,'m'))?.[1])]).filter(([,value])=>Number.isFinite(value)));}
function environment(reason){
  const filesystems={};
  for(const directory of [out,'/tmp','/dev/shm'])try{
    const stat=fs.statfsSync(directory);filesystems[directory]={type:stat.type,blockSize:stat.bsize,totalBytes:stat.blocks*stat.bsize,
      freeBytes:stat.bfree*stat.bsize,availableBytes:stat.bavail*stat.bsize,freeInodes:stat.ffree};
  }catch(error){filesystems[directory]={error:error.message};}
  let memory=null;try{memory=keyValues(fs.readFileSync('/proc/meminfo','utf8'),['MemTotal','MemAvailable','MemFree','Shmem','Cached','SwapFree']);}catch{}
  write({type:'environment-resources',reason,filesystems,memoryKiB:memory});
}
function processMemory(process){
  const value={id:process.id,type:process.type,cpuTimeSeconds:process.cpuTime};
  try{const stat=fs.readFileSync(`/proc/${process.id}/smaps_rollup`,'utf8');
    Object.assign(value,keyValues(stat,['Rss','Pss','Private_Dirty','Shared_Dirty','Anonymous','Swap']));
    const status=fs.readFileSync(`/proc/${process.id}/status`,'utf8');
    Object.assign(value,keyValues(status,['VmRSS','VmHWM','VmSize','VmPeak','Threads']));
    value.fdCount=fs.readdirSync(`/proc/${process.id}/fd`).length;
  }catch(error){value.memoryError=error.message;}
  return value;
}
let browser,context,server,cdp,pageCdp,environmentTimer,closing=false,failed=null,samples=0,lastToken=null,restarts=0;
async function sampleProcesses(reason){
  if(!cdp)return;
  try{const info=await deadline(cdp.send('SystemInfo.getProcessInfo'),4000,'Process metrics');
    write({type:'owned-chromium-processes',reason,processes:info.processInfo.map(processMemory)});
  }catch(error){write({type:'process-metric-unavailable',reason,message:error.message});}
}
async function main(){
  const stderr=fs.openSync(path.join(out,'chromium-stderr.log'),'wx'),originalWrite=process.stderr.write.bind(process.stderr);
  let stderrBytes=0,stderrTruncated=false;
  // Playwright's pw:browser channel includes native stderr from the owned
  // browser. It does not require changing Chromium's process architecture.
  process.env.DEBUG=[process.env.DEBUG,'pw:browser'].filter(Boolean).join(',');process.env.DEBUG_COLORS='0';
  process.stderr.write=(chunk,encoding,callback)=>{
    const data=Buffer.isBuffer(chunk)?chunk:Buffer.from(String(chunk),typeof encoding==='string'?encoding:'utf8');
    const remaining=4*1024*1024-stderrBytes;
    if(remaining>0){const written=data.subarray(0,remaining);try{fs.writeSync(stderr,written);stderrBytes+=written.length;}catch(error){loggingErrors.push(error.message);}}
    if(data.length>remaining)stderrTruncated=true;
    const done=typeof encoding==='function'?encoding:callback;if(typeof done==='function')done();return true;
  };
  try{
    environment('before-browser');environmentTimer=setInterval(()=>environment('interval'),1000);
    server=spawn(process.execPath,['scripts/serve-maze-stream.cjs',`--port=${port}`,'--chapter=adventure'],
      {cwd:sourceRoot,env:{...process.env,MAZE_SEED:'resonance-first-light'},stdio:['ignore','pipe','pipe']});
    server.stderr.on('data',data=>write({type:'server-stderr',text:String(data)}));
    await deadline(new Promise((resolve,reject)=>{server.stdout.once('data',resolve);server.once('error',reject);
      server.once('exit',code=>reject(new Error('Host exited '+code)));}),20000,'Host start');
    const {chromium}=require('playwright');
    const ignoreDefaultArgs=['--mute-audio'];if(sharedMemoryMode==='native-dev-shm')ignoreDefaultArgs.push('--disable-dev-shm-usage');
    browser=await chromium.launch({headless:true,args:['--no-sandbox','--enable-unsafe-swiftshader','--enable-logging=stderr'],ignoreDefaultArgs});
    browser.on('disconnected',()=>{if(!closing){events.push('browser-disconnected');write({type:'browser-disconnected'});environment('browser-disconnected');}});
    context=await browser.newContext({viewport:{width:1280,height:720}});
    cdp=await browser.newBrowserCDPSession();
    cdp.on('Target.targetCrashed',report=>{crashReports.push(report);write({type:'target-crashed',...report});environment('target-crashed');});
    await cdp.send('Target.setDiscoverTargets',{discover:true});
    const details=await Promise.allSettled([cdp.send('Browser.getVersion'),cdp.send('Browser.getBrowserCommandLine'),cdp.send('SystemInfo.getInfo')]);
    fs.writeFileSync(path.join(out,'browser-preflight.json'),JSON.stringify(details,null,2)+'\n');
    const page=await context.newPage();pageCdp=await context.newCDPSession(page);
    pageCdp.on('Inspector.targetCrashed',()=>write({type:'inspector-target-crashed'}));
    page.on('crash',()=>{events.push('page-crash');write({type:'page-crash'});environment('page-crash');});
    page.on('pageerror',error=>{events.push('page-error');write({type:'page-error',message:error.message});});
    page.on('console',message=>{if(['error','warning'].includes(message.type()))write({type:'console',level:message.type(),text:message.text()});});
    await page.goto(`http://127.0.0.1:${port}/maze?camera=follow`,{waitUntil:'networkidle'});
    await page.waitForFunction(()=>window.__MAZE_3D__?.frames>3,null,{timeout:30000});
    if(sound==='enabled')await page.locator('#sound-toggle').click({timeout:30000});
    const observedAt=Date.now();
    while(Date.now()-observedAt<maximumSeconds*1000&&restarts<targetRestarts){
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
      const metrics=await Promise.allSettled([sampleProcesses('sample'),
        deadline(pageCdp.send('Runtime.getHeapUsage'),4000,'Heap metrics'),deadline(pageCdp.send('Memory.getDOMCounters'),4000,'DOM metrics')]);
      for(let i=1;i<metrics.length;i++)write({type:i===1?'precise-heap':'dom-counters',
        ...(metrics[i].status==='fulfilled'?metrics[i].value:{error:metrics[i].reason.message})});
      if(samples%10===1)console.log(JSON.stringify({out:label,samples,restarts,tick:observation.tick,frame:observation.frameId,
        geometries:observation.geometries,textures:observation.textures,result:observation.result}));
      await wait(2000);
    }
  }catch(error){
    failed={message:error.message,stack:error.stack};write({type:'failure',...failed});environment('failure');
    // Browser-session events can arrive just after Playwright reports the page
    // crash; retain their status/errorCode before closing the browser normally.
    await wait(1200);await sampleProcesses('after-failure');
  }finally{
    closing=true;clearInterval(environmentTimer);environment('before-cleanup');
    if(context)await deadline(context.close(),5000,'Context close').catch(error=>write({type:'cleanup-error',message:error.message}));
    if(browser)await deadline(browser.close(),10000,'Browser close').catch(error=>write({type:'cleanup-error',message:error.message}));
    server?.kill('SIGTERM');
    process.stderr.write=originalWrite;fs.fsyncSync(stderr);fs.closeSync(stderr);
    const changed=files.filter(file=>hash(path.join(sourceRoot,file))!==before[file]);
    const result={recordedAt:new Date().toISOString(),sourceSha,sourceSha256:before,elapsedSeconds:(Date.now()-startedAt)/1000,
      mode:preflight.mode,sharedMemoryMode,samples,restarts,events,crashReports,failed,stderrBytes,stderrTruncated,loggingErrors,
      changedSourceFiles:changed,targetObserved:restarts>=targetRestarts,
      scope:'Load-isolation diagnostic only. No streaming, native-rate animation, intended-GPU, or commercial-quality approval.'};
    fs.writeFileSync(path.join(out,'result.json'),JSON.stringify(result,null,2)+'\n');fs.fsyncSync(trace);traceOpen=false;fs.closeSync(trace);
    console.log(JSON.stringify({out,...result,sourceSha256:undefined}));
    if(failed||restarts<targetRestarts||changed.length||loggingErrors.length)process.exitCode=1;
  }
}
main().catch(error=>{console.error(error);process.exitCode=1;});
