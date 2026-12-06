'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {MazeRuntime}=require('../../dist/games/ai-maze-escape/src/runtime/run.js');
const {encodeMazeSnapshot,restoreMazeRuntime}=require('../../dist/games/ai-maze-escape/src/persistence/snapshot.js');
const {checksum}=require('../../dist/packages/replay/src/index.js');
const {applyMazeAction}=require('../../dist/games/ai-maze-escape/src/rules/step.js');
const {createMazeObservation,refreshMazeKnowledge}=require('../../dist/games/ai-maze-escape/src/ai/observation.js');
const {chooseMazeAction}=require('../../dist/games/ai-maze-escape/src/ai/policy.js');
const {updateBelief}=require('../../dist/games/ai-maze-escape/src/ai/belief.js');
const {solveMaze,passageNeighbors}=require('../../dist/games/ai-maze-escape/src/generation/solver.js');
const {solveBallastWorld}=require('../../dist/games/ai-maze-escape/src/adventure/ballast-solver.js');
const {searchBallast}=require('../../dist/games/ai-maze-escape/src/adventure/ballast-search.js');
const {validateMazeContent}=require('../../dist/games/ai-maze-escape/src/generation/content.js');
const {stepMazeThreats}=require('../../dist/games/ai-maze-escape/src/threats/step.js');
const {recoverAdventure}=require('../../dist/games/ai-maze-escape/src/adventure/interactions.js');
const {buildMazeRenderSnapshot}=require('../../dist/games/ai-maze-escape/src/presentation/snapshot.js');
const CONFIG={width:17,height:11,layoutId:'tideglass-ballast-v1',profile:'chambers',level:4,
 visibilityRadius:3,memoryTtl:2000,maxTicks:1800,noProgressTicks:300,intermissionTicks:12};
const create=(seed='ballast-first-light')=>MazeRuntime.create(CONFIG,seed);
function refresh(r){r.state=refreshMazeKnowledge(r.state).state;r.state.belief=updateBelief(r.state.belief,createMazeObservation(r.state),{maxCells:187,memoryTtl:2000});}
function act(r,action){const out=applyMazeAction(r.state,action,r.rng);assert.equal(out.accepted,true,out.reason);r.state=out.state;refresh(r);return out;}
function walk(r,target){
 const w=r.state.world,route=solveMaze(w,{start:r.state.explorer.cell,goal:target,
  blockedCells:[...w.blockedCells,...w.ballast.trolleys.map(t=>t.cell)],
  isEdgeBlocked:(a,b)=>w.doors.some(d=>!d.open&&((d.a===a&&d.b===b)||(d.a===b&&d.b===a)))});
 assert.ok(route,`unreachable test stance ${target}`);for(const cell of route.slice(1))act(r,{kind:'move',targetCell:cell});
}
function resign(e){const {checksum:_,...base}=e;e.checksum=checksum(base);return e;}

test('ballast chapter is an explicit separate spatial mechanism with solid weighted trolleys',()=>{
 const r=create(),w=r.state.world;
 assert.equal(w.layoutId,CONFIG.layoutId);
 assert.equal(w.adventure,undefined,'does not disguise another rotor puzzle');
 assert.equal(w.ballast.trolleys.length,2);
 assert.equal(w.ballast.plates.length,2);
 assert.ok(w.ballast.railCells.length>=8);
 assert.equal(w.ballast.solved,false);
 assert.equal(w.doors[0].open,false);
 assert.deepEqual(w.ballast.trolleys.map(t=>t.mass).sort(),[1,2]);
});

test('Pip autonomously learns the hall and completes real spatial pushes',()=>{
 const r=create('ballast-policy-first');
 while(!r.state.result&&r.state.tick<700)r.step();
 assert.equal(r.state.result?.reason,'escape',`${r.state.tick}: ${r.state.ai.explanation}`);
 assert.ok(r.events.some(e=>e.type==='ballast-instructions-read'));
 assert.ok(r.events.filter(e=>e.type==='ballast-pushed').length>=4);
 assert.ok(r.events.some(e=>e.type==='ballast-bridge-opened'));
});

