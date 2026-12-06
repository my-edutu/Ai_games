'use strict';
// Records the ordinary server and actual browser. No state fixtures, route
// interception, animation-clock overrides or gameplay commands are injected.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {spawn,spawnSync,execFileSync}=require('node:child_process');
const {createHash}=require('node:crypto');
if(require.main===module){process.env.DEBUG=[process.env.DEBUG,'pw:browser'].filter(Boolean).join(',');process.env.DEBUG_COLORS='0';}
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..');
const arg=(name,fallback)=>process.argv.find(v=>v.startsWith(`--${name}=`))?.slice(name.length+3)??fallback;
const seconds=Math.max(8,Math.min(1800,Number(arg('seconds','160'))));
const [width,height]=arg('viewport','1280x720').split('x').map(Number);
const chapter=arg('chapter','adventure'),seed=arg('seed','resonance-first-light');
const out=path.resolve(arg('out',path.join(root,'artifacts/maze-adventure/live')));
const port=Number(arg('port','4192'));
const screenshotInterval=Math.max(10,Number(arg('screenshot-interval','30')));
const captureAudio=process.argv.includes('--audio')||['1','true'].includes(arg('audio','0'));
const hash=file=>createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));

// This observer is installed before the game creates an AudioContext. It does
// not replace the mixer or its destination. The native speaker edge is created
// first, unchanged; only that exact final edge receives a parallel capture sink.
function installAudioCaptureTap(){
  if(!globalThis.AudioNode)throw new Error('Native Web Audio capture is unavailable');
  const prototype=globalThis.AudioNode.prototype,nativeConnect=prototype.connect,nativeDisconnect=prototype.disconnect;
  const contexts=[],errors=[];let selected=null,disposed=false,nextEdge=0;
  const note=message=>{if(errors.length<64)errors.push({message:String(message),performanceMs:performance.now()});};
  function entryFor(context){
    let entry=contexts.find(item=>item.context===context);if(entry)return entry;
    if(contexts.length>=4)throw new Error('Audio capture context bound exceeded');
    if(context.destination.channelCount>2)throw new Error('Multichannel output cannot be faithfully captured by this stereo path');
    const destination=context.createMediaStreamDestination();
    destination.channelCount=context.destination.channelCount;
    entry={context,destination,edges:[],createdAtPerformanceMs:performance.now(),index:contexts.length};contexts.push(entry);
    if(selected&&selected!==entry)note('Audio output changed to another context during capture');
    return entry;
  }
  function connect(...args){
    const result=nativeConnect.apply(this,args);
    if(disposed||args[0]!==this.context?.destination)return result;
    try{
      const entry=entryFor(this.context),output=args[1]??0,input=args[2]??0;
      if(entry.edges.some(edge=>edge.active&&edge.node===this&&edge.output===output&&edge.input===input))return result;
      if(entry.edges.length>=64)throw new Error('Audio capture final-output edge bound exceeded');
      nativeConnect.call(this,entry.destination,output,input);
      entry.edges.push({node:this,output,input,active:true,id:nextEdge++,nodeType:this.constructor?.name??'AudioNode'});
    }catch(error){note(error.message??error);}
    return result;
  }
  function disconnect(...args){
    const result=nativeDisconnect.apply(this,args);
    if(disposed)return result;
    for(const entry of contexts)for(const edge of entry.edges){
      if(!edge.active||edge.node!==this)continue;
      const all=args.length===0,byOutput=typeof args[0]==='number'&&args[0]===edge.output;
      const targeted=args[0]===entry.context.destination&&(args[1]===undefined||args[1]===edge.output)&&(args[2]===undefined||args[2]===edge.input);
      if(!all&&!byOutput&&!targeted)continue;
      if(targeted){try{nativeDisconnect.call(this,entry.destination,edge.output,edge.input);}catch(error){note(`Capture disconnect: ${error.message??error}`);}}
      edge.active=false;
    }
    return result;
  }
  prototype.connect=connect;prototype.disconnect=disconnect;
  function status(){
    return {errors:[...errors],disposed,selectedContext:selected?.index??null,
      contexts:contexts.map(entry=>({index:entry.index,state:entry.context.state,sampleRate:entry.context.sampleRate,
        currentTimeSeconds:entry.context.currentTime,createdAtPerformanceMs:entry.createdAtPerformanceMs,
        activeFinalOutputEdges:entry.edges.filter(edge=>edge.active).map(edge=>({id:edge.id,nodeType:edge.nodeType,output:edge.output,input:edge.input})),
        destinationChannels:entry.context.destination.channelCount,captureChannels:entry.destination.channelCount}))};
  }
  function selectStream(){
    if(errors.length)throw new Error(errors.map(error=>error.message).join('; '));
    const running=contexts.filter(entry=>entry.context.state==='running'&&entry.edges.some(edge=>edge.active));
    if(running.length!==1)throw new Error(`Expected exactly one actual running audio output, observed ${running.length}`);
    selected=running[0];return {stream:selected.destination.stream,context:selected.context,metadata:status()};
  }
  function dispose(){
    if(disposed)return;disposed=true;
    for(const entry of contexts){
      for(const edge of entry.edges)if(edge.active){try{nativeDisconnect.call(edge.node,entry.destination,edge.output,edge.input);}catch{}edge.active=false;}
      for(const track of entry.destination.stream.getAudioTracks())track.stop();
    }
    if(prototype.connect===connect)prototype.connect=nativeConnect;
    if(prototype.disconnect===disconnect)prototype.disconnect=nativeDisconnect;
  }
  globalThis.__MAZE_AUDIO_CAPTURE_TAP__={status,selectStream,dispose};
}

