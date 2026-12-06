'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const fs=require('node:fs');
const moduleAt=name=>import(pathToFileURL(path.resolve(__dirname,'../../public/ai-maze-escape',name)).href);
const threeUrl=pathToFileURL(path.join(path.dirname(require.resolve('three')),'three.module.js')).href;
async function browserModule(name){
  const source=fs.readFileSync(path.resolve(__dirname,'../../public/ai-maze-escape',name),'utf8')
    .replace("'./vendor/three.module.js'",JSON.stringify(threeUrl));
  return import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);
}
const frame=(cell,tick,extra={})=>({currentCell:cell,tick,runToken:'one',cells:[
  {cell:0,neighbors:[1]},{cell:1,neighbors:[0,4]},{cell:4,neighbors:[1,5]},{cell:5,neighbors:[4]}],
  doors:[],travelledRoute:[0,1,4,5],...extra});

test('lost public packets follow witnessed turns instead of cutting diagonally through masonry',async()=>{
  const {witnessedMotionPath,sampleWitnessedPath}=await moduleAt('adventure-motion.mjs');
  assert.deepEqual(witnessedMotionPath(frame(0,0),frame(5,3)),[0,1,4,5]);
  const pose=sampleWitnessedPath([{x:0,y:0,z:0},{x:1,y:0,z:0},{x:1,y:0,z:1}],.75);
  assert.equal(pose.x,1);assert.equal(pose.z,.5);
});
test('closed doors, missing observations and checkpoint recovery cannot animate invented travel',async()=>{
  const {witnessedMotionPath}=await moduleAt('adventure-motion.mjs');
  assert.deepEqual(witnessedMotionPath(frame(0,0),frame(5,3,{doors:[{a:1,b:4,open:false}]})),[5]);
  assert.deepEqual(witnessedMotionPath(frame(0,0),frame(5,3,{cells:[]})),[5]);
  assert.deepEqual(witnessedMotionPath(frame(0,0),frame(5,3,{adventure:{recoveries:1}})),[5]);
  assert.deepEqual(witnessedMotionPath(frame(0,0),frame(5,3,{runToken:'new'})),[5]);
});
test('memory of a hidden guardian cannot drive a present-tense threat cue',async()=>{
  const {visibleGuardianMode}=await moduleAt('adventure-motion.mjs');
  assert.equal(visibleGuardianMode({visibleCells:[4],threats:[{cell:1,mode:'pursue'}]}),null);
  assert.equal(visibleGuardianMode({visibleCells:[1,4],threats:[{cell:1,mode:'search'},{cell:4,mode:'pursue'}]}).cell,4);
});
test('rig batching preserves hidden parent joints and physical visibility without a false held prop',async()=>{
  // The HTTP host resolves /maze/vendor from this installed Three build. Use
  // the same dependency in Node without writing a duplicate vendor directory.
  const THREE=await import(threeUrl);
  const {batchArticulatedRig,visibleRigPart}=await browserModule('adventure-rig.js');
  const group=new THREE.Group(),joint=new THREE.Group(),geometry=new THREE.BoxGeometry(1,1,1),material=new THREE.MeshStandardMaterial();
  const prop=new THREE.Mesh(geometry,material);joint.add(prop);group.add(joint);joint.visible=false;
  let disposed=0;
  const model=batchArticulatedRig({group,update(){},dispose(){disposed++;geometry.dispose();material.dispose();group.clear();}});
  const batch=group.children.find(child=>child.userData.rigBatch);
  assert.equal(visibleRigPart(prop,group),false);
  assert.ok(batch.geometry.attributes.position.array.every(value=>value===0),'hidden prop triangles must be degenerate');
  joint.visible=true;model.update({});
  assert.equal(visibleRigPart(prop,group),true);
  assert.ok(batch.geometry.attributes.position.array.some(value=>value!==0));
  joint.visible=false;model.update({});
  assert.ok(batch.geometry.attributes.position.array.every(value=>value===0));
  model.dispose();assert.equal(disposed,1);
});
test('the new hiding pose folds real knees while keeping ankle height and model scale',async()=>{
  const THREE=await import(threeUrl),{createExplorer}=await browserModule('characters.js');
  const {adventureExplorerPose}=await browserModule('adventure-pose.js');
  const model=adventureExplorerPose(createExplorer({balanced:true,adventure:true}));model.group.scale.setScalar(1.12);
  const options={time:1,delta:1/60,reducedMotion:true,moving:false,heading:0};
  model.update(options);model.group.updateMatrixWorld(true);
  const ankle=model.group.getObjectByName('ankle -1'),a=new THREE.Vector3(),b=new THREE.Vector3();ankle.getWorldPosition(a);
  const height=model.group.getObjectByName('breathing torso').position.y;
  model.update({...options,hidden:true});model.group.updateMatrixWorld(true);ankle.getWorldPosition(b);
  assert.ok(Math.abs(a.y-b.y)<.005,'crouching must not lift or sink the grounded ankle');
  assert.ok(model.group.getObjectByName('knee -1').rotation.x>1);
  assert.ok(model.group.getObjectByName('breathing torso').position.y<height-.2);
  assert.equal(model.group.scale.y,1.12,'body proportions must not be squashed');model.dispose();
});
test('the interaction solver can place the connected glove on the disclosed wheel hub',async()=>{
  const THREE=await import(threeUrl),{createExplorer}=await browserModule('characters.js');
  const {adventureExplorerPose}=await browserModule('adventure-pose.js');
  const model=adventureExplorerPose(createExplorer({balanced:true,adventure:true}));model.group.scale.setScalar(1.12);model.group.position.set(.52,0,-.19);
  const target=new THREE.Vector3(.88,.98,-.56);
  model.update({time:1,delta:1/60,reducedMotion:true,moving:false,heading:Math.PI,interaction:{kind:'tune',phase:.5,target}});
  model.group.updateMatrixWorld(true);const hand=new THREE.Vector3();model.group.getObjectByName('elbow -1').getObjectByName('glove').getWorldPosition(hand);
  assert.ok(hand.distanceTo(target)<.025,`actual glove gap ${hand.distanceTo(target)}`);model.dispose();
});
test('the connected glove reaches the real moving wheel grip and inscription latch',async()=>{
  // This measures actual prop and character geometry, not the rendered image.
  // A canvas stub supplies only the world texture bytes; it cannot pass visual review.
  const savedDocument=global.document;
  global.document={createElement:()=>({getContext:()=>({createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
    putImageData(){},beginPath(){},moveTo(){},lineTo(){},stroke(){}})})};
  const THREE=await import(threeUrl),{createExplorer}=await browserModule('characters.js');
  const {createAdventureWorld,cellPosition}=await browserModule('adventure-world.js');
  const {adventureExplorerPose}=await browserModule('adventure-pose.js');
  const {createSession,advance,ADVENTURE_CONFIG}=require('../../scripts/serve-maze-stream.cjs');
  const session=createSession('resonance-first-light',ADVENTURE_CONFIG),events=[];
  let previous=session.controller.frame().snapshot;
  for(let tick=0;tick<300&&events.length<2;tick++){
    advance(session);const current=session.controller.frame().snapshot;
    const action=current.adventure?.activity;
    if(action?.tick===current.tick&&['read','tune'].includes(action.kind)&&!events.some(e=>e.kind===action.kind))
      events.push({kind:action.kind,before:previous,after:current});
    previous=current;
  }
  assert.equal(events.length,2);
  try{
    for(const event of events){
      const world=createAdventureWorld({balanced:true}),model=adventureExplorerPose(createExplorer({balanced:true,adventure:true}));
      try{
        world.update(event.before);world.update(event.after);
        const p=cellPosition(event.after.currentCell,event.after.width,event.after.height),target=new THREE.Vector3(),hand=new THREE.Vector3(),targets=[];
        model.group.scale.setScalar(1.12);
        model.group.position.set(p.x+(event.kind==='tune'?.52:-1),0,p.z+(event.kind==='tune'?-.19:-.35));
        for(const phase of event.kind==='tune'?[.4,.55,.7,.86,1]:[.4]){
          world.animate(phase,1/60,{activeMechanism:{cell:event.after.currentCell,phase}});
          assert.equal(world.interactionAnchor(event.after.currentCell,target),true);
          targets.push(target.clone());
          model.update({time:1,delta:1/60,reducedMotion:true,moving:false,heading:Math.PI,interaction:{kind:event.kind,phase,target}});
          model.group.updateMatrixWorld(true);model.group.getObjectByName('elbow -1').getObjectByName('glove').getWorldPosition(hand);
          assert.ok(hand.distanceTo(target)<.035,`${event.kind} phase ${phase}: connected glove gap ${hand.distanceTo(target)}`);
        }
        if(event.kind==='tune')assert.ok(targets[0].distanceTo(targets.at(-1))>.25,'the hand target must follow the physical turning grip, not the static hub');
      }finally{model.dispose();world.dispose();}
    }
  }finally{global.document=savedDocument;}
});

