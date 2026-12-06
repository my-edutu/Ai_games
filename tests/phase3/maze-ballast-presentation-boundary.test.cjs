'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),path=require('node:path');
const {bundleWorker}=require('../../scripts/export-maze-preview.cjs');
const {createSession,advance,BALLAST_CONFIG}=require('../../scripts/serve-maze-stream.cjs');
const {encodeMazeSnapshot}=require('../../dist/games/ai-maze-escape/src/persistence/snapshot.js');
function boundary(before,after){
  return before.runToken===after.runToken&&after.adventure.activity.kind==='recover'
    &&after.adventure.ballast.trolleys.some(load=>load.lastMovedTick===before.tick+1
      &&before.adventure.ballast.trolleys.some(old=>old.id===load.id&&old.cell!==load.cell));
}
function browser(){
  const messages=[];let next=null,delay=0;
  const self={postMessage:value=>messages.push(structuredClone(value)),close(){next=null;}};
  const code=bundleWorker(path.resolve(__dirname,'../../scripts/maze-browser-worker.cjs')).code;
  vm.runInNewContext(code,{self,structuredClone,setTimeout(fn,ms){next=fn;delay=ms;return 1;},clearTimeout(){next=null;}});
  return {self,messages,step(){const fn=next;next=null;fn?.();},get delay(){return delay;}};
}

test('the host retains the actual accepted push before its same-step checkpoint recovery',()=>{
  const session=createSession('ballast-first-light',BALLAST_CONFIG);let found=false;
  for(let i=0;i<260&&!found;i++){
    const before=session.controller.frame().snapshot;
    const calls=[],accept=session.controller.accept.bind(session.controller);
    session.controller.accept=(snapshot,events)=>{calls.push({snapshot,events});return accept(snapshot,events);};
    try{assert.equal(advance(session).accepted,true);}finally{session.controller.accept=accept;}
    const after=session.controller.frame().snapshot;
    if(!boundary(before,after))continue;
    found=true;assert.equal(calls.length,2,'the captured push needs its real separate public boundary');
    const pushed=calls[0].snapshot;
    assert.equal(pushed.tick,before.tick+1);assert.equal(pushed.adventure.activity.kind,'push');
    assert.equal(after.tick,pushed.tick+1);assert.equal(after.adventure.activity.kind,'recover');
    assert.equal(pushed.currentCell,before.adventure.ballast.trolleys.find(load=>load.cell===pushed.currentCell)?.cell);
    assert.ok(calls[0].events.some(event=>event.type==='ballast-pushed'));
    assert.equal(calls[0].events.some(event=>event.type==='checkpoint-recovery'),false);
    assert.ok(calls[1].events.some(event=>event.type==='checkpoint-recovery'));
    assert.ok(calls[0].events.at(-1).seq<calls[1].events[0].seq);
    assert.equal(session.presentationExtraDelayMs,5400,'the next decision must reserve the lost push presentation');
    assert.equal(Object.hasOwn(pushed,'world'),false);
    assert.equal(Object.hasOwn(pushed.adventure.ballast,'releaseProof'),false);
    const replay=session.controller.replayWindow(2);assert.deepEqual(replay.map(s=>s.tick),[pushed.tick,after.tick]);
  }
  assert.equal(found,true,'the ordinary seeded corpus must exercise its preserved counterexample');
});

test('the packaged Worker publishes the same push and recovery with an extra presentation interval',()=>{
  const b=browser(),host=createSession('ballast-first-light',BALLAST_CONFIG);let found=false;
  b.self.onmessage({data:{type:'start',chapter:'ballast',width:1280,height:720}});
  for(let i=0;i<260&&!found;i++){
    const before=host.controller.frame().snapshot,count=b.messages.length;
    advance(host);b.step();const after=host.controller.frame().snapshot;
    assert.equal(b.messages.at(-1).type,'frame');
    assert.equal(JSON.stringify(b.messages.at(-1).frame.snapshot),JSON.stringify(after));
    if(!boundary(before,after))continue;
    found=true;const frames=b.messages.slice(count);
    assert.equal(frames.length,2,'the actual Worker must expose the intermediate before the final frame');
    assert.deepEqual(frames.map(m=>m.frame.snapshot.adventure.activity.kind),['push','recover']);
    assert.deepEqual(frames.map(m=>m.frame.stepDurationMs),[5400,1100]);
    assert.equal(b.delay,6500,'reserve both physical presentations before the next authority advance');
  }
  assert.equal(found,true);b.self.onmessage({data:{type:'stop'}});
});

test('rejecting the recovered frame rolls back the accepted push and its extra delay together',()=>{
  const session=createSession('ballast-v1:8f593fcb',BALLAST_CONFIG),control=createSession('ballast-v1:8f593fcb',BALLAST_CONFIG);
  for(let i=0;i<35;i++){advance(session);advance(control);}
  assert.equal(session.controller.frame().snapshot.tick,35);
  const before=encodeMazeSnapshot(session.runtime),replay=session.controller.replayWindow(360);
  const accept=session.controller.accept.bind(session.controller);let rejected=false;
  session.controller.accept=(snapshot,events)=>{
    if(snapshot.tick===37&&snapshot.adventure.activity.kind==='recover'){
      rejected=true;return {accepted:false,reason:'injected-final-rejection'};
    }
    return accept(snapshot,events);
  };
  assert.throws(()=>advance(session),/rejected its authority frame/);
  assert.equal(rejected,true);
  assert.deepEqual(encodeMazeSnapshot(session.runtime),before,'no partially accepted authoritative action survives rollback');
  assert.deepEqual(session.controller.replayWindow(360),replay,'the intermediate public frame is rolled back too');
  assert.equal(session.presentationExtraDelayMs,0);
  assert.deepEqual(session.runtime.drainPresentationFrames(),[]);
  assert.equal(advance(session).accepted,true);advance(control);
  assert.deepEqual(session.controller.frame().snapshot,control.controller.frame().snapshot);
  assert.deepEqual(encodeMazeSnapshot(session.runtime),encodeMazeSnapshot(control.runtime));
  assert.equal(session.presentationExtraDelayMs,5400);
  assert.equal(session.controller.diagnostic().failed,false);
});
