'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {createSession,advance,ADVENTURE_CONFIG}=require('../../scripts/serve-maze-stream.cjs');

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
