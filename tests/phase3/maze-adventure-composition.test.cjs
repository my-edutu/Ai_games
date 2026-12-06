'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');
const {pathToFileURL}=require('node:url');
const motion=()=>import(pathToFileURL(path.resolve(__dirname,'../../public/ai-maze-escape/adventure-motion.mjs')).href);
const three=()=>import(pathToFileURL(path.join(path.dirname(require.resolve('three')),'three.module.js')).href);
const safe={left:-.94,right:.94,bottom:-.76,top:.88};
const searchBodies=[
  {min:{x:-3.9,y:0,z:-10.3},max:{x:-2.5,y:1.75,z:-8.9}},
  {min:{x:-1.5,y:0,z:-4.7},max:{x:1.5,y:2.8,z:-1.7}},
];
function assertFits(THREE,shot,aspect,bounds){
  const camera=new THREE.PerspectiveCamera(42,aspect,.15,180);
  camera.position.set(shot.position.x,shot.position.y,shot.position.z);
  camera.lookAt(shot.target.x,shot.target.y,shot.target.z);camera.updateMatrixWorld(true);
  for(const box of bounds)for(const x of [box.min.x,box.max.x])for(const y of [box.min.y,box.max.y])for(const z of [box.min.z,box.max.z]){
    const p=new THREE.Vector3(x,y,z).project(camera);
    assert.ok(p.x>=safe.left-1e-8&&p.x<=safe.right+1e-8&&p.y>=safe.bottom-1e-8&&p.y<=safe.top+1e-8,
      `physical corner ${[x,y,z]} projects outside the unchanged safe frame: ${[p.x,p.y]}`);
  }
}

test('the recorded stationary search relationship fits both actors without the distant Pip-centred pivot',async()=>{
  const THREE=await three(),{fitObservedCamera,observedCompositionTarget}=await motion();
  assert.equal(typeof observedCompositionTarget,'function','observed actor relationship composition is missing');
  // Controlled boxes reconstruct the Round 8 tick 50 positions. They are not
  // asserted to reproduce the articulated source pose or its pixel quality.
  const old=fitObservedCamera({target:{x:-3.55,y:.55,z:-10.2},bounds:searchBodies,aspect:16/9,pitch:.706,minDistance:16.28});
  assert.ok(old.distance>29,'the fixture must reproduce the observed unnecessary pullback');
  const target=observedCompositionTarget({bounds:searchBodies,groundY:0});
  for(const aspect of [16/9,390/844,844/390]){
    const shot={...fitObservedCamera({target,bounds:searchBodies,aspect,pitch:.46,minDistance:12.2}),target};
    assertFits(THREE,shot,aspect,searchBodies);
    if(aspect===16/9)assert.ok(shot.distance<17,'centering the public pair must remove the recorded extra distance');
  }
});

test('stationary interaction composition does not creep with breathing or repeated identical public actions',async()=>{
  const {createObservedCameraMemory}=await motion();
  assert.equal(typeof createObservedCameraMemory,'function','shot memory is missing');
  const memory=createObservedCameraMemory(),first=memory.focus({key:'read:49',target:{x:1,y:.95,z:2},hold:true,delta:1/60,reset:true});
  for(let i=0;i<200;i++)assert.deepEqual(memory.focus({key:'read:49',target:{x:1+Math.sin(i)*.08,y:.95+Math.cos(i)*.01,z:2},hold:true,delta:1/60}),first);
  const next=memory.focus({key:'travel:landing',target:{x:4,y:.95,z:2},hold:false,delta:.3});
  assert.ok(next.x>first.x,'real travel must release a held interaction');
});

