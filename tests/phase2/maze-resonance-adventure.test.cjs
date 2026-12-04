'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {MazeRuntime} = require('../../dist/games/ai-maze-escape/src/runtime/run.js');
const {buildMazeRenderSnapshot} = require('../../dist/games/ai-maze-escape/src/presentation/snapshot.js');
const {createMazeObservation,refreshMazeKnowledge} = require('../../dist/games/ai-maze-escape/src/ai/observation.js');
const {chooseMazeAction} = require('../../dist/games/ai-maze-escape/src/ai/policy.js');
const {applyMazeAction} = require('../../dist/games/ai-maze-escape/src/rules/step.js');
const {stepMazeThreats} = require('../../dist/games/ai-maze-escape/src/threats/step.js');
const {encodeMazeSnapshot,restoreMazeRuntime} = require('../../dist/games/ai-maze-escape/src/persistence/snapshot.js');
const {validateMazeContent} = require('../../dist/games/ai-maze-escape/src/generation/content.js');
const {checksum} = require('../../dist/packages/replay/src/index.js');
const CONFIG={width:17,height:11,layoutId:'tideglass-resonance-v1',profile:'chambers',level:4,
 visibilityRadius:3,memoryTtl:2000,maxTicks:1800,noProgressTicks:300,intermissionTicks:12};
const create=(seed='resonance-first-light')=>MazeRuntime.create(CONFIG,seed);

test('versioned resonance chapters contain a constructively reachable non-key puzzle and seeded variation',()=>{
 const variants=new Set();
 for(let i=0;i<24;i++){
  const r=create(`held-out-generation-${i}`),w=r.state.world;
  assert.equal(w.layoutId,CONFIG.layoutId);assert.equal(w.keys.length,0);
  assert.equal(w.adventure.dials.length,2);assert.equal(w.adventure.inscriptions.length,2);
  assert.equal(validateMazeContent(w).valid,true);
  assert.equal(w.doors[0].open,false,'no accidental initially solved bridge');
  const tide=w.adventure.dials.find(d=>d.symbol==='tide'),sun=w.adventure.dials.find(d=>d.symbol==='sun');
  assert.notEqual(tide.setting,w.adventure.targetSetting,'the first clue must inform an actual adjustment');
  assert.notEqual(sun.setting,(w.adventure.targetSetting+w.adventure.offset)%3,
   'the second constraint must not already be solved accidentally');
  variants.add(checksum({passages:w.passages,dials:w.adventure.dials,inscriptions:w.adventure.inscriptions}));
 }
 assert.ok(variants.size>=10,'seeds alter meaningful puzzle/configuration content');
});

test('unread inscriptions and unseen guardian knowledge are absent from agent and render snapshots',()=>{
 const r=create(),s=r.state,o=createMazeObservation(s),p=buildMazeRenderSnapshot(s);
 assert.ok(o.adventure);assert.ok(p.adventure);
 assert.ok(o.adventure.inscriptions.every(i=>i.fact===undefined));
 const text=JSON.stringify(p);
 assert.equal(text.includes('targetSetting'),false);assert.equal(text.includes('lastKnownCell'),false);
 assert.equal(text.includes('patrolRoute'),false);assert.equal(text.includes('readIds'),false);
 const oldDecision=chooseMazeAction(s,o,s.belief);
 const hidden=structuredClone(s);
 hidden.world.adventure.targetSetting=(hidden.world.adventure.targetSetting+1)%3;
 hidden.world.adventure.offset=(hidden.world.adventure.offset+1)%3;
 hidden.world.threats[0].brain.lastKnownCell=1;
 assert.deepEqual(chooseMazeAction(hidden,o,s.belief),oldDecision,'identical observation cannot depend on hidden puzzle answer');
});

