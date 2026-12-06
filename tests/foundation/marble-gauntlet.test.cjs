'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const vm = require('node:vm');
const { repo, read, loadThreePresentation, snapshotFixture, marbleFixture, deepFreeze } = require('./helpers/marble-three.cjs');

const plan = JSON.parse(read('gauntlet-progress.json'));

test('current evidence navigation targets the live record; the historical record does not claim acceptance', () => {
  // The local LED dashboard/BroadcastChannel is retired. Its route now links to
  // the external live evidence record, and the local JSON remains an archive.
  const page = read('gauntlet.html'), index = read('index.html');
  const destination = page.match(/http-equiv="refresh" content="0;url=([^"]+)"/)?.[1];
  assert.ok(destination); assert.equal(new URL(destination).protocol, 'https:');
  assert.ok(page.includes('href="' + destination + '"'));
  assert.ok(index.includes('href="' + destination + '"'));
  assert.ok(index.includes('rel="noopener"'));
  assert.match(plan.comparisonStatus, /NOT YET VERIFIED/);
  assert.ok(plan.goals.some(goal => goal.status === 'blocked' && /Independent/.test(goal.name)));
  assert.ok(!plan.goals.some(goal => goal.status === 'verified' && /blind|commercial-quality/i.test(goal.name)));
  assert.match(plan.criticTarget, /p95 <140ms/);
  assert.match(plan.criticTarget, /Independent commercial-reference comparison remains open/);
});

test('historical evidence stays versioned, traceable and distinct from a current native verdict', () => {
  assert.equal(plan.schema,1);
  assert.ok(plan.history.length >= 3);
  assert.ok(plan.history.every(entry => typeof entry.proof === 'string' && entry.proof.length > 0));
  assert.match(plan.criticTarget, /(critic|inspect|compare|run)/i);
  const archive = JSON.parse(read(plan.historyArchive.slice(1)));
  assert.ok(archive && typeof archive === 'object');
  // Deliberately no assertion converts source/geometry tests to visual approval.
});

function archivedReviewHarness(randomWord) {
  const nodes = new Map(), saved = [], samples = [];
  function node(id) {
    if (!nodes.has(id)) nodes.set(id, { id, value:'', textContent:'', disabled:false, hidden:true,
      files:[], dataset:{}, listeners:new Map(), addEventListener(type,fn) { this.listeners.set(type,fn); } });
    return nodes.get(id);
  }
  const buttons = ['A','B','tie'].map(choice => { const n=node('vote-'+choice); n.dataset.abVote=choice; return n; });
  node('ab-candidate').files=[{type:'image/png',size:100,name:'private-candidate.png',data:'data:image/png;base64,PRIVATE_CANDIDATE'}];
  node('ab-reference').files=[{type:'image/png',size:100,name:'private-reference.png',data:'data:image/png;base64,PRIVATE_REFERENCE'}];
  const initial = Array.from({length:55}, () => ({vote:'tie',independentlyVerified:false}));
  vm.runInNewContext(read('gauntlet-ab.js'), {
    document:{getElementById:node,querySelectorAll:()=>buttons},
    localStorage:{getItem:()=>JSON.stringify(initial),setItem:(_key,value)=>saved.push(JSON.parse(value))},
    crypto:{getRandomValues(value){samples.push(value.length);value[0]=randomWord;return value;}},
    FileReader:class { addEventListener(type,fn){if(type==='load')this.loaded=fn;} readAsDataURL(file){this.result=file.data;this.loaded();} },
    fetch(){throw new Error('archive must not upload images');},
  });
  return {node,buttons,saved,samples};
}

for(const randomWord of [0,1]) {
  test('archived blind review randomizes locally and stores no image data, branch '+randomWord, async()=>{
    const h=archivedReviewHarness(randomWord);
    await h.node('ab-start').listeners.get('click')();
    assert.deepEqual(h.samples,[1]);
    assert.equal(h.node('ab-image-a').src.includes('CANDIDATE'),randomWord===0);
    h.node('ab-notes').value='Observed gap. '.repeat(200);
    h.buttons[0].listeners.get('click')();
    h.buttons[1].listeners.get('click')();
    assert.equal(h.saved.length,1,'one vote per displayed pair');
    const verdicts=h.saved[0],last=verdicts.at(-1);
    assert.equal(verdicts.length,50,'bounded local history');
    assert.equal(last.vote,randomWord===0?'candidate':'reference');
    assert.equal(last.independentlyVerified,false);
    assert.equal(last.biggestGap.length,1200);
    assert.doesNotMatch(JSON.stringify(verdicts),/PRIVATE_|private-candidate|private-reference|data:image/);
  });
}

