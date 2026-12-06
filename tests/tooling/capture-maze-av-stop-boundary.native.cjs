'use strict';
// Manual, exclusive-browser diagnostic. It uses the ordinary live game, real
// sound button and native recorder. It does not inject media, delay disk acks,
// alter game state, or alter any clock. A missed backlog target stays a miss.
const fs=require('node:fs'),path=require('node:path');
const {spawn,execFileSync}=require('node:child_process');
const {createHash}=require('node:crypto');
const arg=(name,fallback)=>process.argv.find(value=>value.startsWith(`--${name}=`))?.slice(name.length+3)??fallback;
const root=path.resolve(arg('root',path.join(__dirname,'../..'))),out=path.resolve(arg('out',path.join(root,'artifacts/maze-adventure/stop-boundary')));
const port=Number(arg('port','4198')),expectedSha=arg('source-sha','ce0490ad8376789207181c3ad1fb44f68f90f949');
const helperFile=path.join(root,'scripts/capture-maze-adventure.cjs');
const {installAudioCaptureTap,startNativeAudioVideoCapture,createOrderedChunkSink,probeNativeAudioVideo}=require(helperFile);
const {chromium}=require(path.join(root,'node_modules/playwright'));
const hash=file=>createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function deadline(promise,ms,label){let timer;try{return await Promise.race([promise,new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error(`${label} timed out`)),ms);})]);}finally{clearTimeout(timer);}}

