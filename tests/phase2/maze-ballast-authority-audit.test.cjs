'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'../..');
const ts=require(path.join(root,'node_modules/typescript'));
// The audit repairs can be exercised while a renderer uses a frozen dist.
// Test processes are isolated; this hook never writes compiled artifacts.
require.extensions['.ts']=(module,filename)=>module._compile(ts.transpileModule(fs.readFileSync(filename,'utf8'),{
 compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true},
}).outputText,filename);
const source=relative=>require(path.join(root,relative));
const {MazeRuntime}=source('games/ai-maze-escape/src/runtime/run.ts');
const {encodeMazeSnapshot,restoreMazeRuntime}=source('games/ai-maze-escape/src/persistence/snapshot.ts');
const {checksum}=source('packages/replay/src/index.ts');
const {stepMazeThreats}=source('games/ai-maze-escape/src/threats/step.ts');
const {guardianSees}=source('games/ai-maze-escape/src/threats/guardian.ts');
const {solveMaze,passageNeighbors}=source('games/ai-maze-escape/src/generation/solver.ts');
const {solveBallastWorld,hasRecoverableBallastSolution}=source('games/ai-maze-escape/src/adventure/ballast-solver.ts');
const {applyMazeAction}=source('games/ai-maze-escape/src/rules/step.ts');
const {createMazeObservation,refreshMazeKnowledge}=source('games/ai-maze-escape/src/ai/observation.ts');
const {updateBelief}=source('games/ai-maze-escape/src/ai/belief.ts');
const CONFIG={width:17,height:11,layoutId:'tideglass-ballast-v1',profile:'chambers',level:4,
 visibilityRadius:3,memoryTtl:2000,maxTicks:1800,noProgressTicks:300,intermissionTicks:12};
const SEED='ballast-authority-adversary-0';
const create=(options={})=>MazeRuntime.create(CONFIG,SEED,options);
function resign(e){const {checksum:_,...base}=e;e.checksum=checksum(base);return e;}
function corrupt(e){assert.throws(()=>restoreMazeRuntime(resign(e)),error=>error.code==='CORRUPT');}
function refresh(r){r.state=refreshMazeKnowledge(r.state).state;r.state.belief=updateBelief(r.state.belief,createMazeObservation(r.state),{maxCells:187,memoryTtl:2000});}
function act(r,action){const out=applyMazeAction(r.state,action,r.rng);assert.equal(out.accepted,true,out.reason);r.state=out.state;refresh(r);return out;}
function walk(r,target){const w=r.state.world,route=solveMaze(w,{start:r.state.explorer.cell,goal:target,
 blockedCells:[...w.blockedCells,...w.ballast.trolleys.map(t=>t.cell)],
 isEdgeBlocked:(a,b)=>w.doors.some(d=>!d.open&&((d.a===a&&d.b===b)||(d.a===b&&d.b===a)))});
 assert.ok(route);for(const cell of route.slice(1))act(r,{kind:'move',targetCell:cell});}

test('BA-01 a recomputed checksum cannot invent a simultaneous earned bridge latch',()=>{
 const r=create(),e=encodeMazeSnapshot(r);
 e.state.world.ballast.solved=true;e.state.world.doors[0].open=true;corrupt(e);
 const matchingCounters=encodeMazeSnapshot(r);matchingCounters.state.world.ballast.solved=true;
 matchingCounters.state.world.doors[0].open=true;matchingCounters.state.stats.doorsOpened=1;
 matchingCounters.state.adventure.experiments=7;corrupt(matchingCounters);
});

test('BA-02 unseen geometry and object memories cannot be invented at tick zero or after stationary waits',()=>{
 for(const waits of [0,20]){
  const r=create({policy:'wait-test'});for(let i=0;i<waits;i++)r.step();
  const e=encodeMazeSnapshot(r),s=e.state,p=s.world.ballast,b=s.adventure.ballast;
  s.discoveredCells=[...new Set([...s.discoveredCells,...p.railCells])].sort((a,b)=>a-b);
  b.railCells=[...p.railCells];
  b.trolleys=Object.fromEntries(p.trolleys.map(t=>[t.id,{...t,lastSeenTick:s.tick}]));
  b.plates=Object.fromEntries(p.plates.map(t=>[t.id,{...t,engaged:false,lastSeenTick:s.tick}]));
  corrupt(e);
 }
});

test('BA-02 immutable belief flags cannot label the starting cell as the hidden exit',()=>{
 const e=encodeMazeSnapshot(create());e.state.belief.cells[String(e.state.world.start)].exit=true;corrupt(e);
});

test('BA-03 a solid sounding trolley transmits noise while still blocking guardian movement',()=>{
 const fixture=JSON.parse(fs.readFileSync(path.join(root,'evidence/maze-3d/ballast-authority-2026-12-06/push-noise.fixture.json'),'utf8'));
 assert.equal(fixture.tick,9);assert.equal(fixture.adventure.lastNoise.cell,110);
 assert.equal(guardianSees(fixture.world,fixture.world.threats[0],fixture.explorer.cell,false),false);
 const out=stepMazeThreats(fixture),guardian=out.state.world.threats[0];
 assert.equal(guardian.brain.mode,'investigate');assert.equal(guardian.brain.lastKnownCell,110);
 assert.equal(guardian.brain.suspicion,65);assert.equal(guardian.brain.evidenceTick,9);
 assert.ok(!out.state.world.ballast.trolleys.some(t=>t.cell===guardian.cell));
 assert.ok(passageNeighbors(fixture.world,41).includes(guardian.cell),'approach the sound by an actual legal step');
 const tooFar=structuredClone(fixture);tooFar.adventure.lastNoise.strength=4;
 assert.equal(stepMazeThreats(tooFar).state.world.threats[0].brain.mode,'patrol');
 const sealed=structuredClone(fixture);
 for(const next of passageNeighbors(sealed.world,41))sealed.world.doors.push({id:`acoustic-test-${next}`,a:41,b:next,open:false,
  critical:false,requiredKeyId:null,temporaryUntilTick:null});
 assert.equal(stepMazeThreats(sealed).state.world.threats[0].brain.mode,'patrol','closed barriers still block propagation');
});