test('ballast snapshot restores its physical loads, learned map and subsequent decisions',()=>{
 const r=create('ballast-restore-first');
 while(!r.events.some(e=>e.type==='ballast-pushed')&&r.state.tick<200)r.step();
 const restored=restoreMazeRuntime(encodeMazeSnapshot(r));
 for(let i=0;i<18;i++){r.step();restored.step();assert.equal(checksum(restored.state),checksum(r.state));}
 assert.deepEqual(restored.events,r.events);
});

test('rail grammars have varied physical solutions with necessary changes of pushing side',()=>{
 const variants=new Set(),grammars=new Set();
 for(let i=0;i<25;i++){
  const r=create(`ballast-corpus-${i}`),w=r.state.world,p=w.ballast,solution=solveBallastWorld(w);
  assert.equal(validateMazeContent(w).valid,true);assert.ok(solution);assert.ok(solution.pushes>=5);
  assert.ok(solution.expansions<=1800);variants.add(p.variant);grammars.add(p.grammar);
  const occupied=new Map(p.trolleys.map(t=>[t.id,t.cell]));let actor=w.start;const vectors=new Set(),ids=new Set();
  for(const action of solution.actions){
   if(action.kind==='interact'){
    const entry=[...occupied.entries()].find(([,cell])=>cell===action.targetCell);assert.ok(entry);
    const delta=action.targetCell-actor;assert.ok([1,-1,w.width,-w.width].includes(delta));
    vectors.add(delta);ids.add(entry[0]);occupied.set(entry[0],action.targetCell+delta);
   }
   actor=action.targetCell;
  }
  assert.equal(ids.size,2);assert.ok(vectors.size>=2,'solution requires more than one pushing axis');
 }
 assert.equal(grammars.size,3);assert.equal(variants.size,12);
});

test('trolleys block walking, require a real pushing side and reject occupied destinations atomically',()=>{
 const r=create(),w=r.state.world,p=w.ballast,solution=solveBallastWorld(w);
 const firstPush=solution.actions.findIndex(a=>a.kind==='interact');
 for(const action of solution.actions.slice(0,firstPush))act(r,action);
 const target=solution.actions[firstPush].targetCell,actor=r.state.explorer.cell,to=target+(target-actor);
 const old=checksum(r.state);
 assert.equal(applyMazeAction(r.state,{kind:'move',targetCell:target},r.rng).accepted,false);
 assert.equal(checksum(r.state),old);
 const occupied=structuredClone(r.state);occupied.world.threats[0].cell=to;
 const denied=applyMazeAction(occupied,{kind:'interact',targetCell:target},r.rng);
 assert.equal(denied.accepted,false);assert.equal(denied.reason,'trolley-destination-occupied');
 assert.equal(checksum(denied.state),checksum(occupied));
 const out=act(r,{kind:'interact',targetCell:target});
 assert.equal(r.state.explorer.cell,target);assert.ok(r.state.world.ballast.trolleys.some(t=>t.cell===to));
 const event=out.events.find(e=>e.type==='ballast-pushed');
 assert.deepEqual([event.data.actorFrom,event.data.actorTo,event.data.from,event.data.to],[actor,target,target,to]);
 const distant=applyMazeAction(r.state,{kind:'interact',targetCell:r.state.world.ballast.winch.cell},r.rng);
 assert.equal(distant.accepted,false);assert.equal(checksum(distant.state),checksum(r.state));
});

