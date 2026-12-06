'use strict';
// Full-world human visibility and motion replay. Only shipped save/observe/
// fixed-step APIs are used; the independent shutter oracle runs outside the game.
// The earlier human-geometry runner remains an unchanged historical comparison.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const http=require('node:http');
const crypto=require('node:crypto');
const cp=require('node:child_process');
const vm=require('node:vm');
const {functionSource,createShutterOracle,shutterTriangleHits}=
 require('./tiny-kingdom-shutter-visibility-contract.cjs');
const ROOT=path.resolve(__dirname,'..');
const BASELINE='3b909890450db6253d025e89f568685b35b63731';
const FIXTURE_VALIDATED='0b17626e4181fd77dc635dad1890ff9161449a42';
const ORIGINAL='aec3e4b31de79c2393bf1e4e3759495e29af738d';
const SOURCE='public/tiny-kingdom/index.html';
const FIXTURE='tests/fixtures/tiny-kingdom-human-worlds.json';
// The shipped step(dt) API advances state.t in GAME HOURS, not seconds.
const SAMPLES=8,TICKS_PER_SAMPLE=3,FIXED_STEP=1/30;
const hash=value=>crypto.createHash('sha256').update(
 typeof value==='string'||Buffer.isBuffer(value)?value:JSON.stringify(value)).digest('hex');
function checksum(payload){
 let value=2166136261;const serialized=JSON.stringify(payload);
 for(let i=0;i<serialized.length;i++){value^=serialized.charCodeAt(i);value=Math.imul(value,16777619);}
 return (value>>>0).toString(16).padStart(8,'0');
}
function loadFixtures(){
 const fixtures=JSON.parse(fs.readFileSync(path.join(ROOT,FIXTURE),'utf8'));
 assert.equal(fixtures.provenance.generatedFromCommit,ORIGINAL);
 assert.equal(fixtures.provenance.validatedWithCommit,FIXTURE_VALIDATED);
 for(const [name,expected] of Object.entries({harvest:'80eb4eda',freight:'be4acd07'})){
  const scene=fixtures.scenes[name],snapshot=scene.snapshot;
  assert.equal(snapshot.checksum,expected,'Pinned original '+name+' world');
  assert.equal(checksum(snapshot.payload),expected,'Saved authority checksum verifies');
  assert.equal(hash(snapshot.payload),scene.snapshotPayloadSha256,'Complete saved payload is unchanged');
  assert.equal(snapshot.schema,1);assert.equal(snapshot.algorithm,'seeded-v1');
  assert.equal(snapshot.game,'tiny-ai-civilization');
  assert.ok(snapshot.payload.people.length>=12);
  const actor=snapshot.payload.people.find(p=>p.name===scene.actor);
  assert.ok(actor,'Original selected citizen exists in the complete save');
  if(name==='harvest'){
   assert.equal(actor.name,'Bram');assert.equal(actor.job,'farmer');
   assert.equal(actor.activity,'Harvesting grain');assert.equal(actor.path.length,0);
  }else{
   assert.equal(actor.name,'Isolde');assert.equal(actor.delivery.id,scene.parcelId);
   assert.equal(actor.delivery.escrowed,true);assert.equal(actor.delivery.stage,'travel');
   assert.ok(actor.delivery.amount>0&&actor.path.length>0);
  }
 }
 return fixtures;
}
const REQUIRED_APIS=['setSpeed','setCamera','restoreSnapshot','exportSnapshot','step',
 'watchHarvestShift','watchDelivery','getFrameProfile','getActorPresentationCoverageAudit',
 'getSelectedCitizen','getCamera','getPresentedCameraFrame','getCitizenCameraPlan',
 'getRigPose','getCitizenEmbodiment','getCitizenGaitAudit','getCitizenAnatomy',
 'getForegroundResidentAudit','getForegroundSkinAudit','getWorkingSkinAudit',
 'getWorkSkinPaletteAudit','getOriginalLiveCourierSkinAudit','getWorkdayCompositionAudit',
 'getSimulationTickDebtAudit','getTerrainHeight','getMarketOperatingAudit',
 'getMarketShutterResidencyAudit','getPhysicalProjectionAudit','renderStats','metrics'];
