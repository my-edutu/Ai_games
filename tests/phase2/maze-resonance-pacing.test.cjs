'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {chooseAdventureAction}=require('../../dist/games/ai-maze-escape/src/ai/adventure-policy.js');

// A fully learned detour: the guardian's side of the room is separated from
// Pip's next step by an observed wall. The objective is a real unread plaque.
// Tests supply public observation and belief only; no world or seed exists.
function observationFixture(){
 const cells={};
 const connect=(a,b)=>{
  for(const n of [a,b])cells[n]??={cell:n,neighbors:[],lastSeenTick:10,confidencePermille:1000,visits:1,
   trap:false,blocked:false,checkpoint:false,clue:n===2,exit:false};
  cells[a].neighbors.push(b);cells[b].neighbors.push(a);
 };
 for(const edge of [[6,7],[7,2],[6,11],[11,12],[12,13],[13,14],[14,9]])connect(...edge);
 const belief={schemaVersion:1,cells,doors:{},keys:{},threats:{},frontiers:[],revision:10,lastUpdatedTick:10};
 const observation={schemaVersion:1,tick:10,currentCell:6,visibleCells:Object.keys(cells).map(Number),rememberedCells:[],
  cells:Object.values(cells).map(c=>({...c,visible:true})),doors:[],keys:[],
  threats:[{id:'threat-1',cell:9,lastSeenTick:10,mode:'search',alert:70}],inventory:[],health:1,timeRemaining:100,
  exitCell:null,recentCells:[6],adventure:{version:1,title:'Test room',dials:[],
   inscriptions:[{id:'plaque',cell:2,title:'A discovered plaque',read:false}],landmarks:[],coverCells:[6],
   bridge:null,checkpointCell:6,recoveries:0,failedCoverCells:[],hidden:true,
   activity:{kind:'hide',cell:6,tick:10,label:'Concealed'},experiments:0,dangerMemory:[]}};
 return{observation,belief,connect};
}

test('Pip advances toward a discovered objective through a known screened route while the guardian searches',()=>{
 const {observation,belief}=observationFixture();
 const decision=chooseAdventureAction(observation,belief,5);
 assert.equal(decision.action.kind,'move');assert.equal(decision.action.targetCell,7);
 assert.equal(decision.targetCell,2);assert.deepEqual(decision.plannedPath,[6,7,2]);
 assert.match(decision.intent.explanation,/current view/);
});

test('a missing sightline observation is not treated as an imaginary sheltering wall',()=>{
 const {observation,belief}=observationFixture();
 belief.cells[9].neighbors.push(8); // The corridor continues into an unknown cell.
 assert.equal(chooseAdventureAction(observation,belief,5).action.kind,'wait');
});

test('a closed learned door and a recent unseen guardian still prevent unsafe egress',()=>{
 const door=observationFixture();
 door.belief.doors.block={id:'block',a:6,b:7,open:false,requiredKeyId:null,lastSeenTick:10};
 assert.equal(chooseAdventureAction(door.observation,door.belief,5).action.kind,'wait');
 const memory=observationFixture();
 memory.observation.adventure.dangerMemory.push({id:'unseen',cell:7,tick:9,mode:'pursue'});
 assert.equal(chooseAdventureAction(memory.observation,memory.belief,5).action.kind,'wait');
});

test('Pip keeps cover when the route enters a known open guardian sightline',()=>{
 const {observation,belief,connect}=observationFixture();connect(17,12);connect(12,7);
 observation.threats[0].cell=17;
 assert.equal(chooseAdventureAction(observation,belief,5).action.kind,'wait');
});

test('an apparent opportunity does not repeat the immediately observed two-cell oscillation',()=>{
 const {observation,belief}=observationFixture();observation.recentCells=[6,7,6];
 assert.equal(chooseAdventureAction(observation,belief,5).action.kind,'wait');
});

test('a blocked concrete objective does not justify leaving useful cover toward an unrelated frontier',()=>{
 const {observation,belief}=observationFixture();
 belief.doors.block={id:'block',a:6,b:7,open:false,requiredKeyId:null,lastSeenTick:10};
 belief.cells[12].neighbors.push(17);belief.frontiers=[17];
 assert.equal(chooseAdventureAction(observation,belief,5).action.kind,'wait');
});

test('a visible stun does not authorize noisy work or an immediate return within the guardian’s reach',()=>{
 const {observation,belief}=observationFixture();
 observation.adventure.hidden=false;observation.adventure.coverCells=[];
 observation.adventure.inscriptions[0].cell=6;
 observation.threats[0]={id:'threat-1',cell:7,lastSeenTick:10,mode:'stunned',alert:0};
 const retreat=chooseAdventureAction(observation,belief,5);
 assert.equal(retreat.action.kind,'move');assert.equal(retreat.action.targetCell,11);
 observation.currentCell=11;observation.recentCells=[6,11];
 assert.equal(chooseAdventureAction(observation,belief,5).action.kind,'wait','do not return to the same risky worksite while the body remains there');
 observation.threats[0]={id:'threat-1',cell:9,lastSeenTick:11,mode:'patrol',alert:0};
 const resume=chooseAdventureAction(observation,belief,5);
 assert.equal(resume.action.kind,'move');assert.equal(resume.action.targetCell,6,'return when an actual observation clears the worksite');
});

