'use strict';
// Independent recheck: reads the live corrected source; never imports the
// builder's test implementation and never writes shared dist or old evidence.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '../../..');
const originalDir = path.join(root, 'evidence/maze-3d/ballast-authority-2026-12-06');
const ts = require(path.join(root, 'node_modules/typescript'));
const sha = data => crypto.createHash('sha256').update(data).digest('hex');
const snapshots = {}, sourceHashes = {};
require.extensions['.ts'] = (module, filename) => {
  const source = fs.readFileSync(filename, 'utf8'), relative = path.relative(root, filename);
  snapshots[relative] = source; sourceHashes[relative] = sha(source);
  module._compile(ts.transpileModule(source, { compilerOptions: {
    module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022
  }}).outputText, filename);
};
const source = relative => require(path.join(root, relative));
const { MazeRuntime } = source('games/ai-maze-escape/src/runtime/run.ts');
const { encodeMazeSnapshot, restoreMazeRuntime } = source('games/ai-maze-escape/src/persistence/snapshot.ts');
const { checksum } = source('packages/replay/src/index.ts');
const { applyMazeAction } = source('games/ai-maze-escape/src/rules/step.ts');
const { solveBallastWorld, hasRecoverableBallastSolution } = source('games/ai-maze-escape/src/adventure/ballast-solver.ts');
const { solveMaze, passageNeighbors } = source('games/ai-maze-escape/src/generation/solver.ts');
const { guardianSees } = source('games/ai-maze-escape/src/threats/guardian.ts');
const { stepMazeThreats } = source('games/ai-maze-escape/src/threats/step.ts');
const { refreshMazeKnowledge, createMazeObservation } = source('games/ai-maze-escape/src/ai/observation.ts');
const { updateBelief } = source('games/ai-maze-escape/src/ai/belief.ts');
const { buildMazeRenderSnapshot } = source('games/ai-maze-escape/src/presentation/snapshot.ts');
const CONFIG = { width:17, height:11, layoutId:'tideglass-ballast-v1', profile:'chambers', level:4,
  visibilityRadius:3, memoryTtl:2000, maxTicks:1800, noProgressTicks:300, intermissionTicks:12 };
const SEED = 'ballast-authority-adversary-0';
const create = options => MazeRuntime.create(CONFIG, SEED, options);
const report = { role:'independent-authority-recheck', status:'running', nodeVersion:process.version,
  typescriptVersion:ts.version, seed:SEED, config:CONFIG, tests:[] };
const originalHashes = Object.fromEntries(fs.readdirSync(originalDir).filter(n => fs.statSync(path.join(originalDir,n)).isFile())
  .map(n => [n,sha(fs.readFileSync(path.join(originalDir,n)))]));
const fresh = create();
function resign(e) { const {checksum:old, ...base}=e; e.checksum=checksum(base); return e; }
function refresh(r) { r.state=refreshMazeKnowledge(r.state).state;
  r.state.belief=updateBelief(r.state.belief,createMazeObservation(r.state),{maxCells:187,memoryTtl:2000}); }
function act(r,action) { const out=applyMazeAction(r.state,action,r.rng); assert.equal(out.accepted,true,out.reason);
  r.state=out.state; refresh(r); return out; }
function walk(r,target) { const w=r.state.world, route=solveMaze(w,{start:r.state.explorer.cell,goal:target,
  blockedCells:[...w.blockedCells,...w.ballast.trolleys.map(t=>t.cell)],
  isEdgeBlocked:(a,b)=>w.doors.some(d=>!d.open&&((d.a===a&&d.b===b)||(d.a===b&&d.b===a)))});
  assert.ok(route,'reachable stance'); for(const targetCell of route.slice(1))act(r,{kind:'move',targetCell}); }
function corrupt(e,expected) { let error; try { restoreMazeRuntime(resign(e)); } catch(caught) { error=caught; }
  assert.ok(error,'corrupt save must be rejected'); assert.equal(error.code,'CORRUPT');
  if(expected)assert.match(error.message,expected); return {code:error.code,message:error.message,checksum:e.checksum}; }
