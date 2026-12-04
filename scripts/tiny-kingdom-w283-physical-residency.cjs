'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const html=fs.readFileSync('public/tiny-kingdom/index.html','utf8');
const section=(start,end)=>{
 const a=html.indexOf(start),b=html.indexOf(end,a+start.length);
 assert.ok(a>=0&&b>a,'real production function missing: '+start);
 return html.slice(a,b);
};
const gpu=section('const FOREGROUND_WALKING_SKIN_ENTER_SCREEN_HEIGHT=', 'function isForegroundWalkingSkinCandidate(');
const ctx={Number,Math};
vm.runInNewContext(gpu+';this.gate=physicallySmallWalkingSkinWindow;',ctx);
// W332 admits unselected NON-CONTACT authentic full-body 13-joint
// citizen rigs to 39% of the vertical field and holds to 45%.
// Real labor, freight hands, follow hero and credited meal remain CPU live.
assert.equal(ctx.gate(.17,false),true);
assert.equal(ctx.gate(.389,false),true);
assert.equal(ctx.gate(.390,false),false);
assert.equal(ctx.gate(.395,false),false);
assert.equal(ctx.gate(.395,true),true);
assert.equal(ctx.gate(.449,true),true);
assert.equal(ctx.gate(.450,true),false);
assert.equal(ctx.gate(NaN,true),false);
assert.equal(ctx.gate(-1,true),false);
let terrainHeight=0;
const blockers={clear:false,proximity:0,people:0,core:0},actor={
 name:'Actual farmer courier',job:'farmer',activity:'Traveling to market',
 x:.58,z:0,delivery:{id:'real-receipt-7',stage:'travel'},
 target:[0,12],path:[[0,12]]
};
const camera={
 mode:'delivery',stage:'travel',deliveryId:'real-receipt-7',
 citizen:actor.name,job:actor.job,activity:actor.activity,
 x:0,z:0,at:1000,citySize:14,cityTopology:'physical-lots-14',
 viewWidth:390,viewHeight:844,requestZoom:null,requestPitch:null,
 shot:{yaw:0,pitch:.24,zoom:5.15,target:[0,.91,0],
  routeHeading:0,courierRouteCamera:true}
};
// A bounded test scene for the actual projection/framing code. These are
// physical test obstacles, not claimed gameplay screenshots or live workers.
let roofs=[],posts=[];
const terrainSightline=section('const TERRAIN_SIGHTLINE_MAX_SEGMENTS=28;', '// W280: the genuine workday director');
const production=section('const COURIER_SHOT_TRANSLATE_MAX_METRES=', 'function observedWorkdayCameraPlan(');
const roofBounds=section('const physicalRoofEnvelopeCache=',
 'function getPhysicalRoofEnvelopeResidentAudit(');
const rays=section('// W187 CAMERA_OCCLUSION_BROADPHASE_BEGIN',
 '// W187 CAMERA_OCCLUSION_BROADPHASE_END');
const hands=section('function documentaryWorkHandTargets(',
 'function rotateWorksiteVertices(');
const handTransforms=section('function workSkinPoint(', 'function workSkinSegments(');
const framing=section('function cameraShotFraming(',
 'function projectedWorkerBodyFraction(');
const postProjection=section('function marketCourierPostSightline(', '/* W67');
const env={Math,Number,city:Array(14),canvas:{clientWidth:390,clientHeight:844},
 actionCameraZoom:null,actionCameraPitch:null,
 cameraArchitectureTopologyKey:()=> 'physical-lots-14',
 terrain:()=>terrainHeight,followCameraRoofs:()=>roofs,
 cameraOcclusionStaticRows:new WeakMap(),
 physicalCameraProjection:()=>({tanHorizontal:.46,tanVertical:1}),
 physicalMarketUprights:()=>posts,physicalReceivingHallPosts:()=>[],
 // Exercise both real hauling wrists with the renderer's actual coordinate
 // transforms, using a bounded original-rig-shaped fixture at a known pose.
 people:[actor],isLoadedCourierOnRoad:p=>p===actor,
 citizenRigPose:()=>({working:false,hauling:true,acting:{lean:0,crouch:0},
  arms:[{wrist:[-.29,.45,-.2]},{wrist:[.29,.45,-.2]}]}),
 citizenEmbodiedPose:()=>({spineShift:0,forwardLean:0,rise:0}),
 realWorkerFacing:()=>0,
 selectVisibleCitizenDetail:()=>({indices:new Set([0])}),
 isWorkingAtSite:()=>false,
 cameraShotProximityWarnings:()=>blockers.proximity,
 projectedWorkdayOccluders:()=>({foregroundCitizenBlockers:blockers.people}),
 physicalFollowEyeClearance:()=>({clear:!blockers.clear}),
 foregroundSceneProjection:()=>({cover:.03,cargoCover:.02,buildingCover:.01,
  actorCoreCover:blockers.core,volumes:2}),
 foregroundVegetationProjection:()=>({cover:.04,faceBlockers:0}),
 projectedWorkerBodyFraction:()=>.29};