test('a mistaken push can be unwound only through actual one-cell winch cranks',()=>{
 const r=create('ballast-winch-recovery');r.state.world.threats[0].active=false;
 const initial=r.state.world.ballast.trolleys.map(t=>({id:t.id,cell:t.cell}));
 walk(r,r.state.world.ballast.winch.cell);act(r,{kind:'interact',targetCell:r.state.explorer.cell});
 const w=r.state.world,p=w.ballast,neighbors=new Map(Array.from({length:187},(_,cell)=>[cell,
  passageNeighbors(w,cell).filter(next=>!w.doors.some(d=>!d.open&&((d.a===cell&&d.b===next)||(d.a===next&&d.b===cell))))]));
 const wrong=searchBallast({width:17,currentCell:r.state.explorer.cell,neighbors,railCells:p.railCells,trolleys:p.trolleys,
  plates:p.plates.map(plate=>({...plate,requiredMass:3-plate.requiredMass}))});
 assert.equal(wrong.status,'solved');for(const action of wrong.actions)act(r,action);
 assert.equal(r.state.world.ballast.solved,false,'wrong-weight loading is legal and does not release the bridge');
 assert.ok(r.state.world.ballast.plates.every(plate=>r.state.world.ballast.trolleys.some(t=>t.cell===plate.cell&&t.mass!==plate.requiredMass)));
 const mistaken=restoreMazeRuntime(encodeMazeSnapshot(r));
 while(!mistaken.state.result&&mistaken.state.tick<700)mistaken.step();
 assert.equal(mistaken.state.result?.reason,'escape','agent replans from a real mistaken arrangement');
 assert.ok(r.state.world.ballast.pushHistory.length>=4);
 walk(r,r.state.world.ballast.winch.cell);
 const last=r.state.world.ballast.pushHistory.at(-1),blocked=structuredClone(r.state);
 blocked.world.threats[0].active=true;blocked.world.threats[0].cell=last.from;
 const bad=applyMazeAction(blocked,{kind:'interact',targetCell:blocked.explorer.cell},r.rng);
 assert.equal(bad.accepted,false);assert.equal(bad.reason,'return-destination-occupied');
 assert.equal(checksum(bad.state),checksum(blocked));
 const beforeActor=r.state.explorer.cell;
 while(r.state.world.ballast.pushHistory.length){
  const length=r.state.world.ballast.pushHistory.length,out=act(r,{kind:'interact',targetCell:beforeActor});
  const returned=out.events.find(e=>e.type==='ballast-returned');assert.ok(returned);
  assert.ok(passageNeighbors(r.state.world,returned.data.from).includes(returned.data.to));
  assert.equal(r.state.world.ballast.pushHistory.length,length-1,'exactly one displacement per crank');
  assert.equal(r.state.explorer.cell,beforeActor,'the actor cranks at the winch');
 }
 assert.deepEqual(r.state.world.ballast.trolleys.map(t=>({id:t.id,cell:t.cell})),initial);
 assert.equal(r.state.adventure.ballast.returnTrail.length,0);
 assert.equal(restoreMazeRuntime(encodeMazeSnapshot(r)).state.world.ballast.pushHistory.length,0);
 while(!r.state.result&&r.state.tick<700)r.step();assert.equal(r.state.result?.reason,'escape');
});

test('every rail arrangement retains a physical walking route to the return winch',()=>{
 const checked=new Set();
 for(let seed=0;checked.size<3&&seed<24;seed++){
  const w=create(`ballast-corpus-${seed}`).state.world,p=w.ballast;if(checked.has(p.grammar))continue;checked.add(p.grammar);
  const withoutLoads=solveMaze(w,{start:w.start,goal:p.winch.cell});assert.ok(withoutLoads);
  const hall=p.landmarks.find(l=>l.style==='ballast').cells;
  for(const a of p.railCells)for(const b of p.railCells){if(a===b)continue;
   for(const start of [w.start,...hall.filter(c=>c!==a&&c!==b)])assert.ok(solveMaze(w,{start,goal:p.winch.cell,blockedCells:[a,b],
    isEdgeBlocked:(x,y)=>w.doors.some(d=>!d.open&&((d.a===x&&d.b===y)||(d.a===y&&d.b===x)))}),`${p.grammar}: ${start} behind ${a},${b}`);
  }
 }
 assert.equal(checked.size,3);
});

