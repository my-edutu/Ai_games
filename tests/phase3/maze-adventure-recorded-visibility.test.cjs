'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {atRecord,moduleAt}=require('../tooling/maze-recorded-camera-fixture.cjs');

function cues(f,root,guardian=false,hidden=false){
  const names=guardian?['warden mask','rooted guardian readable pupil -1','rooted guardian readable pupil 1',
    'flared elytron -1','flared elytron 1','foreleg pincer -1','foreleg pincer 1']:
    ['curious head','eye -1','eye 1',...(hidden?[]:['breathing torso','ankle -1','ankle 1'])];
  const points=names.map(n=>root.getObjectByName(n)).filter(Boolean).map(o=>({label:o.name,...o.getWorldPosition(new f.THREE.Vector3())}));
  if(!hidden&&!guardian)root.traverse(o=>{if(o.name==='glove')points.push({label:'connected glove',...o.getWorldPosition(new f.THREE.Vector3())});});
  return points;
}
function ownEndpointHit(hit,point){
  // A connected glove/grip ends inside this exact solid handrail. Its own
  // front surface is the reached target, not an intervening post. Require
  // ownership by this physical mesh; never exempt an installation or cart.
  if(hit.object.name!=='Ballast push handrail')return false;
  const local=hit.point.clone().set(point.x,point.y,point.z);hit.object.worldToLocal(local);
  if(!hit.object.geometry.boundingBox)hit.object.geometry.computeBoundingBox();
  return hit.object.geometry.boundingBox.containsPoint(local);
}
function assertFrame(f,shot,bounds,aspect){
  const c=new f.THREE.PerspectiveCamera(42,aspect,.15,180);c.position.copy(shot.position);c.lookAt(shot.target.x,shot.target.y,shot.target.z);c.updateMatrixWorld(true);
  for(const b of bounds)for(const x of [b.min.x,b.max.x])for(const y of [b.min.y,b.max.y])for(const z of [b.min.z,b.max.z]){
    const p=new f.THREE.Vector3(x,y,z).project(c);assert.ok(p.x>=-.940001&&p.x<=.940001&&p.y>=-.760001&&p.y<=.880001,'the complete physical body must still fit');}
}