function verifySource(source){
 const apiStart=source.indexOf('window.__tinyKingdom={');
 assert.ok(apiStart>=0,'Original inspection API is present');
 const api=source.slice(apiStart);
 for(const name of REQUIRED_APIS)assert.match(api,new RegExp('\\b'+name+'\\b'),name+' is declared');
 let scripts=0;
 for(const match of source.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)){
  new vm.Script(match[1]);scripts++;
 }
 assert.ok(scripts>0,'The complete original game is compiled');
}
// Across revisions the observer is expected to move. Only the camera recorded
// for one fixed-state screenshot must match its own completed-frame witness.
function compareCamera(actual,expected,label){
 const compare=(a,b,field)=>assert.ok(Number.isFinite(a)&&Number.isFinite(b)&&
  Math.abs(a-b)<=1e-8*Math.max(1,Math.abs(a),Math.abs(b)),label+' '+field+' must match');
 for(const field of ['yaw','pitch','zoom'])compare(actual.camera[field],expected.camera[field],field);
 for(const field of ['focus'])actual.camera[field].forEach((v,i)=>compare(v,expected.camera[field][i],field+i));
 for(const field of ['eye','target'])actual.frame[field].forEach((v,i)=>compare(v,expected.frame[field][i],field+i));
 assert.equal(actual.camera.follow,expected.camera.follow,label+' follow mode');
}
const subtract=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((sum,v,i)=>sum+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit=a=>{const size=Math.hypot(...a);assert.ok(size>1e-9);return a.map(v=>v/size);};
function createVisibilityOracle(source){
 const shutter=createShutterOracle(source),context=shutter.context;
 const anatomy=source.match(/const CITIZEN_HEAD_ANATOMY=Object\.freeze\(\{[\s\S]*?\n\}\);/);
 assert.ok(anatomy,'Exact original head proportions are available');
 const transforms=['workSkinDetailedPoint','rescaleCitizenHead','turnCitizenHead'];
 vm.runInContext(anatomy[0]+'\n'+transforms.map(name=>functionSource(source,name)).join('\n'),context);
 const stalls=JSON.parse(vm.runInContext('JSON.stringify(MARKET_STALLS)',context));
 const shaderStart=source.indexOf('if(materialId>14.0&&materialId<14.5){'),
  shaderEnd=source.indexOf('// W113:',shaderStart);
 assert.ok(shaderStart>0&&shaderEnd>shaderStart,'Original retained shutter shader is present');
 const shutterShader=source.slice(shaderStart,shaderEnd);
 // The independent retained-mesh transform below must be reviewed if this
 // actual shader changes, rather than silently following the camera model.
 const verticalLift=shutterShader.includes('world.y=position.y+opening*1.30;');
 const fragments=verticalLift?['world.y=position.y+opening*1.30;','floor(opening*1000.0+0.5)/1000.0']:
  ['side*1.21,face*.96','opening*1.48','cs*rel.x-sn*rel.y,sn*rel.x+cs*rel.y','floor(opening*1000.0+0.5)/1000.0'];
 for(const fragment of fragments)
  assert.ok(shutterShader.includes(fragment),'Known actual shutter shader: '+fragment);
 const emittedVertices=row=>{
  const live=Float32Array.from(shutter.emit(row.time,true));
  if(!row.shutterResidency.active)return live;
  // Retained shutters are baked closed to Float32 and opened by the actual
  // vertex shader. Ray-test that input precision and hinge transform, not
  // only the double-precision CPU re-emission of an already opened leaf.
  context.data=[];context.renderMarketOperatingShutters(0,true);
  const retained=Float32Array.from(context.data),f=Math.fround;
  const hour=f(f(row.time)%24),opening=f(Math.floor(f(Math.max(0,Math.min(1,
   f(f(hour-f(5.75))/f(1.25)),f(f(f(21.75)-hour)/f(1.25))))*1000)+.5)/1000);
  assert.equal(opening,row.shutters.openFraction,'Recorded resident opening matches shader time precision');
  for(let i=0;i<retained.length;i+=10){
   const leaf=Math.round((retained[i+9]-14)*32)-1,
    stall=stalls[Math.floor(leaf/2)],side=leaf%2?1:-1;
   assert.ok(stall&&leaf>=0&&leaf<8);
   if(verticalLift){retained[i+1]=f(retained[i+1]+f(opening*f(1.30)));continue;}
   const px=f(f(stall.x)+f(side*f(1.21))),pz=f(f(stall.z)+f(stall.face*f(.96))),
    angle=f(f(-side*stall.face*opening)*f(1.48)),cs=f(Math.cos(angle)),sn=f(Math.sin(angle)),
    dx=f(retained[i]-px),dz=f(retained[i+2]-pz),nx=retained[i+3],nz=retained[i+5];
   retained[i]=f(px+f(f(cs*dx)-f(sn*dz)));
   retained[i+2]=f(pz+f(f(sn*dx)+f(cs*dz)));
   retained[i+3]=f(f(cs*nx)-f(sn*nz));retained[i+5]=f(f(sn*nx)+f(cs*nz));
  }
  return retained;
 };
 return {context,shutter,stalls,
  sourceHashes:{shutterEmitter:hash(functionSource(source,'renderMarketOperatingShutters')),
   shutterShader:hash(shutterShader),
   boxEmitter:hash(functionSource(source,'box')),
   detailedPoint:hash(functionSource(source,'workSkinDetailedPoint'))},
  inspect(row){
   assert.ok(Number.isInteger(row.actorIndex)&&row.actorIndex>=0);
   assert.ok(Number.isFinite(row.actorGround));
   const {actor,rig,embodiment}=row,focus=rig.acting.focus;
   assert.ok(Array.isArray(focus)&&focus.length===2,'Real work/hauling direction');
   const bind={x:actor.x,z:actor.z,ground:row.actorGround,
    scale:.92+(row.actorIndex%5)*.045,
    angle:Math.atan2(focus[0]-actor.x,focus[1]-actor.z)};
   const world=point=>Array.from(context.workSkinDetailedPoint(point,rig,embodiment,bind));
   const head=(point,scaleSkull)=>{
    context.data=[...point,0,1,0,1,1,1,0];
    if(scaleSkull)context.rescaleCitizenHead(0,10,0,0,0,1);
    context.turnCitizenHead(0,10,0,0,0,1,embodiment);
    return world(context.data.slice(0,3));
   };
   // These points lie inside the existing coat, neck and skull. Wrists are
   // the actual solved hauling joints transformed exactly like CPU Isolde.
   // No camera-scoring blocker count is used to decide this oracle's result.
   const targets={torso:world([0,.88,0]),chest:world([0,1.05,0]),
    neck:head([0,1.20,0],false),head:head([0,1.45,0],true),
    leftWrist:world(rig.arms[0].wrist),rightWrist:world(rig.arms[1].wrist)};
   const anchors={...targets,crown:head([0,1.735,0],true),
    leftAnkle:world(rig.legs[0].ankle),rightAnkle:world(rig.legs[1].ankle),
    leftShoulder:world(rig.arms[0].shoulder),rightShoulder:world(rig.arms[1].shoulder)};
   const vertices=emittedVertices(row),mounts=Float32Array.from(shutter.emitMounts());
   assert.equal(mounts.length/30,row.mountTriangles,'Source-emitted fixed hardware matches the actual civic mesh audit');
   assert.equal(mounts.length/360,row.mountVolumes,'Every fixed box has its real camera volume');
   assert.ok(mounts.every(Number.isFinite));
   assert.equal(vertices.length,8*84*30,'All eight actual shutter leaves retain every triangle');
   assert.ok(vertices.every(Number.isFinite));
   assert.equal(row.shutters.openFraction,context.marketOperatingAudit().openFraction,
    'Oracle and real renderer use the same authoritative shutter opening');
   for(const [index,stall] of stalls.entries())assert.ok(
    Math.abs(row.stallGrounds[index]-context.terrain(stall.x,stall.z))<1e-9,
    'Oracle terrain agrees with the actual browser at each market hinge');
   const eye=row.frame.eye,forward=unit(subtract(row.frame.target,eye)),
    right=unit(cross(forward,[0,1,0])),up=cross(right,forward),lens=row.projection;
   assert.ok(lens.tanHorizontal>0&&lens.tanVertical>0);
   assert.equal(row.frame.width,row.viewportWidth);
   const project=point=>{
    const d=subtract(point,eye),depth=dot(d,forward);
    const nx=dot(d,right)/(depth*lens.tanHorizontal),ny=dot(d,up)/(depth*lens.tanVertical);
    return {x:(nx+1)*row.frame.width/2,y:(1-ny)*row.frame.height/2,depth,
     onScreen:depth>.06&&Math.abs(nx)<1&&Math.abs(ny)<1};
   };
   const projected=Object.fromEntries(Object.entries(anchors).map(([name,point])=>[name,project(point)]));
   const projectedBody=Object.values(projected),top=Math.min(...projectedBody.map(p=>p.y)),
    bottom=Math.max(...projectedBody.map(p=>p.y)),left=Math.min(...projectedBody.map(p=>p.x)),
    rightEdge=Math.max(...projectedBody.map(p=>p.x));
   const rays=Object.fromEntries(Object.entries({...targets,observedAim:row.frame.target}).map(([name,target])=>{
    const hits=shutterTriangleHits(vertices,eye,target);
    return [name,{target,hits:hits.map(hit=>({...hit,
     point:eye.map((v,i)=>v+(target[i]-v)*hit.t)}))}];
   }));
   const mountRays=Object.fromEntries(Object.entries({...targets,observedAim:row.frame.target}).map(([name,target])=>
    [name,shutterTriangleHits(mounts,eye,target).map(hit=>({mount:Math.floor(hit.triangle/12),triangle:hit.triangle,t:hit.t}))]));
   const mountInterpenetration=[];
   // Mounts are actual emitted axis-aligned boxes: derive exact bounds from
   // the independent mesh, not from the camera's declared envelopes.
   for(let start=0;start<mounts.length;start+=360){
    const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
    for(let v=start;v<start+360;v+=10)for(let a=0;a<3;a++){
     lo[a]=Math.min(lo[a],mounts[v+a]);hi[a]=Math.max(hi[a],mounts[v+a]);
    }
    for(const [name,point] of Object.entries(targets))if(point.every((p,a)=>p>lo[a]+1e-6&&p<hi[a]-1e-6))
     mountInterpenetration.push({target:name,point,mount:start/360});
   }
   // A target inside a real plank cannot become visible through observer
   // movement. Test each emitted convex component using its actual triangle
   // planes, rather than confusing a rotated box's broad AABB with contact.
   const interpenetration=[];
   for(let start=0;start<vertices.length;start+=12*30){
    const center=[0,1,2].map(axis=>{
     let sum=0;for(let v=start;v<start+12*30;v+=10)sum+=vertices[v+axis];
     return sum/36;
    });
    const planes=[];
    for(let t=start;t<start+12*30;t+=30){
     const a=Array.from(vertices.slice(t,t+3)),b=Array.from(vertices.slice(t+10,t+13)),
      c=Array.from(vertices.slice(t+20,t+23));
     let normal=unit(cross(subtract(b,a),subtract(c,a)));
     if(dot(normal,subtract(center,a))>0)normal=normal.map(v=>-v);
     planes.push({a,normal});
    }
    for(const [name,point] of Object.entries(targets)){
     const greatestDistance=Math.max(...planes.map(({a,normal})=>dot(normal,subtract(point,a))));
     if(greatestDistance< -1e-6)interpenetration.push({target:name,point,
      leaf:Math.round((vertices[start+9]-14)*32)-1,
      component:Math.floor(start/(12*30))%7,minimumPenetrationMeters:-greatestDistance});
    }
   }
   return {source:'actual-source-shutter-emission-independent-triangle-rays',
    precision:row.shutterResidency.active?
     'Original closed Float32 mesh plus source-specific shader transform with Float32 arithmetic; double precision two-sided triangle intersections':
     'Original live CPU emission stored as Float32; double precision two-sided triangle intersections',
    shutterPath:row.shutterResidency.active?'original-resident-gpu':'original-live-cpu',
    scope:'Eight original market shutter leaves, with variant-specific physical motion; not a whole-scene visibility or raster-pixel claim',
    triangles:vertices.length/30,meshSha256:hash(Buffer.from(vertices.buffer)),
    opening:row.shutters.openFraction,eye:eye.slice(),targets,projected,rays,interpenetration,
    fixedMounts:{triangles:mounts.length/30,rays:mountRays,interpenetration:mountInterpenetration},
    blockedTargets:Object.entries(rays).filter(([,ray])=>ray.hits.length).map(([name])=>name),
    projectedBody:{left,top,right:rightEdge,bottom,width:rightEdge-left,height:bottom-top,
     heightFraction:(bottom-top)/row.frame.height,
     allAnchorsOnScreen:projectedBody.every(p=>p.onScreen)}};
  }};
}
function cameraChange(actual,before){
 return {intendedObserverChange:true,
  eyeDistance:Math.hypot(...subtract(actual.frame.eye,before.frame.eye)),
  targetDistance:Math.hypot(...subtract(actual.frame.target,before.frame.target)),
  yaw:Math.atan2(Math.sin(actual.camera.yaw-before.camera.yaw),Math.cos(actual.camera.yaw-before.camera.yaw)),
  pitch:actual.camera.pitch-before.camera.pitch,zoom:actual.camera.zoom-before.camera.zoom,
  beforeEye:before.frame.eye.slice(),beforeTarget:before.frame.target.slice(),
  beforeBlockedTargets:before.visibility.blockedTargets.slice()};
}
function visibilityViolations(row,scene,variant){
 const {projectedBody,projected,blockedTargets}=row.visibility;
 const violations=[];
 for(const [target,point] of Object.entries(projected)){
  if(![point.x,point.y,point.depth].every(Number.isFinite))
   violations.push({rule:'finite-body-projection',target,projection:point});
  if(!point.onScreen)violations.push({rule:'body-anchor-on-screen',target,projection:point});
 }
 const minimum=scene.actor==='Isolde'?(row.viewportWidth===390?.18:.21):
  (row.viewportWidth===390?.14:.17);
 if(!(projectedBody.height>=100&&projectedBody.heightFraction>=minimum))
  violations.push({rule:'meaningful-active-body-size',target:'body-bounds',
   requiredPixels:100,requiredFraction:minimum,actual:projectedBody});
 if(scene.actor==='Isolde'&&variant==='after'){
  for(const hit of row.visibility.interpenetration)
   violations.push({rule:'no-anatomy-inside-shutter',...hit});
  for(const hit of row.visibility.fixedMounts.interpenetration)
   violations.push({rule:'no-anatomy-inside-shutter-mount',...hit});
  for(const [target,hits] of Object.entries(row.visibility.fixedMounts.rays))if(hits.length)
   violations.push({rule:'zero-actual-shutter-mount-ray-hits',target,hitCount:hits.length,firstHit:hits[0]});
  for(const target of blockedTargets){
   const ray=row.visibility.rays[target];
   violations.push({rule:'zero-actual-shutter-ray-hits',target,
    point:ray.target,hitCount:ray.hits.length,firstHit:ray.hits[0]});
  }
 }
 return violations;
}
function checkVisibility(row,scene,variant){
 assert.deepEqual(visibilityViolations(row,scene,variant),[],
  'Actual shutter visibility, anatomical clearance and full active-body framing');
}
function checkSample(row,scene){
 assert.equal(row.selected,scene.actor,'The same real actor remains selected');
 assert.equal(row.camera.follow,true);
 assert.ok(row.frame&&row.plan,'A completed frame and genuine camera plan exist');
 assert.equal(row.coverage.frameCurrent,true,'Body-path audit belongs to this authority frame');
 assert.equal(row.coverage.exactlyOneBodyPathPerCitizen,true,'Every real citizen has one original body path');
 assert.equal(row.coverage.people,row.population);
 assert.equal(row.glError,0,'Actual WebGL has no error');
 assert.ok(row.triangles>0&&row.triangles<160000,'Full scene remains below 160k drawn triangles');
 assert.equal(row.pageWidth,row.viewportWidth,'No horizontal page overflow');
 assert.equal(row.reducedMotion,true,'Shipped reduced-motion camera preference is explicit');
 assert.equal(row.tickDebt.simSpeedRequested,0,'Only the declared fixed steps advance authority');
 assert.ok(row.rig&&row.rig.arms.length===2&&row.rig.legs.length===2,'Actual articulated pose is recorded');
 for(const point of row.rig.arms.flatMap(a=>[a.shoulder,a.elbow,a.wrist])
  .concat(row.rig.legs.flatMap(l=>[l.hip,l.knee,l.ankle])))
  assert.ok(Array.isArray(point)&&point.length===3&&point.every(Number.isFinite),'Real joint endpoints are finite');
 const body=row.coverage.entries.find(p=>p.name===scene.actor);
 assert.ok(body&&body.bodyPath!=='missing'&&body.bodyPath!=='not-current');
 if(scene.actor==='Bram'){
  assert.equal(row.actor.activity,'Harvesting grain');assert.equal(row.rig.working,true);
  assert.ok(body.bodyPath.startsWith('resident-'),'The observed farmer must exercise the real GPU body');
  assert.equal(row.foreground.selectedWorksiteAdmission.physicallySkinned,true);
  assert.ok(row.skin.names.includes(scene.actor)&&row.skin.jointBuffers>0&&row.skin.jointFloats>0);
  assert.equal(row.palette.floatsPerPalette,13*16,'Original thirteen-joint palette is used');
 }else{
  assert.equal(row.actor.delivery?.id,scene.parcelId);assert.equal(row.actor.delivery?.escrowed,true);
  assert.equal(row.actor.delivery?.stage,'travel');assert.equal(row.rig.hauling,true);
  assert.equal(body.bodyPath,'original-cpu-detailed','Close loaded courier retains actual detailed body/contact rendering');
 }
}
async function main(){
 const fixtures=loadFixtures();
 verifySource(fs.readFileSync(path.join(ROOT,SOURCE),'utf8'));
 if(process.argv.includes('--verify-fixtures')){
  const oracle=createVisibilityOracle(fs.readFileSync(path.join(ROOT,SOURCE),'utf8'));
  const mesh=oracle.shutter.emit(fixtures.scenes.freight.snapshot.payload.state.t,true);
  assert.equal(mesh.length,8*84*30);assert.ok(mesh.every(Number.isFinite));
  const mounts=oracle.shutter.emitMounts();assert.equal(mounts.length/30,192);assert.ok(mounts.every(Number.isFinite));
  console.log('PASS immutable original worlds, fixture provenance, source/API syntax and actual shutter emitter');return;
 }
 const out=path.join(ROOT,'artifacts/tiny-kingdom-shutter-visibility');fs.mkdirSync(out,{recursive:true});
 const started=Date.now(),report={baseline:BASELINE,fixtureProvenance:fixtures.provenance,
  renderer:'Chromium SwiftShader software WebGL',
  scope:'Same saved world and real moving poses before/after intentional vertical shutter repair; independent actual-shutter visibility gate, not a physical GPU FPS, real-time motion smoothness or whole-product acceptance claim',
  presentation:{reducedMotion:'reduce',clockOverrides:false,hiddenGeometry:false,croppedFrames:false,
   camera:'Shipped harvest/delivery observation is reselected at each fixed-step sample; intended camera deltas are recorded while actor, pose, authority and rendering path stay identical'},
  inputs:{fixedStepGameHours:FIXED_STEP,ticksPerSample:TICKS_PER_SAMPLE,motionSamples:SAMPLES,
   totalGameHoursPerScene:SAMPLES*TICKS_PER_SAMPLE*FIXED_STEP,video:'Fixed-step render sequence; not real-time animation performance'},
  captures:[],errors:[],visibilityViolations:[],status:'RUNNING'};
 const save=()=>fs.writeFileSync(path.join(out,'evidence.json'),JSON.stringify(report,null,2));
 const log=message=>console.log('['+((Date.now()-started)/1000).toFixed(1)+'s] '+message);
 const remainingMs=()=>{
  const remaining=10*60*1000-(Date.now()-started);
  if(remaining<1000)throw Error('Evidence time budget reached; preserving partial artifacts');
  return remaining;
 };
 save();let server,browser;
 const replays=new Map(),comparisons=new Map(),beforeObstructions=new Set();
 try{
  const git=args=>cp.execFileSync('git',args,{cwd:ROOT,encoding:'utf8',maxBuffer:12*1024*1024}).trimEnd();
  const source={before:cp.execFileSync('git',['show',BASELINE+':'+SOURCE],
   {cwd:ROOT,encoding:'utf8',maxBuffer:12*1024*1024}),after:fs.readFileSync(path.join(ROOT,SOURCE),'utf8')};
  verifySource(source.before);report.candidate=git(['rev-parse','HEAD']);
  const oracle={before:createVisibilityOracle(source.before),after:createVisibilityOracle(source.after)};
  assert.deepEqual(oracle.after.stalls,oracle.before.stalls,'No real market stall may be moved or removed');
  for(const name of ['boxEmitter','detailedPoint'])
   assert.equal(oracle.after.sourceHashes[name],oracle.before.sourceHashes[name],
    'Original '+name+' is unchanged by observer repair');
  // The emitter may share its hinge specification with the repaired camera.
  // Compare its actual output, not a source-text hash that forbids refactoring.
  // Intentional physical redesign: preserve closed timber and all components,
  // while proving no new aisle sweep. Old and new exact source oracles remain distinct.
  assert.equal(oracle.before.shutter.emitMounts().length,0,'Historical baseline has no lift mount geometry');
  assert.equal(oracle.after.shutter.emitMounts().length/30,192,'All four original pitches have fixed lift mounts');
  const closedBefore=oracle.before.shutter.emit(5.75,true),closedAfter=oracle.after.shutter.emit(5.75,true);
  assert.equal(closedBefore.length,closedAfter.length);
  for(let k=0;k<closedBefore.length;k++)assert.ok(Math.abs(closedBefore[k]-closedAfter[k])<1e-8,'Closed component parity '+k);
  for(const time of [6.375,13,21,21.75]){
   const mesh=oracle.after.shutter.emit(time,true),lift=oracle.after.context.marketOperatingAudit().openFraction*1.30;
   for(let k=0;k<mesh.length;k++)assert.ok(Math.abs(mesh[k]-closedAfter[k]-(k%10===1?lift:0))<1e-8,'Vertical-only opening '+k);
  }
  report.oracle={implementation:'Independent source-emitted Float32 triangles and two-sided segment/triangle intersections',
   sourceHashes:{before:oracle.before.sourceHashes,after:oracle.after.sourceHashes},
   targets:['torso','chest','neck','head','leftWrist','rightWrist','observedAim'],
   minimumBodyHeightPixels:100,minimumBodyHeightFractions:{harvest:{390:.14,1024:.17},freight:{390:.18,1024:.21}},
   obstructionRequiredBefore:true,candidateFreightTargetsClearAtEverySample:true};
  report.sources={before:{commit:BASELINE,sha256:hash(source.before),file:'source-before.html'},
   after:{commit:report.candidate,sha256:hash(source.after),file:'source-after.html'}};
  fs.writeFileSync(path.join(out,'source-before.html'),source.before);
  fs.writeFileSync(path.join(out,'source-after.html'),source.after);
  fs.copyFileSync(path.join(ROOT,FIXTURE),path.join(out,'original-human-worlds.json'));save();
  server=http.createServer((req,res)=>{
   if(req.url==='/favicon.ico'){res.writeHead(204);res.end();return;}
   const key=req.url==='/before'?'before':req.url==='/after'?'after':null;
   res.writeHead(key?200:404,{'content-type':'text/html; charset=utf-8','cache-control':'no-store'});
   res.end(key?source[key]:'Not found');
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const {chromium}=require('playwright');
  browser=await chromium.launch({headless:true,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  for(const width of [390,1024])for(const variant of ['before','after']){
   const height=width===390?844:720,label=variant+'-'+width;
   const record={variant,width,height,status:'RUNNING',scenes:[]};report.captures.push(record);save();
   const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:1,
    locale:'en-US',colorScheme:'light',reducedMotion:'reduce',
    recordVideo:{dir:path.join(out,'raw-videos'),size:{width,height}}});
   const page=await context.newPage();page.setDefaultTimeout(45000);
   const video=page.video(),errorStart=report.errors.length;
   page.on('pageerror',error=>report.errors.push({capture:label,type:'pageerror',error:String(error)}));
   page.on('console',message=>{if(message.type()==='error')report.errors.push({capture:label,type:'console',error:message.text()});});
   try{
    log(label+' loading complete source');
    await page.goto('http://127.0.0.1:'+server.address().port+'/'+variant,
     {waitUntil:'domcontentloaded',timeout:Math.min(120000,remainingMs())});
    await page.waitForFunction(()=>Boolean(window.__tinyKingdom),null,{timeout:Math.min(120000,remainingMs())});
    await page.evaluate(names=>{
     const g=window.__tinyKingdom;g.setSpeed(0);
     for(const name of names)if(typeof g[name]!=='function')throw Error('Missing actual API '+name);
    },REQUIRED_APIS);
    for(const [name,scene] of Object.entries(fixtures.scenes)){
     const item={scene:name,actor:scene.actor,parcelId:scene.parcelId||null,
      startChecksum:scene.snapshot.checksum,status:'RUNNING',samples:[]};record.scenes.push(item);save();
     const setup=await page.evaluate(({snapshot,name,parcelId})=>{
      const g=window.__tinyKingdom;g.setSpeed(0);
      g.setCamera({yaw:.7,pitch:.7,zoom:34,focus:[0,0]});g.restoreSnapshot(snapshot);
      const before=g.exportSnapshot(),frameBefore=g.getFrameProfile().totalFrames;
      const selection=name==='harvest'?g.watchHarvestShift():g.watchDelivery(parcelId);
      return {before,after:g.exportSnapshot(),selection,frameBefore};
     },{snapshot:scene.snapshot,name,parcelId:scene.parcelId});
     assert.equal(hash(setup.before.payload),scene.snapshotPayloadSha256,'Restore preserves complete original authority');
     assert.equal(hash(setup.after),hash(setup.before),'Camera selection leaves authority unchanged');
     item.selection=setup.selection;
     const collect=async frameBefore=>{
      const handle=await page.waitForFunction(({frameBefore,actor,stalls})=>{
       const g=window.__tinyKingdom;
       if(g.getFrameProfile().totalFrames<=frameBefore)return false;
       const coverage=g.getActorPresentationCoverageAudit();if(!coverage.frameCurrent)return false;
       const snapshot=g.exportSnapshot(),index=snapshot.payload.people.findIndex(p=>p.name===actor);
       const gl=document.getElementById('world').getContext('webgl');
       return {snapshot,actor:snapshot.payload.people[index],actorIndex:index,
        actorGround:g.getTerrainHeight(snapshot.payload.people[index].x,snapshot.payload.people[index].z),
        population:snapshot.payload.people.length,
        time:snapshot.payload.state.t,selected:g.getSelectedCitizen(),camera:g.getCamera(),
        frame:g.getPresentedCameraFrame(),plan:g.getCitizenCameraPlan(),coverage,
        rig:g.getRigPose(index),embodiment:g.getCitizenEmbodiment(index),gait:g.getCitizenGaitAudit(index),
        anatomy:g.getCitizenAnatomy(),foreground:g.getForegroundResidentAudit(),skin:g.getForegroundSkinAudit(),
        compactSkin:g.getWorkingSkinAudit(),palette:g.getWorkSkinPaletteAudit(),
        courierSkin:g.getOriginalLiveCourierSkinAudit(),workday:g.getWorkdayCompositionAudit(),
        shutters:g.getMarketOperatingAudit(),shutterResidency:g.getMarketShutterResidencyAudit(),
        mountTriangles:g.getMarketQuarterStats?.()?.shutterMountTriangles??0,
        mountVolumes:g.getCameraOcclusionModel?.()?.shutterMounts??0,
        stallGrounds:stalls.map(s=>g.getTerrainHeight(s.x,s.z)),projection:g.getPhysicalProjectionAudit(),
        triangles:g.renderStats().lastFrameTriangles,fullSceneTriangles:g.renderStats().lastFrameFullSceneTriangles,
        glError:gl?gl.getError():null,pageWidth:document.documentElement.scrollWidth,viewportWidth:innerWidth,
        reducedMotion:matchMedia('(prefers-reduced-motion: reduce)').matches,
        tickDebt:g.getSimulationTickDebtAudit(),frameProfile:g.getFrameProfile().latest,
        presentedFrameNumber:g.getFrameProfile().totalFrames};
      },{frameBefore,actor:scene.actor,stalls:oracle[variant].stalls},{timeout:Math.min(120000,remainingMs())});
      try{return await handle.jsonValue();}finally{await handle.dispose();}
     };
     const register=(row,index)=>{
      row.sampleIndex=index;row.visibility=oracle[variant].inspect(row);
      checkSample(row,scene);
      // A strict visibility failure remains a failure, but must not prevent
      // the offending frame and later real poses from being captured.
      row.visibility.violations=visibilityViolations(row,scene,variant);
      for(const violation of row.visibility.violations)report.visibilityViolations.push({
       capture:label,scene:name,actor:scene.actor,sampleIndex:index,timeGameHours:row.time,
       presentedFrameNumber:row.presentedFrameNumber,eye:row.frame.eye.slice(),
       viewTarget:row.frame.target.slice(),...violation});
      if(name==='freight'&&variant==='before'&&row.visibility.blockedTargets.some(target=>target!=='observedAim'))
       beforeObstructions.add(width);
      row.checksum=row.snapshot.checksum;row.authoritySha256=hash(row.snapshot.payload);row.rigSha256=hash(row.rig);
      row.embodimentSha256=hash(row.embodiment);
      const replayKey=name+':'+index,priorReplay=replays.get(replayKey);
      if(priorReplay)assert.equal(row.authoritySha256,priorReplay,'Identical real fixed steps across sources and viewports');
      else replays.set(replayKey,row.authoritySha256);
      const cameraKey=width+':'+name+':'+index;
      if(variant==='before')comparisons.set(cameraKey,row);
      else{
       const prior=comparisons.get(cameraKey);assert.ok(prior,'Pinned before frame exists');
       row.cameraChange=cameraChange(row,prior);
       assert.equal(row.rigSha256,prior.rigSha256,'Same actual articulated pose before/after observer change');
       assert.equal(row.embodimentSha256,prior.embodimentSha256,'Same actual head/torso pose before/after observer change');
       assert.equal(row.visibility.triangles,prior.visibility.triangles,'All original shutter components retained');
       row.shutterMeshChanged=row.visibility.meshSha256!==prior.visibility.meshSha256;
       assert.equal(row.visibility.shutterPath,prior.visibility.shutterPath,'Same original shutter rendering path');
       assert.equal(row.coverage.entries.find(p=>p.name===scene.actor).bodyPath,
        prior.coverage.entries.find(p=>p.name===scene.actor).bodyPath,'Same actual human rendering path');
      }
      const snapshot=row.snapshot;delete row.snapshot;return snapshot;
     };
     const captureFrame=async(row,file)=>{
      const before=await page.evaluate(()=>{
       const g=window.__tinyKingdom;
       return {snapshot:g.exportSnapshot(),camera:g.getCamera(),frame:g.getPresentedCameraFrame()};
      });
      assert.equal(hash(before.snapshot.payload),row.authoritySha256,'Screenshot starts in its recorded authority state');
      compareCamera(before,row,'Screenshot start');
      await page.screenshot({path:path.join(out,file),fullPage:false,timeout:Math.min(45000,remainingMs())});
      const after=await page.evaluate(()=>{
       const g=window.__tinyKingdom;
       return {snapshot:g.exportSnapshot(),camera:g.getCamera(),frame:g.getPresentedCameraFrame()};
      });
      assert.equal(hash(after.snapshot),hash(before.snapshot),'Screenshot never advances the fixed-step world');
      compareCamera(after,row,'Screenshot end');
      row.screenshot={file,authoritySha256:row.authoritySha256,eye:row.frame.eye.slice(),
       target:row.frame.target.slice(),cameraStableAcrossCapture:true};
     };
     const initial=await collect(setup.frameBefore);item.initial=initial;register(initial,0);
     assert.equal(initial.authoritySha256,scene.snapshotPayloadSha256,'Rendering cannot advance or change saved authority');
     await captureFrame(initial,label+'-'+name+'-start.png');
     log(label+' '+name+' '+scene.actor+' start; '+initial.triangles+' triangles');
     let finalSnapshot;
     for(let sample=1;sample<=SAMPLES;sample++){
      remainingMs();
      const tick=await page.evaluate(({name,parcelId,ticks,dt})=>{
       const g=window.__tinyKingdom;
       for(let i=0;i<ticks;i++)g.step(dt);
       const before=g.exportSnapshot(),frameBefore=g.getFrameProfile().totalFrames;
       if(name==='harvest')g.watchHarvestShift();else g.watchDelivery(parcelId);
       return {before,after:g.exportSnapshot(),frameBefore};
      },{name,parcelId:scene.parcelId,ticks:TICKS_PER_SAMPLE,dt:FIXED_STEP});
      assert.equal(hash(tick.before),hash(tick.after),'Observation does not alter a real tick result');
      const row=await collect(tick.frameBefore);item.samples.push(row);finalSnapshot=register(row,sample);
      assert.equal(row.authoritySha256,hash(tick.before.payload),'Completed draw leaves authoritative state unchanged');
      await captureFrame(row,label+'-'+name+(sample===SAMPLES?'-end':'-sample-'+sample)+'.png');
      save();log(label+' '+name+' completed '+sample+'/'+SAMPLES+' samples');
     }
     assert.ok(new Set([initial,...item.samples].map(s=>s.rigSha256)).size>1,
      'Reduced camera motion must not freeze the actual worker/courier joints');
     const afterImage=await page.evaluate(()=>window.__tinyKingdom.exportSnapshot());
     assert.equal(hash(afterImage),hash(finalSnapshot),'Screenshot does not advance or change the fixed-step world');
     item.endChecksum=finalSnapshot.checksum;
     item.endSnapshot=label+'-'+name+'-end-world.json';
     fs.writeFileSync(path.join(out,item.endSnapshot),JSON.stringify(finalSnapshot));
     item.screenshots=[label+'-'+name+'-start.png',label+'-'+name+'-end.png'];
     item.motionScreenshots=item.samples.map(row=>row.screenshot.file);
     item.visibilityViolationCount=[initial,...item.samples].reduce((sum,row)=>
      sum+row.visibility.violations.length,0);
     item.status=item.visibilityViolationCount?'FAIL_VISIBILITY':'PASS';save();
    }
    assert.equal(report.errors.length,errorStart,'No page or console errors in '+label);
    record.status=record.scenes.some(scene=>scene.status==='FAIL_VISIBILITY')?'FAIL_VISIBILITY':'PASS';
   }catch(error){
    record.status='FAIL';record.error=String(error);save();
    try{
     record.failureScreenshot=label+'-failure.png';
     await page.screenshot({path:path.join(out,record.failureScreenshot),fullPage:false,
      timeout:Math.min(10000,remainingMs())});
    }catch(captureError){record.failureScreenshotError=String(captureError);}
    throw error;
   }
   finally{
    await context.close();
    if(video){record.video=label+'-harvest-and-freight.webm';fs.renameSync(await video.path(),path.join(out,record.video));}
    save();
   }
  }
  report.beforeObstructionReproducedAtWidths=[...beforeObstructions];
  report.allCapturesCompleted=true;save();
  assert.deepEqual([...beforeObstructions].sort((a,b)=>a-b),[390,1024],
   'The actual old obstruction is reproduced at both viewport sizes');
  if(report.visibilityViolations.length)throw Error(report.visibilityViolations.length+
   ' strict visibility violations; all real pose frames and videos were captured. See evidence.json.');
  report.status='PASS';log('PASS real human visibility, moving poses, all shutter components and identical authority replays');
 }catch(error){report.status='FAIL';report.failure=String(error);process.exitCode=1;console.error(error);}
 finally{
  report.elapsedSeconds=(Date.now()-started)/1000;save();
  if(browser)await browser.close();if(server)await new Promise(resolve=>server.close(resolve));
 }
}
if(require.main===module)main().catch(error=>{console.error(error);process.exitCode=1;});
module.exports={loadFixtures,verifySource,createVisibilityOracle,checkVisibility,visibilityViolations,cameraChange};