test('interactions require actual proximity and dials cannot be changed by move or unseen target',()=>{
 const r=create(),dial=r.state.world.adventure.dials[0];
 const before=checksum(r.state);
 const bad=applyMazeAction(r.state,{kind:'interact',targetCell:dial.cell},r.rng);
 assert.equal(bad.accepted,false);assert.equal(checksum(bad.state),before);
 const s=structuredClone(r.state);s.explorer.cell=dial.cell;
 const turned=applyMazeAction(s,{kind:'interact',targetCell:dial.cell},r.rng);
 assert.equal(turned.accepted,true);
 assert.equal(turned.state.world.adventure.dials[0].setting,(dial.setting+1)%3);
 assert.ok(turned.events.some(e=>e.type==='mechanism-turned'));
});

test('a guardian investigates real heard interaction then searches its last evidence without hidden tracking',()=>{
 const r=create(),s=structuredClone(r.state),g=s.world.threats[0];
 s.tick=1;g.cell=94;g.brain.mode='patrol';g.brain.lastKnownCell=null;
 s.explorer.cell=110;s.adventure.lastNoise={cell:110,tick:1,strength:5};
 const heard=stepMazeThreats(s).state.world.threats[0];
 assert.equal(heard.brain.mode,'investigate');assert.equal(heard.brain.lastKnownCell,110);
 const a=structuredClone(s),b=structuredClone(s);
 a.world.threats[0]=structuredClone(heard);b.world.threats[0]=structuredClone(heard);
 a.tick=b.tick=2;a.adventure.lastNoise=b.adventure.lastNoise=null;
 a.explorer.cell=35;b.explorer.cell=36;
 assert.deepEqual(stepMazeThreats(a).state.world.threats,stepMazeThreats(b).state.world.threats,
  'without seeing or hearing Pip guardian follows remembered evidence, not hidden coordinates');
});

test('unknown complete chapters are solved through read facts, inferred dial settings and real bridge traversal',()=>{
 for(let i=0;i<18;i++){
  const r=create(`held-out-play-${i}`);let maxTick=0;
  while(!r.state.result&&r.state.tick<900){r.step();maxTick=r.state.tick;}
  assert.equal(r.state.result?.reason,'escape',`seed ${i}, tick ${maxTick}, intent ${r.state.ai.explanation}`);
  const reads=r.events.filter(e=>e.type==='inscription-read'),turns=r.events.filter(e=>e.type==='mechanism-turned');
  assert.equal(new Set(reads.map(e=>e.data.id)).size,2);
  assert.ok(turns.length>0);assert.ok(r.events.some(e=>e.type==='resonance-bridge-opened'));
  assert.ok(r.events.some(e=>e.type==='guardian-state-changed'),'guardian actual behaviour must be exercised');
  assert.equal(r.events.some(e=>e.type==='action-rejected'),false);
 }
});

test('checkpoint recovery is a real setback preserving discovered facts and avoiding a permanent capture loop',()=>{
 const r=create('recovery-proof');
 r.state.adventure.readIds=[r.state.world.adventure.inscriptions[0].id];
 r.state.world.threats[0].cell=r.state.explorer.cell;
 r.state.world.threats[0].brain.mode='pursue';
 const actualCheckpoint=r.state.adventure.checkpointCell;
 r.step();
 assert.equal(r.state.result,undefined);assert.equal(r.state.adventure.recoveries,1);
 assert.equal(r.state.explorer.cell,actualCheckpoint,'recovery uses the actual reflected chapter checkpoint');
 assert.equal(r.state.adventure.readIds.length,1);
 assert.ok(r.events.some(e=>e.type==='checkpoint-recovery'));
 while(!r.state.result&&r.state.tick<900)r.step();
 assert.equal(r.state.result?.reason,'escape');
});

test('snapshot restore reproduces every puzzle and guardian consequence at mid-run boundaries',()=>{
 const a=create('restore-resonance');
 for(let i=0;i<22;i++)a.step();
 const b=restoreMazeRuntime(encodeMazeSnapshot(a));
 for(let i=0;i<160&&!a.state.result;i++){a.step();b.step();assert.equal(checksum(a.state),checksum(b.state));}
 assert.deepEqual(a.events,b.events);
 assert.equal(a.state.result?.reason,'escape');
});