function test(name,fn) { try { const observed=fn(); report.tests.push({name,status:'pass',observed}); }
  catch(error) { report.tests.push({name,status:'fail',error:{name:error.name,message:error.message,stack:error.stack}}); } }
function originalSave(name) { const e=JSON.parse(fs.readFileSync(path.join(originalDir,name),'utf8'));
  // New optional chapter candidate format requires this private field.
  // No original value or observation is changed by this adaptation.
  assert.equal(e.state.world.ballast.releaseProof,undefined); e.state.world.ballast.releaseProof=null; return resign(e); }

test('current-format initial snapshot round-trips as a valid control',()=>{
  assert.deepEqual(restoreMazeRuntime(encodeMazeSnapshot(fresh)).state,fresh.state);
  return {tick:fresh.state.tick,stateChecksum:checksum(fresh.state),releaseProof:fresh.state.world.ballast.releaseProof};
});
test('BA-01 original invented latch is rejected for missing earned proof',()=>{
  const e=originalSave('forged-latch.snapshot.json');
  const rejected=corrupt(e,/earned release proof/);
  const coherentCounters=structuredClone(e); coherentCounters.state.stats.doorsOpened=1;
  coherentCounters.state.adventure.experiments=7;
  const withForgedCounters=corrupt(coherentCounters,/earned release proof/);
  return {originalWithRequiredField:rejected,withForgedCounters};
});
test('BA-02 original invented discovery is rejected by witness validation',()=>{
  const e=originalSave('invented-discovery.snapshot.json');
  const rejected=corrupt(e,/unwitnessed discovered cell/);
  const r=create({policy:'wait-test'}); for(let i=0;i<20;i++)r.step();
  const waited=encodeMazeSnapshot(r),s=waited.state,p=s.world.ballast,b=s.adventure.ballast;
  s.discoveredCells=[...new Set([...s.discoveredCells,...p.railCells])].sort((a,b)=>a-b);
  b.railCells=[...p.railCells]; b.trolleys=Object.fromEntries(p.trolleys.map(t=>[t.id,{...t,lastSeenTick:s.tick}]));
  b.plates=Object.fromEntries(p.plates.map(t=>[t.id,{...t,engaged:false,lastSeenTick:s.tick}]));
  return {initial:rejected,stationary20Ticks:corrupt(waited,/unwitnessed discovered cell/)};
});
test('BA-02a false immutable exit belief is rejected semantically',()=>{
  const e=encodeMazeSnapshot(fresh); e.state.belief.cells[String(e.state.world.start)].exit=true;
  return corrupt(e,/false immutable belief fact/);
});
test('BA-04 original blocked mandatory socket is rejected as unrecoverable',()=>{
  const e=originalSave('blocked-socket.snapshot.json'); assert.equal(solveBallastWorld(e.state.world),null);
  return {blockedCell:e.state.world.blockedCells[0],rejection:corrupt(e,/unrecoverable restored ballast configuration/)};
});
test('BA-03 original nonvisual sound fixture causes bounded investigation without trolley overlap',()=>{
  const fixture=JSON.parse(fs.readFileSync(path.join(originalDir,'push-noise.fixture.json'),'utf8'));
  assert.equal(guardianSees(fixture.world,fixture.world.threats[0],fixture.explorer.cell,false),false);
  const heard=stepMazeThreats(fixture),g=heard.state.world.threats[0];
  assert.equal(g.brain.mode,'investigate'); assert.equal(g.brain.lastKnownCell,110);
  assert.equal(g.brain.evidenceTick,9); assert.equal(g.brain.suspicion,65);
  assert.ok(passageNeighbors(fixture.world,41).includes(g.cell));
  assert.ok(!heard.state.world.ballast.trolleys.some(t=>t.cell===g.cell));
  const outOfRange=structuredClone(fixture); outOfRange.adventure.lastNoise.strength=4;
  const quiet=stepMazeThreats(outOfRange).state.world.threats[0]; assert.equal(quiet.brain.mode,'patrol');
  const sealed=structuredClone(fixture);
  for(const n of passageNeighbors(sealed.world,41)) sealed.world.doors.push({id:`audit-seal-${n}`,a:41,b:n,
    open:false,critical:false,requiredKeyId:null,temporaryUntilTick:null});
  assert.equal(stepMazeThreats(sealed).state.world.threats[0].brain.mode,'patrol');
  // Isolate investigation of remembered evidence after the actor is out of
  // sight. This is a unit fixture, not a claim of a natural movement episode.
  let current=structuredClone(heard.state); current.explorer.cell=current.world.start;
  current.adventure.hidden=false; current.adventure.lastNoise=null;
  const approach=[{tick:current.tick,cell:g.cell,mode:g.brain.mode}];
  for(let i=0;i<9;i++) { current.tick++; current=stepMazeThreats(current).state;
    const guard=current.world.threats[0];
    assert.ok(!current.world.ballast.trolleys.some(t=>t.cell===guard.cell));
    approach.push({tick:current.tick,cell:guard.cell,mode:guard.brain.mode}); }
  assert.ok(passageNeighbors(current.world,110).includes(current.world.threats[0].cell),'reaches a real adjacent working square');
  return {heard:{cell:g.cell,mode:g.brain.mode,target:g.brain.lastKnownCell,evidenceTick:g.brain.evidenceTick,suspicion:g.brain.suspicion},
    outOfRangeMode:quiet.brain.mode,sealedMode:'patrol',approach};
});
test('earned release survives every real reverse crank and a restored open bridge',()=>{
  const r=create(); while(!r.state.world.ballast.solved&&r.state.tick<400)r.step();
  assert.equal(r.state.world.ballast.solved,true);
  const proof=structuredClone(r.state.world.ballast.releaseProof); assert.ok(proof);
  const earnedTick=r.state.tick,earnedPushes=r.events.filter(e=>e.type==='ballast-pushed').length;
  assert.deepEqual(restoreMazeRuntime(encodeMazeSnapshot(r)).state,r.state);
  assert.equal(JSON.stringify(createMazeObservation(r.state)).includes('releaseProof'),false);
  assert.equal(JSON.stringify(buildMazeRenderSnapshot(r.state)).includes('releaseProof'),false);
  r.state.world.threats[0].active=false; walk(r,r.state.world.ballast.winch.cell);
  const winchCell=r.state.explorer.cell,returns=[];
  while(r.state.world.ballast.pushHistory.length) {
    const before=r.state.world.ballast.pushHistory.length,out=act(r,{kind:'interact',targetCell:winchCell});
    const returned=out.events.find(e=>e.type==='ballast-returned'); assert.ok(returned);
    assert.equal(r.state.explorer.cell,winchCell); assert.equal(r.state.world.ballast.pushHistory.length,before-1);
    assert.ok(passageNeighbors(r.state.world,returned.data.from).includes(returned.data.to));
    const restored=restoreMazeRuntime(encodeMazeSnapshot(r)); assert.deepEqual(restored.state,r.state);
    assert.deepEqual(restored.state.world.ballast.releaseProof,proof); assert.equal(restored.state.world.doors[0].open,true);
    returns.push({tick:r.state.tick,...returned.data,stateChecksum:checksum(r.state)});
  }
  const occupiedSockets=r.state.world.ballast.plates.filter(p=>r.state.world.ballast.trolleys.some(t=>t.cell===p.cell&&t.mass===p.requiredMass)).length;
  assert.equal(occupiedSockets,0);
  const invalidProofs=[];
  for(const [name,mutate] of [
    ['zero tick',e=>e.state.world.ballast.releaseProof.tick=0],
    ['empty physical proof',e=>e.state.world.ballast.releaseProof.pushes=[]],
    ['impossible first stance timing',e=>e.state.world.ballast.releaseProof.pushes[0].tick=1],
    ['nonphysical final destination',e=>e.state.world.ballast.releaseProof.pushes.at(-1).to=e.state.world.start]
  ]) { const e=encodeMazeSnapshot(r); mutate(e); invalidProofs.push({name,...corrupt(e)}); }
  return {earnedTick,earnedPushes,proofPushes:proof.pushes.length,rewindCount:returns.length,winchCell,
    bridgeRetained:r.state.world.doors[0].open,occupiedSockets,returns,invalidProofs};
});
test('return-only deadlock is accepted and the restored ordinary agent recovers and escapes deterministically',()=>{
  const r=create(),initialPlan=solveBallastWorld(r.state.world),first=initialPlan.actions.findIndex(a=>a.kind==='interact');
  assert.ok(first>=0); r.state.world.blockedCells=[111,127]; r.state.world.threats[0].active=false; refresh(r);
  assert.ok(solveBallastWorld(r.state.world));
  for(const action of initialPlan.actions.slice(0,first+1))act(r,action);
  assert.equal(r.state.world.ballast.trolleys.find(t=>t.id==='amber-trolley').cell,110);
  assert.equal(solveBallastWorld(r.state.world,r.state.explorer.cell),null);
  assert.equal(hasRecoverableBallastSolution(r.state.world,r.state.explorer.cell),true);
  let restored=restoreMazeRuntime(encodeMazeSnapshot(r)),twin=restoreMazeRuntime(encodeMazeSnapshot(r));
  assert.deepEqual(restored.state,r.state); const deadlockTick=r.state.tick,trace=[];
  while(!restored.state.result&&restored.state.tick<400) {
    restored.step(); twin.step(); assert.equal(checksum(restored.state),checksum(twin.state));
    assert.deepEqual(restored.events,twin.events); trace.push({tick:restored.state.tick,checksum:checksum(restored.state)});
    if(restored.state.tick%13===0) twin=restoreMazeRuntime(encodeMazeSnapshot(restored));
  }
  assert.equal(restored.state.result?.reason,'escape');
  const returns=restored.events.filter(e=>e.type==='ballast-returned');
  assert.ok(returns.some(e=>e.data.from===110&&e.data.to===93),'agent actually uses its physical return mechanism');
  return {deadlockTick,blockedCells:[111,127],result:restored.state.result,returns,
    finalStateChecksum:checksum(restored.state),eventChecksum:checksum(restored.events),matchedStateBoundaries:trace.length,trace};
});
test('genuine stale load memory still restores without refreshing its witness tick',()=>{
  const r=create(); while(Object.keys(r.state.adventure.ballast.trolleys).length<2&&r.state.tick<100)r.step();
  r.state.world.threats[0].active=false; walk(r,r.state.world.start);
  const offscreen=Object.values(r.state.adventure.ballast.trolleys).filter(t=>!r.state.visibleCells.includes(t.cell));
  assert.ok(offscreen.length); const restored=restoreMazeRuntime(encodeMazeSnapshot(r)); assert.deepEqual(restored.state,r.state);
  return {tick:r.state.tick,offscreen:offscreen.map(t=>({id:t.id,cell:t.cell,lastSeenTick:t.lastSeenTick})),stateChecksum:checksum(r.state)};
});

