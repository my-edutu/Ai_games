'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const motion=()=>import(pathToFileURL(path.resolve(__dirname,'../../public/ai-maze-escape/adventure-motion.mjs')).href);

test('a clock jump cannot expose checkpoint relocation before an opaque old and new draw',async()=>{
  const {createCheckpointTransition}=await motion(),transition=createCheckpointTransition();
  assert.equal(transition.phase,'clear');assert.equal(transition.opacity,0);
  assert.equal(transition.begin(),true);
  assert.equal(transition.opacity,0,'the preceding frame interval cannot consume the first fade image');
  transition.advance(20);
  assert.equal(transition.opacity,1);assert.equal(transition.canSwap,false);
  assert.throws(()=>transition.swapped(),/opaque draw/i,'elapsed time alone must not authorize the visible relocation');
  transition.drawn();assert.equal(transition.canSwap,true);
  transition.swapped();
  assert.equal(transition.phase,'in');assert.equal(transition.opacity,1,'the new location starts behind the opaque veil');
  transition.advance(20);
  assert.equal(transition.opacity,1,'even another clock jump must not skip the first opaque new draw');
  transition.drawn();transition.advance(.2);
  assert.ok(transition.opacity>0&&transition.opacity<1);
  transition.advance(20);assert.equal(transition.opacity,0);assert.equal(transition.phase,'clear');
});

test('duplicate notification cannot restart a fade and reset cannot retain a hidden screen',async()=>{
  const {createCheckpointTransition}=await motion(),transition=createCheckpointTransition();
  transition.begin();transition.advance(.2);const before=transition.opacity;
  assert.equal(transition.begin(),false);assert.equal(transition.opacity,before);
  transition.reset();assert.equal(transition.phase,'clear');assert.equal(transition.opacity,0);assert.equal(transition.canSwap,false);
  transition.begin();transition.advance(1);transition.drawn();transition.swapped();transition.reset();
  transition.advance(10);assert.equal(transition.opacity,0);
  assert.throws(()=>transition.advance(NaN),/delta/i);
});

test('only a new confirmed checkpoint recovery in the same expedition requests the transition',async()=>{
  const {isCheckpointRecovery}=await motion();
  const snapshot=(runToken,recoveries,cell=0)=>({runToken,currentCell:cell,adventure:{recoveries,activity:{kind:'recover'}}});
  assert.equal(isCheckpointRecovery(snapshot('one',0,8),snapshot('one',1,0)),true);
  assert.equal(isCheckpointRecovery(snapshot('one',1),snapshot('one',1)),false,'a stale recover activity is not a second return');
  assert.equal(isCheckpointRecovery(snapshot('one',1),snapshot('two',2)),false,'a new expedition resets presentation normally');
  assert.equal(isCheckpointRecovery(null,snapshot('one',1)),false,'joining an already recovered game must not invent a setback');
  assert.equal(isCheckpointRecovery(snapshot('one',1,0),snapshot('one',1,8)),false,'a lost packet is not evidence of a capture');
});