for(const scenario of [
  {name:'resonance',sequence:69,label:'archive approach at native 25.064 s',moving:true},
  {name:'resonance',sequence:89,label:'guardian doorway at native 36.505–38.191 s',guardian:true},
  {name:'ballast',sequence:114,label:'gantry during the recorded 44.485–46.087 s push',action:true},
])test(`actual geometry protects ${scenario.label}`,async()=>{
  const f=await atRecord(scenario.name,scenario.sequence),{world,record,explorer,wardens}=f;
  try{
    const {observedBodySightlines,observedHeadSightlines,chooseComposedObservedCamera}=await import(moduleAt('adventure-motion.mjs'));
    const hidden=record.snapshot.adventure.hidden&&!record.render.explorerMoving,heroBox=f.bound(explorer.group),
      guardBoxes=wardens.map(w=>f.bound(w.model.group)),bounds=[heroBox,...guardBoxes];
    const heroCues=cues(f,explorer.group,false,hidden),guardCues=wardens.flatMap(w=>cues(f,w.model.group,true));
    const actionCues=[];
    if(scenario.action)for(const side of [-1,1]){const p=new f.THREE.Vector3();assert.ok(world.ballastAnchor('push',p,side));actionCues.push({label:'connected handle',...p});}
    const originalEye=record.render.cameraPosition,required=scenario.guardian?guardCues:heroCues.concat(actionCues);
    const originalBlocked=required.filter(p=>f.actualHits(originalEye,p).some(h=>!ownEndpointHit(h,p)));
    assert.ok(originalBlocked.length>0,'the original recorded camera must actually hit opaque world geometry at a meaningful body/action cue');
    if(scenario.moving){assert.equal(record.render.explorerMoving,true);assert.equal(record.snapshot.adventure.hidden,false);}
    assert.deepEqual(record.render.cameraOcclusionSamples,[0,0,0,0],'preserve the original false-zero diagnostic as the regression witness');
    const hero=hidden?observedHeadSightlines(f.bound(explorer.group,explorer.group.getObjectByName('curious head')),undefined,heroCues):
      observedBodySightlines(explorer.group.position,heroBox,false,heroCues.concat(actionCues));
    const guardians=wardens.flatMap((w,i)=>observedBodySightlines(w.model.group.position,guardBoxes[i],false,cues(f,w.model.group,true)));
    const groups=[hero,guardians,[],[]],all=groups.flat();
    const obstruction=(eye,keys)=>groups.map(points=>points.filter(p=>world.viewBlocked(eye,p,{cutawayKeys:keys})).length);
    const shot=chooseComposedObservedCamera({target:record.render.cameraTarget,bounds,aspect:16/9,
      minDistance:record.render.cameraFramingDistance,preferredPitch:hidden?.54:.46,
      previous:{pitch:record.render.cameraPitch,bearing:{x:Math.sin(record.render.cameraBearing),z:Math.cos(record.render.cameraBearing)},focusOffset:{x:0,z:0}},
      wallHitsAt:eye=>world.cameraWallHits(eye,all),occlusionAt:obstruction});
    world.setCameraCutaways(shot.cutawayKeys);world.group.updateMatrixWorld(true);
    const blocked=required.filter(p=>f.actualHits(shot.position,p).some(h=>!ownEndpointHit(h,p)));
    if(process.env.MAZE_VISIBILITY_DETAILS)console.log(JSON.stringify({scenario:scenario.label,shot:{pitch:shot.pitch,bearing:shot.bearing,position:shot.position,cuts:shot.cutawayKeys},blocked:blocked.map(p=>({p,hits:f.actualHits(shot.position,p).map(h=>({name:h.object.name,parent:h.object.parent?.name,point:h.point,d:Math.hypot(h.point.x-p.x,h.point.y-p.y,h.point.z-p.z)}))}))}));
    assert.deepEqual(blocked.map(p=>p.label),[],`actual connected cues remain hidden at ${scenario.label}; diagnostic ${shot.occlusion}`);
    assert.ok(shot.pitch<=.68,`preserve the closer/lower R9 shot rather than solving this with an overhead climb (${shot.pitch})`);
    assert.ok(shot.searchEvaluations<=197,'the shot search is a bounded set of physical candidates');
    assertFrame(f,shot,bounds,16/9);
    for(const aspect of [390/844,844/390]){
      const fit=motionFit(shot,aspect);assertFrame(f,fit,bounds,aspect);
    }
    function motionFit(prior,aspect){
      // Re-use the same visibility-aware solver at the other real viewport
      // aspect; the complete body bounds remain mandatory at its chosen eye.
      const fitted=chooseComposedObservedCamera({target:record.render.cameraTarget,bounds,aspect,
        minDistance:record.render.cameraFramingDistance,preferredPitch:hidden?.54:.46,previous:prior,
        wallHitsAt:eye=>world.cameraWallHits(eye,all),occlusionAt:obstruction});
      return fitted;
    }
  }finally{f.dispose();}
});