test('disclosed facade cuts clear the recorded conservatory obstruction at normal pitch and retain an open doorway',async()=>{
  const savedDocument=global.document;
  global.document={createElement:()=>({getContext:()=>({createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
    putImageData(){},beginPath(){},moveTo(){},lineTo(){},stroke(){}})})};
  const THREE=await import(threeUrl),{createAdventureWorld,cellPosition}=await browserModule('adventure-world.js');
  const {createSession,advance,ADVENTURE_CONFIG}=require('../../scripts/serve-maze-stream.cjs');
  const session=createSession('resonance-first-light',ADVENTURE_CONFIG),world=createAdventureWorld({balanced:true});
  try{
    for(let i=0;i<69;i++)advance(session);
    const snapshot=session.controller.frame().snapshot,copy=JSON.stringify(snapshot);
    assert.equal(snapshot.currentCell,107,'this regression uses the actually recorded obstructed approach');
    world.update(snapshot);world.animate(1,1,{reducedMotion:true});world.group.updateMatrixWorld(true);
    const p=cellPosition(snapshot.currentCell,snapshot.width,snapshot.height),body=new THREE.Vector3(p.x,1.3,p.z),
      oldEye=new THREE.Vector3(p.x+7,8.75,p.z+12.2),radius=15.6,bearing=Math.atan2(7,12.2);
    const hits=eye=>{
      const delta=body.clone().sub(eye),distance=delta.length();
      const ray=new THREE.Raycaster(eye,delta.normalize(),0,distance-.08);
      return ray.intersectObject(world.group,true).filter(hit=>{
        for(let object=hit.object;object;object=object.parent)if(!object.visible)return false;
        return !hit.object.material?.transparent;
      });
    };
    assert.ok(hits(oldEye).some(hit=>hit.object.name==='glazing'),'actual mesh triangles obstruct the old camera');
    assert.equal(world.viewBlocked(oldEye,body),true);
    const candidates=[];
    for(const pitch of [.54,.60,.66,.68])for(const turn of [0,.24,-.24,.48,-.48]){
      const eye=new THREE.Vector3(p.x+Math.sin(bearing+turn)*Math.cos(pitch)*radius,.55+Math.sin(pitch)*radius,
        p.z+Math.cos(bearing+turn)*Math.cos(pitch)*radius),cuts=world.cameraWallHits(eye,[body]);
      candidates.push({eye,cuts});
    }
    const selected=candidates.find(({eye,cuts})=>cuts.length&&!world.viewBlocked(eye,body,{cutawayKeys:cuts}));
    assert.ok(selected,'A bounded normal-angle shot clears only its intersecting disclosed facade');
    world.setCameraCutaways(selected.cuts);world.group.updateMatrixWorld(true);
    assert.equal(world.viewBlocked(selected.eye,body),false);
    assert.equal(hits(selected.eye).length,0,'actual cut instance triangles agree with the normal-angle clearance result');
    const bridge=snapshot.adventure.bridge,a=cellPosition(bridge.a,snapshot.width,snapshot.height),b=cellPosition(bridge.b,snapshot.width,snapshot.height);
    assert.equal(bridge.open,true);
    assert.equal(world.viewBlocked(new THREE.Vector3(a.x,1.2,a.z),new THREE.Vector3(b.x,1.2,b.z)),false,'posts and lintel must leave the actual open threshold clear');
    assert.equal(JSON.stringify(snapshot),copy,'camera geometry cannot rewrite public observations');
  }finally{world.dispose();global.document=savedDocument;}
});
