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