test('a single low shot keeps the actual glove/handle clear through the recorded full gantry push',async()=>{
  const f=await atRecord('ballast',108),{world,record,explorer,THREE}=f;
  try{
    const motion=await import(moduleAt('adventure-motion.mjs')),staged=world.ballastAction();
    const s=record.snapshot,point=cell=>({x:(cell%s.width-(s.width-1)/2)*3.2,y:0,z:(Math.floor(cell/s.width)-(s.height-1)/2)*3.2}),
      from=point(staged.fromCell),to=point(staged.toCell),position=staged.position,heroBox=f.bound(explorer.group);
    const push={from,to,start:record.render.explorerPosition,heading:staged.heading},bodyFrom=motion.ballastPushPose({...push,phase:.3,progress:0,cellSize:3.2}),
      bodyTo=motion.ballastPushPose({...push,phase:1,progress:1,cellSize:3.2});
    const heroCues=cues(f,explorer.group),grips=[-1,1].map(side=>{const p=new THREE.Vector3();assert.ok(world.ballastAnchor('push',p,side));return p;});
    const bodyPlane=heroCues.filter(p=>['curious head','eye -1','eye 1','connected glove','breathing torso'].includes(p.label));
    const sweep=[...motion.observedActionSightlines(bodyPlane,{from:bodyFrom,to:bodyTo,current:explorer.group.position}),
      ...motion.observedActionSightlines(grips,{from,to,current:position})];
    for(const sample of sweep){const t=sample.sweepFraction;sample.trolleyOffset={object:world.ballastObject(),
      x:from.x+(to.x-from.x)*t-position.x,y:0,z:from.z+(to.z-from.z)*t-position.z};}
    const before=JSON.stringify(world.diagnostics().ballast),matrices=[];world.group.traverse(o=>{if(o.isMesh)matrices.push([...o.matrixWorld.elements]);});
    const body=motion.observedBodySightlines(explorer.group.position,heroBox,false,heroCues.concat(grips)),all=[...body,...sweep];
    const bounds=[heroBox,heroBox.clone().translate(new THREE.Vector3(bodyTo.x-explorer.group.position.x,0,bodyTo.z-explorer.group.position.z))];
    const shot=motion.chooseComposedObservedCamera({target:record.render.cameraTarget,bounds,aspect:16/9,
      preferredPitch:.46,minDistance:record.render.cameraFramingDistance,
      wallHitsAt:eye=>world.cameraWallHits(eye,all),occlusionAt:(eye,keys)=>[body.filter(p=>world.viewBlocked(eye,p,{cutawayKeys:keys})).length,0,0,
        sweep.filter(p=>world.viewBlocked(eye,p,{cutawayKeys:keys,trolleyOffset:p.trolleyOffset})).length]});
    assert.throws(()=>world.viewBlocked(shot.position,body[0],{trolleyOffset:{object:world.ballastObject(),x:100,y:0,z:0}}),/witnessed/);
    assert.throws(()=>world.viewBlocked(shot.position,body[0],{trolleyOffset:{object:world.group,x:0,y:0,z:0}}),/actual witnessed/);
    assert.equal(JSON.stringify(world.diagnostics().ballast),before,'prediction cannot change the staged physical action');
    const after=[];world.group.traverse(o=>{if(o.isMesh)after.push([...o.matrixWorld.elements]);});assert.deepEqual(after,matrices,'dry-run prediction cannot mutate any actual transform');
    if(process.env.MAZE_VISIBILITY_DETAILS)console.log(JSON.stringify({scenario:'held full recorded push',shot:{pitch:shot.pitch,bearing:shot.bearing,position:shot.position,distance:shot.distance,cuts:shot.cutawayKeys,evaluations:shot.searchEvaluations},sweepPoints:sweep.length}));
    assert.deepEqual(shot.occlusion,[0,0,0,0],'the camera must prepare the complete accepted push before it starts');
    assert.ok(shot.pitch<=.68,`the full push must not force a bird view (${shot.pitch})`);
    for(const sequence of [108,110,112,114,116,118,120,122,124]){
      const state=await atRecord('ballast',sequence);
      try{state.world.setCameraCutaways(shot.cutawayKeys);state.world.group.updateMatrixWorld(true);
        const points=cues(state,state.explorer.group);
        for(const side of [-1,1]){const p=new THREE.Vector3();assert.ok(state.world.ballastAnchor('push',p,side));points.push({label:'connected handle',...p});}
        const blocked=points.filter(p=>state.actualHits(shot.position,p).some(h=>!ownEndpointHit(h,p)));
        assert.deepEqual(blocked.map(p=>p.label),[],`captured phase ${state.record.render.ballastPhase} at sequence ${sequence} must stay clear under the held shot`);
      }finally{state.dispose();}
    }
  }finally{f.dispose();}
});


const failedApproach=require('../fixtures/maze-visibility-r1-ballast-observations.json');

