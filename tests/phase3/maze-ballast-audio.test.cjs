'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {pathToFileURL}=require('node:url'),{createHash}=require('node:crypto');
const {installAudioStub}=require('../helpers/fake-adventure-audio.cjs');
const load=()=>import(pathToFileURL(path.resolve(__dirname,'../../public/ai-maze-escape/adventure-audio.js')).href);
const originalPcmHash='0af75d6a8d936dd08ad0ca5615640a83ec51de406f748da5183e059ff13fa82c';

function frame({kind='push',tick=10,visible=true,mass=1,open=false,runToken='ballast-audio'}={}){
  return {scene:'exploration',snapshot:{runToken,tick,width:7,height:7,currentCell:kind==='return'?8:23,
    visibleCells:visible?[8,23,24]:[8],lifecycle:'running',publicChecksum:`${kind}-${tick}-${open}`,
    threats:[],adventure:{activity:{kind,cell:kind==='return'?8:23,tick},bridge:{open},dials:[],
      ballast:{version:1,railCells:[23,24],winch:{id:'winch',cell:8,instructionsRead:true},
        trolleys:[{id:'one',cell:kind==='return'?23:24,mass,lastMovedTick:tick,lastSeenTick:visible?tick:tick-1}],
        plates:[{id:'bed',cell:24,requiredMass:1,engaged:open,lastSeenTick:tick}],pendingReturns:1}}}};
}
function status(publicFrame,frameId,phase,progress,extra={}){
  const s=publicFrame.snapshot,b=s.adventure.ballast,kind=s.adventure.activity.kind,trolley=b?.trolleys[0];
  return {runToken:s.runToken,frameId,rendererGeneration:1,moving:false,travelDistance:0,relocated:false,
    resultPending:false,covered:false,bridgePending:false,ballastPending:phase<1,ballastPhase:phase,
    interactionKind:kind,interactionPhase:phase,explorerPosition:{x:0,y:0,z:0},
    cameraPosition:{x:7,y:10,z:12},cameraTarget:{x:0,y:0,z:0},guardians:[],
    ballastMotion:trolley?{kind,id:'one',tick:s.tick,fromCell:kind==='return'?24:23,toCell:trolley.cell,mass:trolley.mass,
      phase,progress,winchCell:8,currentlyVisible:s.visibleCells.includes(trolley.cell),lastSeenTick:trolley.lastSeenTick,
      position:{x:1+progress*3.2,y:0,z:0}}:null,...extra};
}
async function setup(t){
  const contexts=installAudioStub(t),{createAdventureAudio}=await load(),audio=createAdventureAudio();
  t.after(()=>audio.dispose());assert.equal(contexts.length,0,'Default mute must not allocate an audio context');
  await audio.setEnabled(true);const context=contexts[0];let drawId=0;
  function draw(f,phase,progress,extra={},seconds=.06){
    context.advance(seconds);const shown=status(f,++drawId,phase,progress,extra);audio.update(f,shown);audio.observeMotion(shown);return shown;
  }
  return {audio,context,draw};
}
function count(audio,name){return audio.diagnostics().counts[name]??0;}
function hashBuffers(buffers){
  const hash=createHash('sha256');for(const buffer of buffers){
    hash.update(JSON.stringify([buffer.length,buffer.numberOfChannels,buffer.sampleRate]));
    for(let channel=0;channel<buffer.numberOfChannels;channel++)hash.update(Buffer.from(buffer.getChannelData(channel).buffer));
  }return hash.digest('hex');
}

test('ballast adds a finite original PCM bank without changing any existing resonance sample or final output edge',async t=>{
  const {audio,context}=await setup(t),d=audio.diagnostics();
  assert.equal(hashBuffers(context.buffers.slice(0,19)),originalPcmHash);
  assert.equal(d.bufferCount,26,'Two wheel beds, one crank bed, two ratchets and two settling weights');
  assert.ok(d.bufferBytes<9*1024*1024);assert.equal(d.voiceLimit,12);
  assert.equal(context.nodes.filter(node=>node.connections.includes(context.destination)).length,1);
  for(const buffer of context.buffers.slice(19))for(const sample of buffer.getChannelData(0)){
    assert.ok(Number.isFinite(sample));assert.ok(Math.abs(sample)<=.801);
  }
  audio.dispose();assert.equal(audio.diagnostics().bufferCount,0);assert.equal(audio.diagnostics().voices,0);
  assert.equal(context.nodes.filter(node=>node.connections.includes(context.destination)).length,0);
});