test('audience door effects cannot bypass an unsolved physical resonance circuit',()=>{
 const {buildMazeInfluenceCandidates}=require('../../dist/games/ai-maze-escape/src/influence/candidates.js');
 const r=create();
 assert.equal(buildMazeInfluenceCandidates(r.state).some(c=>c.effectId==='open-eligible-door'),false);
 const forged=structuredClone(r.state.world);forged.doors[0].open=true;
 assert.equal(validateMazeContent(forged).valid,false,'unearned open mechanism is not a valid world');
});

test('remembered mechanism state does not silently update while outside perception',()=>{
 const r=create(),known=Object.keys(r.state.adventure.dials);
 assert.ok(known.length,'initial public shore observation includes a dial');
 const id=known[0],dial=r.state.world.adventure.dials.find(d=>d.id===id);
 r.state.visibleCells=r.state.visibleCells.filter(c=>c!==dial.cell);
 const before=createMazeObservation(r.state).adventure.dials.find(d=>d.id===id).setting;
 dial.setting=(dial.setting+1)%3;
 assert.equal(createMazeObservation(r.state).adventure.dials.find(d=>d.id===id).setting,before);
 assert.equal(buildMazeRenderSnapshot(r.state).adventure.dials.find(d=>d.id===id).setting,before);
});

test('an offscreen solved bridge is deliberately revisited, never silently marked known-open',()=>{
 for(const seed of [0,29,51,63].map(i=>`independent-authority-v1-${i}`)){
  const r=create(seed);let sawHypothesis=false,sawUnseenOpen=false;
  while(!r.state.result&&r.state.tick<600){
   r.step();const s=r.state,o=createMazeObservation(s);
   if(s.world.doors[0].open&&o.adventure.bridge&&!o.adventure.bridge.open)sawUnseenOpen=true;
   if(s.ai.explanation.includes('test the solution'))sawHypothesis=true;
  }
  assert.equal(r.state.result?.reason,'escape',seed);
  assert.ok(sawUnseenOpen,`${seed}: opening remains unknown until a real view`);
  assert.ok(sawHypothesis,`${seed}: observable verification journey must occur`);
 }
});

test('automatic adventure restart seeds stay bounded and deterministic over repeated runs',()=>{
 const a=create('bounded-restart'),b=create('bounded-restart');
 for(let i=0;i<80;i++){
  for(const r of [a,b]){r.state.lifecycle='intermission';r.state.intermissionRemaining=1;r.step();}
  assert.equal(a.seed,b.seed);assert.ok(a.seed.length<=64);assert.equal(checksum(a.state),checksum(b.state));
 }
});

test('a capture on the final tick cannot bypass the chapter time limit through recovery',()=>{
 const r=create('terminal-recovery');r.state.tick=r.config.maxTicks;
 r.state.world.threats[0].cell=r.state.explorer.cell;
 r.step();assert.equal(r.state.result?.reason,'timer-expired');
});

test('a real safe obstacle occludes guardian vision as well as explorer perception',()=>{
 const {guardianSees}=require('../../dist/games/ai-maze-escape/src/threats/guardian.js');
 const {computeVisibleCells}=require('../../dist/games/ai-maze-escape/src/ai/observation.js');
 const r=create('los-critic-26'),s=structuredClone(r.state),g=s.world.threats[0];
 assert.equal(s.world.adventure.variant,0);
 g.cell=92;g.brain.mode='patrol';g.brain.facing=1;g.brain.lastKnownCell=null;
 s.tick=1;s.explorer.cell=94;s.adventure.hidden=false;s.adventure.lastNoise=null;
 s.world.blockedCells.push(93);
 assert.equal(validateMazeContent(s.world).valid,true,'obstacle is a legal solvable configuration');
 assert.equal(computeVisibleCells(s.world,94,3).includes(92),false);
 assert.equal(guardianSees(s.world,g,94,false),false,'the guardian cannot see through the obstruction');
 const next=stepMazeThreats(s).state.world.threats[0];
 assert.equal(next.brain.mode,'patrol');assert.equal(next.brain.lastKnownCell,null);
});