test('the actual tick-39 approach predicts the accepted handle path before it predicts a connected working body',async()=>{
  const f=await atRecord('ballast-approach-r1',106,failedApproach);
  try{
    const {observedActionSightlines,ballastPushPose}=await import(moduleAt('adventure-motion.mjs')),
      action=f.world.ballastAction(),s=f.record.snapshot,
      point=cell=>({x:(cell%s.width-(s.width-1)/2)*3.2,y:0,z:(Math.floor(cell/s.width)-(s.height-1)/2)*3.2}),
      from=point(action.fromCell),to=point(action.toCell),root=f.explorer.group.position,
      destination=ballastPushPose({from,to,start:root,heading:action.heading,phase:1,progress:1,cellSize:3.2}),
      hand=f.explorer.group.getObjectByName('glove').getWorldPosition(new f.THREE.Vector3()),anchor=new f.THREE.Vector3();
    assert.ok(f.world.ballastAnchor('push',anchor));
    assert.equal(f.record.render.ballastPhase,0);assert.equal(f.record.render.explorerMoving,true);
    assert.equal(f.record.render.cameraSolverCandidates,392,'retain the original native failure');
    assert.ok(f.record.render.renderCpuMs>2000,'the old ordinary render exhausted seconds on this first approach');
    const bodyPoints=cues(f,f.explorer.group).filter(p=>['curious head','eye -1','eye 1','connected glove','breathing torso'].includes(p.label));
    const body=observedActionSightlines(bodyPoints,{from:root,to:destination,current:root,
      contact:{hand,anchor,approaching:true}});
    assert.deepEqual(body,[],'an unsettled gait and unconnected glove cannot stand in for a future working pose');
    assert.ok(hand.distanceTo(anchor)>.075,'this is the actual unconnected approach, not just a boolean fixture');
    assert.deepEqual(observedActionSightlines(bodyPoints,{from:root,to:destination,current:root,contact:{hand,anchor,approaching:false}}),[],
      'the actual contact distance is required even if a caller labels the approach finished');
    const handles=observedActionSightlines([anchor],{from:action.position,to,current:action.position});
    assert.ok(handles.length>2,'the actual accepted handle and route must still be anticipated');
    assert.ok(handles.every(p=>p.z>=anchor.z-.00001&&p.z<=anchor.z+3.20001));
  }finally{f.dispose();}
});

test('the completed captured tick-39 push has no remaining motion to predict',async()=>{
  const f=await atRecord('ballast-approach-r1',116,failedApproach);
  try{
    const {observedActionSightlines}=await import(moduleAt('adventure-motion.mjs')),action=f.world.ballastAction(),anchor=new f.THREE.Vector3();
    assert.ok(f.world.ballastAnchor('push',anchor));assert.equal(action.progress,1);
    assert.equal(f.record.render.cameraSolverCandidates,394,'retain the repeated native completion failure');
    assert.deepEqual(observedActionSightlines([anchor],{from:action.position,to:action.position,current:action.position}),[],
      'a completed load cannot trigger another historical-edge prediction');
  }finally{f.dispose();}
});

test('unavailable anticipation has a hard query budget and cannot alone force an overhead camera',async()=>{
  const {chooseComposedObservedCamera}=await import(moduleAt('adventure-motion.mjs'));
  const bounds=[{min:{x:-.7,y:0,z:-.6},max:{x:.7,y:2.4,z:.6}}];let predictedQueries=0,currentQueries=0;
  const shot=chooseComposedObservedCamera({target:{x:0,y:.95,z:0},bounds,aspect:16/9,minDistance:12.2,preferredPitch:.46,
    wallHitsAt:()=>[],occlusionAt:(eye,keys,request={})=>{
      if(request.currentOnly){currentQueries++;return[0,0,0,0];}
      predictedQueries++;return[0,0,0,3];
    }});
  assert.ok(currentQueries>0,'present physical coverage must be checked separately from prediction');
  assert.ok(predictedQueries<=33,`an unavailable prediction caused ${predictedQueries} full future queries`);
  assert.ok(shot.searchEvaluations<=197,'the current-safety emergency search remains bounded');
  assert.ok(shot.pitch<=.68,'a prediction-only failure cannot force a high camera');
  assert.deepEqual(shot.occlusion,[0,0,0,3],'an unresolved anticipated obstruction must remain visible in diagnostics');
});

