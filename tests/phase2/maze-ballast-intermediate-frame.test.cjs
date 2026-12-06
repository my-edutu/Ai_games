'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const {MazeRuntime}=require('../../dist/games/ai-maze-escape/src/runtime/run.js');
const {buildMazeRenderSnapshot}=require('../../dist/games/ai-maze-escape/src/presentation/snapshot.js');
const {encodeMazeSnapshot,restoreMazeRuntime}=require('../../dist/games/ai-maze-escape/src/persistence/snapshot.js');
const guardianStep=require('../../dist/games/ai-maze-escape/src/threats/step.js');

const CONFIG={width:17,height:11,profile:'chambers',level:4,layoutId:'tideglass-ballast-v1',
  intermissionTicks:8,maxTicks:1800,visibilityRadius:3,loopChancePermille:170,keyCount:0,
  trapCount:0,threatCount:1,memoryTtl:2000,noProgressTicks:300,repairAttempts:3};
const COUNTEREXAMPLE_SEED='ballast-v1:8f593fcb';
function counterexample(tick=35,config=CONFIG){
  const runtime=MazeRuntime.create(config,COUNTEREXAMPLE_SEED);
  while(runtime.state.tick<tick)runtime.step();
  assert.equal(runtime.state.tick,tick);
  return runtime;
}
function loadAt(snapshot,id){return snapshot.adventure.ballast.trolleys.find(load=>load.id===id);}

test('a legal tick 36 push survives the same-step tick 37 recovery as its actual public frame',()=>{
  const runtime=counterexample(),before=buildMazeRenderSnapshot(runtime.state);
  assert.equal(before.currentCell,76);
  assert.equal(loadAt(before,'amber-trolley').cell,75);
  const nextSeq=runtime.getNextEventSequence();
  // Observe the existing guardian input without altering any action or pose.
  let actualPushPhase;
  const stepThreats=guardianStep.stepMazeThreats;
  guardianStep.stepMazeThreats=(state,...args)=>{
    actualPushPhase=structuredClone(state);
    return stepThreats(state,...args);
  };
  try{runtime.step();}finally{guardianStep.stepMazeThreats=stepThreats;}
  const final=buildMazeRenderSnapshot(runtime.state),events=runtime.events.filter(event=>event.seq>=nextSeq);
  assert.equal(final.tick,37);
  assert.equal(final.currentCell,62);
  assert.equal(final.adventure.activity.kind,'recover');
  assert.equal(loadAt(final,'amber-trolley').cell,74);
  assert.deepEqual(events.map(({seq,tick,type})=>({seq,tick,type})),[
    {seq:115,tick:36,type:'move'},
    {seq:116,tick:36,type:'ballast-pushed'},
    {seq:117,tick:36,type:'ballast-plate-changed'},
    {seq:118,tick:36,type:'threat-move'},
    {seq:119,tick:36,type:'guardian-state-changed'},
    {seq:120,tick:37,type:'checkpoint-recovery'},
    {seq:121,tick:37,type:'ai-intent'},
  ]);
  assert.equal(typeof runtime.drainPresentationFrames,'function','the accepted push must have a consumable intermediate frame');
  const frames=runtime.drainPresentationFrames();
  assert.equal(frames.length,1);
  const {snapshot,throughEventSeq}=frames[0];
  assert.equal(snapshot.tick,36);
  assert.equal(snapshot.currentCell,75);
  assert.equal(snapshot.adventure.activity.kind,'push');
  assert.equal(snapshot.adventure.activity.tick,36);
  assert.equal(loadAt(snapshot,'amber-trolley').cell,74);
  assert.equal(loadAt(snapshot,'amber-trolley').lastSeenTick,36);
  assert.equal(snapshot.adventure.ballast.pendingReturns,before.adventure.ballast.pendingReturns+1);
  assert.deepEqual(snapshot,buildMazeRenderSnapshot(actualPushPhase),'the entire frame is the real state supplied to the guardian substep');
  assert.equal(throughEventSeq,117,'the inclusive boundary contains the pressure-plate effect and no guardian substep');
  assert.ok(snapshot.revision>before.revision&&snapshot.revision<final.revision);
  assert.deepEqual(runtime.drainPresentationFrames(),[]);
});

