'use strict';
const assert=require('node:assert/strict'),test=require('node:test'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'),vm=require('node:vm');
const {EventEmitter}=require('node:events'),{createHash}=require('node:crypto');
const helperFile=process.env.MAZE_CAPTURE_HELPER??path.resolve(__dirname,'../../scripts/capture-maze-adventure.cjs');
const helperSource=fs.readFileSync(helperFile,'utf8');
// Exact retained independent round-5 parser diagnostic, including exit status 0.
// Source: critic-evidence/audio-capture-round5/independent-media-checks.json,
// media[label="round5-partial"].probe. No media executable runs in these tests.
const prematureEof='[matroska,webm @ 0x561106ec8a40] File ended prematurely at pos. 2985683 (0x2d8ed3)\n';
const streamJson=JSON.stringify({streams:[{index:0,codec_name:'vp8',codec_type:'video'},{index:1,codec_name:'opus',codec_type:'audio'}],format:{size:'100'}});
const packetLines='stream_index=0|pts_time=0.000|duration_time=0.033\nstream_index=1|pts_time=0.028|duration_time=0.060\n';

function loadHelper({directory=path.dirname(path.dirname(helperFile)),argv=[],chromium={},child={},fsModule=fs,clock=Date}={}){
  const module={exports:{}};
  const context=vm.createContext({module,exports:module.exports,__dirname:path.join(directory,'scripts'),__filename:helperFile,
    require:name=>name==='playwright'?{chromium}:name==='node:child_process'?child:name==='node:fs'?fsModule:require(name),
    process:{argv:['node',helperFile,...argv],env:{},execPath:process.execPath,version:process.version,exitCode:0,stderr:{write(){return true;}}},
    Buffer,setTimeout,clearTimeout,console:{log(){},error(){}},Date:clock,Promise});
  vm.runInContext(`${helperSource}\n;module.exports.runMainForTest=main;`,context,{filename:helperFile});
  module.exports.testProcess=context.process;
  return module.exports;
}
function probeFixture({metadataStderr='',packetStderr='',packetCode=0,metadataCode=0,metadataJson=streamJson}={}){
  return loadHelper({child:{
    execFileSync:()=>metadataJson,
    spawnSync:()=>({status:metadataCode,signal:null,stdout:metadataJson,stderr:metadataStderr}),
    spawn:()=>{const child=new EventEmitter();child.stdout=new EventEmitter();child.stderr=new EventEmitter();
      process.nextTick(()=>{child.stdout.emit('data',Buffer.from(packetLines));if(packetStderr)child.stderr.emit('data',Buffer.from(packetStderr));child.emit('close',packetCode,null);});return child;}
  }});
}

test('exit-zero premature EOF is retained and cannot verify a native recording',async()=>{
  const result=await probeFixture({packetStderr:prematureEof}).probeNativeAudioVideo('stand-in-only.webm');
  assert.equal(result.verifiedNativeStreams,false,'Readable VP8/Opus packets and exit 0 cannot override a premature EOF diagnostic.');
  assert.equal(result.expectedNativeStreamsPresent,true);
  assert.equal(result.probeComplete,false);
  assert.equal(result.probeDiagnostics.packets.exitCode,0);
  assert.equal(result.probeDiagnostics.packets.stderr,prematureEof);
});

test('metadata parser warnings are also retained and block verification',async()=>{
  const warning='[matroska,webm] truncated metadata\n';
  const result=await probeFixture({metadataStderr:warning}).probeNativeAudioVideo('stand-in-only.webm');
  assert.equal(result.verifiedNativeStreams,false);
  assert.equal(result.probeDiagnostics.metadata.stderr,warning);
});

test('clean parser completion still requires the expected native streams and packets',async()=>{
  const result=await probeFixture().probeNativeAudioVideo('stand-in-only.webm');
  assert.equal(result.verifiedNativeStreams,true);assert.equal(result.probeComplete,true);
  assert.equal(result.probeDiagnostics.packets.stderr,'');assert.equal(result.probeDiagnostics.metadata.stderr,'');
});

test('nonzero parser exits retain their diagnostics in an unverified result',async()=>{
  const result=await probeFixture({packetStderr:'corrupt packet\n',packetCode:1}).probeNativeAudioVideo('stand-in-only.webm');
  assert.equal(result.verifiedNativeStreams,false);assert.equal(result.probeDiagnostics.packets.exitCode,1);
  assert.equal(result.probeDiagnostics.packets.stderr,'corrupt packet\n');
});

test('oversized parser diagnostics are bounded and explicitly marked truncated',async()=>{
  const result=await probeFixture({packetStderr:'x'.repeat(100000)}).probeNativeAudioVideo('stand-in-only.webm');
  assert.equal(result.verifiedNativeStreams,false);
  const diagnostic=result.probeDiagnostics.packets;
  assert.equal(diagnostic.stderrBytes,100000);assert.equal(diagnostic.stderrTruncated,true);
  assert.ok(Buffer.byteLength(diagnostic.stderr)<=diagnostic.stderrByteLimit);
});

async function fatalFixture(t,{crashAfterScreenshot=false,cleanupFailure=false,crashDiagnostics=false,journalWriteFailure=false,successful=false,packetWarning='',lateCrash=false,partialSinkFailure=false,retainedReadFailure=false}={}){
  const directory=fs.mkdtempSync(path.join(os.tmpdir(),'maze-capture-evidence-'));t.after(()=>fs.rmSync(directory,{recursive:true,force:true}));
  const output=path.join(directory,'evidence');
  const files=['public/ai-maze-escape/adventure-app.js','public/ai-maze-escape/adventure-scene.js','public/ai-maze-escape/adventure-world.js',
    'public/ai-maze-escape/adventure-motion.mjs','public/ai-maze-escape/adventure-ballast.mjs','public/ai-maze-escape/adventure-rig.js','public/ai-maze-escape/adventure-pose.js',
    'public/ai-maze-escape/characters.js','public/ai-maze-escape/adventure.css','public/ai-maze-escape/adventure.html','public/ai-maze-escape/audio.js',
    'scripts/serve-maze-stream.cjs','scripts/maze-adventure-config.cjs','dist/games/ai-maze-escape/src/fixture.js',
    'scripts/maze-flagship-chapter.cjs','public/ai-maze-escape/map-view.mjs','public/ai-maze-escape/fonts/tideglass-sans.woff','public/ai-maze-escape/fonts/tideglass-serif.woff',
    'node_modules/three/build/three.module.js','node_modules/three/build/three.core.js','node_modules/three/package.json','dist/packages/shared/src/fixture.js'];
  for(const file of files){fs.mkdirSync(path.dirname(path.join(directory,file)),{recursive:true});fs.writeFileSync(path.join(directory,file),`stand-in ${file}`);}
  fs.writeFileSync(path.join(directory,'scripts/capture-maze-adventure.cjs'),helperSource);
  const bindings={},page=new EventEmitter(),frame={},browserCdp=new EventEmitter(),pageCdp=new EventEmitter();
  browserCdp.send=async method=>method==='Browser.getVersion'?{product:'stand-in Chromium'}:method==='Browser.getBrowserCommandLine'?{arguments:['stand-in-browser','--disable-dev-shm-usage']}:{};
  pageCdp.send=async()=>({});
  let observations=0,contextClosed=false,browserClosed=false,serverKilled=false,failureBeforeCleanup=null,fixtureTime=Date.now();
  class FixtureDate extends Date{static now(){return fixtureTime;}}
  page.mainFrame=()=>frame;page.goto=async()=>{};page.waitForFunction=async()=>{};page.locator=()=>({click:async()=>{}});
  page.screenshot=async({path:file})=>fs.writeFileSync(file,'stand-in screenshot bytes; not an actual image');
  page.video=()=>{if(lateCrash){page.emit('crash');pageCdp.emit('Inspector.targetCrashed');browserCdp.emit('Target.targetCrashed',{targetId:'late-fixture-target',status:'crashed',errorCode:9});}return {path:async()=>path.join(output,'stand-in-silent.webm')};};
  page.evaluate=async fn=>{
    const text=fn.toString();
    if(text.includes('document.fonts.ready'))return true;
    if(fn.name==='startNativeAudioVideoCapture')return {mimeType:'video/webm;codecs=vp8,opus'};
    if(text.includes('__MAZE_NATIVE_AV_CAPTURE__.finish()'))return {finalizationComplete:true,writtenChunks:1,writtenBytes:4,errors:[]};
    if(text.includes('sourceTick:window.__MAZE_SOURCE_TICK__')){
      if(observations++){
        if(crashDiagnostics){page.emit('crash');pageCdp.emit('Inspector.targetCrashed');setTimeout(()=>browserCdp.emit('Target.targetCrashed',{targetId:'fixture-target',status:'crashed',errorCode:9}),15);}
        throw new Error('fixture Target crashed');
      }
      if(!successful)page.emit('pageerror',new Error('fixture page error'));
      page.emit('console',{type:()=> 'warning',text:()=> 'fixture browser warning'});
      await bindings.__mazeAvWriteChunk({frame,page},{sequence:0,bytes:4,base64:Buffer.from([1,2,3,4]).toString('base64')});
      return {snapshot:{runToken:'real-boundary-fixture',tick:61,currentCell:7,adventure:{}},render:{renderedTick:60,frames:100},audio:{counts:{result:1}},nativeAv:{writtenBytes:4,pendingBlobs:3},heap:{used:12345}};
    }
    if(text.includes('renderedFrames:window.__MAZE_3D__?.frames')){
      if(crashAfterScreenshot)throw new Error('fixture post-screenshot Target crashed');
      if(successful)fixtureTime+=9000;
      return {tick:62,runToken:'real-boundary-fixture',renderedTick:61,renderedFrames:101};
    }
    throw new Error(`Unexpected stand-in evaluation: ${text.slice(0,100)}`);
  };
  const context={exposeBinding:async(name,fn)=>{bindings[name]=fn;},addInitScript:async()=>{},newPage:async()=>page,newCDPSession:async()=>pageCdp,
    close:async()=>{contextClosed=true;if(successful)fs.writeFileSync(path.join(output,'stand-in-silent.webm'),'stand-in silent video; not media');else failureBeforeCleanup=JSON.parse(fs.readFileSync(path.join(output,'capture-failure.json')));if(cleanupFailure)throw new Error('fixture context cleanup failure');}};
  const server=new EventEmitter();server.stdout=new EventEmitter();server.stderr=new EventEmitter();server.kill=()=>{serverKilled=true;};
  const fsModule=Object.create(fs);if(journalWriteFailure)fsModule.writeSync=(fd,buffer,...args)=>{if(buffer.toString().includes('"type":"observation"'))throw new Error('fixture evidence disk failure');return fs.writeSync(fd,buffer,...args);};
  if(partialSinkFailure)Object.defineProperty(fsModule,'promises',{value:{...fs.promises,open:async(...args)=>{
    const handle=await fs.promises.open(...args),write=handle.write.bind(handle);let calls=0;
    handle.write=async(buffer,offset,length,position)=>{if(calls++)throw new Error('fixture partial file failure');return write(buffer,offset,Math.min(2,length),position);};return handle;
  }}});
  if(retainedReadFailure)fsModule.readSync=()=>{throw new Error('fixture retained-file read failure');};
  const helper=loadHelper({directory,argv:[`--out=${output}`,'--audio','--seconds=8'],fsModule,clock:successful?FixtureDate:Date,
    chromium:{launch:async()=>({newContext:async()=>context,newBrowserCDPSession:async()=>browserCdp,close:async()=>{browserClosed=true;}})},
    child:{execFileSync:(_cmd,args)=>args[0]==='rev-parse'?'fixture-source-sha\n':'',spawnSync:()=>({status:0,stdout:streamJson,stderr:''}),
      spawn:command=>{if(command==='ffprobe'){const child=new EventEmitter();child.stdout=new EventEmitter();child.stderr=new EventEmitter();process.nextTick(()=>{child.stdout.emit('data',Buffer.from(packetLines));if(packetWarning)child.stderr.emit('data',Buffer.from(packetWarning));child.emit('close',0,null);});return child;}
        process.nextTick(()=>server.stdout.emit('data','ready'));return server;}}});
  if(successful)await helper.runMainForTest();else await assert.rejects(helper.runMainForTest(),partialSinkFailure?/fixture partial file failure/:journalWriteFailure?/fixture evidence disk failure/:/fixture .*Target crashed/);
  const report=JSON.parse(fs.readFileSync(path.join(output,successful?'manifest.json':'capture-failure.json')));
  return {output,failure:report,failureBeforeCleanup,contextClosed,browserClosed,serverKilled,exitCode:helper.testProcess.exitCode};
}

test('fatal capture reports retain observations, capture metadata, diagnostics and completed sink identity',async t=>{
  const {output,failure,failureBeforeCleanup,contextClosed,browserClosed,serverKilled}=await fatalFixture(t);
  assert.equal(failureBeforeCleanup.cleanupComplete,false);assert.equal(failureBeforeCleanup.records.length,1);
  assert.equal(failure.records?.length,1,'The last successful browser observation must survive a later target crash.');
  assert.equal(failure.records[0].snapshot.tick,61);assert.equal(failure.records[0].audio.counts.result,1);
  assert.equal(failure.captures.length,1);assert.equal(failure.captures[0].stateAfter.tick,62);
  assert.deepEqual(failure.errors,['fixture page error']);assert.deepEqual(failure.warnings,['fixture browser warning']);
  assert.equal(failure.sourceSha,'fixture-source-sha');assert.ok(failure.sourceSha256['public/ai-maze-escape/adventure-app.js']);
  assert.equal(failure.completedSink.bytes,4);assert.equal(failure.completedSink.sha256,createHash('sha256').update(Buffer.from([1,2,3,4])).digest('hex'));
  assert.equal(failure.finalizationComplete,false);assert.equal(failure.nativeAudioVideo.verified,false);
  assert.equal(failure.captureComplete,false);assert.equal(failureBeforeCleanup.retainedNativeFile.final,false);assert.equal(failureBeforeCleanup.retainedNativeFile.sha256,null);
  assert.ok(contextClosed&&browserClosed&&serverKilled);
  const events=fs.readFileSync(path.join(output,'capture-evidence.jsonl'),'utf8').trim().split('\n').map(line=>JSON.parse(line));
  assert.ok(events.some(event=>event.type==='observation'&&event.data.snapshot.tick===61));
  assert.ok(events.some(event=>event.type==='page-error'));
  assert.ok(events.some(event=>event.type==='fatal-error'));
  assert.equal(failure.failureBoundary.operation,'observation');
});

test('a saved screenshot remains auditable if the following state read crashes',async t=>{
  const {failure}=await fatalFixture(t,{crashAfterScreenshot:true});
  assert.equal(failure.captures?.length,1);
  assert.equal(failure.captures[0].status,'saved');assert.equal(failure.captures[0].stateAfter,null);
  assert.match(failure.captures[0].sha256,/^[a-f0-9]{64}$/);
  assert.equal(failure.failureBoundary.operation,'screenshot-state');
});

test('cleanup failure does not erase the initial crash boundary or prevent sink finalization',async t=>{
  const {failure,browserClosed,serverKilled}=await fatalFixture(t,{cleanupFailure:true});
  assert.match(failure.error,/Target crashed/);assert.equal(failure.records?.length,1);
  assert.ok(failure.cleanupErrors.some(error=>error.message.includes('context cleanup failure')));
  assert.equal(failure.completedSink.bytes,4);assert.ok(browserClosed&&serverKilled);
});

test('late browser crash status and error code survive the failure report and diagnostic grace',async t=>{
  const {failure,failureBeforeCleanup}=await fatalFixture(t,{crashDiagnostics:true});
  const target=failure.pageEvents.find(event=>event.type==='target-crashed');
  assert.equal(target.targetId,'fixture-target');assert.equal(target.status,'crashed');assert.equal(target.errorCode,9);
  assert.ok(failure.pageEvents.some(event=>event.type==='inspector-target-crashed'));
  assert.ok(failureBeforeCleanup.pageEvents.some(event=>event.type==='target-crashed'));
  assert.equal(failure.browserDiagnostics.version.product,'stand-in Chromium');
  assert.deepEqual(failure.browserDiagnostics.commandLine.arguments,['stand-in-browser','--disable-dev-shm-usage']);
});

test('an evidence-write failure remains explicit while memory observations and sink bytes are recovered',async t=>{
  const {failure}=await fatalFixture(t,{journalWriteFailure:true});
  assert.equal(failure.records.length,1);assert.equal(failure.completedSink.bytes,4);
  assert.ok(failure.evidenceJournal.errors.some(message=>message.includes('fixture evidence disk failure')));
  assert.equal(failure.nativeAudioVideo.verified,false);
});

test('journal lines are readable before close and a budget failure preserves the written prefix',t=>{
  const directory=fs.mkdtempSync(path.join(os.tmpdir(),'maze-journal-'));t.after(()=>fs.rmSync(directory,{recursive:true,force:true}));
  const {createCaptureEvidenceJournal}=loadHelper(),file=path.join(directory,'evidence.jsonl');
  const journal=createCaptureEvidenceJournal(file,{totalByteLimit:1000,entryByteLimit:500,entryLimit:2});t.after(()=>journal.close());
  assert.equal(journal.append('source-identity',{sha:'source'}),true);assert.equal(journal.append('observation',{tick:61}),true);
  const prefix=fs.readFileSync(file);assert.equal(prefix.toString().trim().split('\n').length,2);
  assert.equal(journal.append('observation',{tick:62}),false);assert.deepEqual(fs.readFileSync(file),prefix);
  const state=journal.close();assert.equal(state.lineCount,2);assert.ok(state.errors.length);assert.equal(state.sha256,createHash('sha256').update(prefix).digest('hex'));
});

test('bounded stderr capture preserves forwarding, callbacks and backpressure and restores the writer',t=>{
  const directory=fs.mkdtempSync(path.join(os.tmpdir(),'maze-stderr-'));t.after(()=>fs.rmSync(directory,{recursive:true,force:true}));
  const forwarded=[];let callbacks=0;
  const stream={write(chunk,encoding,callback){forwarded.push(String(chunk));(typeof encoding==='function'?encoding:callback)?.();return false;}},original=stream.write;
  const capture=loadHelper().captureProcessStderr(path.join(directory,'stderr.log'),{stream,byteLimit:8});t.after(()=>capture.close());
  assert.equal(stream.write('123456','utf8',()=>callbacks++),false);assert.equal(stream.write('7890',()=>callbacks++),false);
  const state=capture.close();assert.equal(callbacks,2);assert.deepEqual(forwarded,['123456','7890']);assert.equal(stream.write,original);
  assert.equal(fs.readFileSync(path.join(directory,'stderr.log'),'utf8'),'12345678');assert.equal(state.totalBytesSeen,10);assert.equal(state.truncated,true);
});

test('normal completion retains the closed evidence journal and its exact byte hash',async t=>{
  const {output,failure:report}=await fatalFixture(t,{successful:true});
  assert.equal(report.captureComplete,true);assert.equal(report.nativeAudioVideo.verified,true);
  assert.equal(report.evidenceJournal.closed,true);assert.equal(report.browserStderr.closed,true);
  assert.equal(report.evidenceJournal.sha256,createHash('sha256').update(fs.readFileSync(path.join(output,'capture-evidence.jsonl'))).digest('hex'));
});

test('the host verifier rejects a nominally finalized recording with exit-zero parser EOF',async t=>{
  const {failure:report}=await fatalFixture(t,{successful:true,packetWarning:prematureEof});
  assert.equal(report.nativeAudioVideo.finalizationComplete,true,'The stand-in recorder finalized; the separate parser check still fails.');
  assert.equal(report.nativeAudioVideo.verified,false);assert.equal(report.captureComplete,false);
  assert.equal(report.nativeAudioVideo.mediaProbe.probeDiagnostics.packets.stderr,prematureEof);
});

test('an event-only crash after native finalization fails the overall capture without erasing native byte evidence',async t=>{
  const {failure:report,exitCode}=await fatalFixture(t,{successful:true,lateCrash:true});
  assert.equal(report.nativeAudioVideo.verified,true,'The clean native file remains a distinct structural fact.');
  assert.equal(report.captureComplete,false);assert.notEqual(exitCode,0);
  assert.ok(report.captureErrors.some(error=>error.stage==='browser-crash'));
  assert.equal(report.pageEvents.find(event=>event.type==='target-crashed').errorCode,9);
});

test('failure source identity covers shared compiled runtime, host helper, map, fonts and served Three bytes',async t=>{
  const {failure:report}=await fatalFixture(t,{crashAfterScreenshot:true});
  for(const file of ['dist/packages/shared/src/fixture.js','scripts/maze-flagship-chapter.cjs','public/ai-maze-escape/map-view.mjs','public/ai-maze-escape/adventure-ballast.mjs',
    'public/ai-maze-escape/fonts/tideglass-sans.woff','public/ai-maze-escape/fonts/tideglass-serif.woff','node_modules/three/build/three.module.js','node_modules/three/build/three.core.js']){
    assert.match(report.sourceSha256[file]??'',/^[a-f0-9]{64}$/,file);
  }
  assert.equal(report.captureRuntime.nodeVersion,process.version);
  assert.equal(report.sourceInventory.completeDependencyGraph,false);
});

test('physical failed-file identity includes bytes from a partially written unacknowledged fragment',async t=>{
  const {failure:report}=await fatalFixture(t,{partialSinkFailure:true});
  assert.equal(report.completedSink.bytes,0);assert.equal(report.completedSink.sha256,createHash('sha256').digest('hex'));
  assert.equal(report.retainedNativeFile.bytes,2);assert.equal(report.retainedNativeFile.final,true);
  assert.equal(report.retainedNativeFile.sha256,createHash('sha256').update(Buffer.from([1,2])).digest('hex'));
  assert.equal(report.nativeAudioVideo.verified,false);assert.equal(report.captureComplete,false);
});

test('a physical-file read failure remains explicit instead of reporting a false empty-file identity',async t=>{
  const {failure:report}=await fatalFixture(t,{retainedReadFailure:true});
  assert.equal(report.completedSink.bytes,4);assert.equal(report.retainedNativeFile.bytes,4);
  assert.equal(report.retainedNativeFile.final,false);assert.equal(report.retainedNativeFile.sha256,null);
  assert.match(report.retainedNativeFile.error.message,/fixture retained-file read failure/);
});