test('a trolley only rolls after distinct drawn progress and becomes quiet on a genuine stationary draw',async t=>{
  const {audio,context,draw}=await setup(t),f=frame();
  for(const phase of [0,.22,.28,.39,.40])draw(f,phase,0);
  assert.equal(count(audio,'ballastRoll'),0,'Approach, hand contact and elapsed action phase cannot invent wheel motion');
  const drawn=draw(f,.50,.12);assert.equal(count(audio,'ballastRoll'),1);
  assert.equal(audio.diagnostics().ballastAudible.roll,true);
  const n=count(audio,'ballastRoll');
  audio.update(f,{...drawn,frameId:drawn.frameId+1,ballastMotion:{...drawn.ballastMotion,progress:.28}});
  assert.equal(count(audio,'ballastRoll'),n,'An update by itself is not a presented displacement');
  draw(f,.54,.12);context.advance(.06);
  assert.equal(audio.diagnostics().ballastAudible.roll,false,'The loop must release on a fresh unchanged position');
  assert.equal(count(audio,'ballastSettle'),0,'A pause halfway along the rail is not an arrived load');
  draw(f,.60,.22);assert.equal(count(audio,'ballastRoll'),n+1);
});

test('weight settling follows an observed complete stop once and the bridge retains its real release gate',async t=>{
  const {audio,context,draw}=await setup(t),before=frame({kind:'travel',tick:9}),f=frame({open:true});
  draw(before,1,1,{ballastMotion:null});
  draw(f,0,0,{bridgePending:true});draw(f,.50,.16,{bridgePending:true});draw(f,.63,.5,{bridgePending:true});
  draw(f,.75,.82,{bridgePending:true});draw(f,.86,1,{bridgePending:true});
  assert.equal(count(audio,'ballastSettle'),0,'The arrival draw itself still contains the last displacement');
  context.advance(.06);assert.equal(audio.diagnostics().ballastAudible.roll,false);
  draw(f,.89,1,{bridgePending:true});assert.equal(count(audio,'ballastSettle'),0);
  draw(f,.93,1,{bridgePending:false});assert.equal(count(audio,'ballastSettle'),1);
  assert.equal(count(audio,'open'),0,'The public bridge fact cannot sound while the weight is still settling');
  draw(f,1,1,{bridgePending:true});assert.equal(count(audio,'open'),0);
  draw(f,1,1,{bridgePending:false});assert.equal(count(audio,'open'),1);
  for(let i=0;i<6;i++)draw(f,1,1);
  assert.equal(count(audio,'ballastSettle'),1);assert.equal(count(audio,'open'),1);
});

test('duplicate and stale draw ids cannot renew moving metal; a missed draw has a short finite lease',async t=>{
  const {audio,context,draw}=await setup(t),f=frame();draw(f,.4,0);const shown=draw(f,.5,.15);
  assert.equal(count(audio,'ballastRoll'),1);
  const moving=context.activeSources().find(source=>source.loop&&Number.isFinite(source.stopAt));assert.ok(moving);
  const deadline=moving.stopAt;
  for(const frameId of [shown.frameId,shown.frameId-1]){
    context.advance(.025);audio.observeMotion({...shown,frameId,ballastMotion:{...shown.ballastMotion,phase:.7,progress:.6}});
    assert.equal(moving.stopAt,deadline,'Rejected frames must not extend the sound source');
  }
  context.advance(.2);assert.equal(audio.diagnostics().ballastAudible.roll,false);
  assert.equal(count(audio,'ballastRoll'),1);assert.equal(audio.diagnostics().duplicateDraws,2);
  draw(f,.55,.15);assert.equal(count(audio,'ballastRoll'),1,'The stale progress was not accepted as a new baseline');
  draw(f,.57,.21);assert.equal(count(audio,'ballastRoll'),2);
});