test('new chapter restore rejects checksum-valid semantic corruption before simulation',()=>{
 const {MazeSnapshotError}=require('../../dist/games/ai-maze-escape/src/persistence/snapshot.js');
 const original=encodeMazeSnapshot(create('los-critic-26'));
 const cases=[
  ['explorer-outside',e=>e.state.explorer.cell=999],
  ['explorer-fractional',e=>e.state.explorer.cell=36.5],
  ['guardian-outside',e=>e.state.world.threats[0].cell=999],
  ['guardian-route-outside',e=>e.state.world.threats[0].route[0]=999],
  ['guardian-memory-outside',e=>e.state.world.threats[0].brain.lastKnownCell=999],
  ['guardian-invalid-mode',e=>e.state.world.threats[0].brain.mode='telepathy'],
  ['guardian-invalid-cursor',e=>e.state.world.threats[0].brain.patrolCursor=99],
  ['guardian-missing-brain',e=>delete e.state.world.threats[0].brain],
  ['dial-outside',e=>e.state.world.adventure.dials[0].cell=999],
  ['dial-setting-three',e=>e.state.world.adventure.dials[0].setting=3],
  ['dial-setting-fractional',e=>e.state.world.adventure.dials[0].setting=1.5],
  ['dial-modulus-zero',e=>e.state.world.adventure.dials[0].modulus=0],
  ['dial-valid-but-wrong-authored-cell',e=>e.state.world.adventure.dials[0].cell=e.state.world.exit],
  ['duplicate-dial-symbol',e=>e.state.world.adventure.dials[1].symbol='tide'],
  ['target-setting-three',e=>e.state.world.adventure.targetSetting=3],
  ['offset-zero',e=>e.state.world.adventure.offset=0],
  ['inscription-fact-conflicts',e=>e.state.world.adventure.inscriptions[0].fact.value=99],
  ['inscription-outside',e=>e.state.world.adventure.inscriptions[0].cell=999],
  ['cover-outside',e=>e.state.world.adventure.coverCells[0]=999],
  ['bridge-open-unearned',e=>e.state.world.doors[0].open=true],
  ['checkpoint-outside',e=>e.state.adventure.checkpointCell=999],
  ['recovery-negative',e=>e.state.adventure.recoveries=-1],
  ['hidden-without-cover',e=>e.state.adventure.hidden=true],
  ['known-dial-setting-invalid',e=>Object.values(e.state.adventure.dials)[0].setting=3],
  ['unknown-read-id',e=>e.state.adventure.readIds.push('nonexistent')],
  ['duplicate-read-id',e=>e.state.adventure.readIds=['tide-inscription','tide-inscription']],
  ['known-cell-outside',e=>e.state.discoveredCells.push(999)],
  ['last-noise-outside',e=>e.state.adventure.lastNoise={cell:999,tick:0,strength:1}],
  ['seed-mismatch',e=>e.seed='another-seed'],
  ['config-mismatch',e=>e.config.visibilityRadius=8],
  ['passage-invalid-bit',e=>e.state.world.passages[0]=31],
  ['invalid-rng-state',e=>e.rng.streams.invalid=1.25],
  ['future-event-sequence',e=>e.events[0].seq=e.nextEventSeq+1],
  ['guardian-inside-solid',e=>e.state.world.blockedCells=[e.state.world.threats[0].cell]],
  ['blocked-required-rotor',e=>e.state.world.blockedCells=[e.state.world.adventure.dials[0].cell]],
  ['blocked-only-bridge',e=>e.state.world.blockedCells=[e.state.world.doors[0].a]],
  ['false-believed-edge',e=>e.state.belief.cells[String(e.state.explorer.cell)].neighbors=[e.state.world.exit]],
 ];
 const accepted=[],wrongError=[];
 for(const [name,mutate]of cases){
  const e=JSON.parse(JSON.stringify(original));mutate(e);
  const {checksum:old,...base}=e;e.checksum=checksum(base);
  try{restoreMazeRuntime(e);accepted.push(name);}catch(error){
   if(!(error instanceof MazeSnapshotError&&error.code==='CORRUPT'))wrongError.push(name);
  }
 }
 assert.deepEqual(wrongError,[],'corrupt new chapters fail through the typed restore boundary');
 assert.deepEqual(accepted,[],'a valid checksum does not make an impossible state valid');
});