async function main(){
  const sourceSha=execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim();
  if(sourceSha!==expectedSha)throw new Error(`Unexpected frozen source ${sourceSha}`);
  fs.mkdirSync(out); // Never overwrite another capture or an earlier failure.
  const files=['scripts/capture-maze-adventure.cjs','scripts/serve-maze-stream.cjs','scripts/maze-adventure-config.cjs'];
  function collect(directory){for(const item of fs.readdirSync(path.join(root,directory),{withFileTypes:true})){
    const relative=path.join(directory,item.name);if(item.isDirectory())collect(relative);else if(/\.(js|mjs|html|css)$/.test(item.name))files.push(relative);
  }}
  collect('public/ai-maze-escape');collect('dist/games/ai-maze-escape/src');
  const sourceSha256=Object.fromEntries(files.map(file=>[file,hash(path.join(root,file))]));
  fs.copyFileSync(helperFile,path.join(out,'capture-source.cjs'));
  fs.copyFileSync(__filename,path.join(out,'stop-boundary-probe-source.cjs'));
  const trace=[],pageErrors=[],serverErrors=[],records=[],screenshots=[],warnings=[];
  const identity={sourceSha,sourceSha256,captureSourceSha256:hash(helperFile),probeSourceSha256:hash(__filename)};
  const server=spawn(process.execPath,['scripts/serve-maze-stream.cjs',`--port=${port}`,'--chapter=adventure'],
    {cwd:root,env:{...process.env,MAZE_SEED:'resonance-first-light'},stdio:['ignore','pipe','pipe']});
  server.stderr.on('data',bytes=>serverErrors.push(bytes.toString()));
  let browser,context,sink,nativeResult=null,finalizationError=null,finalizationDiagnostic=null;
  try{
    await deadline(new Promise((resolve,reject)=>{server.stdout.once('data',resolve);server.once('error',reject);server.once('exit',code=>reject(new Error(`Server exited ${code}`)));}),20000,'Server startup');
    browser=await chromium.launch({headless:true,args:['--no-sandbox','--enable-unsafe-swiftshader'],ignoreDefaultArgs:['--mute-audio']});
    context=await browser.newContext({viewport:{width:1280,height:720},recordVideo:{dir:out,size:{width:1280,height:720}}});
    sink=await createOrderedChunkSink(path.join(out,'gameplay-canvas-av.webm'));
    await context.exposeBinding('__mazeAvWriteChunk',(source,payload)=>{
      if(source.frame!==source.page.mainFrame())throw new Error('Unexpected capture frame');return sink.write(payload);
    });
    await context.exposeBinding('__mazeAvReportProgress',(source,event)=>{
      if(source.frame!==source.page.mainFrame())throw new Error('Unexpected progress frame');
      const disk=sink.status();if(trace.length<32)trace.push({hostWallClockMs:Date.now(),...event,disk:{bytes:disk.bytes,chunkCount:disk.chunkCount}});
      console.log(JSON.stringify({phase:event.phase,pendingBlobs:event.pendingBlobs,writtenChunks:event.writtenChunks,diskChunks:disk.chunkCount}));
    });
    await context.addInitScript(installAudioCaptureTap);
    const page=await context.newPage();page.on('pageerror',error=>pageErrors.push(error.message));
    page.on('console',message=>{if(['warning','error'].includes(message.type())&&warnings.length<80)warnings.push(message.text());});
    const openedAt=Date.now();
    await page.goto(`http://127.0.0.1:${port}/maze?camera=follow`,{waitUntil:'networkidle'});
    await page.evaluate(()=>document.fonts.ready);
    await page.waitForFunction(()=>window.__MAZE_3D__?.frames>3,null,{timeout:30000});
    await page.locator('#sound-toggle').click({timeout:30000});
    await page.waitForFunction(()=>document.getElementById('sound-toggle')?.getAttribute('aria-pressed')==='true'
      &&window.__MAZE_AUDIO_CAPTURE_TAP__?.status().contexts.some(item=>item.state==='running'&&item.activeFinalOutputEdges.length),null,{timeout:20000});
    const started=await deadline(page.evaluate(startNativeAudioVideoCapture),30000,'Native AV start');
    const observationStart=Date.now();let firstToken=null,lastToken=null,restarts=0,lastRestartAt=null,nextScreenshot=0,lastLog=-1,attempts=0,preStop=null;
    const seen=new Set();
    async function observe(){
      const data=await deadline(page.evaluate(()=>({snapshot:window.__MAZE_PUBLIC_STATE__,render:window.__MAZE_3D__,
        audio:window.__MAZE_AUDIO__,nativeAv:window.__MAZE_NATIVE_AV_CAPTURE__.status(),wallClockMs:Date.now()})),10000,'Live observation');
      const token=data.snapshot?.runToken;
      if(firstToken===null)firstToken=token;
      if(lastToken!==null&&token!==lastToken){restarts++;lastRestartAt=Date.now();}
      lastToken=token;
      const record={elapsedSeconds:(Date.now()-openedAt)/1000,nativeWindowSeconds:(Date.now()-observationStart)/1000,restarts,...data};
      if(records.length<1024)records.push(record);return record;
    }
    async function screenshot(kind,before){
      const file=`frame-${String(screenshots.length).padStart(3,'0')}-${kind}.png`;
      await page.screenshot({path:path.join(out,file),timeout:15000});const after=await observe();
      screenshots.push({file,kind,sha256:hash(path.join(out,file)),before:{tick:before.snapshot?.tick,runToken:before.snapshot?.runToken,pendingBlobs:before.nativeAv.pendingBlobs},
        after:{tick:after.snapshot?.tick,runToken:after.snapshot?.runToken,pendingBlobs:after.nativeAv.pendingBlobs},crossedRestart:before.snapshot?.runToken!==after.snapshot?.runToken});
      return after;
    }
    while(Date.now()-observationStart<210000){
      const data=await observe(),snapshot=data.snapshot;
      const nearRestart=restarts>0&&(snapshot?.tick>=60||!!snapshot?.result||lastRestartAt!==null&&Date.now()-lastRestartAt<12000);
      // The failed original stopped after a late screenshot at tick 66, which
      // crossed the next real restart. Try that same ordinary boundary at most
      // three times. No synthetic delay is used to manufacture a backlog.
      if(data.nativeWindowSeconds>=145&&nearRestart){
        attempts++;preStop=await screenshot(`stop-boundary-${attempts}`,data);
        console.log(JSON.stringify({stopBoundaryAttempt:attempts,pendingBlobs:preStop.nativeAv.pendingBlobs,tick:preStop.snapshot?.tick,restarts}));
        if(preStop.nativeAv.pendingBlobs>=3||attempts>=3)break;
      }else{
        const activity=snapshot?.adventure?.activity,threat=snapshot?.threats?.find(item=>item.mode==='pursue'||item.mode==='search');
        const beat=snapshot?.result?'escape':activity?.tick===snapshot?.tick&&activity.kind!=='travel'?activity.kind:threat?.mode;
        if(data.elapsedSeconds>=nextScreenshot||(beat&&!seen.has(beat))){await screenshot(beat??'explore',data);if(beat)seen.add(beat);nextScreenshot=data.elapsedSeconds+30;}
      }
      const log=Math.floor(data.elapsedSeconds/15);if(log!==lastLog){lastLog=log;console.log(JSON.stringify({elapsed:Math.round(data.elapsedSeconds),tick:snapshot?.tick,restarts,pendingBlobs:data.nativeAv.pendingBlobs}));}
      await wait(350);
    }
    if(!preStop)preStop=await screenshot('stop-boundary-deadline',await observe());
    try{nativeResult=await deadline(page.evaluate(()=>window.__MAZE_NATIVE_AV_CAPTURE__.finish()),30000,'Native AV finalization');}
    catch(error){finalizationError=error.message;try{finalizationDiagnostic=await deadline(page.evaluate(()=>window.__MAZE_NATIVE_AV_CAPTURE__.status()),5000,'Native AV diagnostic');}catch(error){finalizationDiagnostic={error:error.message};}}
    const disk=await sink.finish(),video=page.video();await context.close();context=null;
    const original=await video.path();if(original!==path.join(out,'gameplay.webm'))fs.renameSync(original,path.join(out,'gameplay.webm'));
    const mediaProbe=await probeNativeAudioVideo(path.join(out,'gameplay-canvas-av.webm'));
    const stopTrace=trace.find(event=>event.phase==='requesting-native-stop');
    const captureVerified=!!nativeResult?.finalizationComplete&&!disk.errors.length&&!pageErrors.length
      &&nativeResult.writtenBytes===disk.bytes&&nativeResult.writtenChunks===disk.chunkCount&&mediaProbe.verifiedNativeStreams===true;
    const targetSatisfied=attempts>0&&(stopTrace?.pendingBlobs??-1)>=3&&restarts>0;
    const changedSourceFiles=files.filter(file=>hash(path.join(root,file))!==sourceSha256[file]);
    const report={recordedAt:new Date().toISOString(),...identity,
      purpose:'Reproduce the original stop-after-screenshot boundary near an actual restart with at least three naturally pending native blobs. No game/clock/media/acknowledgement manipulation.',
      target:{minimumNativeWindowSeconds:145,maximumNativeWindowSeconds:210,maximumBoundaryScreenshots:3,requiredPendingBlobs:3,attempts,restarts,targetSatisfied,
        pendingAtStopRequest:stopTrace?.pendingBlobs??null,observedBeforeStop:preStop.nativeAv},
      captureVerified,finalizationError,finalizationDiagnostic,started,nativeResult,disk,mediaProbe,finalizationTrace:trace,
      pageErrors,warnings,serverErrors,changedSourceFiles,recording:{file:'gameplay.webm',hasAudio:false,sha256:hash(path.join(out,'gameplay.webm'))},
      nativeRecording:{file:'gameplay-canvas-av.webm',canvasOnly:true,hudIncluded:false,sha256:disk.sha256},screenshots,records};
    fs.writeFileSync(path.join(out,'manifest.json'),JSON.stringify(report,null,2)+'\n');
    console.log(JSON.stringify({out,targetSatisfied,captureVerified,finalizationError,bytes:disk.bytes,sha256:disk.sha256,pendingAtStopRequest:stopTrace?.pendingBlobs,changedSourceFiles}));
    if(!captureVerified||changedSourceFiles.length)process.exitCode=1;else if(!targetSatisfied)process.exitCode=2;
  }catch(error){
    fs.writeFileSync(path.join(out,'capture-failure.json'),JSON.stringify({recordedAt:new Date().toISOString(),...identity,error:error.message,
      finalizationComplete:false,partialSink:sink?.status(),finalizationTrace:trace,pageErrors,serverErrors},null,2)+'\n');throw error;
  }finally{if(context)await context.close();if(sink)await sink.finish();if(browser)await browser.close();server.kill('SIGTERM');}
}
if(require.main===module)main().catch(error=>{console.error(error);process.exitCode=1;});
