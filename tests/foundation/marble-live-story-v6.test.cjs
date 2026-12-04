'use strict';

const test=require('node:test');
const assert=require('node:assert/strict');
const {productionFunction}=require('./helpers/marble-three.cjs');
const recorded=require('./fixtures/marble-single-finalist-candidate04.json');
const copy=productionFunction('competitionCopy',{
  BIOME_BROADCAST:{championship:{subtitle:'Two marbles. One championship.'},'final-four':{subtitle:'Four contenders. Two places in the final.'}},
  ROUND_LABELS:{championship:'Championship final','final-four':'Semifinal'},
},'app.js');

test('actual one-entrant final identifies the lone survivor without prematurely awarding a title',()=>{
  const state=structuredClone(recorded.snapshot),before=JSON.stringify(state);
  const result=copy(state);
  assert.equal(state.result,null);
  assert.equal(state.round.entrantCount,1);
  assert.equal(result.name,'Final survivor');
  assert.match(result.qualification,/One finalist remains/);
  assert.equal(result.subtitle,'Wave reaches the final alone. The other contenders are out.');
  assert.doesNotMatch(result.subtitle,/wins|champion|two marbles/i);
  assert.equal(JSON.stringify(state),before);
});

test('semifinal copy describes the real population and maximum available places',()=>{
  const state=structuredClone(recorded.snapshot);
  state.round={...state.round,index:3,entrantCount:8,quota:4};state.arena.archetype='final-four';
  assert.equal(copy(state).subtitle,'8 contenders. Up to 4 places in the final.');
  state.round.entrantCount=3;state.round.quota=2;
  assert.equal(copy(state).subtitle,'3 contenders. Up to 2 places in the final.');
});

test('physical decider explains the actual finish tie or deadline, and never invents a tie',()=>{
  const state=structuredClone(recorded.snapshot);
  state.round={...state.round,entrantCount:2,isTiebreak:true,tiebreakReason:'finish'};
  assert.equal(copy(state).subtitle,'An exact dead heat. One physical decider.');
  state.round.tiebreakReason='timeout';
  assert.equal(copy(state).subtitle,'The clock expired. One physical decider.');
  assert.equal(copy(state).name,'Sudden-death final');
});

test('the title remains conditional on the official terminal result',()=>{
  const state=structuredClone(recorded.snapshot);
  state.lifecycle='intermission';state.round.introRemaining=0;
  state.result={kind:'no-winner',championId:null,reason:'no-survivors'};
  const noWinner=copy(state);
  assert.equal(noWinner.qualification,'No title awarded');
  assert.equal(noWinner.subtitle,'No competitor survived. The next tournament follows.');
  state.result={kind:'champion',championId:4,reason:null};
  assert.equal(copy(state).name,'Championship result');
  assert.equal(copy(state).qualification,'Championship complete');
});