test('current public activity, observed trolley and real neighboring cells all constrain ballast sounds',async t=>{
  const {audio,draw}=await setup(t);
  for(const [index,corrupt] of [
    f=>{f.snapshot.adventure.activity.tick--;},
    f=>{f.snapshot.adventure.ballast.trolleys[0].lastMovedTick--;},
    f=>{f.snapshot.adventure.ballast.trolleys[0].lastSeenTick--;},
    f=>{f.snapshot.adventure.activity.kind='tune';},
  ].entries()){
    const f=frame({runToken:`invalid-${index}`});corrupt(f);draw(f,.4,0);draw(f,.6,.3);
  }
  const f=frame();for(const fromCell of [16,26,27,-1,NaN]){
    const a=status(f,1,.4,0).ballastMotion;draw(f,.4,0,{ballastMotion:{...a,fromCell}});
    draw(f,.6,.3,{ballastMotion:{...a,fromCell,phase:.6,progress:.3}});
  }
  const absent=frame();delete absent.snapshot.adventure.ballast;draw(absent,.4,0);draw(absent,.6,.3);
  assert.equal(count(audio,'ballastRoll'),0);assert.equal(count(audio,'ballastCrank'),0);
  assert.equal(count(audio,'ballastRatchet'),0);assert.equal(count(audio,'ballastSettle'),0);
});

test('a remembered return has local crank teeth but no hidden trolley, settlement or guardian sound',async t=>{
  const {audio,context,draw}=await setup(t),f=frame({kind:'return',visible:false});
  f.snapshot.threats=[{id:'hidden',cell:24,mode:'pursue'}];
  const guardians=[{id:'hidden',cell:24,visible:true,inFrame:true,position:{x:2,z:0},travelDistance:1}];
  draw(f,.28,0,{guardians});draw(f,.40,0,{guardians});assert.equal(count(audio,'ballastCrank'),0);
  draw(f,.50,.18,{guardians});draw(f,.64,.53,{guardians});
  assert.equal(count(audio,'ballastCrank'),1);assert.ok(count(audio,'ballastRatchet')>0);
  assert.equal(count(audio,'ballastRoll'),0);assert.equal(audio.diagnostics().guardianAudible,false);
  draw(f,.76,.86,{guardians});draw(f,.86,1,{guardians});draw(f,.94,1,{guardians});draw(f,1,1,{guardians});
  context.advance(.2);assert.equal(audio.diagnostics().ballastAudible.crank,false);
  assert.equal(count(audio,'ballastSettle'),0);assert.equal(count(audio,'armour'),0);
});

test('unverifiable trolley positions stay silent while a verified local return still works',async t=>{
  const {audio,draw}=await setup(t),push=frame(),ret=frame({kind:'return',tick:11,visible:false});
  for(const f of [push,ret])for(const [phase,progress]of [[.4,0],[.5,.16],[.63,.5]]){
    const motion=status(f,1,phase,progress).ballastMotion;delete motion.position;
    draw(f,phase,progress,{ballastMotion:motion});
  }
  assert.equal(count(audio,'ballastRoll'),0);assert.ok(count(audio,'ballastCrank')>0);
  const n=count(audio,'ballastCrank'),bad=frame({kind:'return',tick:12,visible:false});bad.snapshot.currentCell=9;
  draw(bad,.4,0);draw(bad,.6,.3);assert.equal(count(audio,'ballastCrank'),n,'Pip must actually be at the public winch');
});

test('cancellation, source pause, renderer reconstruction and run reset never replay stored movement',async t=>{
  const {audio,context,draw}=await setup(t),f=frame();draw(f,.4,0);draw(f,.5,.16);
  draw(f,.55,.2,{ballastMotion:null});context.advance(.06);
  assert.equal(audio.diagnostics().ballastAudible.roll,false);assert.equal(count(audio,'ballastSettle'),0);
  draw(f,.6,.3);assert.equal(count(audio,'ballastRoll'),1,'A restarted description first establishes a baseline');
  draw(f,.63,.4);assert.equal(count(audio,'ballastRoll'),2);
  draw(f,.66,.5,{sourcePaused:true});assert.equal(audio.diagnostics().voices,0);
  draw(f,.7,.6,{sourcePaused:false});assert.equal(count(audio,'ballastRoll'),2);
  draw(f,.73,.7);assert.equal(count(audio,'ballastRoll'),3);
  draw(f,.74,.72,{rendererGeneration:2,frameId:1});assert.equal(count(audio,'ballastRoll'),3);
  context.advance(.06);assert.equal(audio.diagnostics().ballastAudible.roll,false);
  draw(f,.75,.76,{rendererGeneration:2,frameId:2});assert.equal(count(audio,'ballastRoll'),4);
  audio.observeMotion(status(f,90,.8,.9,{rendererGeneration:1}));context.advance(.2);
  assert.equal(audio.diagnostics().ballastAudible.roll,false,'A stale renderer cannot resume sound');
  const fresh=frame({runToken:'new-run'});draw(fresh,.6,.5);assert.equal(count(audio,'ballastRoll'),4);
  draw(fresh,.7,.7);assert.equal(count(audio,'ballastRoll'),5);
  await audio.setEnabled(false);assert.equal(audio.diagnostics().voices,0);
  await audio.setEnabled(true);draw(fresh,.72,.74);assert.equal(count(audio,'ballastRoll'),5);
  draw(fresh,.75,.8);assert.equal(count(audio,'ballastRoll'),6);
});