test('guardian movement and checkpoint recovery cannot overlap a solid trolley',()=>{
 const r=create(),s=structuredClone(r.state),p=s.world.ballast,crate=p.trolleys[0];
 const from=passageNeighbors(s.world,crate.cell).find(c=>!p.trolleys.some(t=>t.cell===c));
 const g=s.world.threats[0];g.cell=from;g.brain.mode='investigate';g.brain.lastKnownCell=crate.cell;
 g.brain.evidenceTick=3;s.tick=3;s.adventure.lastNoise=null;s.explorer.cell=s.world.start;
 const stepped=stepMazeThreats(s);assert.ok(!stepped.state.world.ballast.trolleys.some(t=>t.cell===stepped.state.world.threats[0].cell));
 s.world.checkpoints.push(crate.cell);s.adventure.checkpointCell=crate.cell;s.discoveredCells.push(crate.cell);
 const recovered=recoverAdventure(s);
 assert.ok(!p.trolleys.some(t=>t.cell===recovered.state.explorer.cell));
 assert.deepEqual(recovered.state.adventure.ballast,s.adventure.ballast,'setback retains learned objects and own push history');
 assert.ok(recovered.events.some(e=>e.type==='checkpoint-recovery'));
});

test('identical public inputs decide identically despite changed private ballast and guardian truth',()=>{
 const r=create('ballast-hidden-invariance'),s=r.state,o=createMazeObservation(s),publicState=buildMazeRenderSnapshot(s);
 assert.equal(o.exitCell,null);assert.equal(o.adventure.ballast.trolleys.length,0);
 const changed=structuredClone(s);changed.seed='different-hidden-seed';changed.world.ballast.variant=11;
 changed.world.ballast.trolleys[0].cell=changed.world.ballast.railCells.at(-1);
 changed.world.ballast.plates.reverse();changed.world.ballast.pushHistory.push({id:'private',from:1,to:2,actorFrom:0,tick:99});
 changed.world.threats[0].route.reverse();changed.world.threats[0].brain.facing*=-1;
 changed.world.threats[0].brain.lastKnownCell=changed.world.exit;
 assert.deepEqual(createMazeObservation(changed),o);
 assert.deepEqual(chooseMazeAction(changed,o,s.belief),chooseMazeAction(s,o,s.belief));
 assert.deepEqual(buildMazeRenderSnapshot(changed).adventure,publicState.adventure);
 const text=JSON.stringify(publicState.adventure);
 for(const privateKey of ['variant','grammar','pushHistory','returnTrail','patrolCursor','homeCell','lastKnownCell'])assert.equal(text.includes(privateKey),false);
});

test('public object memory stays stale offscreen and the search stops at its declared budget',()=>{
 const r=create('ballast-memory');while(r.state.adventure.ballast.trolleys&&Object.keys(r.state.adventure.ballast.trolleys).length<2&&r.state.tick<100)r.step();
 const s=structuredClone(r.state),known=Object.values(s.adventure.ballast.trolleys)[0];assert.ok(known);
 s.explorer.cell=s.world.start;s.explorer.route.push(s.world.start);s.visibleCells=[s.world.start];
 const moved=s.world.ballast.trolleys.find(t=>t.id===known.id);moved.cell=s.world.ballast.railCells.find(c=>c!==known.cell);
 const {refreshAdventureKnowledge}=require('../../dist/games/ai-maze-escape/src/adventure/knowledge.js');refreshAdventureKnowledge(s);
 assert.deepEqual(s.adventure.ballast.trolleys[known.id],known);
 const p=r.state.world.ballast,w=r.state.world,graph=new Map(Array.from({length:187},(_,cell)=>[cell,passageNeighbors(w,cell)]));
 const limited=searchBallast({width:17,currentCell:w.start,neighbors:graph,railCells:p.railCells,trolleys:p.trolleys,plates:p.plates},1);
 assert.equal(limited.status,'budget');assert.equal(limited.expansions,1);assert.deepEqual(limited.actions,[]);
});