test('wall and distance release use elapsed hysteresis and remain bounded across reset',async()=>{
  const {createObservedCameraMemory}=await motion();
  assert.equal(typeof createObservedCameraMemory,'function');
  const memory=createObservedCameraMemory({releaseSeconds:1.2});
  assert.deepEqual(memory.cutaways(['wall-a'],.1),['wall-a']);
  for(let i=0;i<5;i++)assert.deepEqual(memory.cutaways([],.2),['wall-a'],'a transient clear ray cannot pump the wall back into view');
  assert.deepEqual(memory.cutaways([],.25),[]);
  assert.equal(memory.distance(16,.1,true),16);
  for(let i=0;i<5;i++)assert.equal(memory.distance(12,.2),16,'a short clear interval cannot immediately zoom in again');
  assert.ok(memory.distance(12,.3)<16);
  assert.equal(memory.distance(22,.01),22,'a current full-body fit may expand immediately');
  for(let i=0;i<12;i++)memory.distance(memory.distance(12,.2),0);
  assert.ok(memory.distance(12,0)<22,'reconfirming the actual fitted eye cannot restart the contraction clock');
  memory.reset();assert.deepEqual(memory.cutaways([],.1),[]);assert.equal(memory.distance(12,.1),12);
});

test('the open disclosed bridge is staged before entry without an exit or private route',async()=>{
  const {observedBridgeStage}=await motion();
  assert.equal(typeof observedBridgeStage,'function','pre-entry bridge support composition is missing');
  const bridge={id:'seen-span',open:true,a:{x:0,y:0,z:0},b:{x:0,y:0,z:-3.2}};
  const stage=observedBridgeStage({bridge,position:{x:0,y:0,z:4.5},direction:{x:0,z:-1},moving:true});
  assert.ok(stage,'the current position is still outside the bridge approach');
  assert.equal(stage.key,'bridge:seen-span');assert.equal(stage.support.length,3);
  assert.deepEqual(stage.receiving,bridge.b);
  const crossing=observedBridgeStage({bridge,position:{x:0,y:0,z:-2.7},direction:{x:0,z:-1},moving:true,previous:stage});
  assert.deepEqual(crossing.receiving,bridge.b,'the receiving floor cannot flip to the departed side halfway across');
  assert.equal(observedBridgeStage({bridge:{...bridge,open:false},position:{x:0,y:0,z:4.5},direction:{x:0,z:-1},moving:true}),null);
  assert.equal(observedBridgeStage({bridge,position:{x:0,y:0,z:4.5},direction:{x:0,z:1},moving:true}),null,'an aborted approach must not invent forward travel');
  assert.equal(observedBridgeStage({bridge:null,position:{x:0,y:0,z:0},direction:{x:0,z:-1},moving:true}),null);
});

test('hidden Pip sightlines use an actual supplied head box, while travel keeps body and ground coverage',async()=>{
  const {observedHeadSightlines,observedBodySightlines}=await motion();
  assert.equal(typeof observedHeadSightlines,'function','physical hidden-head cue coverage is missing');
  const head={min:{x:-.38,y:1.08,z:-.31},max:{x:.38,y:1.72,z:.41}},copy=JSON.stringify(head);
  const points=observedHeadSightlines(head);
  assert.ok(points.length>=3&&points.every(p=>p.y>=head.min.y&&p.y<=head.max.y&&p.x>=head.min.x&&p.x<=head.max.x&&p.z>=head.min.z&&p.z<=head.max.z));
  assert.equal(JSON.stringify(head),copy);
  const body=observedBodySightlines({x:0,y:0,z:0},{min:{x:-.6,y:0,z:-.5},max:{x:.6,y:2.1,z:.5}});
  assert.equal(body.length,9);assert.ok(body.some(p=>p.y<.25));assert.ok(body.some(p=>p.y>1.8));
});