test('a reversed progress clock or skipped whole-cell presentation cannot earn a weight arrival',async t=>{
  const {audio,draw}=await setup(t),f=frame();draw(f,.4,0);draw(f,.65,.5);
  assert.equal(count(audio,'ballastRoll'),0,'A jump beyond the existing per-draw 1.25-unit motion allowance is a discontinuity');
  draw(f,.66,.52);assert.equal(count(audio,'ballastRoll'),1);
  draw(f,.6,.4);draw(f,.7,.6);draw(f,.8,.92);draw(f,.86,1);draw(f,.95,1);
  assert.equal(count(audio,'ballastRoll'),1,'A same-action clock reversal requires a real new action or renderer generation');
  assert.equal(count(audio,'ballastSettle'),0);
});

test('material voices, dedupe, retained buffers and final capture edge stay bounded through repeated actions',async t=>{
  const {audio,context,draw}=await setup(t),bytes=audio.diagnostics().bufferBytes;
  for(let tick=1;tick<=450;tick++){
    const f=frame({kind:tick%2?'push':'return',tick,mass:tick%2?1:2});
    for(const [phase,progress]of [[.4,0],[.50,.17],[.63,.5],[.76,.84],[.86,1],[.94,1],[1,1]])draw(f,phase,progress,{},.025);
    const d=audio.diagnostics();assert.ok(d.voices<=12);assert.ok(d.pendingCount<=8);assert.ok(d.seenCount<=384);
  }
  const d=audio.diagnostics();assert.equal(d.bufferCount,26);assert.equal(d.bufferBytes,bytes);
  assert.ok(d.peakVoices<=12);assert.ok(count(audio,'ballastSettle')>0);assert.ok(count(audio,'ballastRatchet')>0);
  assert.equal(context.buffers.length,26,'No PCM buffer may be generated by a draw or new action');
  assert.equal(context.nodes.filter(node=>node.connections.includes(context.destination)).length,1);
  t.diagnostic(JSON.stringify({actions:450,bufferCount:d.bufferCount,bufferBytes:d.bufferBytes,peakVoices:d.peakVoices,
    voiceLimit:d.voiceLimit,seenCount:d.seenCount,seenLimit:d.seenLimit,pendingCount:d.pendingCount,
    ballastRoll:d.counts.ballastRoll,ballastCrank:d.counts.ballastCrank,ballastRatchet:d.counts.ballastRatchet,ballastSettle:d.counts.ballastSettle}));
  audio.dispose();assert.equal(audio.diagnostics().voices,0);assert.equal(audio.diagnostics().bufferBytes,0);
  assert.equal(context.activeSources().length,0);assert.equal(context.listeners.size,0);
});