test('resigned malformed ballast saves fail before restoring impossible geometry or knowledge',()=>{
 const r=create();for(let i=0;i<18;i++)r.step();
 for(const mutate of [
  e=>e.state.world.ballast.railCells.pop(),
  e=>e.state.world.ballast.trolleys[0].cell=e.state.world.start,
  e=>e.state.adventure.ballast.returnTrail.push({id:'invented',from:1,to:2,actorFrom:0,tick:1}),
  e=>e.state.world.doors[0].open=true,
  e=>e.state.adventure.ballast.winch={id:'return-winch',cell:e.state.world.exit,instructionsRead:true},
 ]){const envelope=encodeMazeSnapshot(r);mutate(envelope);assert.throws(()=>restoreMazeRuntime(resign(envelope)),error=>error.code==='CORRUPT');}
});

test('a finite varied corpus completes using authoritative pushes, bounded planning and real movement',()=>{
 let guardianResponses=0;const grammars=new Set();
 for(let i=0;i<25;i++){
  const r=create(`ballast-corpus-${i}`);grammars.add(r.state.world.ballast.grammar);
  while(!r.state.result&&r.state.tick<700){
   const before=r.state.explorer.cell,prior=r.state.ai.nodeExpansions;
   r.step();assert.ok(r.state.ai.nodeExpansions-prior<=2000,'bounded search plus one short walking search');
   if(before!==r.state.explorer.cell){
    const recovery=r.events.some(e=>e.tick===r.state.tick&&e.type==='checkpoint-recovery');
    assert.ok(recovery||passageNeighbors(r.state.world,before).includes(r.state.explorer.cell),'no silent actor teleport');
   }
   assert.ok(!r.state.world.ballast.trolleys.some(t=>t.cell===r.state.explorer.cell));
  }
  assert.equal(r.state.result?.reason,'escape',`seed ${i}: ${r.state.ai.explanation}`);
  assert.ok(r.events.filter(e=>e.type==='ballast-pushed').length>=4);
  assert.equal(r.events.some(e=>e.type==='mechanism-turned'),false);
  assert.equal(r.events.filter(e=>e.type==='ballast-bridge-opened').length,1);
  assert.equal(restoreMazeRuntime(encodeMazeSnapshot(r)).state.result.reason,'escape');
  guardianResponses+=r.events.filter(e=>e.type==='guardian-lantern-parry'||e.type==='checkpoint-recovery').length;
 }
 assert.equal(grammars.size,3);assert.ok(guardianResponses>0,'exercise real guardian responses without requiring a forced capture');
});

test('limited visibility retains a chosen retreat instead of repeating the same guardian capture',()=>{
 const r=MazeRuntime.create({...CONFIG,visibilityRadius:1},'ballast-held-out-6');
 while(!r.state.result&&r.state.tick<400)r.step();
 assert.equal(r.state.result?.reason,'escape',`${r.state.tick}: ${r.state.ai.explanation}`);
 assert.ok(r.state.adventure.recoveries<12,'recovery must revise the repeated approach');
});

test('held-out visibility configurations complete with deterministic restore through live setbacks',()=>{
 let setbacks=0;
 for(const radius of [1,2,4])for(let i=0;i<8;i++){
  const r=MazeRuntime.create({...CONFIG,visibilityRadius:radius},`ballast-held-out-${i}`);
  let restored=restoreMazeRuntime(encodeMazeSnapshot(r));
  while(!r.state.result&&r.state.tick<400){
   r.step();restored.step();assert.equal(checksum(restored.state),checksum(r.state),`radius ${radius}, seed ${i}, tick ${r.state.tick}`);
   if(r.state.tick%13===0)restored=restoreMazeRuntime(encodeMazeSnapshot(r));
  }
  assert.equal(r.state.result?.reason,'escape',`radius ${radius}, seed ${i}`);
  assert.deepEqual(restored.events,r.events);setbacks+=r.state.adventure.recoveries;
 }
 assert.ok(setbacks>0,'held-out limited vision exercises retained knowledge after actual captures');
});