vm.runInNewContext(roofBounds+rays+handTransforms+hands+framing+postProjection+
 terrainSightline+production+';this.check=tryReusePhysicalCourierShot;',env);
const before=JSON.stringify(actor),planned=env.check(camera,actor,0,1400);
assert.ok(planned,'genuine straight courier should get a physical revalidation');
assert.equal(planned.physicallyRevalidatedCourierShot,true);
assert.ok(Math.abs(planned.target[0]-.58)<1e-8);
assert.equal(JSON.stringify(actor),before,'camera must not mutate authority');
assert.equal(planned.marketPostSightline.centerCover,0);
assert.equal(planned.blockedBodyRays,0);
assert.equal(planned.bodyVisibleFraction,1);
assert.equal(planned.handTargetsInspected,2,'both real hauling wrists are inspected');
// A formerly clear translated eye now looks through a real test timber.
// Use production clipped post projection, not a mock returning "blocked".
posts=[{x:.58,z:2.5,height:3,width:.24}];
assert.ok(env.marketCourierPostSightline(planned.eye,planned.target).workerCoreCover>.045);
assert.equal(env.check(camera,actor,0,1400),null,
 'new physical post in front of the courier invalidates the cached lens');
posts=[];
// The central target ray and hauling wrists stay open while the upper body is hidden. This
// catches regressions that recheck only the courier centre on translation.
roofs=[{x:.58,z:2.5,rx:1,rz:.03,bottom:1.82,top:2.3,kind:'market-stall-screen'}];
assert.equal(env.followRayBlockers(planned.eye,planned.target,roofs),0);
assert.ok(env.cameraShotFraming(planned,roofs,actor).blockedBodyRays>2);
assert.equal(env.cameraShotFraming(planned,roofs,actor,
 env.documentaryCourierHandTargets(actor)).handBlockers,0);
assert.equal(env.check(camera,actor,0,1400),null,
 'current body occlusion must invalidate an otherwise clear centre ray');
roofs=[];
// A thin physical obstacle crosses one wrist ray but misses every body ray.
// This specifically fails if the traveling courier uses the stationary-work
// helper (which would silently provide no wrist targets during travel).
const haulingHands=env.documentaryCourierHandTargets(actor);
const midpoint=planned.eye.map((value,i)=>(value+haulingHands[0][i])*.5);
roofs=[{x:midpoint[0],z:midpoint[2],rx:.012,rz:.012,
 bottom:midpoint[1]-.03,top:midpoint[1]+.03,kind:'market-stall-post'}];
const wristFraming=env.cameraShotFraming(planned,roofs,actor,haulingHands);
assert.equal(wristFraming.blockedBodyRays,0);
assert.equal(wristFraming.handBlockers,1);
assert.equal(env.check(camera,actor,0,1400),null,
 'an obstructed hauling wrist invalidates a body-clear cached courier lens');
roofs=[];
for(const field of ['proximity','people','core']){
 blockers[field]=field==='core'?.3:1;
 assert.equal(env.check(camera,actor,0,1400),null,
  'current '+field+' occlusion must not reuse the old framing');
 blockers[field]=0;
}
const stale={...camera,shot:{...camera.shot,blockedBodyRays:6,handBlockers:2,
 marketPostSightline:{centerCover:.9,workerCoreCover:.9,workerFaceCover:.9}}};
const cachedBefore=JSON.stringify(stale),refreshed=env.check(stale,actor,0,1400);
assert.ok(refreshed);
assert.equal(refreshed.blockedBodyRays,0,'returned body evidence is current');
assert.equal(refreshed.handBlockers,0,'returned hand evidence is current');
assert.equal(refreshed.marketPostSightline.centerCover,0,'returned post evidence is current');
assert.equal(JSON.stringify(stale),cachedBefore,'revalidation must not rewrite its cache input');
assert.equal(env.check({...camera,stage:'unloading'},actor,0,1400),null);
assert.equal(env.check(camera,{...actor,path:[[12,0]]},0,1400),null,
 'real route turns must force a complete orbit replan');
assert.equal(env.check(camera,{...actor,x:3},0,1400),null,
 'large movement cannot reuse the old eye');
terrainHeight=3.5;
assert.equal(env.check(camera,actor,0,1400),null,
 'Terrain-blocked real freight sightline must invalidate cached follow lens');
terrainHeight=0;
blockers.clear=true;
assert.equal(env.check(camera,actor,0,1400),null,
 'blocked physical eye must fall back to original 3D camera search');
console.log('W283 contracts: native near-passenger GPU skin thresholds, explicit true-contact exclusions inherited, straight physically checked courier view, real path/eye invalidation, no authority mutation: PASS');