test('actual pre-contact geometry keeps current body and handles visible within the prediction-query budget',async()=>{
  const f=await atRecord('ballast-approach-r1',106,failedApproach);
  try{
    const motion=await import(moduleAt('adventure-motion.mjs')),action=f.world.ballastAction(),s=f.record.snapshot,
      position=action.position,to={x:(action.toCell%s.width-(s.width-1)/2)*3.2,y:0,z:(Math.floor(action.toCell/s.width)-(s.height-1)/2)*3.2},
      heroBox=f.bound(f.explorer.group),hero=cues(f,f.explorer.group),grips=[-1,1].map(side=>{
        const p=new f.THREE.Vector3();assert.ok(f.world.ballastAnchor('push',p,side));return p;});
    const current=motion.observedBodySightlines(f.explorer.group.position,heroBox,false,hero.concat(grips));
    const predicted=motion.observedActionSightlines(grips,{from:position,to,current:position});
    for(const sample of predicted)sample.trolleyOffset={object:f.world.ballastObject(),x:(to.x-position.x)*sample.sweepFraction,y:0,z:(to.z-position.z)*sample.sweepFraction};
    const propBox=new f.THREE.Box3().setFromObject(f.world.ballastObject()),bounds=[heroBox,propBox,
      propBox.clone().translate(new f.THREE.Vector3(to.x-position.x,0,to.z-position.z)),
      heroBox.clone().translate(new f.THREE.Vector3(to.x-f.explorer.group.position.x,0,to.z-1.65-f.explorer.group.position.z))];
    let currentRays=0,predictionRays=0,predictionQueries=0;
    const shot=motion.chooseComposedObservedCamera({target:f.record.render.cameraTarget,bounds,aspect:16/9,minDistance:12.2,preferredPitch:.46,
      wallHitsAt:(eye,request={})=>[...new Set([...(request.knownCuts||[]),...f.world.cameraWallHits(eye,request.currentOnly?current:request.futureOnly?predicted:current.concat(predicted))])],
      occlusionAt:(eye,keys,request={})=>{
        const result=[0,0,0,0];
        if(!request.futureOnly)for(const p of current){currentRays++;result[0]+=Number(f.world.viewBlocked(eye,p,{cutawayKeys:keys}));
          if(request.stopAfter&&result[0]>request.stopAfter[0])return null;}
        if(!request.currentOnly){predictionQueries++;for(const p of predicted){predictionRays++;result[3]+=Number(f.world.viewBlocked(eye,p,{cutawayKeys:keys,trolleyOffset:p.trolleyOffset}));}}
        return result;
      }});
    assert.ok(predictionQueries<=33);assert.ok(currentRays+predictionRays<=4000,`actual approach required ${currentRays+predictionRays} ray queries`);
    assert.ok(shot.pitch<=.68,`the actual approach must remain low (${shot.pitch})`);
    assert.deepEqual(shot.occlusion.slice(0,3),[0,0,0]);assertFrame(f,shot,bounds,16/9);
    f.world.setCameraCutaways(shot.cutawayKeys);f.world.group.updateMatrixWorld(true);
    const blocked=hero.concat(grips).filter(p=>f.actualHits(shot.position,p).some(h=>!ownEndpointHit(h,p)));
    assert.deepEqual(blocked.map(p=>p.label||'actual handle'),[],'bounded work cannot waive current actual cue visibility');
    if(process.env.MAZE_VISIBILITY_DETAILS)console.log(JSON.stringify({scenario:'actual failed tick-39 phase-0 relationship',
      searchCandidates:shot.searchEvaluations,predictionQueries,currentRays,predictionRays,pitch:shot.pitch,occlusion:shot.occlusion}));
  }finally{f.dispose();}
});