test('resonance footsteps, reading, dial, bridge, visible guardian and result keep their semantic timing',async t=>{
  const {audio,draw}=await setup(t),f=frame({kind:'travel',tick:0});delete f.snapshot.adventure.ballast;
  draw(f,0,0,{moving:true,travelDistance:.3});draw(f,0,0,{moving:true,travelDistance:.3});assert.equal(count(audio,'footstep'),1);
  f.snapshot.tick=1;f.snapshot.publicChecksum='read';f.snapshot.adventure.activity={kind:'read',cell:23,tick:1};
  draw(f,.1,0);assert.equal(count(audio,'read'),0);draw(f,.23,0);assert.equal(count(audio,'read'),1);
  f.snapshot.tick=2;f.snapshot.publicChecksum='tune';f.snapshot.adventure.activity={kind:'tune',cell:23,tick:2};
  f.snapshot.adventure.dials=[{cell:23,symbol:'sun'}];f.snapshot.adventure.bridge.open=true;
  draw(f,.34,0,{bridgePending:true});assert.equal(count(audio,'tune'),0);
  draw(f,.35,0,{bridgePending:true});assert.equal(count(audio,'tune'),1);assert.equal(count(audio,'open'),0);
  draw(f,.64,0,{bridgePending:false,ballastPending:false});assert.equal(count(audio,'open'),1);
  f.snapshot.tick=3;f.snapshot.publicChecksum='guardian';f.snapshot.adventure.activity={kind:'travel',cell:23,tick:3};
  f.snapshot.visibleCells.push(24);f.snapshot.threats=[{id:'known',cell:24,mode:'pursue',lanternParried:false}];
  const guardians=[{id:'known',cell:24,visible:true,inFrame:true,position:{x:2,z:0},travelDistance:.4}];
  draw(f,0,0,{guardians});assert.equal(audio.diagnostics().guardianAudible,true);
  f.snapshot.tick=4;f.snapshot.publicChecksum='parry';f.snapshot.threats[0].lanternParried=true;
  draw(f,0,0,{guardians});assert.equal(count(audio,'parry'),1);
  f.snapshot.tick=5;f.snapshot.publicChecksum='result';f.snapshot.result={reason:'escape'};
  draw(f,0,0,{resultPending:true});assert.equal(count(audio,'result'),0);
  draw(f,0,0,{resultPending:false});assert.equal(count(audio,'result'),1);
  assert.equal(count(audio,'ballastRoll'),0);assert.equal(count(audio,'ballastCrank'),0);
});

test('an ordinary host push drives audio from the actual world trolley after animation at the shared 5400 ms cadence',async t=>{
  // Real public authority + Three machinery, stub Web Audio scheduling. This
  // does not draw WebGL, render native audio, or claim listening evidence.
  const {audio,draw}=await setup(t),saved=global.document;
  global.document={createElement:()=>({getContext:()=>({createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
    putImageData(){},beginPath(){},moveTo(){},lineTo(){},stroke(){}})})};
  t.after(()=>{if(saved===undefined)delete global.document;else global.document=saved;});
  const {readFileSync}=require('node:fs'),threeUrl=pathToFileURL(path.join(path.dirname(require.resolve('three')),'three.module.js')).href;
  const source=readFileSync(path.resolve(__dirname,'../../public/ai-maze-escape/adventure-world.js'),'utf8')
    .replace("'./vendor/three.module.js'",JSON.stringify(threeUrl));
  const {createAdventureWorld,cellPosition}=await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);
  const {createSession,advance,BALLAST_CONFIG}=require('../../scripts/serve-maze-stream.cjs');
  const session=createSession('ballast-first-light',BALLAST_CONFIG);let before=session.controller.frame(),after=null;
  for(let i=0;i<180;i++){
    advance(session);const current=session.controller.frame();
    if(current.snapshot.adventure?.activity?.kind==='push'&&current.snapshot.adventure.activity.tick===current.snapshot.tick){after=current;break;}
    before=current;
  }
  assert.ok(after,'The actual ordinary chapter must reach a public push');
  const world=createAdventureWorld({balanced:true});t.after(()=>world.dispose());
  world.update(before.snapshot);world.update(after.snapshot);assert.equal(world.ballastAction()?.kind,'push');
  const explorerPosition=cellPosition(after.snapshot.currentCell,after.snapshot.width,after.snapshot.height);
  for(let i=0;i<=324;i++){
    const phase=i/324;world.animate(phase*5.4,1/60,{activeBallast:{tick:after.snapshot.tick,phase}});
    const motion=world.ballastAction();
    draw(after,phase,motion.progress,{ballastMotion:motion,ballastPending:world.ballastPending(),explorerPosition,
      cameraTarget:explorerPosition,cameraPosition:{x:explorerPosition.x+7,y:10,z:explorerPosition.z+12}},1/60);
    if(phase<=.4)assert.equal(count(audio,'ballastRoll'),0);
  }
  assert.equal(count(audio,'ballastRoll'),1);assert.equal(count(audio,'ballastSettle'),1);
  assert.equal(count(audio,'ballastCrank'),0);assert.equal(count(audio,'ballastRatchet'),0);
});