// Serialized directly into the real page. Both native tracks enter ONE recorder;
// no audio replacement, clock changes, resampling or later timestamp alignment.
async function startNativeAudioVideoCapture(){
  const tap=globalThis.__MAZE_AUDIO_CAPTURE_TAP__,canvas=document.getElementById('maze');
  const mimeType='video/webm;codecs=vp8,opus',chunkBytes=256*1024,pendingByteLimit=8*1024*1024,pendingBlobLimit=32,timesliceMs=2500;
  if(!tap||!canvas?.captureStream||!globalThis.MediaRecorder?.isTypeSupported(mimeType))throw new Error('Native canvas VP8+Opus recording is unavailable');
  const selected=tap.selectStream(),audioContext=selected.context,canvasStream=canvas.captureStream();
  const audioTracks=selected.stream.getAudioTracks(),videoTracks=canvasStream.getVideoTracks();
  if(audioTracks.length!==1||videoTracks.length!==1)throw new Error('Expected one actual audio track and one actual canvas track');
  const stream=new MediaStream([...videoTracks,...audioTracks]);
  let recorder;
  try{recorder=new MediaRecorder(stream,{mimeType,videoBitsPerSecond:2800000,audioBitsPerSecond:128000});}
  catch(error){for(const track of stream.getTracks())track.stop();tap.dispose();throw error;}
  const errors=[],blobs=[];let writeChain=Promise.resolve(),sequence=0,writtenChunks=0,writtenBytes=0,blobCount=0;
  let pendingBytes=0,pendingBlobs=0,peakPendingBytes=0,peakPendingBlobs=0,largestNativeBlobBytes=0,writeFailed=false;
  let stopRequested=null,startEvent=null,stopEvent=null,finishResult=null,firstTimecode=null,lastTimecode=null;
  const finalization={phase:'starting',phasePerformanceMs:performance.now(),dataEventCount:0,lastDataEvent:null,activeWrite:null,lastAcknowledgedChunk:null,diagnosticErrors:[]};
  const trackInfo=track=>({id:track.id,kind:track.kind,label:track.label,enabled:track.enabled,muted:track.muted,readyState:track.readyState,settings:track.getSettings()});
  function clock(){
    let outputTimestamp=null;try{outputTimestamp=audioContext.getOutputTimestamp?.()??null;}catch{}
    return {performanceMs:performance.now(),performanceTimeOriginMs:performance.timeOrigin,wallClockMs:Date.now(),
      audioContextTimeSeconds:audioContext.currentTime,audioContextState:audioContext.state,outputTimestamp,
      renderedFrame:globalThis.__MAZE_3D__?.frames??null,renderedTick:globalThis.__MAZE_3D__?.renderedTick??null,
      runToken:globalThis.__MAZE_PUBLIC_STATE__?.runToken??null,publicTick:globalThis.__MAZE_PUBLIC_STATE__?.tick??null,
      audioCounts:globalThis.__MAZE_AUDIO__?.counts??null};
  }
  const note=error=>{if(errors.length<64)errors.push({message:String(error?.message??error),...clock()});};
  function setPhase(phase){
    finalization.phase=phase;finalization.phasePerformanceMs=performance.now();
    // Diagnostic delivery is independent of the drain: waiting for a second
    // binding here would itself add a dependency to the path being observed.
    const diagnosticError=error=>{if(finalization.diagnosticErrors.length<8)finalization.diagnosticErrors.push(String(error?.message??error));};
    try{globalThis.__mazeAvReportProgress?.({phase,performanceMs:finalization.phasePerformanceMs,writtenChunks,writtenBytes,
      pendingBytes,pendingBlobs,dataEventCount:finalization.dataEventCount,lastDataEvent:finalization.lastDataEvent,
      activeWrite:finalization.activeWrite,stopRequested,stopEvent})?.catch(diagnosticError);}catch(error){diagnosticError(error);}
  }
  function failFinalization(error){
    note(error);setPhase('failed');
    for(const track of stream.getTracks()){try{track.stop();}catch(cleanupError){note(cleanupError);}}
    try{tap.dispose();}catch(cleanupError){note(cleanupError);}
    rejectFinish(error instanceof Error?error:new Error(String(error)));
  }
  function requestStop(reason){
    if(!stopRequested)stopRequested={reason,...clock()};
    if(recorder.state!=='inactive'){
      setPhase('requesting-native-stop');
      try{recorder.stop();if(!stopEvent)setPhase('awaiting-native-stop');}catch(error){failFinalization(error);}
    }
  }
  let resolveStart,rejectStart,resolveFinish,rejectFinish;
  const started=new Promise((resolve,reject)=>{resolveStart=resolve;rejectStart=reject;});
  const finished=new Promise((resolve,reject)=>{resolveFinish=resolve;rejectFinish=reject;});
  finished.catch(()=>{}); // A native failure can precede the host's finish call.
  const requestedAt=clock(),initialTracks=stream.getTracks().map(trackInfo);
  recorder.onstart=event=>{startEvent={eventTimeStampMs:event.timeStamp,...clock()};setPhase('recording');resolveStart(startEvent);};
  recorder.onerror=event=>{note(event.error??'Native MediaRecorder error');rejectStart(event.error??new Error('Native MediaRecorder error'));requestStop('native-recorder-error');};
  for(const track of stream.getTracks())track.addEventListener?.('ended',()=>{if(!stopEvent){note(`Actual ${track.kind} capture track ended early`);requestStop('source-track-ended');}},{once:true});
  recorder.ondataavailable=event=>{
    const blob=event.data,observed=clock(),timecode=event.timecode;
    finalization.dataEventCount++;finalization.lastDataEvent={bytes:blob?.size??0,timecode,eventTimeStampMs:event.timeStamp,performanceMs:observed.performanceMs,afterStopRequest:!!stopRequested};
    if(!blob?.size)return;
    const blobIndex=blobCount++;
    firstTimecode??=timecode;lastTimecode=timecode;largestNativeBlobBytes=Math.max(largestNativeBlobBytes,blob.size);
    if(blobs.length<2048)blobs.push({blobIndex,bytes:blob.size,timecode,eventTimeStampMs:event.timeStamp,observed});
    if(writeFailed)return;
    if(pendingBytes+blob.size>pendingByteLimit||pendingBlobs>=pendingBlobLimit){
      writeFailed=true;note('Native recording exceeded the bounded pending-blob budget; capture is incomplete');requestStop('capture-backpressure-limit');return;
    }
    pendingBytes+=blob.size;pendingBlobs++;peakPendingBytes=Math.max(peakPendingBytes,pendingBytes);peakPendingBlobs=Math.max(peakPendingBlobs,pendingBlobs);
    writeChain=writeChain.then(async()=>{
      if(writeFailed)return;
      for(let offset=0;offset<blob.size;offset+=chunkBytes){
        finalization.activeWrite={phase:'blob-read',sequence,blobIndex,blobOffset:offset,performanceMs:performance.now()};
        const bytes=new Uint8Array(await blob.slice(offset,offset+chunkBytes).arrayBuffer());let binary='';
        for(let index=0;index<bytes.length;index+=32768)binary+=String.fromCharCode(...bytes.subarray(index,index+32768));
        finalization.activeWrite={phase:'host-write',sequence,blobIndex,blobOffset:offset,bytes:bytes.length,performanceMs:performance.now()};
        await globalThis.__mazeAvWriteChunk({sequence:sequence++,bytes:bytes.length,base64:btoa(binary),blobIndex,blobOffset:offset,blobBytes:blob.size,timecode,observedPerformanceMs:observed.performanceMs});
        writtenChunks++;writtenBytes+=bytes.length;
        finalization.lastAcknowledgedChunk={sequence:sequence-1,bytes:bytes.length,performanceMs:performance.now()};finalization.activeWrite=null;
      }
    }).catch(error=>{writeFailed=true;note(error);requestStop('chunk-write-failure');})
      .finally(()=>{pendingBytes-=blob.size;pendingBlobs--;finalization.activeWrite=null;});
  };
  recorder.onstop=async event=>{
    try{
    stopEvent={eventTimeStampMs:event.timeStamp,...clock()};
    if(!stopRequested)note('Native recorder stopped before the host requested completion');
    setPhase('draining');
    await writeChain;
    setPhase('metadata');
    const tapFinal=tap.status();for(const error of tapFinal.errors)note(error.message);
    finishResult={method:'One native MediaRecorder of the real WebGL canvas track plus a parallel branch of the real post-master AudioContext output',
      canvasOnly:true,hudIncluded:false,mimeType:recorder.mimeType,requestedMimeType:mimeType,
      videoBitsPerSecond:recorder.videoBitsPerSecond,audioBitsPerSecond:recorder.audioBitsPerSecond,
      canvasPixels:{width:canvas.width,height:canvas.height},initialTracks,finalTracks:stream.getTracks().map(trackInfo),
      requestedAt,startEvent,stopRequested,stopEvent,finalizedAt:clock(),tapInitial:selected.metadata,tapFinal,
      nativeTimebase:'Unmodified MediaRecorder packet timestamps; browser observations use performance.timeOrigin + performance.now. No post-hoc alignment.',
      observedRecordingSeconds:startEvent&&stopEvent?(stopEvent.performanceMs-startEvent.performanceMs)/1000:null,
      blobCount,blobs,blobMetadataTruncated:blobCount>blobs.length,firstBlobTimecodeMs:firstTimecode,lastBlobTimecodeMs:lastTimecode,
      writtenChunks,writtenBytes,fragmentByteLimit:chunkBytes,pendingByteLimit,pendingBlobLimit,timesliceMs,peakPendingBytes,peakPendingBlobs,largestNativeBlobBytes,
      finalizationComplete:!writeFailed&&errors.length===0,errors};
    setPhase('cleanup');
    for(const track of stream.getTracks())track.stop();tap.dispose();setPhase('complete');
    finishResult.finalization={...finalization};resolveFinish(finishResult);
    }catch(error){failFinalization(error);}
  };
  globalThis.__MAZE_NATIVE_AV_CAPTURE__={
    finish:()=>{requestStop('host-duration-complete');return finished;},
    status:()=>({state:recorder.state,...clock(),writtenChunks,writtenBytes,blobCount,pendingBytes,pendingBlobs,firstBlobTimecodeMs:firstTimecode,lastBlobTimecodeMs:lastTimecode,
      finalization:{...finalization,stopRequested,stopEvent},errors:[...errors]})
  };
  try{recorder.start(timesliceMs);await started;return {requestedAt,startEvent,mimeType:recorder.mimeType,initialTracks};}
  catch(error){for(const track of stream.getTracks())track.stop();tap.dispose();throw error;}
}