for(const [file,hash] of Object.entries(sourceHashes)) assert.equal(sha(fs.readFileSync(path.join(root,file))),hash,'live source changed during recheck: '+file);
for(const [file,hash] of Object.entries(originalHashes)) assert.equal(sha(fs.readFileSync(path.join(originalDir,file))),hash,'original evidence changed: '+file);
report.originalEvidenceHashes=originalHashes;
report.originalEvidenceUnchanged=true;
report.sourceHashes=Object.fromEntries(Object.entries(sourceHashes).sort(([a],[b])=>a.localeCompare(b)));
report.probeSha256=sha(fs.readFileSync(__filename));
report.status=report.tests.some(t=>t.status==='fail')?'failed':'focused source recheck passed; rendered gate unverified';
fs.writeFileSync(path.join(__dirname,'source-snapshot.json'),JSON.stringify(snapshots,null,2)+'\n');
report.frozenSourceSha256=sha(fs.readFileSync(path.join(__dirname,'source-snapshot.json')));
fs.writeFileSync(path.join(__dirname,'recheck-results.json'),JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify(report.tests.map(t=>({name:t.name,status:t.status,...(t.error?{error:t.error}:{}),
  ...(t.observed?.result?{result:t.observed.result}:{}),...(t.observed?.returns?{returns:t.observed.returns.length}:{})})),null,2));
if(report.tests.some(t=>t.status==='fail'))process.exitCode=1;
