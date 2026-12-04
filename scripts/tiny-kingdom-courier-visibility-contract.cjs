'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const {test}=require('node:test');
const html=fs.readFileSync(process.env.TINY_KINGDOM_SOURCE||path.join(__dirname,'../public/tiny-kingdom/index.html'),'utf8');
const begin=html.indexOf('const COURIER_SHOT_TRANSLATE_MAX_METRES=');
const end=html.indexOf('function observedWorkdayCameraPlan(',begin);
assert.ok(begin>=0&&end>begin,'Extract the real translated-courier camera policy');
const production=html.slice(begin,end);
function run(changes={}){
 const citizen={name:'Alina',job:'farmer',activity:'Carrying grain to market',x:.3,z:1,
  path:[[.3,7]],delivery:{id:'parcel-1',stage:'travel'}};
 const cache={mode:'delivery',stage:'travel',deliveryId:'parcel-1',at:100,citizen:'Alina',job:'farmer',
  activity:citizen.activity,citySize:12,cityTopology:'same',viewWidth:390,viewHeight:844,
  requestZoom:null,requestPitch:null,x:0,z:1,shot:{courierRouteCamera:true,routeHeading:0,
   yaw:0,pitch:.24,zoom:4.5,eye:[0,2,5.5],target:[0,1.02,1],
   marketPostSightline:{centerCover:0,workerCoreCover:0,workerFaceCover:0}}};
 const clearFraming={handBlockers:0,foregroundCitizenBlockers:0,blockedBodyRays:0,
  cameraProximityWarnings:0,bodyVisibleFraction:1};
 const post={centerCover:0,workerCoreCover:0,workerFaceCover:0,postsInFrame:0,...changes.post};
 const scene={cover:0,cargoCover:0,actorCoreCover:0,...changes.scene};
 const context=vm.createContext({city:Array(12),canvas:{clientWidth:390,clientHeight:844},
  actionCameraZoom:null,actionCameraPitch:null,cameraArchitectureTopologyKey:()=> 'same',
  terrain:()=>0,followCameraRoofs:()=>[],physicalFollowEyeClearance:()=>({clear:true}),
  followRayBlockers:()=>0,foregroundSceneProjection:()=>scene,
  foregroundVegetationProjection:()=>({cover:0,faceBlockers:0}),projectedWorkerBodyFraction:()=>.3,
  terrainClearWorkerSightline:()=>true,marketCourierPostSightline:()=>post,
  documentaryWorkHandTargets:()=>[],documentaryCourierHandTargets:()=>[[.3,.8,1]],
  cameraShotFraming:()=>({...clearFraming,...changes.framing})});
 vm.runInContext(production,context);
 const before=JSON.stringify({citizen,cache});
 const result=context.tryReusePhysicalCourierShot(cache,citizen,0,1400);
 assert.equal(JSON.stringify({citizen,cache}),before,'Camera revalidation is read-only');
 return {result,post};
}
test('translated courier shot cannot reuse a formerly clear view through a new post',()=>{
 for(const post of [{centerCover:.2},{workerCoreCover:.5},{workerFaceCover:.6}]){
  assert.equal(run({post}).result,null,'Current timber cover must force the full camera search');
 }
});
test('a moving courier retains only currently visible hands and body',()=>{
 for(const framing of [{handBlockers:1},{foregroundCitizenBlockers:1},{blockedBodyRays:3}]){
  assert.equal(run({framing}).result,null,'Current physical framing must be checked');
 }
 assert.equal(run({scene:{actorCoreCover:.4}}).result,null);
});
test('a clear translated view retains current measured post and hand evidence',()=>{
 const {result,post}=run();
 assert.ok(result?.physicallyRevalidatedCourierShot);
 assert.deepEqual(result.marketPostSightline,post);
 assert.equal(result.handBlockers,0);
 assert.equal(result.blockedBodyRays,0);
 assert.equal(result.target[0],.3);
});
test('traveling courier wrists use the rendered compact or detailed body transform',()=>{
 const helperStart=html.indexOf('function documentaryCourierHandTargets(');
 assert.ok(helperStart>=0,'Traveling courier needs real hand targets, not stationary-work-only targets');
 const helperEnd=html.indexOf('\nfunction ',helperStart+10);
 const extract=name=>{
  const start=html.indexOf('function '+name+'(');
  const end=html.indexOf('\nfunction ',start+10);
  assert.ok(start>=0&&end>start);return html.slice(start,end);
 };
 for(const detailed of [false,true]){
  const person={name:'Alina',x:3,z:4};
  const rig={working:false,hauling:true,acting:{lean:.2,crouch:.08},
   arms:[{wrist:[-.29,.45,-.2]},{wrist:[.29,.45,-.2]}]};
  const body={spineShift:.03,forwardLean:.06,rise:.01};
  const context=vm.createContext({people:[person],isLoadedCourierOnRoad:p=>p===person,
   citizenRigPose:()=>rig,citizenEmbodiedPose:()=>body,terrain:()=>.4,
   realWorkerFacing:()=>Math.PI/2,
   selectVisibleCitizenDetail:()=>({indices:new Set(detailed?[0]:[])})});
  vm.runInContext(extract('workSkinPoint')+'\n'+extract('workSkinDetailedPoint')+'\n'+
   html.slice(helperStart,helperEnd),context);
  const before=JSON.stringify({person,rig,body});
  const hands=context.documentaryCourierHandTargets(person);
  assert.equal(hands.length,2,'Both real hauling wrists must be inspected');
  for(const hand of hands)assert.ok(hand.every(Number.isFinite));
  assert.ok(hands[0][2]>hands[1][2],'A quarter-turn rotates original left and right wrists into world Z');
  assert.equal(context.documentaryCourierHandTargets({name:'Stranger'}).length,0);
  assert.equal(JSON.stringify({person,rig,body}),before);
 }
});