async function createOrderedChunkSink(file){
  const handle=await fs.promises.open(file,'w'),digest=createHash('sha256'),errors=[],tailRecords=[];
  const chunkLimit=256*1024,byteLimit=1024*1024*1024;let nextSequence=0,receivedSequence=0,totalBytes=0,closed=false,closing=false,queued=0,tail=Promise.resolve(),final=null,finishPromise=null;
  function snapshot(){return {file:path.basename(file),chunkCount:nextSequence,bytes:totalBytes,fragmentByteLimit:chunkLimit,totalByteLimit:byteLimit,errors:[...errors],lastChunks:[...tailRecords]};}
  function write(payload){
    if(closed||closing||queued>=4){const error=new Error('Recording sink is closed or its queue exceeds its bound');if(errors.length<64)errors.push(error.message);return Promise.reject(error);}
    queued++;receivedSequence++;
    const operation=tail.then(async()=>{
      if(closed||errors.length)throw new Error('Recording sink is closed or already failed');
      if(!Number.isSafeInteger(payload?.sequence)||payload.sequence!==nextSequence)throw new Error(`Recording chunk sequence ${payload?.sequence}, expected ${nextSequence}`);
      if(!Number.isSafeInteger(payload.bytes)||payload.bytes<=0||payload.bytes>chunkLimit)throw new Error('Recording chunk size exceeds its bound');
      if(typeof payload.base64!=='string'||payload.base64.length>Math.ceil(chunkLimit/3)*4)throw new Error('Recording encoded chunk exceeds its bound');
      const bytes=Buffer.from(payload.base64,'base64');
      if(bytes.length!==payload.bytes||totalBytes+bytes.length>byteLimit)throw new Error('Recording chunk length or total-byte bound is invalid');
      let written=0;
      while(written<bytes.length){const result=await handle.write(bytes,written,bytes.length-written,totalBytes+written);if(!result.bytesWritten)throw new Error('Recording file write made no progress');written+=result.bytesWritten;}
      digest.update(bytes);totalBytes+=bytes.length;nextSequence++;
      tailRecords.push({sequence:payload.sequence,bytes:bytes.length,blobIndex:payload.blobIndex,blobOffset:payload.blobOffset,blobBytes:payload.blobBytes,timecode:payload.timecode,observedPerformanceMs:payload.observedPerformanceMs});
      if(tailRecords.length>64)tailRecords.shift();return {sequence:payload.sequence,bytes:bytes.length};
    });
    tail=operation.catch(error=>{if(errors.length<64)errors.push(error.message??String(error));}).finally(()=>{queued--;});
    return operation;
  }
  async function finish(){
    if(finishPromise)return finishPromise;closing=true;
    finishPromise=(async()=>{await tail;
      try{await handle.sync();}catch(error){errors.push(error.message??String(error));}
      try{await handle.close();}catch(error){errors.push(error.message??String(error));}closed=true;
      final={...snapshot(),receivedChunks:receivedSequence,sha256:digest.digest('hex')};return final;
    })();return finishPromise;
  }
  return {write,finish,status:snapshot};
}

// Every completed line is written immediately; checkpoints fsync the descriptor.
// A hard process exit can leave a final partial line, so lineCount describes only
// complete entries. Exhaustion or I/O failure is explicit and cannot verify a run.
function createCaptureEvidenceJournal(file,{totalByteLimit=256*1024*1024,entryByteLimit=1024*1024,entryLimit=20000}={}){
  const fd=fs.openSync(file,'wx'),digest=createHash('sha256'),errors=[];
  let bytes=0,lineCount=0,closed=false;
  const note=error=>{if(errors.length<16)errors.push(String(error?.message??error));};
  function status(){return {file:path.basename(file),bytes,lineCount,totalByteLimit,entryByteLimit,entryLimit,closed,errors:[...errors],sha256:digest.copy().digest('hex')};}
  function append(type,data){
    if(closed||errors.length){if(closed)note('Evidence journal is closed');return false;}
    try{
      const entry=Buffer.from(JSON.stringify({sequence:lineCount,hostWallClockMs:Date.now(),type,data})+'\n');
      if(entry.length>entryByteLimit||bytes+entry.length>totalByteLimit||lineCount>=entryLimit)throw new Error('Capture evidence journal exceeded its bounded entry/total budget');
      let offset=0;while(offset<entry.length){const written=fs.writeSync(fd,entry,offset,entry.length-offset,null);if(!written)throw new Error('Evidence journal write made no progress');digest.update(entry.subarray(offset,offset+written));bytes+=written;offset+=written;}
      lineCount++;return true;
    }catch(error){note(error);return false;}
  }
  function checkpoint(){if(!closed){try{fs.fsyncSync(fd);}catch(error){note(error);}}return errors.length===0;}
  function close(){if(!closed){checkpoint();try{fs.closeSync(fd);}catch(error){note(error);}closed=true;}return status();}
  return {append,checkpoint,close,status};
}

