'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {productionFunction,snapshotFixture,deepFreeze,classList,findNodes,parsed,ts}=require('./helpers/marble-three.cjs');
const {createReplayDirector}=require('../../games/marble-survival/public/complete-runtime/replay-director.js');
async function controls(create,eq){
 const frames=Array.from({length:31},(_,i)=>({version:1,tick:i*4,runIndex:3,lifecycle:'active',season:{id:'test'},round:{index:4,introRemaining:0},arena:{id:'course'},marbles:[{id:1}],camera:{directive:{mode:'finish',focusIds:[1]}},events:[]}));
 const source={version:1,available:true,seasonId:'test',runIndex:3,roundIndex:4,tickRate:60,sampleEveryTicks:4,firstTick:0,lastTick:120,highlight:{seq:7,type:'marble-qualified',tick:100,data:{marbleId:1,crossingFraction:.5}},frames};
 const final=(remaining=240)=>({...frames.at(-1),lifecycle:'intermission',result:{kind:'champion',championId:1},broadcast:{tickRate:60,playbackRemainingTicks:remaining}});
 let now=0,shown=null,requests=0,complete;
 let d=create({now:()=>now,presentedFrame:()=>shown,fetchReplay:async()=>{requests++;return source;}});
 await d.acceptLiveSnapshot(final(240));eq(requests,1);eq(Boolean(d.getFrame()),true);
 now=1400;eq(d.getFrame(),null);
 d=create({now:()=>now,presentedFrame:()=>shown,fetchReplay:async()=>{requests++;return source;}});
 shown={snapshot:final(),replay:false};await d.acceptLiveSnapshot(final());eq(requests,1);eq(d.getFrame(),null);
 shown=null;now=0;
 d=create({now:()=>now,presentedFrame:()=>shown,fetchReplay:()=>new Promise(resolve=>{complete=resolve})});
 const pending=d.acceptLiveSnapshot(final());shown={snapshot:final(),replay:false};complete(source);await pending;eq(d.getFrame(),null);
 d=create({now:()=>now,fetchReplay:async()=>source});await d.acceptLiveSnapshot(final(150));eq(d.getFrame(),null);
 d=create({now:()=>now,fetchReplay:async()=>source});await d.acceptLiveSnapshot({...final(150),lifecycle:'round-result',result:null});eq(Boolean(d.getFrame()),true);
 now=50;await d.acceptLiveSnapshot(final(150));eq(d.getFrame(),null);
}
test('terminal replay reserves result time and cannot interrupt a submitted championship',async()=>controls(createReplayDirector,assert.equal));
test('network adapter does not advance WebGL HUD beyond submitted snapshot',()=>{
 const old=deepFreeze(snapshotFixture({tick:100})),next=deepFreeze(snapshotFixture({tick:110}));
 const calls=[],events=[],bindings={snapshot:old,previousSnapshot:null,cameraState:null,cameraArenaId:null,rotationById:new Map(),snapshotReceivedAt:0,
 performance:{now:()=>123},window:{marbleRenderFrame:{snapshot:old},dispatchEvent:e=>events.push(e)},shell:{classList:classList(['webgl-ready'])},CustomEvent:class{constructor(type,{detail}){this.type=type;this.detail=detail;}},
 renderHud:s=>calls.push(s),playNewAudio(){}};
 bindings.updateRotation=productionFunction('updateRotation',bindings,'app.js');
 const accept=productionFunction('acceptSnapshot',bindings,'app.js');accept(next);
 assert.equal(calls.length,0);assert.strictEqual(bindings.window.marbleLatestSnapshot,next);assert.strictEqual(events[0].detail,next);
 bindings.window.marbleRenderFrame=null;const fallback=deepFreeze(snapshotFixture({tick:120}));accept(fallback);assert.strictEqual(calls[0],fallback);
});
test('broadcast frame notification follows render publication and readiness',()=>{
 const calls=findNodes(n=>ts.isCallExpression(n)),publish=findNodes(n=>ts.isBinaryExpression(n)&&n.left.getText(parsed())==='window.marbleRenderFrame'&&n.right.getText(parsed()).includes('snapshot:latest'))[0];
 const ready=calls.find(n=>n.expression.getText(parsed())==='shell.classList.add'&&n.arguments[0]?.text==='webgl-ready');
 const notification=calls.find(n=>n.expression.getText(parsed())==='window.dispatchEvent'&&n.arguments[0]?.arguments?.[0]?.text==='marble-frame-submitted');
 assert.ok(publish&&ready&&notification);assert.ok(publish.end<ready.pos&&ready.end<notification.pos);
});