test('a known closed barrier can separate an interaction from a stunned guardian',()=>{
 const {observation,belief}=observationFixture();
 observation.adventure.hidden=false;observation.adventure.coverCells=[];
 observation.adventure.inscriptions[0].cell=6;
 observation.threats[0]={id:'threat-1',cell:7,lastSeenTick:10,mode:'stunned',alert:0};
 belief.doors.barrier={id:'barrier',a:6,b:7,open:false,requiredKeyId:null,lastSeenTick:10};
 assert.equal(chooseAdventureAction(observation,belief,5).action.kind,'interact');
});

test('losing sight of an unresolved threat does not cancel an already chosen safe cover approach',()=>{
 const {observation,belief,connect}=observationFixture();connect(11,16);connect(12,7);
 observation.currentCell=12;observation.recentCells=[7,12];observation.threats=[];
 observation.adventure.hidden=false;observation.adventure.coverCells=[6,16];
 observation.adventure.dangerMemory=[{id:'threat-1',cell:9,tick:9,mode:'search'}];
 const intent={mode:'evading-threat',targetCell:16};
 const continuing=chooseAdventureAction(observation,belief,5,intent);
 assert.equal(continuing.action.kind,'move');assert.equal(continuing.action.targetCell,11);
 assert.equal(continuing.targetCell,16,'finish the chosen shelter approach instead of reversing toward the old objective');
 observation.threats=[{id:'threat-1',cell:9,lastSeenTick:10,mode:'patrol',alert:0}];
 observation.adventure.dangerMemory=[{id:'threat-1',cell:9,tick:10,mode:'patrol'}];
 assert.equal(chooseAdventureAction(observation,belief,5,intent).action.targetCell,7,'a new observed calm patrol can release the retreat plan');
});

test('a remembered threat blocking the known task cannot hand control to generic exploration',()=>{
 const {observation,belief}=observationFixture();
 observation.threats=[];
 observation.adventure.dangerMemory=[{id:'threat-1',cell:7,tick:9,mode:'search'}];
 const blocked=chooseAdventureAction(observation,belief,5);
 assert.ok(blocked,'the adventure must retain its actual task instead of returning null');
 assert.equal(blocked.action.kind,'wait');
 observation.tick=24;
 const reassess=chooseAdventureAction(observation,belief,5);
 assert.equal(reassess.action.kind,'move');assert.equal(reassess.action.targetCell,7,
  'the bounded sighting memory must not create a permanent wait');
});

test('an obstructed task can be approached along its learned safe prefix to obtain a fresh observation',()=>{
 const {observation,belief}=observationFixture();
 observation.threats=[];
 observation.adventure.inscriptions[0].cell=9;
 observation.adventure.dangerMemory=[{id:'threat-1',cell:9,tick:9,mode:'search'}];
 const decision=chooseAdventureAction(observation,belief,5);
 assert.ok(decision);assert.equal(decision.action.kind,'move');
 assert.equal(decision.action.targetCell,11);
 assert.deepEqual(decision.plannedPath,[6,11,12,13],
  'stop at a known observation point before the remembered guardian and its reach');
 assert.equal(decision.targetCell,13);
});

test('recent danger does not suppress legitimate frontier exploration when no concrete task is known',()=>{
 const {observation,belief}=observationFixture();
 observation.threats=[];observation.adventure.inscriptions=[];
 observation.adventure.dangerMemory=[{id:'threat-1',cell:7,tick:9,mode:'search'}];
 belief.cells[12].neighbors.push(17);belief.frontiers=[17];
 const decision=chooseAdventureAction(observation,belief,5);
 assert.equal(decision.action.kind,'move');assert.equal(decision.action.targetCell,11);
 assert.equal(decision.targetCell,17);
});

test('blocked work beside a stunned guardian is reassessed from cover instead of an exposed corridor',()=>{
 const {observation,belief,connect}=observationFixture();
 connect(7,8);connect(8,3);
 observation.adventure.hidden=false;observation.adventure.coverCells=[11];
 observation.adventure.inscriptions[0].cell=3;
 observation.threats=[{id:'threat-1',cell:8,lastSeenTick:10,mode:'stunned',alert:0}];
 const decision=chooseAdventureAction(observation,belief,5);
 assert.equal(decision.action.kind,'move');assert.equal(decision.action.targetCell,11);
 assert.equal(decision.targetCell,11);
});

test('a cover approach cannot cross an observed open guardian sightline merely because cover is nearby',()=>{
 const {observation,belief,connect}=observationFixture();connect(7,8);connect(8,9);
 observation.adventure.hidden=false;observation.adventure.coverCells=[2];
 observation.adventure.inscriptions=[];
 const decision=chooseAdventureAction(observation,belief,5);
 assert.equal(decision.action.kind,'move');assert.equal(decision.action.targetCell,11,
  'the turn away from the sightline is available; the route through exposed cell7 is not safe shelter');
});