test('intermediate frames are immutable public observations with no authoritative object aliases',()=>{
  const runtime=counterexample();runtime.step();
  const saved=encodeMazeSnapshot(runtime),[frame]=runtime.drainPresentationFrames();
  assert.deepEqual(Object.keys(frame).sort(),['snapshot','throughEventSeq']);
  const privateKeys=new Set(['world','config','seed','rng','variant','grammar','releaseProof',
    'pushHistory','returnTrail','brain','facing','patrolCursor','homeCell','lastKnownCell',
    'searchUntilTick','evidenceTick','suspicion','targetSetting','offset','lastNoise']);
  const authorityObjects=new Set();
  function collect(value){
    if(!value||typeof value!=='object')return;
    authorityObjects.add(value);for(const child of Object.values(value))collect(child);
  }
  function inspect(value){
    if(!value||typeof value!=='object')return;
    assert.equal(Object.isFrozen(value),true);
    assert.equal(authorityObjects.has(value),false,'presentation must not freeze or share authority objects');
    for(const [key,child] of Object.entries(value)){
      assert.equal(privateKeys.has(key),false,`private field ${key}`);inspect(child);
    }
  }
  collect(runtime.state);inspect(frame);
  assert.equal(frame.snapshot.exitCell,null,'the undiscovered exit stays undisclosed');
  assert.equal(JSON.stringify(frame).includes(COUNTEREXAMPLE_SEED),false);
  assert.throws(()=>{frame.snapshot.currentCell=0;},TypeError);
  assert.throws(()=>{frame.snapshot.adventure.ballast.trolleys[0].cell=0;},TypeError);
  assert.throws(()=>{frame.throughEventSeq=0;},TypeError);
  assert.deepEqual(encodeMazeSnapshot(runtime),saved,'consuming or attempting to modify the frame cannot touch authority');
});

test('only combined push/recovery steps emit frames, with absolute event boundaries after normal restarts',()=>{
  const runtime=MazeRuntime.create(CONFIG,'ballast-first-light'),seen=[];
  let ordinaryPushes=0,reads=0,intermissions=0,restarts=0;
  assert.deepEqual(runtime.drainPresentationFrames(),[]);
  for(let i=0;i<240;i++){
    const nextSeq=runtime.getNextEventSequence();runtime.step();
    const events=runtime.drainEvents().filter(event=>event.seq>=nextSeq);
    const push=events.find(event=>event.type==='ballast-pushed');
    const recovery=events.find(event=>event.type==='checkpoint-recovery');
    const frames=runtime.drainPresentationFrames();
    assert.equal(frames.length,push&&recovery?1:0,`step ${i}`);
    if(push&&!recovery)ordinaryPushes++;
    reads+=events.filter(event=>event.type==='ballast-instructions-read').length;
    intermissions+=events.filter(event=>event.type==='intermission').length;
    restarts+=events.filter(event=>event.type==='restart').length;
    if(frames.length){
      const frame=frames[0],before=events.filter(event=>event.seq<=frame.throughEventSeq),after=events.filter(event=>event.seq>frame.throughEventSeq);
      assert.ok(before.some(event=>event.type==='ballast-pushed'));
      assert.ok(before.every(event=>!['threat-move','guardian-state-changed','checkpoint-recovery','ai-intent'].includes(event.type)));
      assert.equal(after.find(event=>event.type==='checkpoint-recovery').seq,recovery.seq);
      assert.equal(frame.snapshot.tick,push.tick);
      assert.equal(frame.snapshot.currentCell,push.data.actorTo);
      seen.push({i,tick:frame.snapshot.tick,throughEventSeq:frame.throughEventSeq,finalTick:runtime.state.tick});
    }
    assert.deepEqual(runtime.drainPresentationFrames(),[]);
  }
  assert.deepEqual(seen,[
    {i:210,tick:36,throughEventSeq:574,finalTick:37},
    {i:233,tick:60,throughEventSeq:632,finalTick:61},
  ]);
  assert.equal(ordinaryPushes,16);assert.equal(reads,3);assert.equal(intermissions,2);assert.equal(restarts,2);
});

test('undrained frames use one slot and expire on the next step or explicit restart',()=>{
  const runtime=counterexample();runtime.step();
  // Do not consume the first frame. The later real capture must replace it, not append.
  while(runtime.state.tick<61)runtime.step();
  const frames=runtime.drainPresentationFrames();
  assert.equal(frames.length,1);
  assert.equal(frames[0].snapshot.tick,60);
  assert.equal(loadAt(frames[0].snapshot,'jade-trolley').cell,110);
  assert.deepEqual(runtime.drainPresentationFrames(),[]);

  const nextStep=counterexample();nextStep.step();nextStep.step();
  assert.equal(nextStep.state.tick,38);
  assert.deepEqual(nextStep.drainPresentationFrames(),[],'a stale unconsumed push cannot survive a new step');
  const restarted=counterexample();restarted.step();restarted.restart('ballast-first-light');
  assert.equal(restarted.state.tick,0);
  assert.deepEqual(restarted.drainPresentationFrames(),[]);
});

