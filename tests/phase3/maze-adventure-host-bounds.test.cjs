'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {createSession,advance,ADVENTURE_CONFIG}=require('../../scripts/serve-maze-stream.cjs');
const {encodeMazeSnapshot}=require('../../dist/games/ai-maze-escape/src/persistence/snapshot.js');

test('the real stream host consumes events once and retains only its bounded public replay across restarts',()=>{
  const session=createSession('host-endless-bounds',{...ADVENTURE_CONFIG,intermissionTicks:1});
  let restarts=0,previous=session.controller.frame().snapshot.runToken;
  for(let i=0;i<900;i++){
    const accepted=advance(session);
    assert.equal(accepted.accepted,true);
    assert.equal(session.runtime.events.length,0,'events already handed to presentation must not accumulate');
    const current=session.controller.frame().snapshot.runToken;
    if(previous!==current){restarts++;previous=current;}
    assert.ok(session.controller.replayWindow(1000).length<=360);
    assert.ok(session.runtime.seed.length<=80,'new chapter seed storage is bounded across episodes');
  }
  assert.ok(restarts>=3,'exercise actual autonomous restarts, not synthetic lifecycle flags');
});

for(const fault of ['partially applied simulation step','rejected presentation'])test(`a ${fault} rolls back and recovers without losing discoveries or duplicating events`,()=>{
  const session=createSession('host-recovery-proof',ADVENTURE_CONFIG),control=createSession('host-recovery-proof',ADVENTURE_CONFIG);
  for(let i=0;i<30;i++){advance(session);advance(control);}
  const checkpoint=encodeMazeSnapshot(session.runtime),history=session.controller.replayWindow(360);
  if(fault==='partially applied simulation step'){
    const realStep=session.runtime.step.bind(session.runtime);
    session.runtime.step=()=>{realStep();throw new Error('Injected after real authority mutation');};
  }else session.controller.accept=()=>({accepted:false,reason:'injected-output-rejection'});
  assert.throws(()=>advance(session));
  assert.deepEqual(encodeMazeSnapshot(session.runtime),checkpoint,'all authority, RNG, event sequencing and discovery state must roll back');
  assert.deepEqual(session.controller.replayWindow(360),history,'retain only previously accepted public history');
  assert.equal(session.controller.frame().scene,'recovery');
  for(let i=0;i<12;i++){
    assert.equal(advance(session).accepted,true);advance(control);
    assert.deepEqual(encodeMazeSnapshot(session.runtime),encodeMazeSnapshot(control.runtime));
    assert.deepEqual(session.controller.frame().snapshot,control.controller.frame().snapshot);
    assert.notEqual(session.controller.frame().scene,'recovery','a successful step must clear the temporary recovery scene');
    assert.equal(session.runtime.events.length,0);
  }
});