function writeCaptureJson(file,value){
  const temporary=`${file}.tmp`,fd=fs.openSync(temporary,'w');
  try{fs.writeFileSync(fd,JSON.stringify(value,null,2)+'\n');fs.fsyncSync(fd);}finally{fs.closeSync(fd);}
  fs.renameSync(temporary,file);
}

function captureProcessStderr(file,{stream=process.stderr,byteLimit=4*1024*1024}={}){
  const fd=fs.openSync(file,'wx'),original=stream.write,errors=[];let bytes=0,totalBytesSeen=0,closed=false;
  function write(chunk,encoding,callback){
    const buffer=Buffer.isBuffer(chunk)?chunk:Buffer.from(String(chunk),typeof encoding==='string'?encoding:'utf8');totalBytesSeen+=buffer.length;
    try{let offset=0;const length=Math.min(buffer.length,Math.max(0,byteLimit-bytes));while(offset<length){const written=fs.writeSync(fd,buffer,offset,length-offset,null);if(!written)throw new Error('Browser stderr write made no progress');offset+=written;bytes+=written;}}
    catch(error){if(errors.length<16)errors.push(error.message??String(error));}
    return original.call(this,chunk,encoding,callback);
  }
  stream.write=write;
  function status(){return {file:path.basename(file),source:'Process stderr, including Playwright browser debug and Chromium stderr',bytes,totalBytesSeen,byteLimit,truncated:totalBytesSeen>bytes,closed,errors:[...errors]};}
  function close(){if(!closed){if(stream.write===write)stream.write=original;try{fs.fsyncSync(fd);}catch(error){errors.push(error.message??String(error));}try{fs.closeSync(fd);}catch(error){errors.push(error.message??String(error));}closed=true;}return status();}
  return {status,close};
}

function inspectRetainedNativeFile(file,finalizeIdentity=false){
  const result={file:path.basename(file),observedHostMs:Date.now(),identityScope:'Physical retained file, separate from fully acknowledged fragment counters',bytes:null,sha256:null,final:false,error:null};
  let fd;
  try{
    if(!finalizeIdentity){result.bytes=fs.statSync(file).size;result.note='Concurrent size observation only; the sink has not completed, so no final hash was attempted.';return result;}
    fd=fs.openSync(file,'r');const before=fs.fstatSync(fd);result.bytes=before.size;
    const byteLimit=1024*1024*1024,buffer=Buffer.alloc(256*1024),digest=createHash('sha256');let readBytes=0;
    if(before.size>byteLimit)throw new Error('Retained native file exceeds its hashing bound');
    for(;;){const read=fs.readSync(fd,buffer,0,buffer.length,null);if(!read)break;readBytes+=read;if(readBytes>byteLimit)throw new Error('Retained native file grew beyond its hashing bound');digest.update(buffer.subarray(0,read));}
    const after=fs.fstatSync(fd);
    if(readBytes!==before.size||after.size!==before.size||after.mtimeMs!==before.mtimeMs)throw new Error('Retained native file changed while its identity was read');
    result.sha256=digest.digest('hex');result.final=true;
  }catch(error){result.error={message:error.message??String(error),code:error.code??null};}
  finally{if(fd!==undefined){try{fs.closeSync(fd);}catch(error){result.error={message:error.message??String(error),code:error.code??null};result.final=false;}}}
  return result;
}

