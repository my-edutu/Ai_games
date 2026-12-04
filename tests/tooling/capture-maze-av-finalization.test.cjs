'use strict';
const assert=require('node:assert/strict'),test=require('node:test'),vm=require('node:vm');
const {startNativeAudioVideoCapture}=require(process.env.MAZE_CAPTURE_HELPER??'../../scripts/capture-maze-adventure.cjs');

function deferred(){let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b;});return {promise,resolve,reject};}
const turn=()=>new Promise(resolve=>setImmediate(resolve));
function fixture({metadataFailure=false,stopFailure=false}={}){
  const phases=[],writes=[],ack=deferred();let recorder;
  const track=kind=>({kind,id:kind,label:kind,enabled:true,muted:false,readyState:'live',getSettings:()=>({}),stop(){this.readyState='ended';}});
  const audio=track('audio'),video=track('video'),audioContext={state:'running',currentTime:0};
  const selected={stream:{getAudioTracks:()=>[audio]},context:audioContext,metadata:{errors:[]}};
  class MediaStream{constructor(tracks){this.tracks=tracks;}getTracks(){return this.tracks;}}
  class MediaRecorder{
    static isTypeSupported(){return true;}
    constructor(stream,options){recorder=this;Object.assign(this,options);this.state='inactive';}
    start(){this.state='recording';queueMicrotask(()=>this.onstart({timeStamp:performance.now()}));}
    stop(){if(stopFailure)throw new Error('injected native stop failure');this.state='inactive';}
  }
  const context=vm.createContext({performance,Date,Promise,Uint8Array,String,Blob,btoa,queueMicrotask,MediaStream,MediaRecorder,
    document:{getElementById:()=>({width:1280,height:720,captureStream:()=>({getVideoTracks:()=>[video]})})},
    __MAZE_AUDIO_CAPTURE_TAP__:{selectStream:()=>selected,status(){if(metadataFailure)throw new Error('injected metadata failure');return {errors:[]};},dispose(){}},
    __mazeAvReportProgress:async event=>{phases.push(event);},
    __mazeAvWriteChunk:async payload=>{writes.push(payload);await ack.promise;return {sequence:payload.sequence,bytes:payload.bytes};}
  });
  return {context,phases,writes,ack,start:()=>vm.runInContext(`(${startNativeAudioVideoCapture.toString()})()`,context),
    capture:()=>context.__MAZE_NATIVE_AV_CAPTURE__,
    data:bytes=>recorder.ondataavailable({data:new Blob([bytes]),timecode:0,timeStamp:performance.now()}),
    stop:()=>recorder.onstop({timeStamp:performance.now()})};
}

test('an exception in the asynchronous native stop handler rejects finalization promptly',async()=>{
  const f=fixture({metadataFailure:true});await f.start();
  const finish=f.capture().finish();
  const outcome=finish.then(()=>({kind:'resolved'}),error=>({kind:'rejected',message:error.message}));
  await Promise.resolve(f.stop()).catch(()=>{});
  const result=await Promise.race([outcome,new Promise(resolve=>setTimeout(()=>resolve({kind:'hung'}),35))]);
  assert.equal(result.kind,'rejected','A callback exception must reach the host, not leave finish pending until the outer timeout.');
  assert.match(result.message,/injected metadata failure/);
});

test('a thrown native stop call rejects finalization instead of waiting for an event that cannot arrive',async()=>{
  const f=fixture({stopFailure:true});await f.start();
  const outcome=f.capture().finish().then(()=>({kind:'resolved'}),error=>({kind:'rejected',message:error.message}));
  const result=await Promise.race([outcome,new Promise(resolve=>setTimeout(()=>resolve({kind:'hung'}),35))]);
  assert.equal(result.kind,'rejected');assert.match(result.message,/injected native stop failure/);
  assert.equal(f.capture().status().finalization.phase,'failed');
});

test('stop and drain telemetry distinguishes native event wait from a pending host acknowledgement',async()=>{
  const f=fixture();await f.start();
  const finish=f.capture().finish();
  assert.equal(f.capture().status().finalization.phase,'awaiting-native-stop');
  f.data(new Uint8Array([1,2,3]));const stopped=f.stop();await turn();
  const pending=f.capture().status();
  assert.equal(pending.finalization.phase,'draining');
  assert.equal(pending.finalization.activeWrite.phase,'host-write');
  assert.equal(pending.writtenBytes,0);
  assert.equal(pending.pendingBytes,3);
  f.ack.resolve();await stopped;
  const result=await finish;
  assert.equal(result.writtenBytes,3);
  assert.equal(result.writtenChunks,1);
  assert.equal(result.finalizationComplete,true);
  assert.equal(f.capture().status().finalization.phase,'complete');
  assert.deepEqual(f.phases.map(event=>event.phase),['recording','requesting-native-stop','awaiting-native-stop','draining','metadata','cleanup','complete']);
});

test('the last native blob remains ordered and fully acknowledged before successful completion',async()=>{
  const f=fixture();await f.start();
  f.data(new Uint8Array(300000).fill(17));
  const finish=f.capture().finish();f.data(new Uint8Array(37).fill(23));
  const stopped=f.stop();await turn();
  assert.equal(f.writes.length,1,'Only one bounded fragment may await the host at a time.');
  f.ack.resolve();await stopped;const result=await finish;
  assert.equal(result.writtenBytes,300037);assert.equal(result.writtenChunks,3);
  assert.deepEqual(f.writes.map(part=>part.sequence),[0,1,2]);
  assert.ok(f.writes.every(part=>part.bytes<=256*1024));
  const bytes=Buffer.concat(f.writes.map(part=>Buffer.from(part.base64,'base64')));
  assert.deepEqual(bytes,Buffer.concat([Buffer.alloc(300000,17),Buffer.alloc(37,23)]));
});
