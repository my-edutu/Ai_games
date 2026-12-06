'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {pathToFileURL}=require('node:url');
const load=()=>import(pathToFileURL(path.resolve(__dirname,'../../public/ai-maze-escape/adventure-ballast.mjs')).href);
const snapshot=(ballast,activity={kind:'travel',tick:3})=>({tick:3,currentCell:8,adventure:{ballast,activity}});
const empty={trolleys:[],plates:[],railCells:[],winch:null,pendingReturns:0};

test('the ballast objective starts from actual discoveries without announcing unseen loads or instructions',async()=>{
  const {ballastPresentation}=await load();
  const unknown=ballastPresentation(snapshot(empty),{});
  assert.equal(unknown.notes.length,0);assert.equal(unknown.clueCount,'No load markings studied');
  assert.doesNotMatch(JSON.stringify(unknown),/two trolleys|two pressure|single-stone|double-stone/i);
  const beforeRead={...empty,winch:{cell:8,instructionsRead:true}};
  const pending=ballastPresentation(snapshot(beforeRead,{kind:'read',tick:3}),{readingPending:true});
  assert.equal(pending.instructionsRead,false);assert.equal(pending.notes.length,0);
  assert.match(pending.intent,/Studying/);
  const read=ballastPresentation(snapshot(beforeRead,{kind:'read',tick:3}),{readingPending:false});
  assert.equal(read.instructionsRead,true);assert.equal(read.notes.length,1);assert.match(read.notes[0].copy,/reverses the last push/);
});

test('pressure success and completed-push language wait for the actual load settlement',async()=>{
  const {ballastPresentation}=await load();
  const b={...empty,winch:{cell:8,instructionsRead:true},pendingReturns:1,
    trolleys:[{id:'one',cell:24,mass:1}],plates:[{id:'socket',cell:24,requiredMass:1,engaged:true}]};
  const s=snapshot(b,{kind:'push',tick:3});
  const moving=ballastPresentation(s,{ballastPending:true,ballastPhase:.5});
  assert.match(moving.mechanismState,/moving/i);assert.doesNotMatch(moving.mechanismState,/matched|engaged/);
  assert.equal(moving.completionCaption,null);
  assert.doesNotMatch(moving.notes.map(n=>n.copy).join(' '),/is carrying|matched|engaged/);
  const settled=ballastPresentation(s,{ballastPending:false,ballastPhase:1});
  assert.match(settled.mechanismState,/1 observed pressure bed matched/);
  assert.match(settled.completionCaption,/one rail section/);
  assert.doesNotMatch(settled.mechanismState,/2|two/);
});

test('a return describes the physical reversal and does not invent a new clue or wheel setting',async()=>{
  const {ballastPresentation}=await load();
  const b={...empty,winch:{cell:8,instructionsRead:true}};
  const pending=ballastPresentation(snapshot(b,{kind:'return',tick:3}),{ballastPending:true});
  assert.match(pending.intent,/winch/i);assert.equal(pending.completionCaption,null);
  const done=ballastPresentation(snapshot(b,{kind:'return',tick:3}),{});
  assert.match(done.completionCaption,/previous rail position/);
  assert.equal(ballastPresentation({adventure:{dials:[]}},{}),null);
});