async function probeNativeAudioVideo(file){
  const stderrByteLimit=16*1024;
  function diagnostic(args){return {command:['ffprobe',...args],exitCode:null,signal:null,stderr:'',stderrBytes:0,stderrByteLimit,stderrTruncated:false,error:null};}
  function retainStderr(target,chunk){
    const bytes=Buffer.isBuffer(chunk)?chunk:Buffer.from(String(chunk??''));
    const room=Math.max(0,stderrByteLimit-Buffer.byteLength(target.stderr));
    target.stderr+=bytes.subarray(0,room).toString('utf8');target.stderrBytes+=bytes.length;
    // A split UTF-8 character may expand when decoded; keep the byte bound exact.
    while(Buffer.byteLength(target.stderr)>stderrByteLimit)target.stderr=target.stderr.slice(0,-1);
    target.stderrTruncated=target.stderrBytes>Buffer.byteLength(target.stderr);
  }
  const metadataArgs=['-v','warning','-show_entries','format=duration,start_time,size:stream=index,codec_name,codec_type,width,height,sample_rate,channels,start_time,duration,avg_frame_rate','-of','json',file];
  const packetArgs=['-v','warning','-show_packets','-show_entries','packet=stream_index,pts_time,duration_time','-of','compact=p=0:nk=0',file];
  const probeDiagnostics={metadata:diagnostic(metadataArgs),packets:diagnostic(packetArgs)};
  let streams={streams:[]};
  try{
    const result=spawnSync('ffprobe',metadataArgs,{encoding:'utf8',maxBuffer:1024*1024});
    Object.assign(probeDiagnostics.metadata,{exitCode:result.status??null,signal:result.signal??null,error:result.error?.message??null});
    retainStderr(probeDiagnostics.metadata,result.stderr);
    try{streams=JSON.parse(result.stdout);if(!Array.isArray(streams.streams))throw new Error('Missing stream metadata');}
    catch(error){probeDiagnostics.metadata.error=`Invalid ffprobe metadata: ${error.message}`;streams={streams:[]};}
  }catch(error){probeDiagnostics.metadata.error=error.message??String(error);}
  const packets={};let pending='';
  await new Promise(resolve=>{
    let probe;try{probe=spawn('ffprobe',packetArgs,{stdio:['ignore','pipe','pipe']});}
    catch(error){probeDiagnostics.packets.error=error.message??String(error);resolve();return;}
    function parse(line){
      const fields=Object.fromEntries(line.split('|').map(part=>part.split('='))),index=Number(fields.stream_index),pts=Number(fields.pts_time),duration=Number(fields.duration_time);
      if(!Number.isInteger(index)||!Number.isFinite(pts))return;
      const record=packets[index]??={packetCount:0,firstPtsSeconds:pts,lastPtsSeconds:pts,lastEndSeconds:pts,maxInterPacketGapSeconds:0,nonMonotonicPackets:0};
      if(record.packetCount&&pts<record.lastPtsSeconds)record.nonMonotonicPackets++;
      if(record.packetCount)record.maxInterPacketGapSeconds=Math.max(record.maxInterPacketGapSeconds,pts-record.lastPtsSeconds);
      record.packetCount++;record.lastPtsSeconds=pts;record.lastEndSeconds=Math.max(record.lastEndSeconds,pts+(Number.isFinite(duration)?duration:0));
    }
    probe.stdout.on('data',chunk=>{pending+=chunk.toString();let end;while((end=pending.indexOf('\n'))>=0){parse(pending.slice(0,end));pending=pending.slice(end+1);}if(pending.length>65536){pending='';probeDiagnostics.packets.error='ffprobe packet line exceeded its bound';}});
    probe.stderr.on('data',chunk=>retainStderr(probeDiagnostics.packets,chunk));
    probe.once('error',error=>{probeDiagnostics.packets.error=error.message??String(error);resolve();});
    probe.once('close',(code,signal)=>{if(pending)parse(pending);Object.assign(probeDiagnostics.packets,{exitCode:code,signal:signal??null});resolve();});
  });
  const audio=streams.streams.find(stream=>stream.codec_type==='audio'),video=streams.streams.find(stream=>stream.codec_type==='video');
  const audioPackets=packets[audio?.index],videoPackets=packets[video?.index];
  const packetRecords=Object.values(packets),first=Math.min(...packetRecords.map(record=>record.firstPtsSeconds)),last=Math.max(...packetRecords.map(record=>record.lastEndSeconds));
  const expectedNativeStreamsPresent=!!(audio?.codec_name==='opus'&&video?.codec_name==='vp8'&&audioPackets?.packetCount>0&&videoPackets?.packetCount>0);
  const probeComplete=Object.values(probeDiagnostics).every(result=>result.exitCode===0&&!result.signal&&!result.error&&result.stderrBytes===0);
  return {...streams,packets,durationFromPacketsSeconds:packetRecords.length?last-first:null,probeDiagnostics,probeComplete,expectedNativeStreamsPresent,
    videoMinusAudioFirstPtsSeconds:audioPackets&&videoPackets?videoPackets.firstPtsSeconds-audioPackets.firstPtsSeconds:null,
    verificationScope:'Expected codec/packet presence and warning-free parser completion only; not a full decode or proof of recorder finalization.',
    verifiedNativeStreams:expectedNativeStreamsPresent&&probeComplete};
}