test('a disclosed foreground cutaway is considered before an otherwise avoidable camera climb',async()=>{
  const THREE=await three(),{chooseComposedObservedCamera}=await motion();
  assert.equal(typeof chooseComposedObservedCamera,'function','cuttable foreground composition is missing');
  const target={x:-1.2,y:.95,z:-6},before=JSON.stringify(searchBodies);
  const shot=chooseComposedObservedCamera({target,bounds:searchBodies,aspect:16/9,minDistance:12.2,preferredPitch:.46,
    wallHitsAt:eye=>eye.y<13?['near-wall']:[],
    occlusionAt:(eye,cutawayKeys)=>[eye.y<13&&!cutawayKeys.includes('near-wall')?9:0,0,0,0]});
  assert.ok(shot.pitch<=.5,'a removable foreground facade cannot force the recorded overhead response');
  assert.deepEqual(shot.cutawayKeys,['near-wall']);assert.deepEqual(shot.occlusion,[0,0,0,0]);
  assertFits(THREE,shot,16/9,searchBodies);assert.equal(JSON.stringify(searchBodies),before);
  const blocked=chooseComposedObservedCamera({target,bounds:searchBodies,aspect:16/9,minDistance:12.2,preferredPitch:.46,
    wallHitsAt:()=>[],occlusionAt:()=>[3,0,0,0]});
  assert.deepEqual(blocked.occlusion,[3,0,0,0],'a non-cuttable trolley/door obstruction remains honestly unresolved');
});

test('the witnessed bridge departure clears the retained real post without an overhead shot',async()=>{
  const THREE=await three(),{chooseComposedObservedCamera,observedBodySightlines}=await motion();
  const saved=global.document;
  global.document={createElement:()=>({getContext:()=>({createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
    putImageData(){},beginPath(){},moveTo(){},lineTo(){},stroke(){}})})};
  const threeUrl=pathToFileURL(path.join(path.dirname(require.resolve('three')),'three.module.js')).href;
  const source=fs.readFileSync(path.resolve(__dirname,'../../public/ai-maze-escape/adventure-world.js'),'utf8')
    .replace("'./vendor/three.module.js'",JSON.stringify(threeUrl));
  const {createAdventureWorld}=await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);
  const {createSession,advance,ADVENTURE_CONFIG}=require('../../scripts/serve-maze-stream.cjs');
  const session=createSession('resonance-first-light',ADVENTURE_CONFIG),world=createAdventureWorld({balanced:true});
  try{
    for(let i=0;i<69;i++){advance(session);world.update(session.controller.frame().snapshot);world.animate(i,1,{reducedMotion:true});}
    const bounds=[{min:{x:-10.40,y:0,z:2.48},max:{x:-9.09,y:2.47,z:3.90}},
      {min:{x:-1.2,y:0,z:2.1},max:{x:1.2,y:2.1,z:4.3}}];
    // This is the actual unresolved relationship from a no-draw execution of
    // the new scene, not a chosen beauty frame: the left flank hits a post.
    const target={x:-2.0636127126234736,y:.95,z:2.6525635968929127};
    const samples=observedBodySightlines({x:-9.6,y:0,z:3.2},bounds[0]);
    const blocked=(eye,cutawayKeys)=>samples.filter(sample=>world.viewBlocked(eye,new THREE.Vector3(sample.x,sample.y,sample.z),{cutawayKeys})).length;
    const shot=chooseComposedObservedCamera({target,bounds,aspect:16/9,minDistance:12.6,preferredPitch:.46,
      wallHitsAt:eye=>world.cameraWallHits(eye,samples),occlusionAt:(eye,keys)=>[blocked(eye,keys),0,0,0]});
    assert.equal(shot.occlusion[0],0,'all existing head/body/ground samples must clear the real bridge post');
    assert.ok(shot.pitch<=.68,'the staged threshold must not require the rejected bird view');
    world.setCameraCutaways(shot.cutawayKeys);world.group.updateMatrixWorld(true);
    for(const sample of samples){
      const point=new THREE.Vector3(sample.x,sample.y,sample.z),eye=new THREE.Vector3(shot.position.x,shot.position.y,shot.position.z),delta=point.sub(eye),distance=delta.length();
      const hits=new THREE.Raycaster(eye,delta.normalize(),0,distance-.03).intersectObject(world.group,true)
        .filter(hit=>!hit.object.material?.transparent);
      assert.equal(hits.length,0,'independent actual triangles must agree with clearance');
    }
    assertFits(THREE,shot,16/9,bounds);
  }finally{world.dispose();global.document=saved;}
});