test('new chapter restore preserves legitimate dynamic and stale knowledge states',()=>{
 const r=create('independent-authority-v1-0');
 let offscreenSolved=false;
 for(let i=0;i<600&&!r.state.result;i++){
  r.step();const s=r.state;
  offscreenSolved||=s.world.doors[0].open&&s.adventure.bridge&&!s.adventure.bridge.open;
  const restored=restoreMazeRuntime(encodeMazeSnapshot(r));
  assert.equal(checksum(restored.state),checksum(s));
  assert.deepEqual(restored.events,r.events);
 }
 assert.equal(r.state.result?.reason,'escape');
 assert.ok(offscreenSolved,'exercise honest stale bridge memory');
 r.step();assert.equal(restoreMazeRuntime(encodeMazeSnapshot(r)).state.lifecycle,'intermission');
 // A pending collision is a valid runtime boundary, not a generation spawn.
 const pending=create('restore-pending-collision');
 pending.state.world.threats[0].cell=pending.state.world.start;
 pending.state.world.threats[0].brain.mode='pursue';
 const next=restoreMazeRuntime(encodeMazeSnapshot(pending));next.step();
 assert.equal(next.state.adventure.recoveries,1);
 const recovered=restoreMazeRuntime(encodeMazeSnapshot(next));
 assert.equal(checksum(recovered.state),checksum(next.state),'a real paused recovery at spawn restores');
 for(let i=0;i<10;i++){next.step();recovered.step();assert.equal(checksum(recovered.state),checksum(next.state));}
 assert.deepEqual(recovered.events,next.events);
});

test('chapter authority digest covers consequential hidden state without publishing it',()=>{
 const r=create(),a=buildMazeRenderSnapshot(r.state),s=structuredClone(r.state);
 s.world.threats[0].brain.lastKnownCell=s.world.start;
 const b=buildMazeRenderSnapshot(s);
 assert.notEqual(a.authorityChecksum,b.authorityChecksum);
 assert.deepEqual(a.adventure,b.adventure,'unseen guardian internal memory remains private');
 assert.equal(JSON.stringify(b).includes('lastKnownCell'),false);
 assert.equal(a.authorityChecksum,checksum(r.state));
 assert.equal(buildMazeRenderSnapshot(r.state).authorityChecksum,a.authorityChecksum);
});

test('full chapter authority digests remain ordered throughout a real multi-tick intermission',()=>{
 const {createSession,advance}=require('../../scripts/serve-maze-stream.cjs');
 const session=createSession('digest-intermission',{...CONFIG,intermissionTicks:4});
 while(session.runtime.state.lifecycle==='running'&&session.runtime.state.tick<600)
  assert.equal(advance(session).accepted,true);
 assert.equal(session.runtime.state.result?.reason,'escape');
 assert.equal(advance(session).accepted,true);
 for(let i=0;i<4;i++)assert.equal(advance(session).accepted,true,'a changed authoritative countdown has a newer revision');
 assert.equal(session.runtime.state.lifecycle,'running');assert.equal(session.runtime.state.tick,0);
});