async function deadline(promise,milliseconds,label){
  let timer;try{return await Promise.race([promise,new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error(`${label} timed out`)),milliseconds);})]);}
  finally{clearTimeout(timer);}
}
async function main(){
  fs.mkdirSync(out,{recursive:true});
  fs.copyFileSync(__filename,path.join(out,'capture-source.cjs'),fs.constants.COPYFILE_EXCL);
  const files=['public/ai-maze-escape/adventure-app.js','public/ai-maze-escape/adventure-scene.js',
    'public/ai-maze-escape/adventure-world.js','public/ai-maze-escape/adventure-motion.mjs','public/ai-maze-escape/adventure-ballast.mjs',
    'public/ai-maze-escape/adventure-rig.js','public/ai-maze-escape/adventure-pose.js','public/ai-maze-escape/characters.js',
    'public/ai-maze-escape/adventure.css','public/ai-maze-escape/adventure.html','scripts/serve-maze-stream.cjs',
    'scripts/maze-adventure-config.cjs','scripts/maze-flagship-chapter.cjs','public/ai-maze-escape/audio.js','scripts/capture-maze-adventure.cjs',
    'public/ai-maze-escape/map-view.mjs','public/ai-maze-escape/fonts/tideglass-sans.woff','public/ai-maze-escape/fonts/tideglass-serif.woff',
    'public/ai-maze-escape/textures/tideglass-plaster-v1.webp','public/ai-maze-escape/textures/tideglass-limestone-v1.webp',
    'public/ai-maze-escape/textures/tideglass-timber-v1.webp','public/ai-maze-escape/textures/tideglass-enamel-v1.webp',
    'node_modules/three/build/three.module.js','node_modules/three/build/three.core.js','node_modules/three/package.json'];
  if(fs.existsSync(path.join(root,'public/ai-maze-escape/adventure-audio.js')))files.push('public/ai-maze-escape/adventure-audio.js');
  const compiledRoot=path.join(root,'dist/games/ai-maze-escape/src');
  function collect(dir){for(const name of fs.readdirSync(dir).sort()){const p=path.join(dir,name);if(fs.statSync(p).isDirectory())collect(p);else if(p.endsWith('.js')){files.push(path.relative(root,p));if(files.length>4096)throw new Error('Capture source inventory exceeded its file bound');}}}
  collect(compiledRoot);collect(path.join(root,'dist/packages'));
  const identity={sourceSha:execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim(),
    workingTreeClean:!execFileSync('git',['status','--porcelain'],{cwd:root,encoding:'utf8'}).trim(),
    captureRuntime:{nodeVersion:process.version},
    sourceInventory:{scope:'Listed adventure presentation and host modules, all compiled Maze and shared-package JavaScript, map view, all four served material texture files, both served fonts, both served Three build files and Three package metadata. Browser executable/system libraries and other dependency bytes are not hashed.',fileCount:files.length,maximumFiles:4096,completeDependencyGraph:false},
    sourceSha256:Object.fromEntries(files.map(f=>[f,hash(path.join(root,f))]))};
  const journal=createCaptureEvidenceJournal(path.join(out,'capture-evidence.jsonl'));
  const records=[],captures=[],errors=[],warnings=[],serverErrors=[],pageEvents=[],nativeAvProgress=[],cleanupErrors=[],failurePersistenceErrors=[];
  const diagnosticCounts={pageErrors:0,warnings:0,serverErrors:0,pageEvents:0};
  const retainedRecordLimit=256;let recordCount=0,start=null,currentOperation=null,failureBoundary=null,fatalError=null,completedReport=null,completedSink=null;
  let browser,context,audioSink=null,nativeAudioVideo=null,stderrCapture=null,crashObserved=false,retainedNativeFile=null;
  const browserDiagnostics={version:null,commandLine:null,hookErrors:[]};
  function evidence(type,data){return journal.append(type,data);}
  function assertEvidence(){const state=journal.status();if(state.errors.length)throw new Error(`Capture evidence persistence failed: ${state.errors.join('; ')}`);}
  function operation(name,detail={}){assertEvidence();currentOperation={operation:name,startedHostMs:Date.now(),...detail};evidence('operation',currentOperation);assertEvidence();}
  function diagnostic(type,array,key,message,limit){
    diagnosticCounts[key]++;const text=String(message).slice(0,16384);array.push(text);if(array.length>limit)array.shift();
    evidence(type,{message:text,truncated:String(message).length>text.length});
  }
  function pageEvent(type,data={}){
    const event={type,hostWallClockMs:Date.now(),...data};diagnosticCounts.pageEvents++;pageEvents.push(event);if(pageEvents.length>128)pageEvents.shift();evidence('browser-event',event);
    if(type==='page-crashed'||type==='target-crashed'||type==='inspector-target-crashed')crashObserved=true;
  }
  function sourceCheck(){
    const changedSourceFiles=[],sourceVerificationErrors=[];
    for(const file of files){try{if(hash(path.join(root,file))!==identity.sourceSha256[file])changedSourceFiles.push(file);}catch(error){changedSourceFiles.push(file);sourceVerificationErrors.push({file,message:error.message??String(error)});}}
    return {changedSourceFiles,sourceVerificationErrors};
  }
  function persistFailure(cleanupComplete){
    journal.checkpoint();
    const report={recordedAt:new Date().toISOString(),...identity,chapter,seed,viewport:{width,height},requestedSeconds:seconds,
      elapsedSeconds:start===null?null:(Date.now()-start)/1000,error:fatalError.message??String(fatalError),failureBoundary,
      captureSource:{file:'capture-source.cjs',sha256:identity.sourceSha256['scripts/capture-maze-adventure.cjs']},
      errors,warnings,serverErrors,diagnosticCounts,pageEvents,browserDiagnostics,browserStderr:stderrCapture?.status()??null,
      records,recordCount,retainedRecordLimit,recordsTruncated:recordCount>records.length,captures,finalizationTrace:nativeAvProgress,
      nativeAudioVideo:nativeAudioVideo?{...nativeAudioVideo,verified:false}:null,partialSink:audioSink?.status()??null,completedSink,
      completedSinkScope:'Bytes and digest of fully acknowledged fragments; a failed partial fragment may exist physically outside these counters.',
      retainedNativeFile:retainedNativeFile??(audioSink?inspectRetainedNativeFile(path.join(out,'gameplay-canvas-av.webm')):null),captureComplete:false,crashObserved,
      cleanupComplete,cleanupErrors,failurePersistenceErrors,evidenceJournal:journal.status(),...sourceCheck(),finalizationComplete:false,
      note:'Aborted capture. Native AV remains unverified. The JSONL journal contains source identities and observations written before failure; records is the bounded recent window. Original full-page footage remains under its existing or browser-generated filename.'};
    try{writeCaptureJson(path.join(out,'capture-failure.json'),report);}catch(error){failurePersistenceErrors.push(error.message??String(error));console.error(`Could not persist capture failure report: ${error.message??error}`);}
  }
  evidence('source-identity',{...identity,chapter,seed,viewport:{width,height},requestedSeconds:seconds,retainedRecordLimit});journal.checkpoint();
  const server=spawn(process.execPath,['scripts/serve-maze-stream.cjs',`--port=${port}`,`--chapter=${chapter}`],
    {cwd:root,env:{...process.env,MAZE_SEED:seed},stdio:['ignore','pipe','pipe']});
  const serverErrorListener=b=>diagnostic('server-error',serverErrors,'serverErrors',b.toString(),64);server.stderr.on('data',serverErrorListener);
  try{
    operation('server-start');
    await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(new Error('Server startup timeout')),20000);
      server.stdout.once('data',()=>{clearTimeout(timer);resolve();});server.once('error',reject);server.once('exit',code=>reject(new Error(`Server exited ${code}`)));});
    operation('browser-start');stderrCapture=captureProcessStderr(path.join(out,'browser-process-stderr.log'));
    browser=await chromium.launch({headless:true,args:['--no-sandbox','--enable-unsafe-swiftshader','--enable-logging=stderr'],ignoreDefaultArgs:captureAudio?['--mute-audio']:[]});
    try{
      const cdp=await browser.newBrowserCDPSession();
      cdp.on('Target.targetCrashed',event=>pageEvent('target-crashed',event));
      await cdp.send('Target.setDiscoverTargets',{discover:true});
      const metadata=await Promise.allSettled([cdp.send('Browser.getVersion'),cdp.send('Browser.getBrowserCommandLine')]);
      for(const [index,key] of ['version','commandLine'].entries()){if(metadata[index].status==='fulfilled')browserDiagnostics[key]=metadata[index].value;else browserDiagnostics.hookErrors.push(String(metadata[index].reason?.message??metadata[index].reason));}
    }catch(error){browserDiagnostics.hookErrors.push(error.message??String(error));}
    evidence('browser-identity',browserDiagnostics);
    context=await browser.newContext({viewport:{width,height},recordVideo:{dir:out,size:{width,height}}});
    if(captureAudio){
      audioSink=await createOrderedChunkSink(path.join(out,'gameplay-canvas-av.webm'));
      await context.exposeBinding('__mazeAvWriteChunk',async(source,chunk)=>{
        if(source.frame!==source.page.mainFrame())throw new Error('Recording chunks must originate from the game top frame');
        return audioSink.write(chunk);
      });
      await context.exposeBinding('__mazeAvReportProgress',(source,entry)=>{
        if(source.frame!==source.page.mainFrame())throw new Error('Recording progress must originate from the game top frame');
        const disk=audioSink.status(),progress={hostWallClockMs:Date.now(),...entry,disk:{chunkCount:disk.chunkCount,bytes:disk.bytes,errors:disk.errors}};
        if(nativeAvProgress.length<32)nativeAvProgress.push(progress);
        evidence('native-av-phase',progress);
        console.log(JSON.stringify({nativeAvPhase:entry.phase,writtenChunks:entry.writtenChunks,writtenBytes:entry.writtenBytes,pendingBlobs:entry.pendingBlobs,diskChunks:disk.chunkCount}));
      });
      await context.addInitScript(installAudioCaptureTap);
    }
    const page=await context.newPage();
    page.on('pageerror',e=>diagnostic('page-error',errors,'pageErrors',e.message,256));
    page.on('console',m=>{if(['error','warning'].includes(m.type()))diagnostic('console-warning',warnings,'warnings',m.text(),80);});
    page.on('crash',()=>pageEvent('page-crashed'));page.on('close',()=>pageEvent('page-closed'));
    try{const cdp=await context.newCDPSession(page);cdp.on('Inspector.targetCrashed',()=>pageEvent('inspector-target-crashed'));await cdp.send('Inspector.enable');}
    catch(error){browserDiagnostics.hookErrors.push(error.message??String(error));evidence('browser-diagnostic-error',{message:error.message??String(error)});}
    start=Date.now();operation('navigation');
    await page.goto(`http://127.0.0.1:${port}/maze?camera=follow`,{waitUntil:'networkidle'});
    await page.evaluate(()=>document.fonts.ready);
    await page.waitForFunction(()=>window.__MAZE_3D__?.frames>3,null,{timeout:30000});
    let audioStarted=false,observationStart=start;
    if(captureAudio){
      nativeAudioVideo={requested:true,file:'gameplay-canvas-av.webm',canvasOnly:true,hudIncluded:false,errors:[],finalizationTrace:nativeAvProgress};
      try{
        operation('sound-activation');
        const gestureRequestedHostMs=Date.now();
        await page.locator('#sound-toggle').click({timeout:30000});
        await page.waitForFunction(()=>document.getElementById('sound-toggle')?.getAttribute('aria-pressed')==='true'
          &&window.__MAZE_AUDIO_CAPTURE_TAP__?.status().contexts.some(item=>item.state==='running'&&item.activeFinalOutputEdges.length),null,{timeout:20000});
        operation('native-av-start');const started=await deadline(page.evaluate(startNativeAudioVideoCapture),30000,'Native AV start');
        nativeAudioVideo={...nativeAudioVideo,soundActivation:{method:'Playwright native click on the actual sound-toggle button',gestureRequestedHostMs,completedHostMs:Date.now()},...started};
        audioStarted=true;observationStart=Date.now();
      }catch(error){
        nativeAudioVideo.errors.push({message:error.message??String(error),stage:'capture-start'});
        await page.evaluate(()=>window.__MAZE_AUDIO_CAPTURE_TAP__?.dispose()).catch(()=>{});
      }
    }
    const seen=new Set();let nextCapture=0,lastLog=-1;
    while(Date.now()-observationStart<seconds*1000){
      operation('observation',{observationIndex:recordCount});
      const data=await page.evaluate(()=>({snapshot:window.__MAZE_PUBLIC_STATE__,render:window.__MAZE_3D__,
        sourceTick:window.__MAZE_SOURCE_TICK__,caption:document.getElementById('caption')?.textContent,objective:document.getElementById('goal-title')?.textContent,
        audio:window.__MAZE_AUDIO__??null,captureClock:{performanceMs:performance.now(),performanceTimeOriginMs:performance.timeOrigin,wallClockMs:Date.now()},
        nativeAv:window.__MAZE_NATIVE_AV_CAPTURE__?.status()??null,
        heap:performance.memory?{used:performance.memory.usedJSHeapSize,total:performance.memory.totalJSHeapSize}:null,
        scroll:{width:document.documentElement.scrollWidth,height:document.documentElement.scrollHeight},
        fonts:document.fonts.check('12px "Tideglass Sans"')}));
      const elapsed=(Date.now()-start)/1000,record={observationIndex:recordCount++,elapsed,...data};records.push(record);if(records.length>retainedRecordLimit)records.shift();
      evidence('observation',record);assertEvidence();
      const a=data.snapshot?.adventure,threat=data.snapshot?.threats?.find(t=>t.mode==='pursue'||t.mode==='search');
      const beat=data.snapshot?.result?'escape':a?.activity?.tick===data.snapshot?.tick&&a.activity.kind!=='travel'?a.activity.kind:threat?.mode;
      if(elapsed>=nextCapture||(beat&&!seen.has(beat))){
        const name=`frame-${String(captures.length).padStart(3,'0')}-${beat??'explore'}.png`,file=path.join(out,name);
        const capture={file:name,elapsed,tickBefore:data.snapshot?.tick,renderedTickBefore:data.render?.renderedTick,stateAfter:null,beat:beat??'exploration',status:'requested'};
        captures.push(capture);operation('screenshot',{file:name});evidence('screenshot-requested',capture);
        await page.screenshot({path:file});
        Object.assign(capture,{status:'saved',sha256:hash(file),savedHostMs:Date.now()});evidence('screenshot-saved',capture);
        operation('screenshot-state',{file:name});
        const after=await page.evaluate(()=>({tick:window.__MAZE_PUBLIC_STATE__?.tick,runToken:window.__MAZE_PUBLIC_STATE__?.runToken,renderedTick:window.__MAZE_3D__?.renderedTick,renderedFrames:window.__MAZE_3D__?.frames}));
        Object.assign(capture,{stateAfter:after,status:'complete'});evidence('screenshot-complete',capture);assertEvidence();
        if(beat)seen.add(beat);nextCapture=elapsed+screenshotInterval;
      }
      const log=Math.floor(elapsed/15);if(log!==lastLog){lastLog=log;console.log(JSON.stringify({elapsed:Math.round(elapsed),tick:data.snapshot?.tick,
        cell:data.snapshot?.currentCell,activity:a?.activity?.kind,clues:a?.inscriptions?.filter(i=>i.read).length,
        recoveries:a?.recoveries,bridge:a?.bridge?.open,renderer:data.render?.edition,drawCalls:data.render?.drawCalls,frameMs:data.render?.frameMs}));}
      await wait(350);
    }
    if(captureAudio){
      if(audioStarted){
        operation('native-av-finalization');
        try{nativeAudioVideo={...nativeAudioVideo,...await deadline(page.evaluate(()=>window.__MAZE_NATIVE_AV_CAPTURE__.finish()),30000,'Native AV finalization')};}
        catch(error){
          nativeAudioVideo.errors.push({message:error.message??String(error),stage:'capture-finalization'});nativeAudioVideo.finalizationComplete=false;
          try{nativeAudioVideo.finalizationDiagnostic=await deadline(page.evaluate(()=>window.__MAZE_NATIVE_AV_CAPTURE__?.status()??null),5000,'Native AV diagnostic');}
          catch(diagnosticError){nativeAudioVideo.finalizationDiagnostic={error:diagnosticError.message??String(diagnosticError)};}
        }
      }
      operation('native-av-sink-finalization');nativeAudioVideo.disk=await audioSink.finish();
      if(nativeAudioVideo.disk.errors.length)nativeAudioVideo.errors.push(...nativeAudioVideo.disk.errors.map(message=>({message,stage:'disk-write'})));
      nativeAudioVideo.browserTotalsAvailable=Number.isSafeInteger(nativeAudioVideo.writtenBytes)&&Number.isSafeInteger(nativeAudioVideo.writtenChunks);
      if(!nativeAudioVideo.browserTotalsAvailable){
        nativeAudioVideo.errors.push({message:'Browser final totals are unavailable; disk-byte equality could not be verified',stage:'byte-verification'});nativeAudioVideo.finalizationComplete=false;
      }else if(nativeAudioVideo.writtenBytes!==nativeAudioVideo.disk.bytes||nativeAudioVideo.writtenChunks!==nativeAudioVideo.disk.chunkCount){
        nativeAudioVideo.errors.push({message:'Browser and disk chunk totals do not match',stage:'byte-verification'});nativeAudioVideo.finalizationComplete=false;
      }
    }
    operation('full-page-video-finalization');const video=page.video();await context.close();context=null;const original=await video.path();
    const recording=path.join(out,'gameplay.webm');if(original!==recording)fs.renameSync(original,recording);
    if(captureAudio){
      operation('native-av-media-probe');
      try{nativeAudioVideo.mediaProbe=await probeNativeAudioVideo(path.join(out,'gameplay-canvas-av.webm'));
        if(!nativeAudioVideo.mediaProbe.probeComplete)nativeAudioVideo.errors.push({message:'Native AV parser did not complete without warnings/errors; inspect mediaProbe.probeDiagnostics',stage:'media-probe'});}
      catch(error){nativeAudioVideo.errors.push({message:error.message??String(error),stage:'media-probe'});}
      nativeAudioVideo.sha256=nativeAudioVideo.disk.sha256;
      nativeAudioVideo.verified=!!nativeAudioVideo.finalizationComplete&&nativeAudioVideo.errors.length===0&&nativeAudioVideo.mediaProbe?.verifiedNativeStreams===true;
    }
    operation('source-verification');const {changedSourceFiles,sourceVerificationErrors}=sourceCheck();
    const report={recordedAt:new Date().toISOString(),...identity,chapter,seed,viewport:{width,height},
      requestedSeconds:seconds,elapsedSeconds:(Date.now()-start)/1000,
      captureMethod:captureAudio?'Ordinary live server with a native sound-button click and read-only post-master output fan-out. Full-page Playwright video remains silent; separate canvas-only MediaRecorder video has actual native Opus audio. No action, simulation-clock, animation-clock or output-timestamp changes.':'Uninterrupted unmodified live server and headless Chromium screen recording. Video has no audio track.',
      requestedDurationOrigin:captureAudio&&audioStarted?'Native AV start completed; full-page loading lead-in remains in the separate original video.':'Browser navigation start',
      screenshotIntervalSeconds:screenshotInterval,
      captureSource:{file:'capture-source.cjs',sha256:identity.sourceSha256['scripts/capture-maze-adventure.cjs']},
      host:{platform:os.platform(),arch:os.arch(),cpus:os.cpus().length,cpu:os.cpus()[0]?.model,totalMemory:os.totalmem(),node:process.version},
      errors,warnings,serverErrors,diagnosticCounts,pageEvents,browserDiagnostics,changedSourceFiles,sourceVerificationErrors,captures,
      recording:{file:'gameplay.webm',sha256:hash(recording),fullPage:true,hasAudio:false},nativeAudioVideo,records,recordCount,retainedRecordLimit,recordsTruncated:recordCount>records.length};
    completedReport=report;evidence('capture-result',{changedSourceFiles,recordCount,nativeVerified:nativeAudioVideo?.verified??null});assertEvidence();
    if(errors.length||changedSourceFiles.length||(captureAudio&&!nativeAudioVideo?.verified))process.exitCode=1;
  }catch(error){
    fatalError=error;failureBoundary=currentOperation?{...currentOperation,failedHostMs:Date.now()}:null;
    evidence('fatal-error',{message:error.message??String(error),failureBoundary});persistFailure(false);
    if(crashObserved||/Target crashed/i.test(error.message??'')){evidence('crash-diagnostic-grace',{milliseconds:1200});await wait(1200);persistFailure(false);}
  } finally {
    async function cleanup(stage,action){try{return await action();}catch(error){const entry={stage,message:error.message??String(error)};cleanupErrors.push(entry);evidence('cleanup-error',entry);return null;}}
    if(context)await cleanup('context-close',()=>context.close());
    if(audioSink)completedSink=await cleanup('sink-finish',()=>audioSink.finish());
    if(browser)await cleanup('browser-close',()=>browser.close());
    await cleanup('server-stop',()=>server.kill('SIGTERM'));server.stderr.off('data',serverErrorListener);
    if(audioSink)retainedNativeFile=inspectRetainedNativeFile(path.join(out,'gameplay-canvas-av.webm'),completedSink!==null);
    const browserStderr=stderrCapture?.close()??null;evidence('cleanup-complete',{completedSink,cleanupErrors,browserStderr});journal.close();
    if(fatalError)persistFailure(true);
    else if(completedReport){
      completedReport.cleanupErrors=cleanupErrors;completedReport.browserStderr=browserStderr;completedReport.evidenceJournal=journal.status();
      completedReport.retainedNativeFile=retainedNativeFile;
      completedReport.crashObserved=crashObserved;completedReport.captureErrors=[];
      if(cleanupErrors.length||journal.status().errors.length||browserStderr?.errors.length){
        completedReport.captureErrors.push({message:'Capture cleanup or evidence persistence failed; inspect cleanupErrors, evidenceJournal and browserStderr',stage:'capture-evidence'});
      }
      if(crashObserved)completedReport.captureErrors.push({message:'A browser crash was observed; inspect pageEvents for target status and error code',stage:'browser-crash'});
      if(retainedNativeFile&&!retainedNativeFile.final)completedReport.captureErrors.push({message:'The physical native file identity could not be finalized; inspect retainedNativeFile',stage:'retained-file-identity'});
      // A finalized native file can remain structurally verified while a later
      // page/target crash makes the overall gameplay capture incomplete.
      completedReport.captureComplete=errors.length===0&&completedReport.changedSourceFiles.length===0&&completedReport.captureErrors.length===0&&(!captureAudio||nativeAudioVideo?.verified===true);
      if(!completedReport.captureComplete)process.exitCode=1;
      writeCaptureJson(path.join(out,'manifest.json'),completedReport);
    }
  }
  if(fatalError)throw fatalError;
  console.log(JSON.stringify({out,captureComplete:completedReport.captureComplete,captureErrors:completedReport.captureErrors,errors,warnings:warnings.length,captures:captures.length,samples:recordCount,recording:completedReport.recording,
    nativeAudioVideo:nativeAudioVideo?{file:nativeAudioVideo.file,verified:nativeAudioVideo.verified,mimeType:nativeAudioVideo.mimeType,bytes:nativeAudioVideo.disk?.bytes,durationSeconds:nativeAudioVideo.mediaProbe?.durationFromPacketsSeconds,sha256:nativeAudioVideo.sha256,errors:nativeAudioVideo.errors}:null,changedSourceFiles:completedReport.changedSourceFiles}));
}
module.exports={installAudioCaptureTap,startNativeAudioVideoCapture,createOrderedChunkSink,probeNativeAudioVideo,createCaptureEvidenceJournal,captureProcessStderr};
if(require.main===module)main().catch(error=>{console.error(error);process.exitCode=1;});