test('result, intermission and automatic restart clear transient frames',()=>{
  const config={...CONFIG,maxTicks:37,intermissionTicks:1};
  const runtime=counterexample(35,config);runtime.step();
  assert.equal(runtime.state.lifecycle,'result');
  assert.equal(runtime.state.result.reason,'timer-expired');
  assert.equal(runtime.state.tick,37);
  // The pending push is intentionally not drained before the next lifecycle step.
  runtime.step();assert.equal(runtime.state.lifecycle,'intermission');
  assert.deepEqual(runtime.drainPresentationFrames(),[]);
  runtime.step();assert.equal(runtime.state.lifecycle,'running');assert.equal(runtime.state.tick,0);
  assert.deepEqual(runtime.drainPresentationFrames(),[]);
});

test('saving never persists pending presentation and restoring before the action regenerates it exactly',()=>{
  const runtime=counterexample(),before=encodeMazeSnapshot(runtime),restoredBefore=restoreMazeRuntime(before);
  assert.deepEqual(restoredBefore.drainPresentationFrames(),[]);
  runtime.step();restoredBefore.step();
  const savedWithPending=encodeMazeSnapshot(runtime),restoredAfter=restoreMazeRuntime(savedWithPending);
  assert.deepEqual(restoredAfter.drainPresentationFrames(),[],'a restored final state cannot replay a historical push');
  assert.deepEqual(encodeMazeSnapshot(restoredAfter),savedWithPending);
  const frames=runtime.drainPresentationFrames();
  assert.equal(frames.length,1);
  assert.deepEqual(restoredBefore.drainPresentationFrames(),frames);
  assert.deepEqual(encodeMazeSnapshot(runtime),savedWithPending,'pending and drained save envelopes are byte-equivalent data');
  assert.deepEqual(Object.keys(savedWithPending).sort(),['checksum','config','events','nextEventSeq','policy','rng','seed','state','version']);
  for(let i=0;i<25;i++){
    runtime.step();restoredAfter.step();
    assert.deepEqual(encodeMazeSnapshot(restoredAfter),encodeMazeSnapshot(runtime));
    assert.deepEqual(restoredAfter.drainPresentationFrames(),runtime.drainPresentationFrames());
  }
});

test('draining or ignoring intermediate frames leaves state, RNG, events and every saved envelope equal',()=>{
  const consumed=MazeRuntime.create(CONFIG,COUNTEREXAMPLE_SEED),ignored=MazeRuntime.create(CONFIG,COUNTEREXAMPLE_SEED);
  let observed=0;
  for(let i=0;i<70;i++){
    consumed.step();ignored.step();
    const before=encodeMazeSnapshot(consumed);
    observed+=consumed.drainPresentationFrames().length;
    assert.deepEqual(encodeMazeSnapshot(consumed),before);
    assert.deepEqual(encodeMazeSnapshot(ignored),before);
    assert.deepEqual(buildMazeRenderSnapshot(consumed.state),buildMazeRenderSnapshot(ignored.state));
  }
  assert.equal(observed,2);
  assert.deepEqual(ignored.drainPresentationFrames(),[],'headless stepping retains no old frames');
});

// Captured before the runtime edit at checkpoint 5f5dafa5de4a1184e86730bd968472dad8c49860.
// Each digest includes initial plus 240 final step states, full RNG, absolute event
// stream/sequence and complete existing public snapshots across normal restarts.
const BASELINE_TRACES=[
  {seed:'ballast-first-light',layoutId:'tideglass-ballast-v1',sha256:'2289d71ffd43fa22331609b01ffc0dae04664e9258e9ff7a031ccebf29a9953f'},
  {seed:'resonance-first-light',layoutId:'tideglass-resonance-v1',sha256:'82d9713a7985778ccad0a4127d2741ca49b16bfa14005867ad448c729b853046'},
  {seed:'resonance-adverse-24',layoutId:'tideglass-resonance-v1',sha256:'371fc807e88005a6785c90617d90580d5db8e4fff35bbc75c0bc8db1bcae29eb'},
];
for(const baseline of BASELINE_TRACES)test(`authority and final public trace retain checkpoint identity: ${baseline.seed}`,()=>{
  const runtime=MazeRuntime.create({...CONFIG,layoutId:baseline.layoutId},baseline.seed),hash=createHash('sha256');
  function record(){
    hash.update(JSON.stringify({config:runtime.config,seed:runtime.seed,state:runtime.state,rng:runtime.rng.snapshot(),
      nextEventSeq:runtime.getNextEventSequence(),events:runtime.events,snapshot:buildMazeRenderSnapshot(runtime.state)}));
    hash.update('\n');
  }
  record();let intermediates=0;
  for(let i=0;i<240;i++){runtime.step();intermediates+=runtime.drainPresentationFrames().length;record();}
  assert.equal(hash.digest('hex'),baseline.sha256);
  assert.equal(intermediates,baseline.layoutId==='tideglass-ballast-v1'?2:0);
});