test('current v5 checkpoints round-trip and explicitly reject the v4 deterministic contract',()=>{
  const core=require(path.join(repo,'dist/games/marble-survival/src/index.js'));
  const runtime=core.MarbleRuntime.create({},'v5-presentation-checkpoint');
  for(let i=0;i<12;i++)runtime.step();
  const checkpoint=core.createMarbleSnapshot(runtime);
  assert.equal(checkpoint.deterministicVersion,'marble-physics-v5');
  assert.equal(checkpoint.payload.state.determinismVersion,'marble-physics-v5');
  const restored=core.restoreMarbleSnapshot(checkpoint);
  assert.equal(core.marbleStateChecksum(restored.state),core.marbleStateChecksum(runtime.state));
  const retired={...checkpoint,deterministicVersion:'marble-physics-v4'};
  assert.throws(()=>core.restoreMarbleSnapshot(retired),error=>error instanceof core.MarbleSnapshotError && error.code==='version');
});

test('winner camera is conditional on an official extant champion in a terminal lifecycle',async()=>{
  const {director}=await loadThreePresentation();
  const winner=marbleFixture(2,{status:'champion'}),other=marbleFixture(1);
  for(const lifecycle of ['tournament-result','intermission']) {
    const snapshot=deepFreeze(snapshotFixture({lifecycle,marbles:[other,winner],camera:{leaderId:1,championId:2,directive:{mode:'victory',focusIds:[2]}}}));
    const pose=director.planBroadcastCamera(snapshot,snapshot.marbles,director.createCameraMemory(),{now:1000});
    assert.equal(pose.mode,'champion');assert.deepEqual(pose.subjects,[2]);
    const replay=director.planBroadcastCamera(snapshot,snapshot.marbles,director.createCameraMemory(),{replay:true});
    assert.notEqual(replay.mode,'champion','an outcome is not celebrated over a recorded event');
  }
  for(const variant of [
    {lifecycle:'active',championId:2,status:'champion'},
    {lifecycle:'round-result',championId:2,status:'champion'},
    {lifecycle:'intermission',championId:null,status:'champion'},
    {lifecycle:'intermission',championId:99,status:'champion'},
    {lifecycle:'intermission',championId:2,status:'eliminated'},
  ]) {
    const snapshot=deepFreeze(snapshotFixture({lifecycle:variant.lifecycle,marbles:[other,{...winner,status:variant.status}],
      camera:{leaderId:1,championId:variant.championId,directive:{mode:'victory',focusIds:[2]}}}));
    assert.notEqual(director.planBroadcastCamera(snapshot,snapshot.marbles,director.createCameraMemory()).mode,'champion');
  }
});

test('deadheat hold and unresolved sudden death do not invent a champion',async()=>{
  const {director}=await loadThreePresentation();
  for(const lifecycle of ['round-result','intermission']) {
    const snapshot=deepFreeze(snapshotFixture({lifecycle,result:lifecycle==='intermission'?{kind:'no-winner',reason:'unresolved-deadheat'}:null,
      round:{index:4,heatNumber:lifecycle==='round-result'?1:2,isTiebreak:lifecycle!=='round-result',remaining:2,introRemaining:0},
      marbles:[marbleFixture(0,{status:'qualified'}),marbleFixture(1,{status:'qualified'})],
      events:[{seq:10,tick:300,type:'championship-deadheat',data:{tiedIds:[0,1],nextHeatNumber:2,reason:'finish'}}]}));
    const before=JSON.stringify(snapshot);
    assert.notEqual(director.planBroadcastCamera(snapshot,snapshot.marbles,director.createCameraMemory()).mode,'champion');
    assert.equal(JSON.stringify(snapshot),before);
  }
});