test('a recovery beside the same visible stunned body permits an immediate physical step away',()=>{
 const {observation,belief}=observationFixture();
 observation.adventure.hidden=false;observation.adventure.coverCells=[];
 observation.threats=[{id:'threat-1',cell:6,lastSeenTick:10,mode:'stunned',alert:0}];
 const decision=chooseAdventureAction(observation,belief,5);
 assert.equal(decision.action.kind,'move');
 assert.ok([7,11].includes(decision.action.targetCell),
  'a conservative reach buffer cannot imprison Pip on the guardian’s own cell');
});

test('arrival at cover and a subsequent wait cannot indefinitely suppress a learned observation approach',()=>{
 const {observation,belief}=observationFixture();
 observation.threats=[];observation.recentCells=[11,6];
 observation.adventure.inscriptions[0].cell=9;
 observation.adventure.dangerMemory=[{id:'threat-1',cell:9,tick:9,mode:'search'}];
 for(const targetCell of [6,null]){
  const decision=chooseAdventureAction(observation,belief,5,{mode:'evading-threat',targetCell});
  assert.equal(decision.action.kind,'move');assert.equal(decision.action.targetCell,11);
  assert.deepEqual(decision.plannedPath,[6,11,12,13]);
 }
});

test('an unfinished legal cover approach still resists reversing back toward unresolved danger',()=>{
 const {observation,belief}=observationFixture();
 observation.threats=[];observation.recentCells=[11,6];
 observation.adventure.coverCells=[6,2];observation.adventure.inscriptions[0].cell=9;
 observation.adventure.dangerMemory=[{id:'threat-1',cell:9,tick:9,mode:'search'}];
 const decision=chooseAdventureAction(observation,belief,5,{mode:'evading-threat',targetCell:2});
 assert.equal(decision.action.kind,'move');assert.equal(decision.action.targetCell,7);
 assert.equal(decision.targetCell,2,'the chosen shelter is still ahead and its approach is legal');
});

test('a failed hiding place remains legal transit while real walls and closed doors remain impassable',()=>{
 const setup=()=>{
  const f=observationFixture();
  f.observation.adventure.hidden=false;f.observation.adventure.coverCells=[11];
  f.observation.adventure.failedCoverCells=[11];f.observation.adventure.inscriptions[0].cell=9;
  f.observation.threats=[{id:'threat-1',cell:7,lastSeenTick:10,mode:'stunned',alert:0}];
  return f;
 };
 const transit=setup(),decision=chooseAdventureAction(transit.observation,transit.belief,5);
 assert.equal(decision.action.kind,'move');assert.equal(decision.action.targetCell,11);
 assert.equal(decision.targetCell,9,'cross the floor toward the plaque; do not select it as a hiding destination');
 const solid=setup();solid.belief.cells[11].blocked=true;
 assert.equal(chooseAdventureAction(solid.observation,solid.belief,5).action.kind,'wait');
 const closed=setup();closed.belief.doors.barrier={id:'barrier',a:6,b:11,open:false,requiredKeyId:null,lastSeenTick:10};
 assert.equal(chooseAdventureAction(closed.observation,closed.belief,5).action.kind,'wait');
});

test('failed hiding memory still excludes that alcove when choosing a hiding destination',()=>{
 const {observation,belief}=observationFixture();
 observation.adventure.hidden=false;observation.adventure.inscriptions=[];
 observation.adventure.coverCells=[11,2];observation.adventure.failedCoverCells=[11];
 const decision=chooseAdventureAction(observation,belief,5);
 assert.equal(decision.action.kind,'move');assert.equal(decision.targetCell,2);
 assert.equal(decision.action.targetCell,7,'use the still-valid shelter instead of the closer failed hiding place');
});

test('an unreachable highest-ranked escape neighbor cannot discard the remaining legal choices',()=>{
 for(const known of [false,true]){
  const {observation,belief,connect}=observationFixture();
  observation.adventure.hidden=false;observation.adventure.coverCells=[];observation.adventure.inscriptions=[];
  if(known){connect(6,5);belief.cells[5].visits=0;}else belief.cells[6].neighbors.push(5);
  belief.doors.barrier={id:'barrier',a:6,b:5,open:false,requiredKeyId:null,lastSeenTick:10};
  const decision=chooseAdventureAction(observation,belief,5);
  assert.ok(decision,'retain adventure control after rejecting the unreachable candidate');
  assert.equal(decision.action.kind,'move');assert.equal(decision.action.targetCell,11);
 }
});

test('if every escape choice is physically blocked the adventure deliberately waits instead of returning null',()=>{
 const {observation,belief}=observationFixture();
 observation.adventure.hidden=false;observation.adventure.coverCells=[];observation.adventure.inscriptions=[];
 belief.cells[6].neighbors.push(5);belief.cells[7].blocked=true;belief.cells[11].blocked=true;
 belief.doors.barrier={id:'barrier',a:6,b:5,open:false,requiredKeyId:null,lastSeenTick:10};
 const decision=chooseAdventureAction(observation,belief,5);
 assert.ok(decision);assert.equal(decision.action.kind,'wait');
});