test('BA-04 imported obstacles cannot permanently remove a mandatory socket',()=>{
 const r=create(),e=encodeMazeSnapshot(r);e.state.world.blockedCells=[e.state.world.ballast.plates[0].cell];
 assert.equal(solveBallastWorld(e.state.world),null);corrupt(e);
});

test('earned release proof survives legal winch rewinds and remains private',()=>{
 const r=create();while(!r.state.world.ballast.solved&&r.state.tick<400)r.step();
 assert.equal(r.state.world.ballast.solved,true);
 const proof=structuredClone(r.state.world.ballast.releaseProof);assert.ok(proof.pushes.length>=5);
 assert.equal(JSON.stringify(createMazeObservation(r.state)).includes('releaseProof'),false);
 r.state.world.threats[0].active=false;walk(r,r.state.world.ballast.winch.cell);
 while(r.state.world.ballast.pushHistory.length){
  act(r,{kind:'interact',targetCell:r.state.explorer.cell});
  const restored=restoreMazeRuntime(encodeMazeSnapshot(r));
  assert.deepEqual(restored.state.world.ballast.releaseProof,proof);
  assert.equal(restored.state.world.doors[0].open,true);
 }
 assert.equal(r.state.world.ballast.pushHistory.length,0);
 assert.equal(r.state.world.ballast.plates.some(p=>r.state.world.ballast.trolleys.some(t=>t.cell===p.cell&&t.mass===p.requiredMass)),false);
 for(const mutate of [
  e=>e.state.world.ballast.releaseProof.tick=0,
  e=>e.state.world.ballast.releaseProof.pushes=[],
  e=>e.state.world.ballast.releaseProof.pushes[0].tick=1,
  e=>e.state.world.ballast.releaseProof.pushes.at(-1).to=e.state.world.start,
 ]){const e=encodeMazeSnapshot(r);mutate(e);corrupt(e);}
});

test('plausibility validation preserves genuine stale knowledge and safe dynamic obstacles',()=>{
 const r=create();while(Object.keys(r.state.adventure.ballast.trolleys).length<2&&r.state.tick<100)r.step();
 r.state.world.threats[0].active=false;walk(r,r.state.world.start);
 assert.ok(Object.values(r.state.adventure.ballast.trolleys).some(t=>!r.state.visibleCells.includes(t.cell)));
 assert.deepEqual(restoreMazeRuntime(encodeMazeSnapshot(r)).state,r.state);
 const w=r.state.world,reserved=new Set([w.start,w.exit,w.ballast.winch.cell,...w.checkpoints,
  ...w.ballast.railCells,...w.threats.map(t=>t.cell)]);
 const obstacle=Array.from({length:187},(_,cell)=>cell).find(cell=>!reserved.has(cell)&&!r.state.visibleCells.includes(cell));
 assert.ok(obstacle!==undefined);r.state.world.blockedCells=[obstacle];
 assert.ok(solveBallastWorld(r.state.world,r.state.explorer.cell));
 assert.deepEqual(restoreMazeRuntime(encodeMazeSnapshot(r)).state,r.state);
});

test('BA-04 a real mistaken push with a working return tether remains restorable',()=>{
 const r=create(),original=solveBallastWorld(r.state.world),first=original.actions.findIndex(a=>a.kind==='interact');
 // The dogleg still has a valid upper route. These legal floor obstructions
 // remove the actor's pushing stances at the lower siding, not its tether.
 r.state.world.blockedCells=[111,127];r.state.world.threats[0].active=false;refresh(r);
 assert.ok(solveBallastWorld(r.state.world));
 for(const action of original.actions.slice(0,first+1))act(r,action);
 assert.equal(r.state.world.ballast.trolleys.find(t=>t.id==='amber-trolley').cell,110);
 assert.equal(solveBallastWorld(r.state.world,r.state.explorer.cell),null,'ordinary pushing is now deadlocked');
 assert.equal(hasRecoverableBallastSolution(r.state.world,r.state.explorer.cell),true);
 const restored=restoreMazeRuntime(encodeMazeSnapshot(r));assert.deepEqual(restored.state,r.state);
 walk(r,r.state.world.ballast.winch.cell);
 if(!r.state.adventure.ballast.winch.instructionsRead)act(r,{kind:'interact',targetCell:r.state.explorer.cell});
 const returned=act(r,{kind:'interact',targetCell:r.state.explorer.cell});
 assert.ok(returned.events.some(e=>e.type==='ballast-returned'&&e.data.from===110&&e.data.to===93));
 assert.ok(solveBallastWorld(r.state.world,r.state.explorer.cell));
 assert.deepEqual(restoreMazeRuntime(encodeMazeSnapshot(r)).state,r.state);
 while(!r.state.result&&r.state.tick<400)r.step();assert.equal(r.state.result?.reason,'escape');
});
